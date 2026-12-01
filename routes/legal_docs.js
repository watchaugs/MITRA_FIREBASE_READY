'use strict';
// ═══════════════════════════════════════════════════════════════════════════
// routes/legal_docs.js — /api/legal  (Legal & Compliance → Policies)
//
//   GET  /:doc                    draft (all languages), published summary, history
//   PUT  /:doc/draft              save one language's text and/or the external link
//   POST /:doc/translate          English → one language with Bhashini (draft, not reviewed)
//   POST /:doc/review             tick / untick "Reviewed" for one language
//   POST /:doc/publish            master admin only: publish the draft as the next version
//
// Policies are all-India: state officers can read, only national staff can
// edit. Nothing here runs on a schedule. See lib/legalDocs.js for the layout.
// ═══════════════════════════════════════════════════════════════════════════
const router = require('express').Router();
const { authenticate, requirePerm } = require('../middleware/auth');
const { getFirestore } = require('../lib/firebase');
const { scopeState } = require('../lib/stateScope');
const bhashini = require('../lib/bhashini');
const { splitForBhashini } = require('../lib/bhashiniText');
const { numSig, match } = require('../lib/textChecks');
const log = require('../lib/logger');
const { DOCS, LANGS, REQUIRES_RECONSENT, MAX_CHARS, hashText, publishPlan } = require('../lib/legalDocs');

router.use(authenticate);

const badDoc = (req, res) => {
  if (DOCS.includes(req.params.doc)) return false;
  res.status(404).json({ error: 'Unknown document' });
  return true;
};
const nationalOnly = (req, res) => {
  if (scopeState(req) === null) return false;
  res.status(403).json({ error: 'Policies are all-India: only national staff can change them.' });
  return true;
};
const cleanUrl = (u) => {
  const s = String(u || '').trim();
  if (!s) return '';
  try {
    const url = new URL(s);
    return url.protocol === 'https:' ? url.toString().slice(0, 500) : null;
  } catch (_) { return null; }
};

async function readDraft(db, doc) {
  const ref = db.collection('legal_drafts').doc(doc);
  const [meta, langs] = await Promise.all([ref.get(), ref.collection('langs').get()]);
  const out = {};
  langs.docs.forEach((d) => { if (LANGS.includes(d.id)) out[d.id] = d.data(); });
  return { ref, meta: meta.exists ? meta.data() : {}, langs: out };
}

const iso = (v) => (v && typeof v.toDate === 'function') ? v.toDate().toISOString() : (v ? new Date(v).toISOString() : null);

// ── GET /:doc ────────────────────────────────────────────────────────────────
router.get('/:doc', requirePerm('perm_view_legal'), async (req, res) => {
  if (badDoc(req, res)) return;
  const db = getFirestore();
  const { doc } = req.params;
  const [draft, pub, hist] = await Promise.all([
    readDraft(db, doc),
    db.collection('legal_published').doc(doc).get(),
    db.collection('legal_versions').where('doc', '==', doc).get(),
  ]);
  const enHash = hashText(draft.langs.en && draft.langs.en.text);
  const languages = LANGS.map((lang) => {
    const d = draft.langs[lang] || {};
    return {
      lang,
      text: d.text || '',
      reviewed: !!d.reviewed,
      machine: !!d.machine,
      // A translation reviewed against older English must be checked again.
      outdated: lang !== 'en' && !!d.text && !!d.source_hash && d.source_hash !== enHash,
      // English check (back-translation), only while it belongs to the current text.
      check: lang !== 'en' && d.check && d.check.text_hash === hashText(d.text || '') ? d.check.view : null,
      updated_at: iso(d.updated_at),
    };
  });
  const p = pub.exists ? pub.data() : null;
  res.json({
    doc,
    requires_reconsent: REQUIRES_RECONSENT[doc],
    draft: { external_url: draft.meta.external_url || '', updated_at: iso(draft.meta.updated_at), languages },
    published: p && {
      version: p.version, published_at: iso(p.published_at), published_by: p.published_by,
      external_url: p.external_url || '', languages: p.languages || [],
    },
    history: hist.docs.map((d) => ({ version: d.data().version, published_at: iso(d.data().published_at),
      published_by: d.data().published_by, note: d.data().note || '', languages: d.data().languages || [] }))
      .sort((a, b) => b.version - a.version),
    can_publish: req.user.role === 'master_admin',
  });
});

