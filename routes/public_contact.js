'use strict';
// ═══════════════════════════════════════════════════════════════════════════
// routes/public_contact.js — GET /api/public/contact (no sign-in).
//
// The Grievance Officer and DPO contact set on Legal & Compliance → Officers,
// published for the privacy policy page (DPDP Rules 2025, Rule 9: the
// contact must be published). Returns only name, email and phone; nothing is
// returned until an officer has been saved.
// ═══════════════════════════════════════════════════════════════════════════
const express = require('express');
const router = express.Router();
const { getFirestore } = require('../lib/firebase');

const pick = (v, keys) => {
  if (!v || typeof v !== 'object') return null;
  const out = {};
  for (const k of keys) if (typeof v[k] === 'string' && v[k].trim()) out[k] = v[k].trim().slice(0, 200);
  return Object.keys(out).length ? out : null;
};

router.get('/contact', async (req, res) => {
  try {
    const db = getFirestore();
    const [g, d] = await Promise.all([
      db.collection('compliance_settings').doc('grievance_officer').get(),
      db.collection('compliance_settings').doc('dpo_info').get(),
    ]);
    res.set('Cache-Control', 'public, max-age=300');
    res.json({
      grievance_officer: g.exists ? pick(g.data().value, ['name', 'email', 'phone']) : null,
      dpo: d.exists ? pick(d.data().value, ['name', 'email', 'phone']) : null,
    });
  } catch (_) {
    res.status(503).json({ error: 'Contact details unavailable right now' });
  }
});

// ── POST /otp-step — anonymous sign-in step counts ───────────────────────────
// The app sends a step name only (no phone number, no ids); each adds 1 to
// that day's counter (India date). Rate-limited per address.
const { createRateLimiter } = require('../middleware/rateLimiter');
const otpLimiter = createRateLimiter({ windowMs: 60_000, max: 30, message: 'Too many requests.' });
const OTP_STEPS = new Set(['code_requested', 'code_resent', 'code_sent', 'send_failed',
  'autoread_allowed', 'autoread_no_code', 'code_pasted', 'code_typed', 'verified', 'verify_failed']);
const WITH_REASON = new Set(['send_failed', 'verify_failed', 'verified']);
router.post('/otp-step', otpLimiter, async (req, res) => {
  const step = String((req.body && req.body.step) || '');
  if (!OTP_STEPS.has(step)) return res.status(400).json({ error: 'Unknown step' });
  const reason = String((req.body && req.body.reason) || '').toLowerCase();
  const key = WITH_REASON.has(step) && /^[a-z0-9_]{1,30}$/.test(reason) ? `${step}__${reason}` : step;
  try {
    const { FieldValue } = require('firebase-admin/firestore');
    const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
    await getFirestore().collection('otp_funnel').doc(day).set({ day, [key]: FieldValue.increment(1) }, { merge: true });
  } catch (_) { /* a lost count never matters to the app */ }
  res.status(204).end();
});

// ── GET /legal/:doc?lang=hi — the published Privacy Policy or Terms ──────────
// For the public web pages. The app reads legal_published straight from
// Firestore instead (works offline, no server call). A language that has not
// been reviewed for this version falls back to English.
router.get('/legal/:doc', async (req, res) => {
  const { DOCS } = require('../lib/legalDocs');
  const doc = String(req.params.doc || '');
  if (!DOCS.includes(doc)) return res.status(404).json({ error: 'Unknown document' });
  try {
    const db = getFirestore();
    const ref = db.collection('legal_published').doc(doc);
    const meta = await ref.get();
    if (!meta.exists) return res.status(404).json({ error: 'Not published yet' });
    const m = meta.data();
    const want = String(req.query.lang || 'en').toLowerCase();
    const lang = (m.languages || []).includes(want) ? want : 'en';
    const body = await ref.collection('langs').doc(lang).get();
    res.set('Cache-Control', 'public, max-age=300');
    res.json({
      doc, version: m.version, lang, languages: m.languages || [],
      published_at: m.published_at && m.published_at.toDate ? m.published_at.toDate().toISOString() : m.published_at,
      external_url: m.external_url || '', text: body.exists ? body.data().text : '',
    });
  } catch (_) {
    res.status(503).json({ error: 'Policy unavailable right now' });
  }
});

module.exports = router;