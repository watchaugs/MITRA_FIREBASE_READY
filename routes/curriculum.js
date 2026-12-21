/**
 * routes/curriculum.js — Curriculum Taxonomy CRUD + AR/Quiz Linking
 * GET /tree reads from Firestore. /ar-topics is the app's lesson feed and only
 * returns content that is published AND released (lib/release.js).
 */
'use strict';

const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { getFirestore } = require('../lib/firebase');
const { authenticate, requirePerm } = require('../middleware/auth');
const { visibleInState, canAccessState, stateAliases } = require('../lib/stateScope');
const { toCode, toName, sameState, UNKNOWN_STATE_MSG } = require('../lib/states');
const { isAppCaller, isReleased } = require('../lib/release');
const { stateScope, studentState, clsKey, dropScopeCache } = require('../lib/contentScope');
const log = require('../lib/logger');
router.use(authenticate);

// ── GET / and /tree — Reads from Firestore curriculum collection ──────────────
async function getCurriculumNodes() {
  const db = getFirestore();
  let snap = null;
  try {
    snap = await db.collection('curriculum').get();
  } catch (err) {
    log.error({ err: err.message }, 'Failed to load curriculum — showing placeholder content, check this error');
  }
  if (snap && !snap.empty) {
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }
  // Nothing added yet — return an empty tree (no invented chapters on students' phones).
  return [];
}

router.get('/', async (req, res) => {
  try {
    res.json(await getCurriculumNodes());
  } catch { res.status(500).json({ error: 'Failed to fetch curriculum' }); }
});

router.get('/tree', async (req, res) => {
  try {
    const nodes = await getCurriculumNodes();
    res.json({ success: true, nodes });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch curriculum', details: err.message });
  }
});


// GET /subjects/:state — REAL subject tiles for the app Home screen, derived
// from PUBLISHED AR assets (not the legacy `curriculum` node collection, which
// is empty). State-scoped with the alias map, so a Gujarat student sees the
// subjects that actually have content tagged for their state.
router.get('/subjects/:state', async (req, res) => {
  try {
    const db = getFirestore();
    const rawState = req.params.state || '';
    if (isAppCaller(req)) {
      // A student's Home tiles count the lessons their own state serves them
      // (the same list as Learn). They used to count every published lesson
      // aimed at the state, whatever the state's map and release said.
      const m = await servedManifest(db, req, rawState);
      const ids = {};
      (m.classes || []).forEach(c => (c.subjects || []).forEach(sj => (sj.topics || []).forEach(t =>
        (t.ar_lessons || []).forEach(l => { (ids[sj.subject] ||= new Set()).add(l.id); }))));
      const EMO = { science:'🔬', maths:'📐', mathematics:'📐', english:'📖', hindi:'📘',
        'social science':'🌍', history:'📜', geography:'🗺️', biology:'🧬', physics:'⚛️',
        chemistry:'⚗️', 'computer science':'💻' };
      const subjects = Object.entries(ids).filter(([name]) => name).map(([name, set]) => ({
        name, emoji: EMO[String(name).toLowerCase()] || '📚',
        ar: set.size, ar_topics_count: set.size, progress: 0,
      }));
      res.set('Cache-Control', 'private, max-age=60'); // per student
      return res.json({ success: true, subjects });
    }
    const want = new Set(stateAliases(rawState));
    const EMOJI = { science:'🔬', maths:'📐', mathematics:'📐', english:'📖',
      hindi:'📘', 'social science':'🌍', history:'📜', geography:'🗺️',
      biology:'🧬', physics:'⚛️', chemistry:'⚗️', 'computer science':'💻' };
    let snap;
    try {
      snap = await db.collection('ar_assets').where('status', '==', 'published').limit(1000).get();
    } catch (_) { return res.json({ success: true, subjects: [] }); }
    const bySubject = {};
    snap.docs.forEach(d => {
      const a = d.data();
      const ts = Array.isArray(a.target_states) ? a.target_states : [];
      const inState = !ts.length || ts.some(x => { for (const al of stateAliases(x)) if (want.has(al)) return true; return false; });
      if (!inState) return;
      const subj = String(a.subject || '').trim();
      if (!subj) return;
      bySubject[subj] = (bySubject[subj] || 0) + 1;
    });
    const subjects = Object.entries(bySubject).map(([name, count]) => ({
      name,
      emoji: EMOJI[name.toLowerCase()] || '📚',
      ar: count,
      ar_topics_count: count,
      progress: 0,
    }));
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ success: true, subjects });
  } catch (err) {
    res.status(500).json({ error: 'Failed to build subjects', details: err.message });
  }
});

router.post('/', requirePerm('perm_edit_curriculum'), async (req, res) => {
  try {
    const { parent_id, node_type, name, icon = '📘', sort_order = 0 } = req.body;
    if (!node_type || !name) return res.status(400).json({ error: 'node_type and name required' });
    const db  = getFirestore();
    const id  = uuidv4();
    const doc = { parent_id: parent_id || null, node_type, name, icon, sort_order, is_active: true, created_by: req.user.id };
    await db.collection('curriculum').doc(id).set(doc);
    res.status(201).json({ id, ...doc });
  } catch { res.status(500).json({ error: 'Failed to create node' }); }
});

router.put('/:id', requirePerm('perm_edit_curriculum'), async (req, res, next) => {
  // '/:id' is declared before '/learning-settings', so Express sent the AR
  // watch-threshold save here and it failed with 500. Hand it on.
  if (req.params.id === 'learning-settings') return next();
  try {
    const { name, icon, sort_order, is_active } = req.body;
    const db = getFirestore();
    const updates = {};
    if (name !== undefined)       updates.name       = name;
    if (icon !== undefined)       updates.icon       = icon;
    if (sort_order !== undefined) updates.sort_order = sort_order;
    if (is_active !== undefined)  updates.is_active  = is_active;
    await db.collection('curriculum').doc(req.params.id).update(updates);
    res.json({ id: req.params.id, ...updates });
  } catch { res.status(500).json({ error: 'Failed to update node' }); }
});

