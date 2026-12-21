'use strict';
const router = require('express').Router();
const { authenticate, requirePerm } = require('../middleware/auth');
const { getFirestore } = require('../lib/firebase');
const { rowsToXlsx, rowsToCsv } = require('../lib/sheetExport');
const log = require('../lib/logger');
const { sameState, isNational: isNationalState, toName } = require('../lib/states');
const { scopeState, canAccessState, filterByState } = require('../lib/stateScope');
const { canGrantRole } = require('../middleware/auth');
const { pickFields } = require('../lib/writeGuard');
const { CONSENT_STATUSES, consentStatus } = require('../lib/consentStatus');

// D3: consent numbers from count() queries (about 1 read per 1,000 records)
// instead of reading every consent record on each page visit. Uses the
// `status` field (lib/consentStatus.js); records written before this change
// get it from scripts/backfill_consent_status.js (run once after deploy).
async function consentCounts(db) {
  const col = db.collection('consent_records');
  const n = async (q) => (await q.count().get()).data().count;
  const [total, granted, withdrawn, pending, purged, parental, verified_parental] = await Promise.all([
    n(col),
    ...CONSENT_STATUSES.map((s) => n(col.where('status', '==', s))),
    // Erasure rewrites the record without these flags, so no purged filter is needed.
    n(col.where('parental_consent', '==', true)),
    n(col.where('verified_parental', '==', true)),
  ]);
  return { total, granted, withdrawn, pending, purged, parental, verified_parental };
}
// Student data requests must be actioned within this many days (privacy policy).
const REQUEST_DUE_DAYS = 30;          // access / correction requests (Doc A09)
const ERASURE_DUE_DAYS = 7;           // deletion requests — same figure as the consent notice (F4)
const dueDaysFor = (r) => (r && r.type === 'deletion' ? ERASURE_DUE_DAYS : REQUEST_DUE_DAYS);

// National-only compliance actions (global settings, all-India exports).
const NATIONAL_ONLY = (req, res) => {
  if (scopeState(req) === null) return false;
  res.status(403).json({ error: 'Only national staff can do this.' });
  return true;
};

// The score shown on the Compliance page now comes from the LIVE engine
// (lib/complianceEngine.js). The old list below had 8 of 10 checks hard-coded
// to "pass", and an error fallback that showed 80%.
// (evaluateCompliance is required further down, next to GET /status.)
async function liveScore() {
  const r = await evaluateCompliance();
  return {
    score: r.score, passed: r.passed, total: r.total, critical_ok: r.critical_ok,
    checks: r.checks.map(c => ({ key: c.key, label: c.title, severity: c.severity, pass: !!c.status, description: c.description })),
    audited_at: r.audited_at,
  };
}
router.use(authenticate);

// ── Compliance score calculation ───────────────────────────────────────────

router.get('/score', requirePerm('perm_view_legal'), async (req, res) => {
  try {
    res.json(await liveScore());
  } catch (err) {
    log.error({ err: err.message }, 'compliance score failed');
    res.status(500).json({ error: 'Could not evaluate compliance right now' });
  }
});

router.post('/run-audit', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const db     = getFirestore();
    const result = await liveScore();
    await db.collection('compliance_settings').doc('_audit_score').set(result);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ error: 'Audit failed' });
  }
});

// Every write to Firestore collections that matters for DPDP compliance
// also appends a lightweight entry to audit_log. These endpoints surface that.
router.get('/audit-log', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const db   = getFirestore();
    const snap = await db.collection('audit_log')
      .orderBy('created_at', 'desc').limit(200).get();
    const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    res.json({ data, total: data.length });
  } catch (_) {
    res.json({ data: [], total: 0 });
  }
});
// POST /audit-retention-sweep — remove audit entries older than the retention
// period (AUDIT_RETENTION_DAYS, default 400, never below CERT-In's 180).
// Pressed by hand from the Audit Log card; no scheduler needed.
router.post('/audit-retention-sweep', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const db = getFirestore();
    const result = await require('../lib/auditRetention').purgeOldAuditLogs(db);
    await db.collection('audit_log').add({
      action: 'audit_retention_sweep', actor: req.user.id,
      detail: { purged: result.purged, cutoff: result.cutoff }, created_at: new Date(),
    });
    res.json({ success: true, ...result });
  } catch (err) {
    log.error({ err: err.message }, 'Audit retention sweep failed');
    res.status(500).json({ error: 'Audit clean-up failed' });
  }
});

router.get('/audit-logs', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    // Latest 500 entries, filtered and paged in memory (no extra indexes needed).
    const db   = getFirestore();
    const snap = await db.collection('audit_log').orderBy('created_at', 'desc').limit(500).get();
    const ms = (v) => (v && typeof v.toDate === 'function') ? v.toDate().getTime() : (v ? new Date(v).getTime() : 0);
    const { user_id, action, date_from, date_to } = req.query;
    const from = date_from ? new Date(date_from).getTime() : 0;
    const to   = date_to ? new Date(date_to).getTime() + 86400000 : Infinity;
    let rows = snap.docs.map(d => { const x = d.data(); return {
      id: d.id, user_id: x.actor || x.user_id || null, email: x.email || null,
      action: x.action || '—', resource_type: x.resource_type || (x.detail && Object.keys(x.detail)[0]) || null,
      ip_address: x.ip || x.ip_address || null, details: x.detail || x.details || null,
      created_at: ms(x.created_at) ? new Date(ms(x.created_at)).toISOString() : null,
    }; });
    if (user_id) rows = rows.filter(r => String(r.user_id || '').includes(user_id));
    if (action)  rows = rows.filter(r => String(r.action).toLowerCase().includes(String(action).toLowerCase()));
    rows = rows.filter(r => { const t = ms(r.created_at); return t >= from && t < to; });
    const limit = Math.min(100, parseInt(req.query.limit, 10) || 50);
    const page  = Math.max(1, parseInt(req.query.page, 10) || 1);
    res.json({ data: rows.slice((page - 1) * limit, page * limit), total: rows.length, page });
  } catch (_) {
    res.json({ data: [], total: 0, page: 1 });
  }
});
router.get('/officers', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const db   = getFirestore();
    const snap = await db.collection('compliance_settings').get();
    const map  = {};
    snap.docs.forEach(d => { map[d.id] = d.data().value; });
    res.json({ dpo: map['dpo_info'] || null, grievance_officer: map['grievance_officer'] || null });
  } catch (_) {
    res.json({ dpo: null, grievance_officer: null });
  }
});

