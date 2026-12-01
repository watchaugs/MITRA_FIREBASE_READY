'use strict';
// F9: re-encrypt consent_records after rotating FIELD_ENCRYPTION_KEY.
// Usage (from the repo root, with Application Default Credentials):
//   FIELD_ENCRYPTION_KEY_OLD=<old base64> FIELD_ENCRYPTION_KEY=<new base64> node scripts/rotate_field_key.js
const { getFirestore } = require('../lib/firebase');
const crypto = require('../lib/fieldCrypto');
const FIELDS = ['guardian_name', 'guardian_email', 'guardian_phone', 'student_name'];

(async () => {
  const OLD = process.env.FIELD_ENCRYPTION_KEY_OLD, NEW = process.env.FIELD_ENCRYPTION_KEY;
  if (!OLD || !NEW || OLD === NEW) throw new Error('Set FIELD_ENCRYPTION_KEY_OLD and a different FIELD_ENCRYPTION_KEY');
  const db = getFirestore();
  const snap = await db.collection('consent_records').get();
  let n = 0;
  for (const doc of snap.docs) {
    const d = doc.data();
    if (!FIELDS.some(f => crypto.isEncrypted(d[f]))) continue;
    process.env.FIELD_ENCRYPTION_KEY = OLD;
    const plain = crypto.decryptFields(d, FIELDS);
    process.env.FIELD_ENCRYPTION_KEY = NEW;
    const upd = {};
    for (const f of FIELDS) if (plain[f] != null) upd[f] = crypto.encrypt(plain[f]);
    await doc.ref.set(upd, { merge: true });
    n++;
  }
  console.log('Re-encrypted', n, 'consent records');
})().catch(e => { console.error(e.message); process.exit(1); });