router.delete('/:id', requirePerm('perm_edit_curriculum'), async (req, res) => {
  try {
    const db = getFirestore();
    await db.collection('curriculum').doc(req.params.id).update({ is_active: false });
    res.json({ message: 'Node deactivated' });
  } catch { res.status(500).json({ error: 'Failed to delete node' }); }
});

// ── AR Topics ──────────────────────────────────────────────────────────────────
// Returns published AR assets as "topics" — what the Flutter app uses to
// display the lesson list and request the CDN URL for the GLB file.
// Is the requested state inside MITRA's approved territory? A state is
// "supported" once the dashboard has saved a curriculum for it.
async function _territorySupported(db, state) {
  const s = String(state || '').trim();
  if (!s) return true;
  try {
    const snap = await db.collection('curriculum_hierarchy').get();
    return snap.docs.some(d => {
      const h = d.data() || {};
      const a = String(h.state_name || '').trim().toLowerCase();
      const b = String(h.state_code || '').trim().toLowerCase();
      const want = s.toLowerCase();
      return a === want || b === want;
    });
  } catch (_) {
    return true;
  }
}

// ── Curriculum manifest (scaling cost-shield) ───────────────────────────────
// At lakhs of DAU, every student querying several collections per launch makes
// Firestore the biggest bill. Instead we build ONE compact JSON per state
// (classes → subjects → topics → released AR lessons + model URLs), cache it
// hard, and let the app read just this. Regenerated when an admin saves a
// state's curriculum; served with a long Cache-Control so repeat reads are free
// at the CDN/proxy. (Later: push the same JSON to R2 — format stays identical.)
// Bump when the manifest shape changes: cached copies with an older version
// are rebuilt on the next read instead of being served stale.
const MANIFEST_VERSION = 7; // v7: only the state's own classes (no auto-added classes); lessons
                            //     carry their release rule, checked each time the manifest is served
                            // v6: a linked quiz brings its translations (same translation_group)
                            // v5: lessons carry the page-video settings (region, sound, view)
                            // v4: lessons carry target_image_url (native ARCore page scan)
                            // v3: tree links decide a topic's AR lessons; lessons carry quiz_ids
