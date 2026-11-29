'use strict';
// D3: the Compliance consent numbers come from count() queries on `status`
// and must equal the old in-memory counts.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, token } = require('../helpers/server');
const { run: backfill } = require('../../scripts/backfill_consent_status');

let t;
const M = token({ id: 'm', role: 'master_admin' });
const S_W = token({ id: 'w2', role: 'student', state: 'Gujarat' });
const S_P = token({ id: 'p1', role: 'student', state: 'Gujarat' });

before(async () => {
  t = await startServer({
    seed: {
      dashboard_users: { m: { role: 'master_admin', is_active: true } },
      compliance_settings: {}, purge_log: {}, audit_log: {},
      consent_records: {
        g1: { granted: true, parental_consent: true, verified_parental: true },
        g2: { granted: true, parental_consent: true, revoked_at: '2026-01-01' }, // re-granted
        w1: { granted: false, revoked_at: '2026-02-01', parental_consent: true },
        w2: { granted: false, revoked_at: '2026-03-01' },
        n1: { granted: false },                                                  // pending
        p1: { granted: false, purged: true },
      },
    },
    routes: { '/api/compliance': 'routes/compliance', '/api/consent': 'routes/consent' },
  });
});
after(() => t.close());

test('backfill: dry run writes nothing, apply writes each status once, second run finds nothing', async () => {
  const dry = await backfill(t.db);
  assert.equal(dry.toFix, 6);
  assert.equal(t.db.get('consent_records', 'g1').status, undefined);
  const r = await backfill(t.db, { apply: true });
  assert.deepEqual(r.counts, { granted: 2, withdrawn: 2, pending: 1, purged: 1 });
  assert.equal(r.written, 6);
  assert.equal((await backfill(t.db)).toFix, 0);
});

test('consent-counts, reports/summary and dpdpa-report match the old rules', async () => {
  const [, c] = await t.call('GET', '/api/compliance/consent-counts', { token: M });
  assert.deepEqual(c, { total: 6, granted: 2, withdrawn: 2, pending: 1, parental: 3, verified_parental: 1 });
  const [, s] = await t.call('GET', '/api/compliance/reports/summary', { token: M });
  assert.equal(s.total_users, 6); assert.equal(s.consented, 2); assert.equal(s.pending, 3); assert.equal(s.purged, 1);
  const [, d] = await t.call('GET', '/api/compliance/dpdpa-report', { token: M });
  assert.deepEqual(d.consent_summary, { total: 6, granted: 2, revoked: 4 });
});

test('revoke keeps status in step; an erased record stays purged', async () => {
  await t.call('POST', '/api/consent/revoke', { token: S_W, body: { student_id: 'w2' } });
  assert.equal(t.db.get('consent_records', 'w2').status, 'withdrawn');
  await t.call('POST', '/api/consent/revoke', { token: S_P, body: { student_id: 'p1' } });
  assert.equal(t.db.get('consent_records', 'p1').status, 'purged');
  assert.equal((await backfill(t.db)).toFix, 0);
});
