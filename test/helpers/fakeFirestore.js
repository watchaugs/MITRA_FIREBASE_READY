'use strict';
// ═══════════════════════════════════════════════════════════════════════════
// test/helpers/fakeFirestore.js — a small in-memory Firestore for tests.
//
// Covers what the routes use: collection/doc get/set(merge)/update/delete,
// where (== != < <= > >= in not-in array-contains array-contains-any),
// orderBy, limit, offset, select, count(), batch(), getAll(), runTransaction(), recursiveDelete(),
// collectionGroup() and the FieldValue increment/delete/serverTimestamp/
// arrayUnion/arrayRemove sentinels. Nothing here talks to Google.
// ═══════════════════════════════════════════════════════════════════════════

let autoId = 0;
const nextId = () => `auto${++autoId}`;

function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function comparable(v) {
  if (v && typeof v.toDate === 'function') return v.toDate().getTime();
  if (v instanceof Date) return v.getTime();
  return v;
}

function applyValue(current, v) {
  const m = v && v.methodName;
  if (m === 'FieldValue.increment') return (Number(current) || 0) + v.operand;
  if (m === 'FieldValue.serverTimestamp') return new Date();
  if (m === 'FieldValue.arrayUnion') return [...new Set([...(current || []), ...v.elements])];
  if (m === 'FieldValue.arrayRemove') return (current || []).filter((x) => !v.elements.includes(x));
  return v;
}

function writeFields(target, fields) {
  for (const [k, v] of Object.entries(fields)) {
    const parts = k.split('.');
    let o = target;
    for (const p of parts.slice(0, -1)) { if (o[p] == null || typeof o[p] !== 'object') o[p] = {}; o = o[p]; }
    const last = parts[parts.length - 1];
    if (v && v.methodName === 'FieldValue.delete') delete o[last];
    else o[last] = applyValue(o[last], v);
  }
}

function matches(doc, [field, op, value]) {
  const v = comparable(field === '__name__' ? doc.__id : getPath(doc, field));
  const w = comparable(value);
  switch (op) {
    case '==': return Array.isArray(v) && Array.isArray(w) ? JSON.stringify(v) === JSON.stringify(w) : v === w;
    case '!=': return v !== undefined && v !== w;
    case '<': return v !== undefined && v < w;
    case '<=': return v !== undefined && v <= w;
    case '>': return v !== undefined && v > w;
    case '>=': return v !== undefined && v >= w;
    case 'in': return w.includes(v);
    case 'not-in': return v !== undefined && !w.includes(v);
    case 'array-contains': return Array.isArray(v) && v.includes(w);
    case 'array-contains-any': return Array.isArray(v) && v.some((x) => w.includes(x));
    default: throw new Error(`fakeFirestore: unsupported operator ${op}`);
  }
}

class FakeFirestore {
  constructor(seed = {}) {
    this.data = {}; // path of collection -> { id: doc }
    for (const [col, docs] of Object.entries(seed)) {
      this.data[col] = {};
      for (const [id, d] of Object.entries(docs)) this.data[col][id] = JSON.parse(JSON.stringify(d));
    }
  }

  col(path) { return (this.data[path] = this.data[path] || {}); }

  collection(path) { return new Query(this, path); }

  collectionGroup(name) { return new Query(this, null, [], { group: name }); }

  doc(path) {
    const parts = path.split('/');
    return new DocRef(this, parts.slice(0, -1).join('/'), parts[parts.length - 1]);
  }

  batch() {
    const ops = [];
    const b = {
      set: (r, v, o) => { ops.push(() => r.set(v, o)); return b; },
      update: (r, v) => { ops.push(() => r.update(v)); return b; },
      delete: (r) => { ops.push(() => r.delete()); return b; },
      create: (r, v) => { ops.push(() => r.create(v)); return b; },
      commit: async () => { for (const f of ops) await f(); return []; },
    };
    return b;
  }

  async getAll(...refs) { return Promise.all(refs.map((r) => r.get())); }

  // Deletes a document and every sub-collection under it.
  async recursiveDelete(ref) {
    const prefix = ref.path;
    for (const p of Object.keys(this.data)) if (p === prefix || p.startsWith(prefix + '/')) delete this.data[p];
    if (ref instanceof DocRef) await ref.delete();
  }

