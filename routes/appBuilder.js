'use strict';
const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { authenticate, requirePerm } = require('../middleware/auth');
const { getFirestore } = require('../lib/firebase');
const { filterByState, canAccessState, requireStateMatch } = require('../lib/stateScope');
const { pickFields } = require('../lib/writeGuard');
const { cleanBuild } = require('../lib/appBuildFields');
const log = require('../lib/logger');

// ── PUBLIC app config (no auth) — the Flutter app calls this at STARTUP, before
// login, for per-state theme + the app-version policy (force-update gate). It
// returns only cosmetic/version data, never anything sensitive. Registered here,
// ABOVE the auth middleware, so it stays open. ───────────────────────────────
const DEFAULT_APP_CONFIG = {
  app_name: 'MITRA',
  theme_color: '#6366f1',
  logo_url: null,
  version: 'v1.0.0',
  feature_flags: { ar: true, quiz: true, leaderboard: true, ads: true },
  min_supported_build: 1,
  latest_build: 1,
  update_url: 'https://play.google.com/store/apps/details?id=com.watchaugs.mitra',
};
router.get('/config/:state', async (req, res) => {
  const base = { state: req.params.state, ...DEFAULT_APP_CONFIG };
  try {
    const db   = getFirestore();
    const snap = await db.collection('app_builds')
      .where('state', '==', req.params.state).limit(25).get();
    const toMs = (v) => (v && v.toDate ? v.toDate().getTime() : new Date(v || 0).getTime());
    const live = snap.docs
      .map(d => d.data())
      .filter(b => (b.status || b.build_status) === 'live')
      .sort((a, b) => toMs(b.created_at) - toMs(a.created_at))[0];
    if (!live) return res.json(base);
    res.json({
      state:         req.params.state,
      app_name:      live.app_name      || base.app_name,
      theme_color:   live.theme_color   || base.theme_color,
      logo_url:      live.logo_url       || base.logo_url,
      version:       live.version        || base.version,
      min_supported_build: live.min_supported_build || base.min_supported_build,
      latest_build:        live.latest_build        || base.latest_build,
      // Older records may hold any link; only a Play Store link is sent (SEC-018).
      update_url:          (cleanBuild({ update_url: live.update_url }).fields || {}).update_url || base.update_url,
      feature_flags: { ...base.feature_flags, ...(live.feature_flags || {}) },
    });
  } catch (err) {
    log.error({ err: err.message }, 'Failed to load per-state app config — serving defaults');
    res.json(base);
  }
});

// Everything below this line requires authentication.
router.use(authenticate);

async function getBuilds(req) {
  try {
    const db   = getFirestore();
    const snap = await db.collection('app_builds').orderBy('created_at', 'desc').limit(100).get();
    const rows = snap.docs.map(d => ({ ...d.data(), id: d.id })); // stored "id" can't replace the real one
    return req ? filterByState(req, rows) : rows;   // per-state gate-keeping
  } catch (err) {
    log.error({ err: err.message }, 'Failed to load app builds');
    return [];
  }
}

router.get('/state-config', async (req, res) => {
  const { State } = require('../lib/indiaGeo'); // F11: LGD-based, replaces GPL package
  const states    = State.getStatesOfCountry('IN');
  const builds    = await getBuilds(req);
  res.json({
    apps:           builds,
    states:         states.map(s => ({ code: s.isoCode, name: s.name })),
    default_config: { theme_color: '#6366f1', version: 'v1.0.0', status: 'building' },
  });
});

router.get('/settings', async (req, res) => {
  const builds = await getBuilds(req);
  res.json({ apps: builds, total: builds.length });
});
router.put('/settings', requirePerm('perm_publish_apps'), async (req, res) => res.json({ success: true, ...req.body }));