async function buildStateManifest(db, stateCode, stateName) {
  const hDoc = await db.collection('curriculum_hierarchy').doc(stateCode).get();
  const structure = hDoc.exists ? (hDoc.data().structure || []) : [];
  // Published AR assets visible to this state, keyed for quick topic lookup.
  let assets = [];
  try {
    const aSnap = await db.collection('ar_assets').where('status', '==', 'published').limit(1000).get();
    assets = aSnap.docs.map(d => ({ id: d.id, ...d.data() }))
      .filter(a => {
        const ts = Array.isArray(a.target_states) ? a.target_states : [];
        if (!ts.length) return true; // national
        // Alias-aware: a lesson tagged "GJ" matches a Gujarat manifest, and vice
        // versa, so code/name/case differences no longer hide content.
        const want = new Set([...stateAliases(stateName), ...stateAliases(stateCode)]);
        return ts.some(x => { for (const al of stateAliases(x)) if (want.has(al)) return true; return false; });
      });
  } catch (_) {}
  const nrm = (v) => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const byId = new Map(assets.map(a => [a.id, a]));
  // Linking one language of a quiz links all its translations: quiz_ids carry
  // every quiz in the same translation_group, and the app shows each student
  // the one in their language (English / the original when theirs is missing).
  const quizSet = new Map(); // quiz id → ids of all its translations
  try {
    const qSnap = await db.collection('quizzes').select('translation_group').limit(5000).get();
    const byGroup = new Map();
    qSnap.docs.forEach(d => {
      const g = d.get('translation_group');
      if (!g) return;
      if (!byGroup.has(g)) byGroup.set(g, []);
      byGroup.get(g).push(d.id);
    });
    for (const ids of byGroup.values()) ids.forEach(id => quizSet.set(id, ids));
  } catch (e) { log.warn({ err: e.message }, 'manifest: quiz translations lookup failed'); }
  const withTranslations = (ids) => [...new Set(ids.flatMap(id => quizSet.get(id) || [id]))];
  // Assets the admin placed on a topic in the Curriculum tree. Tree links win:
  // a placed asset shows only where it was linked, never again via its tags.
  const placed = new Set();
  structure.forEach(c => (c.subjects || []).forEach(sj => (sj.topics || []).forEach(t =>
    (t.ar_assets || []).forEach(x => { if (x && x.id) placed.add(x.id); }))));
  const tagMatched = (cls, subj, topic) => assets.filter(a => !placed.has(a.id) &&
    nrm(a.class_name) === nrm(cls) && nrm(a.subject) === nrm(subj) && nrm(a.topic) === nrm(topic));
  // A topic's lessons: its tree-linked assets (published + visible here) when it
  // has any; otherwise the tag match. quiz_ids = quizzes linked to that topic.
  const lessonsForTopic = (cls, subj, t) => {
    const explicit = (t.ar_assets || []).map(x => x && x.id).filter(Boolean);
    const list = explicit.length ? explicit.map(id => byId.get(id)).filter(Boolean) : tagMatched(cls, subj, t.topic);
    const quizIds = withTranslations((t.quizzes || []).map(q => q && q.id).filter(Boolean));
    return list.map(a => toLesson(a, quizIds));
  };
  const lessonsFor = (cls, subj, topic) => tagMatched(cls, subj, topic).map(a => toLesson(a, []));
  const toLesson = (a, quizIds) => ({ id: a.id, title: a.title || a.topic || a.id, quiz_ids: quizIds,
                 flutter_url: a.flutter_url || null, native_url: a.native_url || null,
                 audio_url: a.audio_url || null,
                 // Multi-language narration { lang: url } + AAC fallback — the
                 // app reads these; they were never sent, so only the single
                 // audio_url ever played.
                 audios: a.audios || {}, audios_aac: a.audios_aac || {},
                 mind_url: a.mind_url || null, video_url: a.video_url || null,
                 // The page image itself: phones with ARCore track it natively.
                 target_image_url: a.target_image_url || null,
                 // Page video: box on the page (0–1, from top-left), whose sound
                 // plays ('video' | 'narration'), and which view opens first.
                 video_region: a.video_region || null, video_sound: a.video_sound || null,
                 video_default_view: a.video_default_view || null,
                 chroma_enabled: a.chroma_enabled === true, chroma_color: a.chroma_color || null,
                 ar_mode: a.ar_mode || null,
                 // Life-size walk-in model: { space: [w, l] } (metres), else null.
                 walk_in: a.walk_in || null,
                 // Release rule (now / date / per state): checked when the manifest is
                 // served (see servedManifest), so a dated release opens on time and a
                 // per-state hold keeps other states out. Removed before sending.
                 release: a.release || null });
  // Build the class/subject/topic tree from the saved hierarchy when one exists.
  let classes = structure.map(c => ({
    class_name: c.class_name,
    subjects: (c.subjects || []).map(sj => ({
      subject: sj.subject,
      topics: (sj.topics || []).map(t => ({
        topic: t.topic,
        ar_lessons: lessonsForTopic(c.class_name, sj.subject, t),
      })),
    })),
  }));

  // ── Auto-derive the tree from published assets when the hierarchy is missing/
  // empty, OR append any published asset whose class/subject/topic the saved
  // hierarchy doesn't yet cover. A state needs NO manual curriculum setup for
  // its content to reach students — the dashboard self-heals. ─────────────────
  const covered = new Set();
  for (const c of classes)
    for (const sj of c.subjects)
      for (const t of sj.topics)
        covered.add(nrm(c.class_name) + '|' + nrm(sj.subject) + '|' + nrm(t.topic));

  // Only into classes this state's Curriculum Map has: a lesson for a class
  // the state hasn't created (or a state with no map at all) never shows.
  const ownClasses = new Set(classes.map(c => clsKey(c.class_name)));
  const tree = {};
  for (const a of assets) {
    if (placed.has(a.id)) continue; // already placed by a tree link
    const cls = (a.class_name || '').trim();
    const subj = (a.subject || '').trim();
    const top = (a.topic || '').trim();
    if (!cls || !subj || !top) continue;
    if (!ownClasses.has(clsKey(cls))) continue;
    if (covered.has(nrm(cls) + '|' + nrm(subj) + '|' + nrm(top))) continue;
    tree[cls] = tree[cls] || {};
    tree[cls][subj] = tree[cls][subj] || new Set();
    tree[cls][subj].add(top);
  }

  for (const [cls, subjects] of Object.entries(tree)) {
    let classNode = classes.find(c => nrm(c.class_name) === nrm(cls));
    if (!classNode) { classNode = { class_name: cls, subjects: [] }; classes.push(classNode); }
    for (const [subj, topics] of Object.entries(subjects)) {
      let subjNode = classNode.subjects.find(s => nrm(s.subject) === nrm(subj));
      if (!subjNode) { subjNode = { subject: subj, topics: [] }; classNode.subjects.push(subjNode); }
      for (const top of topics) {
        if (!subjNode.topics.find(t => nrm(t.topic) === nrm(top))) {
          subjNode.topics.push({ topic: top, ar_lessons: lessonsFor(cls, subj, top) });
        }
      }
    }
  }

  return {
    version: MANIFEST_VERSION,
    state_code: stateCode,
    state_name: stateName || stateCode,
    generated_at: new Date().toISOString(),
    auto_derived: !structure.length,
    classes,
  };
}

// The state's manifest as stored (built on demand when missing / outdated).
async function storedManifest(db, asked, stateNameHint) {
  // The app asks by name ("Gujarat"); the Curriculum Map saves the tree under
  // the state's code ("GJ"). Both resolve to the code via the one state table.
  let stateKey = toCode(asked) || asked;
  const stateName = toName(asked) || stateNameHint || stateKey;
  try {
    const cached = await db.collection('curriculum_manifests').doc(stateKey).get();
    if (cached.exists && cached.data().version === MANIFEST_VERSION) return cached.data();
  } catch (_) {}
  // Older data: a tree saved under the asked form and none under the code.
  if (stateKey !== asked) {
    try {
      const [byCode, byAsked] = await Promise.all([
        db.collection('curriculum_hierarchy').doc(stateKey).get(),
        db.collection('curriculum_hierarchy').doc(asked).get(),
      ]);
      if (!byCode.exists && byAsked.exists) stateKey = asked;
    } catch (_) {}
  }
  const manifest = await buildStateManifest(db, stateKey, stateName);
  try { await db.collection('curriculum_manifests').doc(stateKey).set(manifest); } catch (_) {}
  return manifest;
}

// Scheduled lessons whose reveal date has passed go live here (no scheduler,
// no idle cost) — checked at most every 5 minutes per server. Cached manifests
// are dropped so the newly live lessons reach the app on its next read (they
// used to wait for some other edit to rebuild the manifest).
let _lastRevealCheck = 0;
async function publishDueLessons(db) {
  if (Date.now() - _lastRevealCheck < 5 * 60 * 1000) return 0;
  _lastRevealCheck = Date.now();
  try {
    const sSnap = await db.collection('ar_assets').where('status', '==', 'scheduled').limit(200).get();
    const now = Date.now();
    const revMs = (v) => (v && typeof v.toDate === 'function') ? v.toDate().getTime() : (v ? new Date(v).getTime() : null);
    const due = sSnap.docs.filter(d => { const t = revMs(d.data().reveal_date); return t != null && t <= now; });
    if (!due.length) return 0;
    const batch = db.batch();
    due.forEach(d => batch.update(d.ref, { status: 'published', updated_at: new Date(), auto_published_at: new Date() }));
    const mSnap = await db.collection('curriculum_manifests').get();
    mSnap.docs.forEach(d => batch.delete(d.ref));
    await batch.commit();
    return due.length;
  } catch (e) {
    log.warn({ err: e.message }, 'reveal-date check failed');
    return 0;
  }
}

