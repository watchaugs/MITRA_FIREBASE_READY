'use strict';
// Stored version numbers (given once, never reused), state-first list, counts.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, token } = require('../helpers/server');

let t;
const MA = token({ id: 'm1', role: 'master_admin' });
const KEY = 'GJ|8|science|cells';

before(async () => {
  t = await startServer({
    seed: {
      dashboard_users: { m1: { role: 'master_admin', is_active: true } },
      audit_log: {},
      quizzes: {
        old2: { title: 'B', class_name: 'Class 8', subject: 'Science', topic: 'Cells', target_states: ['GJ'], status: 'draft', created_at: '2026-02-01T00:00:00Z' },
        old1: { title: 'A', class_name: 'Class 8', subject: 'Science', topic: 'Cells', target_states: ['GJ'], status: 'live', created_at: '2026-01-01T00:00:00Z' },
        old1hi: { title: 'A-hi', language: 'hi', class_name: 'Class 8', subject: 'Science', topic: 'Cells', target_states: ['GJ'], status: 'live', translation_group: 'old1', created_at: '2026-03-01T00:00:00Z' },
        nat: { title: 'N', class_name: 'Class 9', subject: 'Maths', topic: 'Sets', target_states: [], status: 'draft', created_at: '2026-01-05T00:00:00Z' },
        rj: { title: 'R', class_name: 'Class 8', subject: 'Science', topic: 'Cells', target_states: ['RJ'], status: 'draft', created_at: '2026-01-05T00:00:00Z' },
      },
    },
    routes: { '/api/quiz': 'routes/quiz' },
  });
});
after(() => t.close());
const Q = (id) => t.db.all('quizzes').find((x) => x.id === id);

test('backfill numbers in creation order; a translation shares its quiz number', async () => {
  const [s, j] = await t.call('POST', '/api/quiz/versions/backfill', { token: MA, body: {} });
  assert.equal(s, 200);
  assert.equal(j.numbered, 5);
  assert.equal(Q('old1').version_no[KEY], 1);
  assert.equal(Q('old1hi').version_no[KEY], 1);
  assert.equal(Q('old2').version_no[KEY], 2);
  assert.equal(Q('nat').version_no['*|9|maths|sets'], 1);
});

test('a new quiz gets the next number; a deleted number is never reused', async () => {
  let [s, j] = await t.call('POST', '/api/quiz', { token: MA, body: { title: 'C', class_name: '8', subject: 'Science', topic: 'Cells', target_states: ['GJ'] } });
  assert.equal(s, 201);
  const c = j.id;
  assert.equal(Q(c).version_no[KEY], 3);
  [s] = await t.call('POST', '/api/quiz/bulk-action', { token: MA, body: { action: 'delete', quizIds: [c] } });
  assert.equal(s, 200);
  [s, j] = await t.call('POST', '/api/quiz', { token: MA, body: { title: 'D', class_name: 'Class 8', subject: 'science ', topic: 'cells', target_states: ['GJ'] } });
  assert.equal(Q(j.id).version_no[KEY], 4);
});

test('moving a quiz to another topic gives it a number there', async () => {
  const [s] = await t.call('PUT', '/api/quiz/old2', { token: MA, body: { topic: 'Tissues' } });
  assert.equal(s, 200);
  assert.equal(Q('old2').version_no['GJ|8|science|tissues'], 1);
});

test('state-first list: that state plus all-states quizzes only', async () => {
  const [s, j] = await t.call('GET', '/api/quiz?state=GJ', { token: MA });
  assert.equal(s, 200);
  const ids = j.data.map((q) => q.id);
  assert.ok(ids.includes('old1') && ids.includes('nat'));
  assert.ok(!ids.includes('rj'));
  const [, n] = await t.call('GET', '/api/quiz?state=*', { token: MA });
  assert.deepEqual(n.data.map((q) => q.id), ['nat']);
});

test('tile counts come from the server', async () => {
  const [s, j] = await t.call('GET', '/api/quiz/stats', { token: MA });
  assert.equal(s, 200);
  assert.equal(j.total, t.db.all('quizzes').length);
  assert.equal(j.live, 2);
});