router.post('/officers', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const { grievance_officer, dpo } = req.body;
    if (!grievance_officer && !dpo) return res.status(400).json({ error: 'At least one officer required' });
    const db    = getFirestore();
    const batch = db.batch();
    if (dpo) {
      batch.set(db.collection('compliance_settings').doc('dpo_info'),
        { value: dpo, updated_by: req.user.id, updated_at: new Date() }, { merge: true });
    }
    if (grievance_officer) {
      batch.set(db.collection('compliance_settings').doc('grievance_officer'),
        { value: grievance_officer, updated_by: req.user.id, updated_at: new Date() }, { merge: true });
    }
    // Write audit entry
    batch.set(db.collection('audit_log').doc(), {
      action: 'officers_updated', actor: req.user.id,
      detail: { dpo: !!dpo, grievance_officer: !!grievance_officer },
      created_at: new Date(),
    });
    await batch.commit();
    // Invalidate cached audit score so it recalculates with new officer data
    await db.collection('compliance_settings').doc('_audit_score').delete().catch(() => {});
    res.json({ success: true, dpo, grievance_officer });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save officers', detail: err.message });
  }
});
router.get('/dpdpa-report', requirePerm('perm_view_legal'), async (req, res) => {
  try {
    const db = getFirestore();
    const [scoreDoc, cc, purgeSnap] = await Promise.all([
      db.collection('compliance_settings').doc('_audit_score').get(),
      consentCounts(db),
      db.collection('purge_log').limit(100).get(),
    ]);
    const score = scoreDoc.exists ? scoreDoc.data() : { score: 0, checks: [] };
    res.json({
      generated_at:    new Date().toISOString(),
      compliance_score: score.score,
      checks:          score.checks || [],
      consent_summary: {
        total:    cc.total,
        granted:  cc.granted,
        revoked:  cc.total - cc.granted,
      },
      purge_events: purgeSnap.docs.map(d => ({ id: d.id, ...d.data() })),
    });
  } catch (_) {
    res.json({ report: [], generated_at: new Date().toISOString() });
  }
});
// ── Full erasure of one student's personal data (DPDPA right to erasure) ─────
// Deletes everything the app and the dashboard hold about the student:
//   quiz_attempts, legacy telemetry_sessions, telemetry_sync/{uid} (all the
//   app's telemetry batches), app_feedback (their feedback / ratings),
//   student_progress (the progress backup), students, app_users,
//   ad_consent_log, and the Firebase sign-in account (phone number). Kept, as
//   proof of erasure: the
//   anonymised consent record, the purge_log entry and the data request (with
//   the name removed). Ad impressions and ad engagement hold no student id,
//   so they stay.
// Telemetry copied to BigQuery by the analytics "Sync" is erased too
// (DELETE … WHERE student_id). If Sync never ran there is nothing to delete
// and nothing is created. The Sync's staging files in the telemetry bucket
// are deleted by the exporter right after each load, so no copy stays there.
async function deleteWhere(db, collection, uid) {
  let n = 0;
  for (;;) {
    const s = await db.collection(collection).where('student_id', '==', uid).limit(400).get();
    if (s.empty) break;
    const b = db.batch();
    s.docs.forEach(d => b.delete(d.ref));
    await b.commit();
    n += s.size;
    if (s.size < 400) break;
  }
  return n;
}

async function eraseStudent(db, uid) {
  const out = { quiz_attempts: 0, telemetry_sessions: 0, feedback: 0 };
  out.quiz_attempts = await deleteWhere(db, 'quiz_attempts', uid);
  out.telemetry_sessions = await deleteWhere(db, 'telemetry_sessions', uid);
  out.feedback = await deleteWhere(db, 'app_feedback', uid);
  await db.recursiveDelete(db.collection('telemetry_sync').doc(uid)); // + sub-collections
  for (const c of ['student_progress', 'students', 'app_users', 'ad_consent_log']) {
    await db.collection(c).doc(uid).delete().catch(() => {});
  }
  const dr = await db.collection('data_requests').where('student_id', '==', uid).get();
  for (const d of dr.docs) await d.ref.set({ student_name: null, class: null }, { merge: true });
  try {
    const { runDml, FQ_TABLE } = require('../lib/bq');
    out.bigquery_rows = await runDml(`DELETE FROM ${FQ_TABLE} WHERE student_id = @uid`, { uid });
  } catch (e) {
    out.bigquery = 'failed';
    log.error({ err: e.message, student_id: uid }, 'BigQuery erasure failed — rerun the purge');
  }
  try {
    await require('../lib/firebase').getAuth().deleteUser(uid);
    out.sign_in = 'deleted';
  } catch (e) {
    out.sign_in = (e && e.code === 'auth/user-not-found') ? 'none' : 'failed';
  }
  return out;
}