// The manifest a caller gets. Students: their OWN registered state only, only
// while it is open (Curriculum Map + active geofence), only lessons released
// for it. Staff: the asked state, unfiltered. Release rules are never sent.
async function servedManifest(db, req, askedRaw) {
  const app = isAppCaller(req);
  const asked = app ? studentState(req, askedRaw) : String(askedRaw || '').trim();
  await publishDueLessons(db);
  if (app) {
    const scope = await stateScope(db, asked);
    if (!scope.open) {
      return { version: MANIFEST_VERSION, state_code: scope.code, state_name: scope.name,
               generated_at: new Date().toISOString(), classes: [], territory_supported: false };
    }
  }
  const m = await storedManifest(db, asked, req.query.state_name);
  const name = m.state_name || asked;
  const classes = (m.classes || []).map(c => ({ ...c,
    subjects: (c.subjects || []).map(sj => ({ ...sj,
      topics: (sj.topics || []).map(t => ({ ...t,
        ar_lessons: (t.ar_lessons || [])
          .filter(l => !app || isReleased({ release: l.release }, name))
          .map(({ release, ...l }) => l),
      })),
    })),
  }));
  return { ...m, classes, territory_supported: true };
}

// GET /manifest/:state — the app reads this ONCE per launch instead of querying
// several collections. Cached hard; recomputed only if no cached copy exists.
router.get('/manifest/:state', async (req, res) => {
  try {
    const manifest = await servedManifest(getFirestore(), req, req.params.state);
    res.set('Cache-Control', 'private, max-age=60'); // per student (their own state) — 1 min
    res.json(manifest);
  } catch (err) {
    log.error({ err: err.message }, 'manifest build failed');
    res.status(500).json({ error: 'Failed to build manifest' });
  }
});

router.get('/ar-topics', async (req, res) => {
  const db = getFirestore();
  // Students: the same lessons as their manifest (own state, open, on its
  // Curriculum Map, released) — this list used to show every state's lessons
  // when no state was sent, and All-India lessons in states without the class.
  if (isAppCaller(req)) {
    try {
      const m = await servedManifest(db, req, req.query.state);
      const data = [];
      for (const c of (m.classes || [])) for (const sj of (c.subjects || [])) for (const t of (sj.topics || [])) {
        for (const l of (t.ar_lessons || [])) {
          data.push({ ...l, topic: t.topic, class_name: c.class_name, subject: sj.subject,
            language: 'English', status: 'published', unity_url: null });
        }
      }
      // "Coming soon" teasers: scheduled lessons on this state's map only.
      if (m.territory_supported) {
        try {
          const scope = await stateScope(db, studentState(req, req.query.state));
          const sSnap = await db.collection('ar_assets').where('status', '==', 'scheduled').limit(100).get();
          const teasers = sSnap.docs.map(d => ({ id: d.id, ...d.data() }))
            .filter(r => scope.linkedAssets.has(r.id) ||
              (scope.classKeys.has(clsKey(r.class_name)) && visibleInState([r], scope.code).length > 0))
            .slice(0, 5)
            .map(r => ({ id: r.id, topic: r.topic || '', class_name: r.class_name || '', subject: r.subject || '',
              language: r.language || 'English', status: 'scheduled', locked: true }));
          data.push(...teasers);
        } catch (_) {/* teasers are best-effort */}
      }
      return res.json({ data, total: data.length, territory_supported: m.territory_supported !== false });
    } catch (err) {
      log.error({ err: err.message }, 'ar-topics (student) failed');
      return res.status(500).json({ error: 'Failed to load lessons' });
    }
  }
  let snap = null;
  try {
    snap = await db.collection('ar_assets').where('status', '==', 'published').limit(200).get();
  } catch (err) {
    log.error({ err: err.message }, 'Failed to load AR topics — showing placeholder content, check this error');
  }
  if (snap && !snap.empty) {
    let rows = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    rows     = visibleInState(rows, req.query.state); // geofence: national + requested state
    // Release control: students only get lessons that have been released for their state.
    if (isAppCaller(req)) rows = rows.filter(r => isReleased(r, req.query.state || req.user.state));
    const data = rows.map(r => ({
      id:         r.id,
      topic:      r.topic      || '',
      class_name: r.class_name || '',
      subject:    r.subject    || '',
      language:   r.language   || 'English',
      status:     r.status     || 'live',
      unity_url:  r.unity_url  || null,
      flutter_url:r.flutter_url|| null,
      native_url:       r.native_url       || null,
      mind_url:         r.mind_url         || null,
      audio_url:        r.audio_url        || null,
      audios:           r.audios           || {},
      audios_aac:       r.audios_aac       || {},
      target_image_url: r.target_image_url || null,
      video_url:        r.video_url        || null,
      video_region:     r.video_region     || null,
      video_sound:      r.video_sound      || null,
      video_default_view: r.video_default_view || null,
      chroma_enabled:   r.chroma_enabled   === true,
      chroma_color:     r.chroma_color     || null,
      ar_mode:          r.ar_mode          || null,
    }));
    // Rule 3 — "coming soon" teasers: append up to 5 scheduled (not-yet-live)
    // topics for this state so the app can show them greyed/locked, keeping
    // the student's interest alive. Name + lock only (no date exposed).
    try {
      let sSnap = await db.collection('ar_assets').where('status', '==', 'scheduled').limit(100).get();
      let srows = sSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      srows = visibleInState(srows, req.query.state);

      // On-read lazy auto-publish (zero scheduler, zero idle cost): any
      // scheduled topic whose reveal_date has passed is flipped to published
      // inside this request, so it goes live the next time the list is read.
      const now = Date.now();
      const revMs = (v) => (v && typeof v.toDate === 'function') ? v.toDate().getTime() : (v ? new Date(v).getTime() : null);
      const dueNow = srows.filter(r => { const t = revMs(r.reveal_date); return t != null && t <= now; });
      if (dueNow.length) {
        const batch = db.batch();
        for (const r of dueNow) {
          batch.update(db.collection('ar_assets').doc(r.id), { status: 'published', updated_at: new Date(), auto_published_at: new Date() });
        }
        await batch.commit();
        const dueIds = new Set(dueNow.map(r => r.id));
        srows = srows.filter(r => !dueIds.has(r.id));
        for (const r of dueNow) data.push({ ...r, status: 'published' });
      }

      const teasers = srows.slice(0, 5).map(r => ({
        id: r.id,
        topic: r.topic || '',
        class_name: r.class_name || '',
        subject: r.subject || '',
        language: r.language || 'English',
        status: 'scheduled',
        locked: true, // the app greys these and blocks opening them
      }));
      data.push(...teasers);
    } catch (_) {/* teasers are best-effort; never fail the main list */}
    // The app reads res.data['data'] — it was getting a bare array, so it always
    // fell back to its built-in demo list.
    return res.json({ data, total: data.length, territory_supported: true });
  }
  // No published AR assets yet — empty list. territory_supported tells the app
  // whether to say "coming soon" (true) or "not in your area yet" (false).
  const territory_supported = await _territorySupported(db, req.query.state);
  res.json({ data: [], total: 0, territory_supported });
});

