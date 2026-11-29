#!/usr/bin/env node
'use strict';
// ─────────────────────────────────────────────────────────────────────────────
// D3 — one-time backfill: adds `status` to every consent record so the
// Compliance pages can use count() queries (see lib/consentStatus.js).
//
// Runs on YOUR computer with the Admin SDK (same credentials as the server:
// FIREBASE_ADMIN_SDK_PATH in .env, or gcloud application-default login).
// Nothing runs on Cloud Run, nothing is scheduled. Firestore reads/writes only.
//
//   node scripts/backfill_consent_status.js           dry run: counts what would change
//   node scripts/backfill_consent_status.js --apply   writes the missing/wrong status
//   node scripts/backfill_consent_status.js --check   exit code 1 if any record is off
//
// Run it AFTER the backend deploy (records written by the old code would not
// get a status). Safe to run again: it only writes records whose status is
// missing or does not match their fields. It adds one field and changes
// nothing else, so no backup is needed (the old code ignores the field).
// ─────────────────────────────────────────────────────────────────────────────
require('dotenv').config();
const fb = require('../lib/firebase');
const { consentStatus } = require('../lib/consentStatus');

const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const CHECK = args.includes('--check');
const PAGE = 500;

async function run(db, { apply = false } = {}) {
  const col = db.collection('consent_records');
  const counts = { granted: 0, withdrawn: 0, pending: 0, purged: 0 };
  let scanned = 0, toFix = 0, written = 0, last = null;
  for (;;) {
    let q = col.orderBy('__name__').limit(PAGE);
    if (last) q = q.startAfter(last);
    const snap = await q.get();
    if (snap.empty) break;
    const fixes = [];
    for (const d of snap.docs) {
      const c = d.data();
      const s = consentStatus(c);
      counts[s]++;
      if (c.status !== s) fixes.push([d.ref, s]);
    }
    scanned += snap.size;
    toFix += fixes.length;
    if (apply && fixes.length) {
      const b = db.batch();
      fixes.forEach(([ref, s]) => b.update(ref, { status: s }));
      await b.commit();
      written += fixes.length;
    }
    last = snap.docs[snap.docs.length - 1];
    if (snap.size < PAGE) break;
  }
  return { scanned, toFix, written, counts };
}

module.exports = { run };

if (require.main === module) {
  (async () => {
    await fb.init();
    const r = await run(fb.getFirestore(), { apply: APPLY });
    console.log(`Consent records scanned: ${r.scanned}`);
    console.log(`By status: granted ${r.counts.granted}, withdrawn ${r.counts.withdrawn}, pending ${r.counts.pending}, purged ${r.counts.purged}`);
    if (APPLY) console.log(`Status written: ${r.written}`);
    else console.log(`Need a status: ${r.toFix}${r.toFix ? '  (run again with --apply)' : ''}`);
    if (CHECK) process.exit(r.toFix ? 1 : 0);
    process.exit(0);
  })().catch((e) => { console.error('Failed:', e.message); process.exit(2); });
}
