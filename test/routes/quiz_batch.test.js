'use strict';
// Bug-hunt fix: a retried quiz-attempt upload must not create duplicates.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, token } = require('../helpers/server');

let t;
const ST = token({ id: 's1', role: 'student', state: 'Gujarat' });

before(async () => {
  t = await startServer({ seed: { quiz_attempts: {} }, routes: { '/api/quiz': 'routes/quiz' } });
});
after(() => t.close());

test('sending the same attempts twice stores them once', async () => {
  const attempts = [
    { quiz_id: 'q1', student_id: 's1', score: 3, max_score: 5, completed_at: '2026-11-20T10:00:00.123456' },
    { quiz_id: 'q1', student_id: 's1', score: 4, max_score: 5, completed_at: '2026-11-21T10:00:00.654321' },
  ];
  for (let i = 0; i < 2; i++) {
    const [s, j] = await t.call('POST', '/api/quiz/attempts/batch', { token: ST, body: { attempts } });
    assert.equal(s, 200);
    assert.equal(j.count, 2);
  }
  assert.equal(t.db.all('quiz_attempts').length, 2);
});

test('another student’s attempts are still rejected', async () => {
  const [, j] = await t.call('POST', '/api/quiz/attempts/batch', {
    token: ST, body: { attempts: [{ quiz_id: 'q1', student_id: 'other', completed_at: '2026-11-22T10:00:00' }] },
  });
  assert.equal(j.rejected, 1);
  assert.equal(t.db.all('quiz_attempts').filter((a) => a.student_id === 'other').length, 0);
});