// ── Learning rules (dashboard-configurable) ─────────────────────────────────
// Serves the app's learning gates, stored in curriculum_settings/rules:
//   ar_watch_threshold — % of AR narration heard before the quiz unlocks
//   quiz_mastery_pct   — quiz score that counts as "mastered": unlocks the next
//                        module in the app, and is the funnel's Mastered column
//   progress_backup_days — how often (days) a phone may upload the student's
//                        progress copy (student_progress), and only when it
//                        changed. 1–30, default 1. One write per change-day
//                        per student at most.
const _pct = (v, dflt) => { const n = Number(v); return (n >= 1 && n <= 100) ? Math.round(n) : dflt; };
const _days = (v, dflt) => { const n = Number(v); return (n >= 1 && n <= 30) ? Math.round(n) : dflt; };
const LEARNING_LIMITS = { ar_watch_threshold: 100, quiz_mastery_pct: 100, progress_backup_days: 30 };
async function readLearningRules(db) {
  try {
    const doc = await db.collection('curriculum_settings').doc('rules').get();
    const d = doc.exists ? doc.data() : {};
    return {
      ar_watch_threshold: _pct(d.ar_watch_threshold, 85),
      quiz_mastery_pct: _pct(d.quiz_mastery_pct, 100),
      progress_backup_days: _days(d.progress_backup_days, 1),
    };
  } catch (_) {
    return { ar_watch_threshold: 85, quiz_mastery_pct: 100, progress_backup_days: 1 };
  }
}

router.get('/learning-settings', async (req, res) => {
  res.json(await readLearningRules(getFirestore()));
});

// Body: any of { ar_watch_threshold, quiz_mastery_pct } (1–100) and
// { progress_backup_days } (1–30).
router.put('/learning-settings', requirePerm('perm_edit_curriculum'), async (req, res) => {
  try {
    const db = getFirestore();
    const b = req.body || {};
    const upd = {};
    for (const [k, max] of Object.entries(LEARNING_LIMITS)) {
      if (b[k] === undefined) continue;
      const n = Number(b[k]);
      if (!(n >= 1 && n <= max)) return res.status(400).json({ error: `${k} must be 1–${max}` });
      upd[k] = Math.round(n);
    }
    if (!Object.keys(upd).length) return res.status(400).json({ error: 'Send ar_watch_threshold, quiz_mastery_pct and/or progress_backup_days' });
    await db.collection('curriculum_settings').doc('rules')
      .set({ ...upd, updated_by: req.user.id, updated_at: new Date() }, { merge: true });
    res.json({ success: true, ...(await readLearningRules(db)) });
  } catch (err) {
    log.error({ err: err.message }, 'Failed to save learning settings');
    res.status(500).json({ error: 'Failed to save learning settings' });
  }
});

// ── State Hierarchy ────────────────────────────────────────────────────────────
router.post('/hierarchy', requirePerm('perm_edit_curriculum'), async (req, res) => {
  try {
    if (!req.body.state_code) return res.status(400).json({ error: 'state_code required' });
    // Stage 4: the tree is always saved under the state's code ("GJ"), with its official name.
    const state_code = toCode(req.body.state_code) || toCode(req.body.state_name);
    if (!state_code) return res.status(400).json({ error: UNKNOWN_STATE_MSG([req.body.state_code]) });
    req.body.state_name = toName(state_code);
    const { structure } = req.body;
    if (!canAccessState(req, req.body.state_name || state_code) && !canAccessState(req, state_code)) {
      return res.status(403).json({ error: 'Your account cannot edit this state\'s curriculum.' });
    }
    if (!Array.isArray(structure)) return res.status(400).json({ error: 'structure must be a list' });
    const db = getFirestore();
    await db.collection('curriculum_hierarchy').doc(state_code).set({ state_code, state_name: req.body.state_name || state_code, structure, updated_by: req.user?.id, updated_at: new Date() }, { merge: true });
    dropScopeCache(); // students see the new map straight away
    // Rebuild this state's cached manifest so the app's next read is instant and DB-free.
    try {
      const manifest = await buildStateManifest(db, state_code, req.body.state_name || state_code);
      await db.collection('curriculum_manifests').doc(state_code).set(manifest);
    } catch (e) { log.error({ err: e.message }, 'manifest regen after save failed (non-fatal)'); }
    res.json({ success: true, message: 'Hierarchy saved', state_code });
  } catch (err) {
    log.error({ err: err.message }, 'Failed to save curriculum hierarchy');
    res.status(500).json({ error: 'Failed to save hierarchy' });
  }
});

