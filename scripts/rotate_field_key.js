'use strict';
// F9: re-encrypt consent_records after rotating FIELD_ENCRYPTION_KEY.
// Usage (from the repo root, with Application Default Credentials):
//   FIELD_ENCRYPTION_KEY_OLD=<old base64> FIELD_ENCRYPTION_KEY=<new base64> node scripts/rotate_field_key.js
const { init, getFirestore } = require('../lib/firebase');
const crypto = require('../lib/fieldCrypto');
const FIELDS = ['guardian_name', 'guardian_email', 'guardian_phone', 'student_name'];

(async () => {
  const OLD = process.env.FIELD_ENCRYPTION_KEY_OLD, NEW = process.env.FIELD_ENCRYPTION_KEY;
  if (!OLD || !NEW || OLD === NEW) throw new Error('Set FIELD_ENCRYPTION_KEY_OLD and a different FIELD_ENCRYPTION_KEY');
  await init();                       // start Firebase (uses your gcloud login)
  const db = getFirestore();
  const snap = await db.collection('consent_records').get();
  let n = 0, already = 0, failed = 0;
  for (const doc of snap.docs) {
    const d = doc.data();
    if (!FIELDS.some(f => crypto.isEncrypted(d[f]))) continue;
    let plain;
    try {
      process.env.FIELD_ENCRYPTION_KEY = OLD;
      plain = crypto.decryptFields(d, FIELDS);
    } catch (_) {
      // Not the old key. If the new key opens it, it was written after the
      // switch (or by an earlier run) — nothing to do. Safe to run twice.
      try { process.env.FIELD_ENCRYPTION_KEY = NEW; crypto.decryptFields(d, FIELDS); already++; }
      catch (e) { failed++; console.error('Cannot decrypt record', doc.id); }
      continue;
    }
    process.env.FIELD_ENCRYPTION_KEY = NEW;
    const upd = {};
    for (const f of FIELDS) if (plain[f] != null) upd[f] = crypto.encrypt(plain[f]);
    await doc.ref.set(upd, { merge: true });
    n++;
  }
  console.log('Re-encrypted', n, '· already on new key', already, '· failed', failed);
  process.exit(failed ? 1 : 0); // Firestore keeps the process open otherwise
})().catch(e => { console.error(e.message); process.exit(1); });