router.get('/builds', async (req, res) => {
  const builds = await getBuilds(req);
  res.json({ data: builds, total: builds.length });
});
router.post('/builds', requirePerm('perm_publish_apps'), requireStateMatch('state'), async (req, res) => {
  try {
    // Only known fields; a new build is always a draft until "Publish" (SEC-018).
    const { fields, error } = cleanBuild(req.body);
    if (error) return res.status(400).json({ error });
    const db  = getFirestore();
    const id  = uuidv4();
    const doc = { ...fields, id, status: 'building', build_status: 'building', created_by: req.user.id, created_at: new Date() };
    await db.collection('app_builds').doc(id).set(doc);
    res.status(201).json({ id, ...doc });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create build' });
  }
});
router.get('/builds/:id', async (req, res) => {
  try {
    const db  = getFirestore();
    const doc = await db.collection('app_builds').doc(req.params.id).get();
    if (doc.exists && canAccessState(req, doc.data().state)) return res.json({ ...doc.data(), id: doc.id });
    return res.status(404).json({ error: 'Build not found' });
  } catch (err) {
    log.error({ err: err.message }, 'Failed to load build');
    return res.status(500).json({ error: 'Failed to load build' });
  }
});
router.post('/builds/:id/publish', requirePerm('perm_publish_apps'), async (req, res) => {
  try {
    const db  = getFirestore();
    const ref = db.collection('app_builds').doc(req.params.id);
    const doc = await ref.get();
    if (!doc.exists) return res.status(404).json({ error: 'Build not found' });
    if (!canAccessState(req, doc.data().state)) {
      return res.status(403).json({ error: 'Your account cannot publish this state\'s app.' });
    }
    await ref.update({ status: 'live', build_status: 'live', published_at: new Date() });
    res.json({ success: true, message: 'Build published (OTA update pushed)', id: req.params.id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to publish build' });
  }
});

// ── POST /builds/:id/rollback ─── revert to the previous live build ──────────
router.post('/builds/:id/rollback', requirePerm('perm_publish_apps'), async (req, res) => {
  try {
    const db  = getFirestore();
    const ref = db.collection('app_builds').doc(req.params.id);
    const cur = await ref.get();
    if (!cur.exists) return res.status(404).json({ error: 'Build not found' });
    const curData = cur.data();
    if (!canAccessState(req, curData.state)) {
      return res.status(403).json({ error: 'Your account cannot roll back this state\'s app.' });
    }
    const snap = await db.collection('app_builds')
      .where('state', '==', curData.state || null)
      .orderBy('created_at', 'desc').limit(20).get();
    const prev = snap.docs
      .map(d => ({ ...d.data(), id: d.id })) // a stored "id" can't replace the real one
      .find(b => b.id !== req.params.id && (b.app_name === curData.app_name || !curData.app_name));
    if (!prev) return res.status(400).json({ error: 'No previous build to roll back to.' });
    await ref.update({ status: 'rolled_back', build_status: 'rolled_back', rolled_back_at: new Date() });
    await db.collection('app_builds').doc(prev.id).update({ status: 'live', build_status: 'live', published_at: new Date() });
    res.json({ success: true, message: `Rolled back to ${prev.version || prev.id}`, active: prev.id });
  } catch (err) {
    log.error({ err: err.message }, 'rollback error');
    res.status(500).json({ error: 'Failed to roll back' });
  }
});
router.get('/skins', async (req, res) => res.json([
  { id: 'default', name: 'MITRA Default', primary: '#6366F1' },
  { id: 'saffron', name: 'MITRA Saffron', primary: '#F59E0B' },
  { id: 'forest',  name: 'MITRA Forest',  primary: '#10B981' },
]));
router.get('/ota-updates', async (req, res) => {
  try {
    const db   = getFirestore();
    const snap = await db.collection('ota_updates').orderBy('created_at', 'desc').limit(20).get();
    res.json({ data: snap.docs.map(d => ({ ...d.data(), id: d.id })), total: snap.size });
  } catch (_) {
    res.json({ data: [], total: 0 });
  }
});
router.post('/ota-updates', requirePerm('perm_publish_apps'), requireStateMatch('state'), async (req, res) => {
  try {
    const db  = getFirestore();
    const id  = uuidv4();
    const fields = pickFields(req.body, ['state', 'build_id', 'version', 'platform', 'notes']);
    const doc = { ...fields, status: 'queued', created_by: req.user.id, created_at: new Date() };
    await db.collection('ota_updates').doc(id).set(doc);
    res.status(201).json({ id, ...doc });
  } catch (err) {
    res.status(500).json({ error: 'Failed to queue OTA update' });
  }
});
router.get('/state-apps', async (req, res) => {
  const builds = await getBuilds(req);
  res.json({ data: builds, total: builds.length });
});

module.exports = router;