router.post('/purge-user', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const student_id = String(req.body?.student_id || req.body?.user_id || '').trim();
    const reason = req.body?.reason || 'Manual purge request';
    if (!student_id) return res.status(400).json({ error: 'student_id required' });
    const db    = getFirestore();
    // A state officer erases only their own state's students, and only
    // national staff may skip the 48-hour notice (override).
    if (scopeState(req) !== null) {
      if (req.body?.override === true) return res.status(403).json({ error: 'Only national staff can skip the 48-hour notice.' });
      const stu = await db.collection('app_users').doc(student_id).get();
      if (!stu.exists || !canAccessState(req, (stu.data() || {}).assigned_state)) {
        return res.status(404).json({ error: 'Student not found' });
      }
    }

    // DPDPA Rule 8 — 48-hour pre-erasure notice. If this student filed a
    // self-service deletion request, it may only be actioned once 48 hours have
    // passed since they filed it (giving them a window to cancel). An admin can
    // bypass in a genuine emergency by sending { override: true }.
    if (req.body?.override !== true) {
      try {
        const reqDoc = await db.collection('data_requests').doc(`${student_id}_deletion`).get();
        if (reqDoc.exists) {
          const r = reqDoc.data() || {};
          const filed = r.requested_at && typeof r.requested_at.toDate === 'function'
            ? r.requested_at.toDate().getTime()
            : (r.requested_at ? new Date(r.requested_at).getTime() : 0);
          const dueAt = filed + 48 * 60 * 60 * 1000;
          if (filed && Date.now() < dueAt) {
            return res.status(425).json({
              error: 'Within the 48-hour pre-erasure notice period',
              requested_at: new Date(filed).toISOString(),
              can_purge_after: new Date(dueAt).toISOString(),
            });
          }
        }
      } catch (_) { /* no request doc → treat as a direct admin purge */ }
    }

    // Erase the student's data first; the proof-of-erasure records follow.
    const erased = await eraseStudent(db, student_id);
    const batch = db.batch();

    // Anonymise consent record — do not delete (audit trail required by DPDPA)
    const consentRef = db.collection('consent_records').doc(student_id);
    batch.set(consentRef, {
      student_id: `PURGED_${Date.now()}`,
      granted: false,
      purged: true,
      status: 'purged',
      purged_at: new Date(),
      purged_by: req.user.id,
    }, { merge: false });

    const recordsDeleted = erased.quiz_attempts + erased.telemetry_sessions + erased.feedback;

    // Write purge audit entry
    batch.set(db.collection('purge_log').doc(), {
      student_id, reason,
      purged_by: req.user.id,
      records_deleted: recordsDeleted,
      erased,
      purged_at: new Date(),
    });
    batch.set(db.collection('audit_log').doc(), {
      action: 'user_purged', actor: req.user.id,
      detail: { student_id, reason, erased }, created_at: new Date(),
    });

    await batch.commit();
    res.json({
      success: true,
      message: `User data purged per DPDPA Article 13`,
      records_deleted: recordsDeleted,
      erased,
    });
  } catch (err) {
    log.error({ err: err.message, student_id: req.body?.student_id }, 'Purge failed');
    res.status(500).json({ error: 'Purge failed' });
  }
});
// ── Progress backup (student_progress/{uid}) ─────────────────────────────────
// The app uploads a student's progress copy when it changed, at most once per
// "Progress backup every (days)" (Curriculum → learning settings), and at
// sign-out / "Save my progress now". These show when a student's copy was last
// saved, and rebuild a lost copy from server records (lib/progress_rebuild.js).
const { buildRebuild, mergeRebuild, summarizeProgress } = require('../lib/progress_rebuild');

// The student, if this officer may see them (state officers: own state only).
async function studentInScope(db, req, uid) {
  const stu = await db.collection('app_users').doc(uid).get();
  if (!stu.exists) return null;
  if (scopeState(req) !== null && !canAccessState(req, (stu.data() || {}).assigned_state)) return null;
  return stu;
}

// GET /progress-backups/summary — how many students have a copy, how fresh.
// Count queries only (no documents read). National staff.
router.get('/progress-backups/summary', requirePerm('perm_manage_compliance'), async (req, res) => {
  if (NATIONAL_ONLY(req, res)) return;
  try {
    const col = getFirestore().collection('student_progress');
    const n = async (q) => (await q.count().get()).data().count;
    const ago = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const [total, d1, d7, d30] = await Promise.all([
      n(col), n(col.where('updatedAt', '>=', ago(1))),
      n(col.where('updatedAt', '>=', ago(7))), n(col.where('updatedAt', '>=', ago(30))),
    ]);
    res.json({ total, last_1d: d1, last_7d: d7, last_30d: d30, older_than_30d: Math.max(0, total - d30) });
  } catch (err) {
    log.error({ err: err.message }, 'Progress backup summary failed');
    res.status(500).json({ error: 'Could not load the backup summary' });
  }
});

// GET /progress-backup/:uid — one student's copy: when saved, what it holds
// (counts only), and how many quiz attempts the server has for them.
router.get('/progress-backup/:uid', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const uid = String(req.params.uid || '').trim();
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) return res.status(400).json({ error: 'Invalid student id' });
    const db = getFirestore();
    if (!(await studentInScope(db, req, uid))) return res.status(404).json({ error: 'Student not found' });
    const [doc, attempts] = await Promise.all([
      db.collection('student_progress').doc(uid).get(),
      db.collection('quiz_attempts').where('student_id', '==', uid).count().get(),
    ]);
    res.json({
      student_id: uid,
      backup: summarizeProgress(doc.exists ? doc.data() : null),
      server_quiz_attempts: attempts.data().count,
    });
  } catch (err) {
    log.error({ err: err.message }, 'Progress backup lookup failed');
    res.status(500).json({ error: 'Could not load the backup' });
  }
});