// ── Auto-match AR assets to curriculum topics by their tags ──────────────────
// An uploaded AR asset already carries class_name / subject / topic / target_states.
// We attach each live (non-app) asset to the matching topic in that state so the
// Curriculum page shows it automatically — no manual linking table needed.
const _norm = (v) => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');
function _assetTargetsState(a, stateName, stateCode) {
  const ts = Array.isArray(a.target_states) ? a.target_states : [];
  if (!ts.length) return true;                       // national asset → every state
  // Any form matches ("GJ" tag, "Gujarat" tree, old "GUJARAT" tag).
  return ts.some(t => sameState(t, stateCode) || sameState(t, stateName));
}

// ── GET /hierarchy ─── every saved state (the Curriculum page loads this) ────
router.get('/hierarchy', async (req, res) => {
  try {
    const db = getFirestore();
    const snap = await db.collection('curriculum_hierarchy').get();

    // Load all AR assets once and index them by class|subject|topic for fast lookup.
    let assets = [];
    try {
      const aSnap = await db.collection('ar_assets').limit(1000).get();
      assets = aSnap.docs.map(d => ({ id: d.id, ...d.data() }))
                         .filter(a => a.status !== 'archived');   // archived/deleted never show
    } catch (e) { log.error({ err: e.message }, 'hierarchy: AR asset load failed (topics will show without assets)'); }

    const data = snap.docs.map(d => d.data())
      .filter(h => Array.isArray(h.structure) && h.structure.length)
      .filter(h => canAccessState(req, h.state_name || h.state_code) || canAccessState(req, h.state_code))
      .map(h => {
        const stateName = h.state_name || h.state_code;
        const structure = (h.structure || []).map(c => ({
          ...c,
          subjects: (c.subjects || []).map(sj => ({
            ...sj,
            topics: (sj.topics || []).map(t => {
              const matched = assets.filter(a =>
                _assetTargetsState(a, stateName, h.state_code) &&
                _norm(a.class_name) === _norm(c.class_name) &&
                _norm(a.subject)    === _norm(sj.subject) &&
                _norm(a.topic)      === _norm(t.topic)
              ).map(a => ({ id: a.id, title: a.title || a.original_name || a.topic || a.id, status: a.status || 'uploaded' }));
              // ar_assets = what the admin linked (saved). ar_auto = tag matches
              // NOT linked: shown in the app only while the topic has no links.
              // (They used to be merged into ar_assets, so ✕ never stuck.)
              const ar_assets = Array.isArray(t.ar_assets) ? t.ar_assets : [];
              const seen = new Set(ar_assets.map(x => x && x.id));
              const ar_auto = matched.filter(m => !seen.has(m.id));
              return { ...t, ar_assets, ar_auto, auto_live: ar_assets.length === 0 };
            }),
          })),
        }));
        return { state_code: h.state_code, state_name: stateName, structure,
                 updated_at: h.updated_at && h.updated_at.toDate ? h.updated_at.toDate().toISOString() : null };
      });
    res.json({ data, total: data.length });
  } catch (err) {
    log.error({ err: err.message }, 'Failed to load curriculum hierarchies');
    res.status(500).json({ error: 'Failed to load curriculum' });
  }
});

router.get('/hierarchy/:stateCode', async (req, res) => {
  try {
    const db  = getFirestore();
    const doc = await db.collection('curriculum_hierarchy').doc(req.params.stateCode).get();
    res.json(doc.exists ? doc.data().structure : []);
  } catch { res.json([]); }
});

// ── Topic picker + tree helpers (AR upload form, Narration Studio) ──────────
// Find (or create) class → subject → topic in a saved structure.
function _ensureTopic(structure, cls, subj, topic, create) {
  let c = structure.find(x => _norm(x.class_name) === _norm(cls));
  if (!c) { if (!create) return null; c = { class_name: cls, subjects: [] }; structure.push(c); }
  c.subjects = c.subjects || [];
  let sj = c.subjects.find(x => _norm(x.subject) === _norm(subj));
  if (!sj) { if (!create) return null; sj = { subject: subj, topics: [] }; c.subjects.push(sj); }
  sj.topics = sj.topics || [];
  let t = sj.topics.find(x => _norm(x.topic) === _norm(topic));
  if (!t) { if (!create) return null; t = { topic: String(topic).trim(), ar_assets: [], quizzes: [] }; sj.topics.push(t); }
  return t;
}
const _stateMatch = (h, wanted) => {
  const mine = new Set([...stateAliases(h.state_name || ''), ...stateAliases(h.state_code || '')]);
  return wanted.some(w => [...stateAliases(w)].some(a => mine.has(a)));
};
async function _saveHierarchyAndManifest(db, h, structure, userId) {
  await db.collection('curriculum_hierarchy').doc(h.state_code).set(
    { structure, updated_by: userId || null, updated_at: new Date() }, { merge: true });
  dropScopeCache();
  try {
    const manifest = await buildStateManifest(db, h.state_code, h.state_name || h.state_code);
    await db.collection('curriculum_manifests').doc(h.state_code).set(manifest);
  } catch (e) { log.error({ err: e.message }, 'manifest regen failed (non-fatal)'); }
}
const _canTouchCurriculum = (req, res, next) =>
  (req.user && (req.user.perm_edit_curriculum || req.user.perm_upload_unity || req.user.role === 'master_admin'))
    ? next() : res.status(403).json({ error: 'Forbidden' });

