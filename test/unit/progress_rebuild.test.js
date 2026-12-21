'use strict';
// Rebuilding a student's progress copy from server records.
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildRebuild, mergeRebuild, summarizeProgress, pctOf } = require('../../lib/progress_rebuild');

test('best % per quiz from attempts', () => {
  const r = buildRebuild([
    { quiz_id: 'q1', score: 3, max_score: 10 },
    { quiz_id: 'q1', score: 8, max_score: 10 },
    { quiz_id: 'q2', score: 5, max_score: 5 },
  ], []);
  assert.deepEqual(r.modules, { q1: { best: 80 }, q2: { best: 100 } });
  assert.deepEqual(r.fun.engaged, ['q1', 'q2']);
  assert.equal(r.counts.quiz_attempts, 3);
});

test('bad attempts are skipped, quiz still counts as opened', () => {
  const r = buildRebuild([{ quiz_id: 'q1', score: 2, max_score: 0 }, { score: 1, max_score: 2 }], []);
  assert.deepEqual(r.modules, {});
  assert.deepEqual(r.fun.engaged, ['q1']);
  assert.equal(pctOf({ score: 7, max_score: 3 }), 100);
});

test('AR lessons opened come from ar_start / ar_end only', () => {
  const r = buildRebuild([], [
    { event_type: 'ar_start', ar_id: 'heart' },
    { event_type: 'ar_end', ar_id: 'heart' },
    { event_type: 'ar_init_failure', ar_id: 'lungs' },
    { event_type: 'ar_end', topic_id: 'cell' },
  ]);
  assert.deepEqual(r.fun.engaged, ['cell', 'heart']);
  assert.deepEqual(r.modules, {}); // watch % is not on the server
});

test('merge never lowers an earlier rebuild', () => {
  const m = mergeRebuild(
    { modules: { q1: { best: 90 }, q2: { best: 10 } }, fun: { engaged: ['a'] } },
    { modules: { q1: { best: 50 }, q2: { best: 60 } }, fun: { engaged: ['b'] } });
  assert.deepEqual(m.modules, { q1: { best: 90 }, q2: { best: 60 } });
  assert.deepEqual(m.fun.engaged, ['a', 'b']);
});

test('summary counts without answers', () => {
  const s = summarizeProgress({
    updatedAt: new Date('2026-12-20T10:00:00Z'),
    schema: 2,
    profile: { totalXp: 120, currentStreakDays: 3, unlockedBadges: ['x'] },
    modules: { a: { best: 40, arSeen: true, attempt: { answers: [1] } }, b: { best: 0, arSeen: false } },
    fun: { cards: { a: 20261201 } },
  });
  assert.deepEqual(s, {
    updated_at: '2026-12-20T10:00:00.000Z', schema: 2, xp: 120, streak_days: 3, badges: 1,
    quizzes_tried: 1, lessons_watched: 1, hero_cards: 1, rebuilt_at: null,
  });
  assert.equal(summarizeProgress(null), null);
});
