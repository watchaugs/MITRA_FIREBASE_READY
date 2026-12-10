'use strict';
// Quiz Analytics from the last Refresh: no 2,000 cap, filters, hardest questions.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, token } = require('../helpers/server');

let t;
const MA = token({ id: 'm1', role: 'master_admin' });
const today = new Date().toISOString().slice(0, 10);
const old = new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10);

before(async () => {
  t = await startServer({
    seed: {
      dashboard_users: { m1: { role: 'master_admin', is_active: true } },
      quizzes: { en1: { title: 'Cells', class_name: 'Class 8', subject: 'Science', status: 'live' } },
      analytics_quiz: {
        meta: { refreshed_at: '2026-12-10T10:00:00Z', chunks: 1, students: { '': { 7: 9, 30: 40, 90: 50, 180: 50, all: 60 }, Gujarat: { 7: 5, 30: 30, 90: 35, 180: 35, all: 40 } } },
        rows_0: { rows: [
          { s: 'Gujarat', d: 'Surat', q: 'en1', c: 'Class 8', sub: 'Science', l: 'gu', day: today, n: 3000, sum: 1800, b: [100, 400, 1500, 1000], p: 2500 },
          { s: 'Gujarat', d: 'Surat', q: 'en1', c: 'Class 8', sub: 'Science', l: 'en', day: today, n: 1000, sum: 700, b: [0, 100, 400, 500], p: 900 },
          { s: 'Rajasthan', d: 'Jaipur', q: 'en1', c: '8', sub: 'Science', l: 'hi', day: old, n: 500, sum: 250, b: [100, 150, 150, 100], p: 300 },
        ] },
        hard: { rows: [
          { s: 'Gujarat', q: 'en1', qid: 'q3', n: 100, w: 70, t: 'Which organelle…', title: 'Cells', c: 'Class 8', sub: 'Science' },
          { s: 'Rajasthan', q: 'en1', qid: 'q3', n: 50, w: 10, t: 'Which organelle…', title: 'Cells', c: 'Class 8', sub: 'Science' },
          { s: 'Gujarat', q: 'en1', qid: 'q1', n: 3, w: 3, t: 'too few', title: 'Cells', c: 'Class 8', sub: 'Science' },
        ] },
      },
    },
    routes: { '/api/quiz': 'routes/quiz' },
  });
});
after(() => t.close());

test('full numbers: more than 2,000 attempts, period filter', async () => {
  const [s, j] = await t.call('GET', '/api/quiz/analytics?source=full&days=30', { token: MA });
  assert.equal(s, 200);
  assert.equal(j.source, 'full');
  assert.equal(j.kpi.total_attempts, 4000);
  assert.equal(j.kpi.unique_students, 40);
  assert.equal(j.kpi.avg_score_pct, 62.5);
  assert.deepEqual(j.top_quizzes[0].by_language.map((x) => x.language), ['gu', 'en']);
});

test('a filter other than state/period: unique students not shown', async () => {
  const [, j] = await t.call('GET', '/api/quiz/analytics?source=full&days=180&language=hi', { token: MA });
  assert.equal(j.kpi.total_attempts, 500);
  assert.equal(j.kpi.unique_students, null);
  assert.equal(j.kpi.completion_rate, null);
});

test('hardest questions: all states merged, at least 5 answers, state filter', async () => {
  let [, j] = await t.call('GET', '/api/quiz/analytics?source=full&days=180', { token: MA });
  assert.equal(j.hardest.length, 1);
  assert.equal(j.hardest[0].wrong_pct, 53.3);
  [, j] = await t.call('GET', '/api/quiz/analytics?source=full&days=180&state=GJ', { token: MA });
  assert.equal(j.hardest[0].wrong_pct, 70);
  assert.equal(j.kpi.unique_students, 35);
});