// GET /topics?class_name=&subject=&states=GJ,Maharashtra
// Topics of that class + subject from the saved Curriculum tree (only the given
// states when passed). → { data: [{ topic, states: [names] }] }
router.get('/topics', async (req, res) => {
  try {
    const cls = String(req.query.class_name || ''), subj = String(req.query.subject || '');
    if (!cls || !subj) return res.json({ data: [] });
    const wanted = String(req.query.states || '').split(',').map(s => s.trim()).filter(Boolean);
    const db = getFirestore();
    const snap = await db.collection('curriculum_hierarchy').get();
    const byTopic = new Map();
    snap.docs.forEach(d => {
      const h = d.data() || {};
      if (wanted.length && !_stateMatch(h, wanted)) return;
      const stateName = h.state_name || h.state_code;
      (h.structure || []).forEach(c => {
        if (_norm(c.class_name) !== _norm(cls)) return;
        (c.subjects || []).forEach(sj => {
          if (_norm(sj.subject) !== _norm(subj)) return;
          (sj.topics || []).forEach(t => {
            const k = _norm(t.topic);
            if (!k) return;
            const e = byTopic.get(k) || { topic: String(t.topic).trim(), states: [] };
            if (!e.states.includes(stateName)) e.states.push(stateName);
            byTopic.set(k, e);
          });
        });
      });
    });
    res.json({ data: [...byTopic.values()].sort((a, b) => a.topic.localeCompare(b.topic)) });
  } catch (e) { res.status(500).json({ error: 'Failed to load topics', detail: e.message }); }
});

// POST /topics { states:[codes|names], class_name, subject, topic }
// "+ New topic" from the upload form / Studio: adds it to each state's tree.
router.post('/topics', _canTouchCurriculum, async (req, res) => {
  try {
    const b = req.body || {};
    const topic = String(b.topic || '').trim();
    const states = Array.isArray(b.states) ? b.states.filter(Boolean) : [];
    if (!b.class_name || !b.subject || !topic) return res.status(400).json({ error: 'class_name, subject and topic are required' });
    if (!states.length) return res.status(400).json({ error: 'Pick at least one state — topics live in a state\'s curriculum tree' });
    const db = getFirestore();
    const snap = await db.collection('curriculum_hierarchy').get();
    const added = [], skipped = [];
    for (const want of states) {
      let doc = snap.docs.find(d => _stateMatch(d.data() || {}, [want]));
      let h = doc ? doc.data() : null;
      if (!h) { // state has no tree yet → start one keyed by its code
        const code = [...stateAliases(want)].find(a => a.length === 2) || String(want);
        h = { state_code: code.toUpperCase(), state_name: want.length > 2 ? want : code.toUpperCase(), structure: [] };
      }
      if (!canAccessState(req, h.state_name || h.state_code) && !canAccessState(req, h.state_code)) { skipped.push(want); continue; }
      const structure = Array.isArray(h.structure) ? h.structure : [];
      _ensureTopic(structure, b.class_name, b.subject, topic, true);
      if (!doc) await db.collection('curriculum_hierarchy').doc(h.state_code).set({ state_code: h.state_code, state_name: h.state_name }, { merge: true });
      await _saveHierarchyAndManifest(db, h, structure, req.user && req.user.id);
      added.push(h.state_name || h.state_code);
    }
    res.json({ message: 'Topic added', topic, added, skipped });
  } catch (e) { res.status(500).json({ error: 'Failed to add topic', detail: e.message }); }
});

// POST /apply-asset { asset_id } — "Save & Apply to Curriculum": link the asset
// to its tagged topic in the tree. State-targeted assets: each target state
// (topic created if missing). National assets: every state whose tree already
// has that class → subject → topic (nothing is created).
router.post('/apply-asset', _canTouchCurriculum, async (req, res) => {
  try {
    const db = getFirestore();
    const aDoc = await db.collection('ar_assets').doc(String((req.body || {}).asset_id || '')).get();
    if (!aDoc.exists) return res.status(404).json({ error: 'AR asset not found' });
    const a = { id: aDoc.id, ...aDoc.data() };
    if (!a.class_name || !a.subject || !a.topic) return res.status(400).json({ error: 'Asset needs Class, Subject and Topic tags' });
    const targets = Array.isArray(a.target_states) ? a.target_states.filter(Boolean) : [];
    const snap = await db.collection('curriculum_hierarchy').get();
    const linked = [];
    for (const d of snap.docs) {
      const h = d.data() || {};
      if (targets.length && !_stateMatch(h, targets)) continue;
      if (!canAccessState(req, h.state_name || h.state_code) && !canAccessState(req, h.state_code)) continue;
      const structure = Array.isArray(h.structure) ? h.structure : [];
      const t = _ensureTopic(structure, a.class_name, a.subject, a.topic, targets.length > 0);
      if (!t) continue;
      t.ar_assets = Array.isArray(t.ar_assets) ? t.ar_assets : [];
      if (!t.ar_assets.some(x => x && x.id === a.id)) t.ar_assets.push({ id: a.id, title: a.title || a.topic || a.id });
      await _saveHierarchyAndManifest(db, h, structure, req.user && req.user.id);
      linked.push(h.state_name || h.state_code);
    }
    res.json({ message: linked.length ? 'Linked in the curriculum tree' : 'No matching topic in any state tree', linked });
  } catch (e) { res.status(500).json({ error: 'Apply failed', detail: e.message }); }
});