// POST /progress-backup/:uid/rebuild — rebuild what the server can prove
// (best quiz % per quiz; lessons and quizzes opened) into the copy's
// `rebuild` field. The app merges it max-wins at the student's next sign-in
// (or reinstall), so it only ever raises progress. Logged.
router.post('/progress-backup/:uid/rebuild', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const uid = String(req.params.uid || '').trim();
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) return res.status(400).json({ error: 'Invalid student id' });
    const db = getFirestore();
    if (!(await studentInScope(db, req, uid))) return res.status(404).json({ error: 'Student not found' });

    const attemptsSnap = await db.collection('quiz_attempts').where('student_id', '==', uid).limit(5000).get();
    const arEvents = [];
    try {
      const batches = await db.collection('telemetry_sync').doc(uid).collection('ar_views').limit(2000).get();
      for (const b of batches.docs) {
        const ev = (b.data() || {}).batched_events;
        if (Array.isArray(ev)) arEvents.push(...ev);
      }
    } catch (_) { /* no AR telemetry */ }

    const built = buildRebuild(attemptsSnap.docs.map((d) => d.data()), arEvents);
    if (!built.counts.quizzes && !built.counts.opened) {
      return res.json({ success: true, rebuilt: false, counts: built.counts,
        message: 'The server has no quiz attempts or AR lessons for this student yet.' });
    }
    const ref = db.collection('student_progress').doc(uid);
    const prev = await ref.get();
    const merged = mergeRebuild(prev.exists ? (prev.data() || {}).rebuild : null, built);
    // set() without merge on the `rebuild` field only: the rest of the copy
    // (the phone's own upload) is untouched.
    await ref.set({ rebuild: { ...merged, counts: built.counts, at: new Date(), by: req.user.id } }, { mergeFields: ['rebuild'] });
    await db.collection('audit_log').add({
      action: 'progress_rebuilt', actor: req.user.id,
      detail: { student_id: uid, counts: built.counts }, created_at: new Date(),
    });
    res.json({ success: true, rebuilt: true, counts: built.counts });
  } catch (err) {
    log.error({ err: err.message }, 'Progress rebuild failed');
    res.status(500).json({ error: 'Could not rebuild the progress' });
  }
});

router.post('/run-auto-purge', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const db = getFirestore();
    const dryRun = req.body?.dry_run === true;
    // SAFETY: a student counts as inactive only when we can PROVE it — their last
    // app activity (app_users last_active_at / last_login) and their consent
    // record are all older than 12 months. Students with no dates are never purged.
    //
    // DPDP Rules 2025, Rule 8(2): the student is told at least 48 hours before
    // erasure. So this runs in two steps:
    //   1. an inactive student without a notice gets one (push to their own
    //      channel "student_<uid>", plus erasure_notice_at on the consent record);
    //   2. only a student noticed 48+ hours ago and STILL inactive is erased.
    // Any activity after the notice (the app renews its session) clears it.
    const NOTICE_MS = 48 * 60 * 60 * 1000;
    const cutoff = Date.now() - 365 * 24 * 60 * 60 * 1000;
    const ms = (v) => (v && typeof v.toDate === 'function') ? v.toDate().getTime() : (v ? new Date(v).getTime() : 0);
    // Not-yet-erased records only (D3: `status`, see lib/consentStatus.js).
    const consentSnap = await db.collection('consent_records').where('status', 'in', ['granted', 'withdrawn', 'pending']).get();
    const candidates = consentSnap.docs.filter(d => !d.data().purged);
    const toPurge = [];   // noticed 48+ h ago and still inactive
    const toNotice = [];  // inactive, not yet told
    const waiting = [];   // told, 48 h not yet passed
    const backActive = []; // told, but active again: clear the notice
    for (let i = 0; i < candidates.length; i += 100) {
      const chunk = candidates.slice(i, i + 100);
      const users = await db.getAll(...chunk.map(d => db.collection('app_users').doc(d.id)));
      chunk.forEach((d, k) => {
        const c = d.data();
        const u = users[k].exists ? users[k].data() : null;
        const lastSeen = Math.max(ms(u && (u.last_login || u.last_login_at)), ms(u && u.last_active_at), ms(c.granted_at), ms(c.revoked_at));
        const inactive = lastSeen > 0 && lastSeen < cutoff;
        const noticed = ms(c.erasure_notice_at);
        if (!inactive) { if (noticed) backActive.push(d); return; }
        if (!noticed) toNotice.push(d);
        else if (Date.now() - noticed >= NOTICE_MS && lastSeen < noticed) toPurge.push(d);
        else waiting.push(d);
      });
    }
    if (dryRun) {
      return res.json({ success: true, dry_run: true, would_notify: toNotice.length, would_purge: toPurge.length,
        waiting: waiting.length, checked: candidates.length });
    }

    // Step 1: notices. The push is best effort (an unused phone may never get
    // it); the record is what proves the notice was given.
    let notified = 0;
    let messaging = null;
    try { messaging = require('firebase-admin/messaging').getMessaging(); } catch (_) { /* no push in this environment */ }
    for (const doc of toNotice) {
      await doc.ref.set({ erasure_notice_at: new Date(), erasure_due_at: new Date(Date.now() + NOTICE_MS) }, { merge: true });
      if (messaging && /^[A-Za-z0-9_-]{1,128}$/.test(doc.id)) {
        await messaging.send({
          topic: `student_${doc.id}`,
          notification: {
            title: 'Your MITRA account will be deleted',
            body: 'You have not used MITRA for 12 months. Open the app within 48 hours to keep your learning record.',
          },
          data: { type: 'erasure_notice' },
          android: { priority: 'high' },
        }).catch((e) => log.warn({ err: e.message }, 'Erasure notice push failed'));
      }
      notified++;
    }
    for (const doc of backActive) {
      await doc.ref.set({ erasure_notice_at: null, erasure_due_at: null }, { merge: true });
    }
    let purged = 0;
    for (const doc of toPurge) {
      // consent_records are keyed by the student's uid → erase their data too
      // (this used to anonymise only the consent record).
      try { await eraseStudent(db, doc.id); } catch (e) {
        log.error({ err: e.message, student_id: doc.id }, 'Auto-purge erase failed');
        continue; // keep the consent record so the next run retries
      }
      await doc.ref.set({
        student_id: `AUTOPURGED_${Date.now()}_${purged}`,
        granted: false, purged: true, status: 'purged',
        purged_at: new Date(), purged_by: 'auto_purge_manual_run',
      }, { merge: false });
      purged++;
    }

    // Record run
    await db.collection('compliance_settings').doc('_auto_purge_status').set({
      last_run: new Date(), purged_count: purged,
    }, { merge: true });
    await db.collection('audit_log').add({
      action: 'auto_purge_run', actor: req.user.id,
      detail: { purged, notified, waiting: waiting.length, cleared: backActive.length }, created_at: new Date(),
    });

    res.json({ success: true, purged, purged_count: purged, notified, waiting: waiting.length,
      message: `Purge completed. ${purged} inactive account(s) anonymised after the 48-hour notice; ${notified} notified now; ${waiting.length} within their 48 hours.` });
  } catch (err) {
    res.status(500).json({ error: 'Auto-purge failed', detail: err.message });
  }
});
router.get('/retention-policy', requirePerm('perm_view_legal'), async (req, res) => {
  try {
    const db  = getFirestore();
    const doc = await db.collection('compliance_settings').doc('retention_policy').get();
    res.json(doc.exists ? doc.data() : {
      policy: 'Data retained for 2 years per DPDPA guidelines',
      retention_days: 730,
      last_updated: new Date().toISOString(),
    });
  } catch (_) {
    res.json({ policy: 'Data retained for 2 years per DPDPA guidelines', retention_days: 730 });
  }
});

