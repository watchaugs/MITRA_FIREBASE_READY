'use strict';
// D6: errors thrown in async routes reach the global error handler instead of
// hanging the request.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
require(path.join(ROOT, 'lib', 'asyncErrors'));
const express = require(path.join(ROOT, 'node_modules', 'express'));
const { staffOnly, OUT_OF_STATE } = require(path.join(ROOT, 'lib', 'http'));

let server, base;
before(async () => {
  const app = express();
  const r = express.Router();
  r.get('/async-throw', async () => { await Promise.resolve(); throw new Error('boom'); });
  r.get('/sync-throw', () => { throw new Error('sync'); });
  r.get('/answered-then-throw', async (req, res) => { res.json({ ok: true }); await Promise.resolve(); throw new Error('late'); });
  r.get('/ok', async (req, res) => res.json({ ok: true }));
  r.get('/staff', (req, res, next) => { req.user = { role: req.query.role }; next(); }, staffOnly, (req, res) => res.json({ ok: true }));
  app.use(r);
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, _next) => {
    if (res.headersSent) return _next(err);
    res.status(500).json({ error: 'Internal server error' });
  });
  await new Promise((ok) => { server = app.listen(0, ok); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const get = async (p) => { const r = await fetch(base + p, { signal: AbortSignal.timeout(3000) }); return [r.status, await r.json()]; };

test('a rejected async route answers 500 instead of hanging', async () => {
  assert.deepEqual(await get('/async-throw'), [500, { error: 'Internal server error' }]);
});
test('sync throws and normal routes behave as before', async () => {
  assert.equal((await get('/sync-throw'))[0], 500);
  assert.deepEqual(await get('/ok'), [200, { ok: true }]);
});
test('an error after the answer is only logged; the client keeps its answer', async () => {
  assert.deepEqual(await get('/answered-then-throw'), [200, { ok: true }]);
  assert.deepEqual(await get('/ok'), [200, { ok: true }]);
});
test('staffOnly refuses the app roles only; OUT_OF_STATE names the officer’s state', async () => {
  assert.equal((await get('/staff?role=student'))[0], 403);
  assert.equal((await get('/staff?role=teacher'))[0], 403);
  assert.equal((await get('/staff?role=content_manager'))[0], 200);
  assert.match(OUT_OF_STATE({ user: { role: 'content_manager', assigned_state: 'Gujarat' } }).error, /^Your account can only manage /);
});
