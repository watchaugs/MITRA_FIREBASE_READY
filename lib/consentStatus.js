'use strict';
// One status per consent record, so the Compliance pages can count records
// with Firestore count() queries (about 1 read per 1,000 records) instead of
// reading every record on each visit.
//   purged    → erased (anonymised proof of erasure)
//   granted   → consent given and in force
//   withdrawn → consent withdrawn
//   pending   → neither (old records only; the app always grants first)
// Same order of checks as the old in-memory counts.
const CONSENT_STATUSES = ['granted', 'withdrawn', 'pending', 'purged'];

function consentStatus(c = {}) {
  if (c.purged) return 'purged';
  if (c.granted === true) return 'granted';
  if (c.revoked_at) return 'withdrawn';
  return 'pending';
}

module.exports = { consentStatus, CONSENT_STATUSES };
