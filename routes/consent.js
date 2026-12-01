'use strict';
const router = require('express').Router();
const { getFirestore } = require('../lib/firebase');
const { authenticate, requirePerm } = require('../middleware/auth');
const { canAccessState } = require('../lib/stateScope');
const { audit } = require('../lib/auditLogger');
const { encryptFields } = require('../lib/fieldCrypto');
const SENSITIVE_CONSENT_FIELDS = ['guardian_name', 'guardian_email', 'guardian_phone', 'student_name'];
const { createRateLimiter } = require('../middleware/rateLimiter');
const consentLimiter = createRateLimiter({ windowMs: 900000, max: 60, message: 'Too many consent requests — try again shortly.' });

// Consent endpoints are called by the Flutter app before authentication
router.get('/status', consentLimiter, async (req, res) => {
  try {
    const { student_id } = req.query;
    if (!student_id) return res.json({ granted: true, version: '1.0', consents: ['data_collection', 'analytics'] });
    // DPDPA: a consent record is the Data Principal's personal data. Only that
    // signed-in student may read it, and only the fields the app needs
    // (data minimisation) — never guardian details.
    const uid = await callerUid(req);
    if (!uid || uid !== student_id) {
      return res.status(401).json({ error: 'Sign in to view your own consent' });
    }
    const db  = getFirestore();
    const doc = await db.collection('consent_records').doc(student_id).get();
    const r   = doc.exists ? doc.data() : {};
    res.json({
      student_id,
      granted:    r.granted === true,
      version:    r.version || null,
      consents:   Array.isArray(r.consents) ? r.consents : [],
      granted_at: r.granted_at || null,
      revoked_at: r.revoked_at || null,
      // F6: the app runs in limited mode (no analytics) until a school or
      // officer has verified the parent (DPDP Rule 10).
      verified_parental: r.verified_parental === true,
      vpc_status: r.vpc_status || 'pending_school',
    });
  } catch { res.json({ granted: false }); }
});

// The app sends its Firebase ID token with consent calls. We only accept a
// consent record for the signed-in student themself (DPDPA: consent must be
// given by the data principal / guardian — nobody else may write it).
// True when the request carries a Firebase ID token whose phone number was
// OTP-verified (the app sends its Firebase token to /grant).
async function callerPhoneVerified(req) {
  const h = req.headers['authorization'] || '';
  if (!h.startsWith('Bearer ')) return false;
  try {
    const decoded = await require('../lib/firebase').verifyIdToken(h.slice(7).trim());
    return !!decoded.phone_number;
  } catch (_) { return false; }
}

async function callerUid(req) {
  const h = req.headers['authorization'] || '';
  if (!h.startsWith('Bearer ')) return null;
  const token = h.slice(7).trim();
  try {
    const decoded = await require('../lib/firebase').verifyIdToken(token);
    return decoded.uid;
  } catch (_) { /* not a Firebase token — try a dashboard/app JWT */ }
  try {
    const jwt = require('jsonwebtoken');
    return jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }).id || null;
  } catch (_) { return null; }
}

router.post('/grant', consentLimiter, async (req, res) => {
  try {
    // `verified_parental` from the request is ignored (SEC-023): the app used
    // to decide it, so any client could claim it. It is worked out below
    // from what the server itself can confirm.
    const { student_id, consents, version } = req.body;
    if (!student_id) return res.status(400).json({ error: 'student_id required' });
    if (!Array.isArray(consents) || consents.length === 0) {
      return res.status(400).json({ error: 'consents must be a non-empty array' });
    }
    if (typeof version !== 'string' || !version.trim()) {
      return res.status(400).json({ error: 'version is required' });
    }
    const uid = await callerUid(req);
    if (!uid || uid !== student_id) return res.status(401).json({ error: 'Sign in to record your own consent' });
    const phoneVerified = await callerPhoneVerified(req); // OTP sign-in, from Google
    const db = getFirestore();
    // This is a children's education app, so a grant here IS the guardian's
    // parental consent. Record it explicitly (and the guardian relationship
    // from the student's profile when present) so the DPDPA parental-consent
    // check can verify it.
    let guardian = null;
    try {
      const u = await db.collection('app_users').doc(student_id).get();
      if (u.exists) guardian = u.data().mobile_belongs_to || null;
    } catch (_) {}
    // Encrypt guardian PII at rest when a field-encryption key is configured.
    // If no key is set we fall back to the previous plaintext behaviour rather
    // than breaking consent saves — so this is safe to deploy before the key.
    // D3: keep `status` in step (an erased record stays 'purged', as before
    // it stayed out of the counts).
    const prev = await db.collection('consent_records').doc(student_id).get();
    const status = prev.exists && prev.data().purged ? 'purged' : 'granted';
    // The Privacy Policy version in force when this consent was given (from
    // Legal & Compliance → Policies; 0 = none published yet). Read here, not
    // taken from the app, so the record shows what was really in force.
    let policy_version = 0;
    try {
      const pub = await db.collection('legal_published').doc('privacy').get();
      if (pub.exists) policy_version = Number(pub.data().version) || 0;
    } catch (_) { /* keep 0 */ }
    let record = {
      student_id, consents, version, granted: true, granted_at: new Date(), status, policy_version,
      parental_consent: true, guardian_name: guardian,
      // Declared consent is always true here. verified_parental is true only
      // when the server confirms BOTH: the phone was OTP-verified at sign-in
      // (Firebase token) and the profile says that phone is a parent's or
      // guardian's (not "self"). The second part is still the family's own
      // declaration — a guardian OTP step is the full DPDPA proof.
      // F6 (DPDP Rule 10): OTP + a declared "parent's phone" is a signal, not
      // verification. verified_parental becomes true only when a school /
      // officer confirms the parent (POST /verify-parent). A re-grant never
      // undoes a verification already made.
      verified_parental: prev.exists && prev.data().vpc_status === 'verified',
      vpc_status: prev.exists && prev.data().vpc_status === 'verified' ? 'verified' : 'pending_school',
      vpc_signals: {
        phone_otp: phoneVerified,
        guardian_phone_declared: !!guardian && String(guardian).trim().toLowerCase() !== 'self',
      },
      vpc_basis: 'pending: school verification against admission register / signed form (Doc E03)',
    };
    try {
      if (process.env.FIELD_ENCRYPTION_KEY) {
        record = encryptFields(record, SENSITIVE_CONSENT_FIELDS);
      }
    } catch (e) { /* key misconfigured → store plaintext, never block consent */ }
    await db.collection('consent_records').doc(student_id).set(record, { merge: true });
    res.json({ success: true, student_id });
  } catch { res.status(500).json({ error: 'Consent save failed' }); }
});

