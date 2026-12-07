'use strict';
// One quiz, many languages: status set on any copy applies to all copies;
// an unreviewed translation waits, then joins; analytics count one quiz.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, token } = require('../helpers/server');

let t;
const MA = token({ id: 'm1', role: 'master_admin' });

before(async () => {
  t = await startServer({
    seed: {
      dashboard_users: { m1: { role: 'master_admin', is_active: true } },
      audit_log: {},
      quizzes: {
        en1: { title: 'Cells', language: 'en', status: 'draft', translation_group: 'en1', subject: 'Science' },
        gu1: { title: 'કોષ', language: 'gu', status: 'draft', translation_group: 'en1', machine_translated: true,
               translation_review: { status: 'approved' } },
        hi1: { title: 'कोशिका', language: 'hi', status: 'submitted', translation_group: 'en1', machine_translated: true,
               translation_review: { status: 'pending' } },
        solo: { title: 'Solo', language: 'en', status: 'draft' },
      },
      quiz_attempts: {
        a1: { quiz_id: 'en1', student_id: 's1', score: 4, max_score: 5, app_language: 'en', completed_at: new Date().toISOString() },
        a2: { quiz_id: 'hi1', student_id: 's2', score: 2, max_score: 5, app_language: 'hi', completed_at: new Date().toISOString() },
      },
    },
    routes: { '/api/quiz': 'routes/quiz' },
  });
});
after(() => t.close());

test('publish on one language → all reviewed copies live, unreviewed waits', async () => {
  const [s, j] = await t.call('POST', '/api/quiz/gu1/publish', { token: MA });
  assert.equal(s, 200);
  assert.equal(j.copies, 3);
  assert.deepEqual(j.waiting_for_review, ['hi1']);
  const all = Object.fromEntries(t.db.all('quizzes').map((x) => [x.id, x]));
  assert.equal(all.en1.status, 'published');
  assert.equal(all.gu1.status, 'published');
  assert.equal(all.hi1.status, 'submitted');
  assert.equal(all.hi1.pending_status, 'published');
  assert.equal(all.solo.status, 'draft');
});

test('approving the waiting translation → it joins (live)', async () => {
  const [s, j] = await t.call('POST', '/api/quiz/hi1/review', { token: MA, body: { decision: 'approve' } });
  assert.equal(s, 200);
  assert.equal(j.status, 'published');
  const hi = t.db.all('quizzes').find((x) => x.id === 'hi1');
  assert.equal(hi.status, 'published');
  assert.equal(hi.pending_status, null);
});

test('pause from a translation → every language paused', async () => {
  const [s] = await t.call('POST', '/api/quiz/hi1/pause', { token: MA });
  assert.equal(s, 200);
  const st = t.db.all('quizzes').filter((x) => x.translation_group === 'en1').map((x) => x.status);
  assert.deepEqual([...new Set(st)], ['paused']);
});

test('analytics: attempts in two languages count as one quiz', async () => {
  const [s, j] = await t.call('GET', '/api/quiz/analytics?days=30', { token: MA });
  assert.equal(s, 200);
  assert.equal(j.top_quizzes.length, 1);
  assert.equal(j.top_quizzes[0].quiz_id, 'en1');
  assert.equal(j.top_quizzes[0].attempts, 2);
  assert.deepEqual(j.top_quizzes[0].by_language.map((x) => x.language).sort(), ['en', 'hi']);
});

test('bulk archive of one copy archives every language; delete stays per copy', async () => {
  let [s] = await t.call('POST', '/api/quiz/bulk-action', { token: MA, body: { action: 'archive', quizIds: ['gu1'] } });
  assert.equal(s, 200);
  const st = t.db.all('quizzes').filter((x) => x.translation_group === 'en1').map((x) => x.status);
  assert.deepEqual([...new Set(st)], ['archived']);
  [s] = await t.call('POST', '/api/quiz/bulk-action', { token: MA, body: { action: 'delete', quizIds: ['solo'] } });
  assert.equal(s, 200);
  assert.equal(t.db.all('quizzes').length, 3);
});

test('CSV export uses the filters', async () => {
  const [s, text] = await t.call('GET', '/api/quiz/analytics/export?format=csv&language=hi', { token: MA });
  assert.equal(s, 200);
  const lines = String(text).trim().split('\r\n');
  assert.equal(lines.length, 2); // header + the Hindi attempt only
  assert.match(lines[1], /"en1"/);
});