// ── PUT /:doc/draft { lang?, text?, external_url? } ─────────────────────────
router.put('/:doc/draft', requirePerm('perm_manage_compliance'), async (req, res) => {
  if (badDoc(req, res) || nationalOnly(req, res)) return;
  const b = req.body || {};
  const db = getFirestore();
  const ref = db.collection('legal_drafts').doc(req.params.doc);
  const now = new Date();
  const meta = { updated_at: now, updated_by: req.user.id };
  if ('external_url' in b) {
    const u = cleanUrl(b.external_url);
    if (u === null) return res.status(400).json({ error: 'The external link must be a full https:// address (or empty)' });
    meta.external_url = u;
  }
  if ('lang' in b || 'text' in b) {
    const lang = String(b.lang || '');
    if (!LANGS.includes(lang)) return res.status(400).json({ error: 'Unknown language' });
    const text = String(b.text ?? '');
    if (text.length > MAX_CHARS) return res.status(400).json({ error: `Too long: at most ${MAX_CHARS} characters per language` });
    // Any edit means the text must be reviewed again (English is the source and needs no tick).
    await ref.collection('langs').doc(lang).set({ text, reviewed: lang === 'en', machine: false, updated_at: now, updated_by: req.user.id }, { merge: true });
    if (lang === 'en') meta.en_hash = hashText(text);
  }
  await ref.set(meta, { merge: true });
  res.json({ success: true });
});