  async runTransaction(fn) {
    const t = {
      get: (r) => r.get(),
      set: (r, v, o) => { r.set(v, o); return t; },
      update: (r, v) => { r.update(v); return t; },
      delete: (r) => { r.delete(); return t; },
      create: (r, v) => { r.create(v); return t; },
    };
    return fn(t);
  }

  // test helpers
  all(col) { return Object.entries(this.col(col)).map(([id, d]) => ({ id, ...d })); }
  get(col, id) { return this.col(col)[id]; }
}

class DocRef {
  constructor(db, colPath, id) { this.db = db; this.colPath = colPath; this.id = id; this.path = `${colPath}/${id}`; }
  get parent() { return new Query(this.db, this.colPath); }
  collection(sub) { return new Query(this.db, `${this.path}/${sub}`); }
  async get() {
    const d = this.db.col(this.colPath)[this.id];
    return snapshot(this, d);
  }
  async set(v, opts) {
    const c = this.db.col(this.colPath);
    if (opts && opts.merge) { c[this.id] = c[this.id] || {}; writeFields(c[this.id], v); }
    else { c[this.id] = {}; writeFields(c[this.id], v); }
  }
  async create(v) {
    const c = this.db.col(this.colPath);
    if (c[this.id]) { const e = new Error('ALREADY_EXISTS'); e.code = 6; throw e; }
    c[this.id] = {}; writeFields(c[this.id], v);
  }
  async update(v) {
    const c = this.db.col(this.colPath);
    if (!c[this.id]) { const e = new Error('NOT_FOUND: no document to update'); e.code = 5; throw e; }
    writeFields(c[this.id], v);
  }
  async delete() { delete this.db.col(this.colPath)[this.id]; }
}

function snapshot(ref, d) {
  return {
    id: ref.id, ref, exists: d !== undefined,
    data: () => (d === undefined ? undefined : JSON.parse(JSON.stringify(d), reviveDates)),
    get: (f) => (d === undefined ? undefined : getPath(d, f)),
  };
}

// Dates are stored as Date objects in memory; copies keep them as ISO strings
// unless revived. Keep Date objects as Dates so code calling getTime() works.
function reviveDates(k, v) {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v) ? new Date(v) : v;
}

class Query {
  constructor(db, path, filters = [], opts = {}) {
    this.db = db; this.path = path; this.filters = filters; this.opts = opts;
    this.id = path ? path.split('/').pop() : null;
  }
  _with(o) { return new Query(this.db, this.path, this.filters, { ...this.opts, ...o }); }
  where(f, op, v) { return new Query(this.db, this.path, [...this.filters, [f, op, v]], this.opts); }
  orderBy(f, dir = 'asc') { return this._with({ order: [...(this.opts.order || []), [f, dir]] }); }
  limit(n) { return this._with({ limit: n }); }
  offset(n) { return this._with({ offset: n }); }
  startAfter() { return this; }
  select() { return this; }
  doc(id) { return new DocRef(this.db, this.path, id || nextId()); }
  async add(v) { const r = this.doc(); await r.set(v); return r; }
  _rows() {
    let rows = [];
    if (this.opts.group) {
      for (const [p, docs] of Object.entries(this.db.data)) {
        if (p.split('/').pop() !== this.opts.group) continue;
        for (const [id, d] of Object.entries(docs)) rows.push([new DocRef(this.db, p, id), d]);
      }
    } else {
      rows = Object.entries(this.db.col(this.path)).map(([id, d]) => [new DocRef(this.db, this.path, id), d]);
    }
    rows = rows.filter(([r, d]) => this.filters.every((f) => matches({ ...d, __id: r.id }, f)));
    for (const [f, dir] of [...(this.opts.order || [])].reverse()) {
      rows.sort((a, b) => {
        const x = comparable(getPath(a[1], f)); const y = comparable(getPath(b[1], f));
        if (x === y) return 0;
        return (x < y ? -1 : 1) * (dir === 'desc' ? -1 : 1);
      });
    }
    if (this.opts.offset) rows = rows.slice(this.opts.offset);
    if (this.opts.limit != null) rows = rows.slice(0, this.opts.limit);
    return rows;
  }
  async get() {
    const docs = this._rows().map(([r, d]) => snapshot(r, d));
    return { docs, empty: docs.length === 0, size: docs.length, forEach: (fn) => docs.forEach(fn) };
  }
  count() { return { get: async () => ({ data: () => ({ count: this._rows().length }) }) }; }
}

module.exports = { FakeFirestore };