router.get('/reports/summary', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const db   = getFirestore();
    const cc = await consentCounts(db);
    const consented = cc.granted;
    const purged    = cc.purged;
    const pending   = cc.withdrawn + cc.pending; // not granted, not erased (as before)

    const scoreDoc  = await db.collection('compliance_settings').doc('_audit_score').get();
    const last_audit = scoreDoc.exists ? scoreDoc.data().audited_at : null;

    // Cheap count() aggregations (about 1 read per 1,000 documents)
    let audit_events_recent = null, mfa_enabled_users = null;
    try { audit_events_recent = (await db.collection('audit_log').count().get()).data().count; } catch (_) {}
    try {
      // With "all accounts" on, everyone except the exempted gets a code.
      const users = db.collection('dashboard_users');
      const g = await db.collection('compliance_settings').doc('_global_settings').get();
      if (g.exists && g.data().mfa_required === true) {
        const all = (await users.count().get()).data().count;
        const ex = (await users.where('mfa_exempt', '==', true).count().get()).data().count;
        mfa_enabled_users = all - ex;
      } else {
        mfa_enabled_users = (await users.where('mfa_required', '==', true).count().get()).data().count;
      }
    } catch (_) {}
    res.json({
      total_users: cc.total,
      consented,
      pending,
      purged,
      audit_events_recent,
      mfa_enabled_users,
      last_audit: last_audit || null,
    });
  } catch (_) {
    res.json({ total_users: 0, consented: 0, pending: 0, purged: 0, last_audit: new Date().toISOString() });
  }
});
router.get('/auto-purge-status', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const db  = getFirestore();
    const doc = await db.collection('compliance_settings').doc('_auto_purge_status').get();
    if (doc.exists) {
      const d = doc.data();
      res.json({
        enabled:      d.enabled || false,
        auto_purge_enabled: d.enabled || false,
        last_run:     d.last_run ? d.last_run.toDate().toISOString() : null,
        next_run:     null,
        purged_count: d.purged_count || 0,
      });
    } else {
      res.json({ enabled: false, last_run: null, next_run: null, purged_count: 0 });
    }
  } catch (_) {
    res.json({ enabled: false, last_run: null, next_run: null, purged_count: 0 });
  }
});
router.post('/auto-purge-toggle', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const { enabled } = req.body;
    const db = getFirestore();
    await db.collection('compliance_settings').doc('_auto_purge_status')
      .set({ enabled: !!enabled, toggled_by: req.user.id, toggled_at: new Date() }, { merge: true });
    // The live compliance engine reads _global_settings.auto_purge — keep it in sync.
    await db.collection('compliance_settings').doc('_global_settings').set({ auto_purge: !!enabled }, { merge: true });
    await db.collection('audit_log').add({
      action: enabled ? 'auto_purge_enabled' : 'auto_purge_disabled',
      actor: req.user.id, created_at: new Date(),
    });
    res.json({ success: true, enabled: !!enabled });
  } catch (err) {
    res.status(500).json({ error: 'Toggle failed' });
  }
});
// Turn the email sign-in code on/off for one dashboard account (by id or email).
router.post('/enforce-mfa', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const { user_id, enforce = true } = req.body || {};
    const key = String(user_id || '').trim();
    if (!key) return res.status(400).json({ error: 'user_id (or email) required' });
    const db = getFirestore();
    let ref = db.collection('dashboard_users').doc(key);
    let doc = key.includes('@') ? null : await ref.get();
    if (!doc || !doc.exists) {
      const snap = await db.collection('dashboard_users').where('email', '==', key.toLowerCase()).limit(1).get();
      if (snap.empty) return res.status(404).json({ error: 'No dashboard user with that id or email' });
      doc = snap.docs[0]; ref = doc.ref;
    }
    // Only someone who outranks the account (and covers its state) may change
    // its sign-in code rule — a compliance officer can't drop a master admin's.
    // A master admin may also set it for ANOTHER master admin (never their own).
    const target = doc.data() || {};
    const peerMaster = req.user.role === 'master_admin' && target.role === 'master_admin';
    if (doc.id === req.user.id || !(peerMaster || canGrantRole(req.user.role, target.role)) || !canAccessState(req, target.assigned_state)) {
      return res.status(403).json({ error: 'You cannot change sign-in security for this account.' });
    }
    // Require → always asked for a code. Exempt → never asked, even when the
    // "all accounts" switch is on. Audited either way.
    await ref.update({ mfa_required: !!enforce, mfa_exempt: !enforce, updated_at: new Date() });
    await db.collection('audit_log').add({
      action: enforce ? 'mfa_enforced' : 'mfa_exempted', actor: req.user.id,
      detail: { user_id: doc.id }, created_at: new Date(),
    });
    res.json({ success: true, message: `${enforce ? 'Sign-in code required' : 'Exempt from sign-in code'} for ${doc.data().email}` });
  } catch (err) {
    res.status(500).json({ error: 'Could not update MFA', detail: err.message });
  }
});
// Accounts exempted from the sign-in code (only those in the viewer's scope).
router.get('/mfa-exemptions', requirePerm('perm_view_legal'), async (req, res) => {
  try {
    const snap = await getFirestore().collection('dashboard_users')
      .where('mfa_exempt', '==', true).limit(200).get();
    const rows = snap.docs.map(d => {
      const u = d.data() || {};
      return { id: d.id, email: u.email || '', role: u.role || '', assigned_state: u.assigned_state || '' };
    }).filter(u => canAccessState(req, u.assigned_state));
    res.json({ data: rows });
  } catch (err) {
    res.status(500).json({ error: 'Could not load exemptions', detail: err.message });
  }
});

