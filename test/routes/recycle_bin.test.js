'use strict';
// Recycle bin: archived assets past their 30 days are purged when a content
// approver opens the AR Assets list (no scheduler).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const storage = require('../../lib/storage');
const { startServer, token } = require('../helpers/server');

let t;
const deleted = [];
const DAY = 86400000;
before(async () => {
  storage.delete = async (k) => { deleted.push(k); };          // no real storage in tests
  t = await startServer({
    seed: {
      dashboard_users: {
        appr: { role: 'content_manager', is_active: true, perm_approve_content: true },
        up: { role: 'content_manager', is_active: true, perm_upload_unity: true },
      },
      audit_log: {},
      ar_assets: {
        old: { status: 'archived', title: 'Old', purge_after: new Date(Date.now() - DAY) },
        fresh: { status: 'archived', title: 'Fresh', purge_after: new Date(Date.now() + 5 * DAY) },
        live: { status: 'published', title: 'Live' },
      },
    },
    routes: { '/api/ar': 'routes/ar_assets' },
  });
});
after(() => t.close());

test('a non-approver opening the list purges nothing', async () => {
  const [s] = await t.call('GET', '/api/ar/assets', { token: token({ id: 'up', role: 'content_manager' }) });
  assert.equal(s, 200);
  assert.ok(t.db.get('ar_assets', 'old'));
});

test('an approver opening the list purges only expired archived assets, audited', async () => {
  const [s, j] = await t.call('GET', '/api/ar/assets', { token: token({ id: 'appr', role: 'content_manager' }) });
  assert.equal(s, 200);
  assert.equal(t.db.get('ar_assets', 'old'), undefined);
  assert.ok(t.db.get('ar_assets', 'fresh'));
  assert.ok(t.db.get('ar_assets', 'live'));
  assert.ok(!j.data.some((a) => a.id === 'old'));
  assert.ok(t.db.all('audit_log').some((a) => a.action === 'ar_asset_purged' && a.detail.auto === true));
  assert.ok(deleted.length > 0);
});
