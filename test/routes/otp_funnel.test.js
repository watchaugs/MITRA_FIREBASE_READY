'use strict';
// Anonymous sign-in step counter: known steps only, no personal data stored.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, token } = require('../helpers/server');

let t;
const MA = token({ id: 'm1', role: 'master_admin' });
before(async () => {
  t = await startServer({
    seed: { dashboard_users: { m1: { role: 'master_admin', is_active: true } }, otp_funnel: {} },
    routes: { '/api/public': 'routes/public_contact', '/api/analytics': 'routes/analytics' },
  });
});
after(() => t.close());

test('steps add up per day; reasons kept for failures; unknown steps refused', async () => {
  for (const b of [{ step: 'code_requested' }, { step: 'code_requested' }, { step: 'code_sent' },
                   { step: 'verify_failed', reason: 'wrong_code' }, { step: 'verified', reason: 'autoread' },
                   { step: 'code_sent', reason: 'ignored', phone: '9999999999' }]) {
    const [s] = await t.call('POST', '/api/public/otp-step', { body: b });
    assert.equal(s, 204);
  }
  const [bad] = await t.call('POST', '/api/public/otp-step', { body: { step: 'phone_9999' } });
  assert.equal(bad, 400);
  const docs = t.db.all('otp_funnel');
  assert.equal(docs.length, 1);
  const d = docs[0];
  assert.equal(d.code_requested, 2);
  assert.equal(d.code_sent, 2);
  assert.equal(d.verify_failed__wrong_code, 1);
  assert.equal(d.verified__autoread, 1);
  assert.ok(!JSON.stringify(d).includes('9999999999'));
  const [s, j] = await t.call('GET', '/api/analytics/otp-funnel?days=7', { token: MA });
  assert.equal(s, 200);
  assert.equal(j.totals.code_requested, 2);
});