// Consent PII (guardian name etc.) is encrypted at rest once
// FIELD_ENCRYPTION_KEY is set; the family's data copy must be readable.
function readableConsent(rec) {
  try {
    const { decryptFields } = require('../lib/fieldCrypto');
    return decryptFields(rec, ['guardian_name', 'guardian_email', 'guardian_phone', 'student_name']);
  } catch (_) { return rec; } // no key / old plaintext record
}

router.get('/data-export/:userId', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const db  = getFirestore();
    const uid = req.params.userId;

    // State-scope: a non-national officer may only export a student in THEIR state.
    // National staff may export anyone; a state officer only their state's students.
    const actorState = scopeState(req) || '';
    const isNational = !actorState;
    if (!isNational) {
      const studentDoc = await db.collection('app_users').doc(uid).get();
      const studentState = studentDoc.exists ? (studentDoc.data().assigned_state || '') : '';
      if (!sameState(studentState, actorState)) {
        return res.status(403).json({ error: 'You may only export students in your own state.' });
      }
    }

    const [consentDoc, sessSnap, quizSnap, userDoc, studentDoc, progressDoc] = await Promise.all([
      db.collection('consent_records').doc(uid).get(),
      db.collection('telemetry_sessions').where('student_id', '==', uid).limit(500).get(),
      db.collection('quiz_attempts').where('student_id', '==', uid).limit(500).get(),
      db.collection('app_users').doc(uid).get(),
      db.collection('students').doc(uid).get(),
      db.collection('student_progress').doc(uid).get(),
    ]);
    // The app's telemetry lives in telemetry_sync/{uid}/{collection}/* batches.
    const telemetry = {};
    try {
      for (const c of await db.collection('telemetry_sync').doc(uid).listCollections()) {
        const s = await c.limit(500).get();
        telemetry[c.id] = s.docs.map(d => d.data());
      }
    } catch (_) { /* none */ }
    res.json({
      user_id: uid,
      exported_at: new Date().toISOString(),
      data: {
        profile:          userDoc.exists ? userDoc.data() : null,
        student:          studentDoc.exists ? studentDoc.data() : null,
        progress:         progressDoc.exists ? progressDoc.data() : null,
        consent:          consentDoc.exists ? readableConsent(consentDoc.data()) : null,
        telemetry_count:  sessSnap.size,
        quiz_count:       quizSnap.size,
        sessions:         sessSnap.docs.map(d => d.data()),
        quiz_attempts:    quizSnap.docs.map(d => d.data()),
        telemetry,
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Export failed', detail: err.message });
  }
});

router.post('/incident-report', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const db  = getFirestore();
    const id  = require('uuid').v4();
    // Only the report's own fields; who/when/status are set here (SEC-018).
    const report = {};
    for (const k of ['type', 'severity', 'description', 'systems_affected', 'affected_users']) {
      if (req.body && req.body[k] !== undefined && req.body[k] !== null) report[k] = String(req.body[k]).slice(0, 4000);
    }
    const seen = req.body && req.body.detected_at ? new Date(req.body.detected_at) : null;
    if (seen && !isNaN(seen)) report.detected_at = seen;
    await db.collection('incident_reports').doc(id).set({
      id,
      ...report,
      reported_by: req.user.id,
      status: 'open',
      created_at: new Date(),
    });
    await db.collection('audit_log').add({
      action: 'incident_reported', actor: req.user.id,
      detail: { incident_id: id, type: report.type || null }, created_at: new Date(),
    });
    // CERT-In Directions (2022): report within 6 hours of noticing the incident.
    // DPDP Rules 2025, Rule 7: tell the Data Protection Board and affected
    // students without delay, and send the Board a detailed report within 72 hours.
    const detected = report.detected_at || new Date();
    const deadline = new Date(detected.getTime() + 6 * 60 * 60 * 1000);
    const boardDeadline = new Date(detected.getTime() + 72 * 60 * 60 * 1000);
    const ist = (d) => d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST';
    await db.collection('incident_reports').doc(id).set({ cert_in_due_at: deadline, dpdp_board_due_at: boardDeadline }, { merge: true });
    res.json({ success: true, id, incident_id: id,
      cert_in_deadline: ist(deadline), dpdp_board_deadline: ist(boardDeadline) });
  } catch (err) {
    res.status(500).json({ error: 'Incident report failed' });
  }
});
// ── GET /data-requests ── the queue of erasure/export requests students filed
// from the APP (DPDPA rights of the data principal). Admins MUST see these to
// action them within the DPDPA timeline. Optional ?status=pending filter.
router.get('/data-requests', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const db = getFirestore();
    const snap = await db.collection('data_requests').limit(500).get();
    const statusFilter = (req.query.status || '').trim();
    const toMs = (v) => (v && v.toDate ? v.toDate().getTime() : new Date(v || 0).getTime());
    let rows = filterByState(req, snap.docs.map(d => ({ id: d.id, ...d.data() }))); // officers: own state
    if (statusFilter) rows = rows.filter(r => (r.status || 'pending') === statusFilter);
    rows.sort((a, b) => toMs(a.requested_at) - toMs(b.requested_at));
    // Due date: the privacy policy promises action within 30 days (the legal
    // ceiling is 90 days, DPDP Rules 2025, Rule 14(3)).
    for (const r of rows) {
      const DUE_MS = dueDaysFor(r) * 24 * 60 * 60 * 1000;
      const at = toMs(r.requested_at);
      r.due_at = at > 0 ? new Date(at + DUE_MS).toISOString() : null;
      r.overdue = (r.status || 'pending') === 'pending' && at > 0 && Date.now() > at + DUE_MS;
    }
    const pending = rows.filter(r => (r.status || 'pending') === 'pending').length;
    const overdue = rows.filter(r => r.overdue).length;
    res.json({ requests: rows, total: rows.length, pending, overdue, due_days: REQUEST_DUE_DAYS, erasure_due_days: ERASURE_DUE_DAYS });
  } catch (err) {
    log.error({ err: err.message }, 'Failed to load data requests');
    res.status(500).json({ error: 'Failed to load data requests' });
  }
});