router.post('/revoke', authenticate, async (req, res) => {
  try {
    const { student_id } = req.body;
    if (!student_id) return res.status(400).json({ error: 'student_id required' });
    // Authorization: a student may revoke ONLY their own consent. Dashboard staff
    // may revoke any — but only if they actually hold the compliance permission
    // (NOT merely "has a role", which every token does — that made this check dead).
    const isComplianceStaff = req.user?.perm_manage_compliance === true ||
        req.user?.role === 'master_admin';
    const isOwner = req.user?.id === student_id;
    if (!isComplianceStaff && !isOwner) {
      return res.status(403).json({ error: 'You can only revoke your own consent' });
    }
    const db = getFirestore();
    const ref = db.collection('consent_records').doc(student_id);
    // D3: keep `status` in step (an erased record stays 'purged').
    const prev = await ref.get();
    const status = prev.exists && prev.data().purged ? 'purged' : 'withdrawn';
    await ref.set(
      { student_id, granted: false, revoked_at: new Date(), status },
      { merge: true }
    );
    res.json({ success: true });
  } catch { res.status(500).json({ error: 'Revoke failed' }); }
});

router.post('/ad-consent', authenticate, async (req, res) => {
  try {
    const userId = req.user?.id || req.body?.user_id;
    if (!userId) return res.json({ granted: false });
    const db  = getFirestore();
    await db.collection('ad_consent_log').doc(userId).set({
      user_id: userId, consented_at: new Date(), granted: true
    }, { merge: true });
    res.json({ success: true, granted: true });
  } catch { res.status(500).json({ error: 'Ad consent save failed' }); }
});

router.get('/ad-consent/:userId', authenticate, async (req, res) => {
  try {
    // DPDPA: a student/teacher may read only their own record; staff may read any.
    const isAppUser = ['student', 'teacher'].includes(req.user?.role);
    if (isAppUser && req.user?.id !== req.params.userId) {
      return res.status(403).json({ error: 'You can only view your own ad consent' });
    }
    const db  = getFirestore();
    const doc = await db.collection('ad_consent_log').doc(req.params.userId).get();
    res.json(doc.exists ? doc.data() : { granted: false, user_id: req.params.userId });
  } catch { res.json({ granted: false }); }
});

// POST /verify-parent — a school / Department officer records that the parent
// was verified (DPDP Rule 10). Body: { student_ids: [...], method, form_ref }.
// method: 'school_register' | 'signed_form' | 'digilocker'.
const VPC_METHODS = new Set(['school_register', 'signed_form', 'digilocker']);
router.post('/verify-parent', authenticate, requirePerm('perm_manage_compliance'), async (req, res) => {
  const b = req.body || {};
  const ids = (Array.isArray(b.student_ids) ? b.student_ids : [b.student_id])
    .map(x => String(x || '').trim()).filter(Boolean).slice(0, 500);
  const method = String(b.method || '');
  if (!ids.length) return res.status(400).json({ error: 'student_ids required' });
  if (!VPC_METHODS.has(method)) return res.status(400).json({ error: 'method must be school_register, signed_form or digilocker' });
  const db = getFirestore();
  const done = [], skipped = [];
  for (const id of ids) {
    try {
      const u = await db.collection('app_users').doc(id).get();
      if (!u.exists) { skipped.push({ id, reason: 'not found' }); continue; }
      if (!canAccessState(req, u.data().assigned_state)) { skipped.push({ id, reason: 'not your state' }); continue; }
      const now = new Date();
      await db.collection('consent_records').doc(id).set({
        verified_parental: true, vpc_status: 'verified', vpc_method: method,
        vpc_form_ref: b.form_ref ? String(b.form_ref).slice(0, 80) : null,
        vpc_verified_by: req.user.id, vpc_verified_at: now,
      }, { merge: true });
      // Lets the app's StudentContext treat consent as affirmative.
      await db.collection('students').doc(id).set({
        parental_consent_status: 'Granted', data_retention_consent: 'Granted',
      }, { merge: true });
      done.push(id);
    } catch (e) { skipped.push({ id, reason: 'error' }); }
  }
  await audit({ userId: req.user.id, action: 'parental_consent_verified', resourceType: 'consent_records',
                resourceId: done.length === 1 ? done[0] : null, ip: req.ip,
                details: { method, count: done.length, skipped: skipped.length } });
  res.json({ verified: done.length, skipped });
});

module.exports = router;