// Translate line by line so headings ("## "), bullets ("- ") and blank lines
// keep their place; a few lines at a time to keep the request short.
async function translateText(text, lang, from = 'en') {
  const lines = String(text).split('\n');
  const out = new Array(lines.length);
  let i = 0;
  async function worker() {
    for (;;) {
      const k = i++;
      if (k >= lines.length) return;
      const m = lines[k].match(/^(\s*(?:##\s+|-\s+)?)(.*)$/);
      const prefix = m[1], body = m[2];
      if (!body.trim()) { out[k] = lines[k]; continue; }
      const parts = [];
      for (const c of splitForBhashini(body)) parts.push(await bhashini.translate(c, from, lang));
      out[k] = prefix + parts.join(' ');
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  return out.join('\n');
}

// ── POST /:doc/translate { lang } ───────────────────────────────────────────
router.post('/:doc/translate', requirePerm('perm_manage_compliance'), async (req, res) => {
  if (badDoc(req, res) || nationalOnly(req, res)) return;
  const lang = String((req.body || {}).lang || '');
  if (!LANGS.includes(lang) || lang === 'en') return res.status(400).json({ error: 'Pick a language other than English' });
  if (!bhashini.isConfigured()) return res.status(503).json({ error: 'Bhashini is not configured' });
  const db = getFirestore();
  const draft = await readDraft(db, req.params.doc);
  const en = draft.langs.en && draft.langs.en.text;
  if (!en || !en.trim()) return res.status(400).json({ error: 'Write the English text first' });
  let text;
  try { text = await translateText(en, lang); } catch (e) {
    log.warn({ err: e.message, lang }, 'Policy translation failed');
    return res.status(502).json({ error: `Translation to ${lang} failed — try again, or type the text in yourself` });
  }
  await draft.ref.collection('langs').doc(lang).set({
    text, reviewed: false, machine: true, source_hash: hashText(en), updated_at: new Date(), updated_by: req.user.id,
  }, { merge: true });
  res.json({ success: true, lang, text });
});

// English check, line by line: the English source line, the same line of the
// translation translated back into English, and flags an English-only
// reviewer can act on (wrong script, a number changed, little meaning came back).
function checkLines(en, text, back, lang) {
  const E = String(en || '').split('\n'), T = String(text || '').split('\n'), B = String(back || '').split('\n');
  const aligned = E.length === T.length;             // translateText keeps one line per line
  const strip = (s) => String(s || '').replace(/^\s*(?:##\s+|-\s+)?/, '');
  const lines = T.map((t, i) => {
    if (!t.trim()) return null;
    const flags = [];
    if (!bhashini.isInScript(strip(t), lang)) flags.push('script');
    let m = null;
    if (aligned) {
      if (numSig(E[i]) !== numSig(t)) flags.push('numbers');
      m = match(strip(E[i]), strip(B[i]));
      if (m < 0.35) flags.push('meaning');
    }
    return { n: i + 1, back: B[i] || '', match: m, flags };
  }).filter(Boolean);
  return { aligned, lines, flagged: lines.filter((l) => l.flags.length).length, total: lines.length };
}

// ── POST /:doc/check { lang } — translate this language back into English ───
router.post('/:doc/check', requirePerm('perm_manage_compliance'), async (req, res) => {
  if (badDoc(req, res) || nationalOnly(req, res)) return;
  const lang = String((req.body || {}).lang || '');
  if (!LANGS.includes(lang) || lang === 'en') return res.status(400).json({ error: 'Pick a language other than English' });
  if (!bhashini.isConfigured()) return res.status(503).json({ error: 'Bhashini is not configured' });
  const db = getFirestore();
  const draft = await readDraft(db, req.params.doc);
  const d = draft.langs[lang];
  const text = d && d.text;
  if (!text || !String(text).trim()) return res.status(400).json({ error: 'This language has no text yet' });
  const en = (draft.langs.en && draft.langs.en.text) || '';
  let back;
  try { back = await translateText(text, 'en', lang); } catch (e) {
    log.warn({ err: e.message, lang }, 'Policy check failed');
    return res.status(502).json({ error: `Checking ${lang} failed — try again in a minute` });
  }
  const view = { ...checkLines(en, text, back, lang), at: new Date().toISOString(), by: req.user.id };
  await draft.ref.collection('langs').doc(lang).set({ check: { text_hash: hashText(text), view } }, { merge: true });
  res.json({ success: true, lang, check: view });
});

// ── POST /:doc/review { lang, reviewed } ────────────────────────────────────
router.post('/:doc/review', requirePerm('perm_manage_compliance'), async (req, res) => {
  if (badDoc(req, res) || nationalOnly(req, res)) return;
  const { lang } = req.body || {};
  const reviewed = (req.body || {}).reviewed === true;
  if (!LANGS.includes(lang) || lang === 'en') return res.status(400).json({ error: 'Pick a language other than English' });
  const db = getFirestore();
  const draft = await readDraft(db, req.params.doc);
  const d = draft.langs[lang];
  if (!d || !String(d.text || '').trim()) return res.status(400).json({ error: 'This language has no text yet' });
  // A machine translation can be marked reviewed only after its English check was run.
  if (reviewed && d.machine && !(d.check && d.check.text_hash === hashText(d.text || ''))) {
    return res.status(400).json({ error: 'Run 🔍 Check in English first, then mark it reviewed' });
  }
  const en = draft.langs.en && draft.langs.en.text;
  // Reviewing confirms the translation matches the English as it is NOW.
  await draft.ref.collection('langs').doc(lang).set({
    reviewed, ...(reviewed ? { source_hash: hashText(en), reviewed_by: req.user.id, reviewed_at: new Date() } : {}),
  }, { merge: true });
  res.json({ success: true, lang, reviewed });
});

// ── POST /:doc/publish { confirm: true, note? } ─────────────────────────────
router.post('/:doc/publish', async (req, res) => {
  if (badDoc(req, res)) return;
  if (req.user.role !== 'master_admin') return res.status(403).json({ error: 'Only a master admin can publish a policy' });
  if (req.body?.confirm !== true) return res.status(400).json({ error: 'Publishing must be confirmed', hint: 'send { "confirm": true }' });
  const { doc } = req.params;
  const db = getFirestore();
  const draft = await readDraft(db, doc);
  const plan = publishPlan(draft.langs);
  if (plan.error) return res.status(400).json({ error: plan.error });
  const pubRef = db.collection('legal_published').doc(doc);
  const note = String((req.body || {}).note || '').slice(0, 500);
  const now = new Date();

  const result = await db.runTransaction(async (tx) => {
    const cur = await tx.get(pubRef);
    const oldLangs = await tx.get(pubRef.collection('langs'));
    const version = (cur.exists ? Number(cur.data().version) || 0 : 0) + 1;
    const meta = {
      doc, version, published_at: now, published_by: req.user.id,
      external_url: draft.meta.external_url || '', languages: plan.include,
      requires_reconsent: REQUIRES_RECONSENT[doc],
    };
    const verRef = db.collection('legal_versions').doc(`${doc}_v${version}`);
    tx.set(pubRef, meta);
    tx.set(verRef, { ...meta, note });
    // Languages dropped from this version must not keep showing old text.
    oldLangs.docs.forEach((d) => { if (!plan.include.includes(d.id)) tx.delete(d.ref); });
    for (const lang of plan.include) {
      const body = { text: draft.langs[lang].text, version };
      tx.set(pubRef.collection('langs').doc(lang), body);
      tx.set(verRef.collection('langs').doc(lang), body);
    }
    tx.set(db.collection('audit_log').doc(), {
      action: 'legal_policy_published', actor: req.user.id, created_at: now,
      detail: { doc, version, languages: plan.include, skipped: plan.skipped.map((s) => s.lang), note },
    });
    return version;
  });
  res.json({ success: true, doc, version: result, languages: plan.include, skipped: plan.skipped,
    requires_reconsent: REQUIRES_RECONSENT[doc] });
});

module.exports = router;