// GET /asset-links-summary → { asset_id: { topics: n, states: [names] } }
// (tree links per asset — the AR list's "🌳 linked" badge)
router.get('/asset-links-summary', async (req, res) => {
  try {
    const db = getFirestore();
    const snap = await db.collection('curriculum_hierarchy').get();
    const out = {};
    snap.docs.forEach(d => {
      const h = d.data() || {};
      (h.structure || []).forEach(c => (c.subjects || []).forEach(sj => (sj.topics || []).forEach(t =>
        (t.ar_assets || []).forEach(x => {
          if (!x || !x.id) return;
          const e = out[x.id] || (out[x.id] = { topics: 0, states: [] });
          e.topics++;
          const sn = h.state_name || h.state_code;
          if (!e.states.includes(sn)) e.states.push(sn);
        }))));
    });
    res.json(out);
  } catch (e) { res.status(500).json({ error: 'Failed', detail: e.message }); }
});

// ── Export ──────────────────────────────────────────────────────────────────────
router.get('/export', requirePerm('perm_export_data'), async (req, res) => {
  res.json({ data: [], total: 0, exported_at: new Date().toISOString() });
});

// ── Quiz Links ──────────────────────────────────────────────────────────────────
router.post('/quiz-links', requirePerm('perm_edit_curriculum'), async (req, res) => {
  try {
    const { node_id, quiz_id } = req.body;
    if (!node_id || !quiz_id) return res.status(400).json({ error: 'node_id and quiz_id required' });
    const db  = getFirestore();
    const id  = uuidv4();
    const doc = { id, node_id, quiz_id, created_by: req.user.id, created_at: new Date() };
    await db.collection('curriculum_quiz_links').doc(id).set(doc);
    res.status(201).json({ message: 'Quiz linked', link: doc });
  } catch (_) {
    res.status(500).json({ error: 'Failed to link quiz' });
  }
});

router.delete('/quiz-links/:id', requirePerm('perm_edit_curriculum'), async (req, res) => {
  try {
    const db = getFirestore();
    await db.collection('curriculum_quiz_links').doc(req.params.id).delete();
    res.json({ message: 'Quiz link removed' });
  } catch (_) {
    res.status(500).json({ error: 'Failed to remove quiz link' });
  }
});

router.get('/quiz-links/:nodeId', async (req, res) => {
  try {
    const db   = getFirestore();
    const snap = await db.collection('curriculum_quiz_links')
      .where('node_id', '==', req.params.nodeId).get();
    res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (_) {
    res.json([]);
  }
});

// ── AR Links ────────────────────────────────────────────────────────────────────
router.post('/ar-links', requirePerm('perm_edit_curriculum'), async (req, res) => {
  try {
    const { curriculum_node_id, asset_id } = req.body;
    if (!curriculum_node_id || !asset_id) return res.status(400).json({ error: 'curriculum_node_id and asset_id required' });
    const db  = getFirestore();
    const id  = uuidv4();
    const doc = { id, curriculum_node_id, asset_id, created_by: req.user.id, created_at: new Date() };
    await db.collection('curriculum_ar_links').doc(id).set(doc);
    res.status(201).json({ message: 'AR asset linked', link: doc });
  } catch (_) {
    res.status(500).json({ error: 'Failed to link AR asset' });
  }
});

router.delete('/ar-links/:id', requirePerm('perm_edit_curriculum'), async (req, res) => {
  try {
    const db = getFirestore();
    await db.collection('curriculum_ar_links').doc(req.params.id).delete();
    res.json({ message: 'AR link removed' });
  } catch (_) {
    res.status(500).json({ error: 'Failed to remove AR link' });
  }
});

router.get('/ar-links/:nodeId', async (req, res) => {
  try {
    const db   = getFirestore();
    const snap = await db.collection('curriculum_ar_links')
      .where('curriculum_node_id', '==', req.params.nodeId).get();
    res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (_) {
    res.json([]);
  }
});

// ── Content Schedule (Time-Lock Mechanism) ────────────────────────────────────
// The PDF architecture: the Flutter app downloads the full term schedule once.
// It checks the local clock against unlocks_at timestamps — no server ping needed.
// Dashboard admins POST the schedule; the app GETs it on first launch per term.

router.post('/schedule', requirePerm('perm_edit_curriculum'), async (req, res) => {
  try {
    // Body: { term, state_code, entries: [{ topic_id, class_name, subject, unlocks_at }] }
    const { term, state_code, entries } = req.body;
    if (!term || !Array.isArray(entries)) {
      return res.status(400).json({ error: 'term and entries[] required' });
    }
    const db  = getFirestore();
    const key = `${state_code || 'ALL'}_${term}`;
    await db.collection('content_schedules').doc(key).set({
      term, state_code: state_code || 'ALL', entries,
      published_by: req.user.id, published_at: new Date(),
    }, { merge: true });
    res.json({ success: true, key, entry_count: entries.length });
  } catch (err) {
    res.status(500).json({ error: 'Schedule save failed', detail: err.message });
  }
});

// GET /schedule/:stateCode/:term — Flutter app downloads this on first launch
router.get('/schedule/:stateCode/:term', async (req, res) => {
  try {
    const db  = getFirestore();
    const key = `${req.params.stateCode}_${req.params.term}`;
    const doc = await db.collection('content_schedules').doc(key).get();
    if (!doc.exists) {
      // Try the ALL fallback
      const fallback = await db.collection('content_schedules').doc(`ALL_${req.params.term}`).get();
      if (!fallback.exists) return res.json({ entries: [], term: req.params.term });
      return res.json(fallback.data());
    }
    res.json(doc.data());
  } catch (_) {
    res.json({ entries: [], term: req.params.term });
  }
});

module.exports = router;
module.exports.readLearningRules = readLearningRules;
// Shared with routes/ar_assets.js so every student-facing lesson route
// answers from the same manifest (one rule).
module.exports.servedManifest = servedManifest;