// ── POST /data-requests/:id/action ── mark a request actioned/closed, with who
// and when, for the audit trail. Does NOT itself erase/export — the admin uses
// the existing purge/export tools for that; this closes the queue item.
router.post('/data-requests/:id/action', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const db = getFirestore();
    const newStatus = (req.body.status || 'actioned').trim();
    const allowed = ['pending', 'actioned', 'rejected'];
    if (!allowed.includes(newStatus)) {
      return res.status(400).json({ error: 'status must be one of ' + allowed.join(', ') });
    }
    const reqDoc = await db.collection('data_requests').doc(req.params.id).get();
    if (!reqDoc.exists || !canAccessState(req, (reqDoc.data() || {}).state)) { // officers: own state
      return res.status(404).json({ error: 'Request not found' });
    }
    await db.collection('data_requests').doc(req.params.id).set({
      status: newStatus,
      actioned_by: req.user.id,
      actioned_at: new Date(),
      action_note: (req.body.note || '').toString().slice(0, 500),
    }, { merge: true });
    res.json({ success: true, id: req.params.id, status: newStatus });
  } catch (err) {
    log.error({ err: err.message }, 'Failed to action data request');
    res.status(500).json({ error: 'Failed to action data request' });
  }
});

router.get('/consent-counts', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const db   = getFirestore();
    const cc = await consentCounts(db);
    res.json({
      total:     cc.total,
      granted:   cc.granted,
      withdrawn: cc.withdrawn,
      pending:   cc.pending,
      // Parental consent count — records flagged by the /grant route.
      // verified_parental distinguishes true VPC (OTP/guardian-verified) from
      // a plain declared grant, once VPC is live.
      parental:  cc.parental,
      verified_parental: cc.verified_parental,
    });
  } catch (_) {
    res.json({ total: 0, granted: 0, withdrawn: 0, pending: 0, parental: 0, verified_parental: 0 });
  }
});
router.get('/settings', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const db  = getFirestore();
    const doc = await db.collection('compliance_settings').doc('_global_settings').get();
    res.json(doc.exists ? doc.data() : { retention_days: 730, auto_purge: false, mfa_required: false });
  } catch (_) {
    res.json({ retention_days: 730, auto_purge: false, mfa_required: false });
  }
});

// Only these global settings exist (the Compliance tab and engine use them).
const SETTINGS_FIELDS = ['retention_days', 'auto_purge', 'mfa_required', 'privacy_policy_url',
  'breach_contact', 'breach_procedure_url', 'erasure', 'withdrawal'];
router.put('/settings', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    if (NATIONAL_ONLY(req, res)) return;                      // settings are all-India
    req.body = pickFields(req.body || {}, SETTINGS_FIELDS);  // nothing else is stored
    if (!Object.keys(req.body).length) return res.status(400).json({ error: 'No known setting given' });
    // Safety: switching the email sign-in code on for everyone without working
    // email would lock every admin out.
    if (req.body && req.body.mfa_required === true && !(process.env.SMTP_USER && process.env.SMTP_PASSWORD)) {
      return res.status(400).json({ error: 'Set SMTP_USER and SMTP_PASSWORD on the server first — otherwise nobody could receive a sign-in code.' });
    }
    const db = getFirestore();
    await db.collection('compliance_settings').doc('_global_settings')
      .set({ ...req.body, updated_by: req.user.id, updated_at: new Date() }, { merge: true });
    await db.collection('audit_log').add({
      action: 'compliance_settings_updated', actor: req.user.id,
      detail: req.body, created_at: new Date(),
    });
    res.json({ success: true, ...req.body });
  } catch (err) {
    res.status(500).json({ error: 'Settings update failed' });
  }
});
router.get('/audit-findings', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    // Findings = live checks that currently fail. A finding disappears by
    // itself once the underlying check passes (e.g. after saving the DPO).
    const r = await liveScore();
    const data = r.checks.filter(c => !c.pass).map(c => ({
      id: c.key, key: c.key, label: c.label, severity: c.severity,
      description: c.description, status: 'open', created_at: r.audited_at,
    }));
    res.json({ data, total: data.length, checked: r.total, audited_at: r.audited_at });
  } catch (err) {
    log.error({ err: err.message }, 'audit findings failed');
    res.status(500).json({ error: 'Could not evaluate findings right now' });
  }
});

router.put('/findings/:id/resolve', requirePerm('perm_manage_compliance'), async (req, res) => {
  try {
    const db  = getFirestore();
    const ref = db.collection('audit_findings').doc(req.params.id);
    await ref.set({
      status: 'resolved',
      resolved_by: req.user.id,
      resolved_at: new Date(),
      resolution_note: req.body.note || '',
    }, { merge: true });
    await db.collection('audit_log').add({
      action: 'finding_resolved', actor: req.user.id,
      detail: { finding_id: req.params.id }, created_at: new Date(),
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Resolve failed' });
  }
});

// ── Change #29: Consent log export ────────────────────────────────────────
router.get('/consent-log/export', requirePerm('perm_export_data'), async (req, res) => {
  try {
    if (NATIONAL_ONLY(req, res)) return; // every state's consent log: national staff only
    const db   = getFirestore();
    // Every record (was the first 5,000), 1,000 per read.
    const docs = [];
    let last = null;
    for (;;) {
      let qy = db.collection('consent_records').orderBy('__name__').limit(1000);
      if (last) qy = qy.startAfter(last);
      const page = await qy.get();
      docs.push(...page.docs);
      if (page.size < 1000) break;
      last = page.docs[page.docs.length - 1];
    }
    const iso = (v) => (v && v.toDate ? v.toDate().toISOString() : (v ? new Date(v).toISOString() : ''));
    const rows = docs.map(d => {
      const c = d.data();
      return {
        'Student ID':      c.student_id || d.id,
        'Status':          consentStatus(c),
        'Consent Version': c.version || '',
        'Privacy Policy Version': c.policy_version || '',
        'Granted':         c.granted ? 'Yes' : 'No',
        'Granted At':      iso(c.granted_at),
        'Withdrawn At':    iso(c.revoked_at),
        'Verified Parental': c.verified_parental ? 'Yes' : 'No',
        'Consents':        c.consents ? JSON.stringify(c.consents) : '',
      };
    });
    const buf = await rowsToXlsx(rows, 'Consent Log');
    res.setHeader('Content-Disposition', 'attachment; filename="Consent_Log_Export.xlsx"');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (err) {
    log.error({ err: err.message }, 'Consent log export failed');
    res.status(500).json({ error: 'Export failed' });
  }
});

// ── Change #30: Generic compliance checklist export ───────────────────────
router.get('/export', requirePerm('perm_export_data'), async (req, res) => {
  try {
    const result = await liveScore();
    const format = (req.query.format || 'xlsx').toLowerCase();
    const rows = result.checks.map(c => ({
      'Check': c.label, 'Severity': c.severity, 'Status': c.pass ? 'Pass' : 'Fail',
    }));
    if (format === 'csv') {
      const csv = rowsToCsv(rows);
      res.setHeader('Content-Disposition', 'attachment; filename="Compliance_Export.csv"');
      res.setHeader('Content-Type', 'text/csv');
      return res.send(csv);
    }
    const buf = await rowsToXlsx(rows, 'Compliance');
    res.setHeader('Content-Disposition', 'attachment; filename="Compliance_Export.xlsx"');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (err) {
    log.error({ err: err.message }, 'Compliance export failed');
    res.status(500).json({ error: 'Export failed' });
  }
});

// ── GET /api/compliance/status ─── LIVE tracker (real checks, no caching) ────
const { evaluateCompliance } = require('../lib/complianceEngine');
router.get('/status', requirePerm('perm_view_legal'), async (req, res) => {
  try {
    const result = await evaluateCompliance();
    res.json(result);
  } catch (err) {
    log.error({ err: err.message }, 'live compliance status failed');
    res.status(500).json({ error: 'Could not evaluate compliance status' });
  }
});

// ── POST /students/:id/home-state ── helpdesk correction when a family really
// moves (business rule F1). The app can never change its own home state
// (firestore.rules); national staff can, with a reason, and it is audited.
router.post('/students/:id/home-state', requirePerm('perm_manage_compliance'), async (req, res) => {
  if (NATIONAL_ONLY(req, res)) return;
  try {
    const id = String(req.params.id || '');
    const newState = toName(req.body?.state || '');
    const reason = String(req.body?.reason || '').trim().slice(0, 500);
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) return res.status(400).json({ error: 'Invalid student id' });
    if (!newState || isNationalState(newState)) return res.status(400).json({ error: 'Choose a valid state' });
    if (reason.length < 5) return res.status(400).json({ error: 'Give the reason (for example, the helpdesk ticket number)' });
    const db = getFirestore();
    const ref = db.collection('app_users').doc(id);
    const doc = await ref.get();
    if (!doc.exists) return res.status(404).json({ error: 'Student not found' });
    const oldState = doc.data().assigned_state || null;
    if (oldState && sameState(oldState, newState)) return res.status(400).json({ error: `Home state is already ${newState}` });
    await ref.update({ assigned_state: newState, home_state_changed_at: new Date(), home_state_changed_by: req.user.id });
    await db.collection('audit_log').add({
      action: 'home_state_changed', actor: req.user.id,
      detail: { student_id: id, from: oldState, to: newState, reason }, created_at: new Date(),
    });
    log.info({ studentId: id, from: oldState, to: newState }, 'Home state changed by staff');
    res.json({ success: true, student_id: id, from: oldState, to: newState });
  } catch (err) {
    res.status(500).json({ error: 'Could not change the home state' });
  }
});

module.exports = router;
