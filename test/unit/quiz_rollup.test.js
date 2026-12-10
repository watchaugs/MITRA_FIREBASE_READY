'use strict';
// lib/quiz_rollup with BigQuery stubbed: merges language copies, saves chunks.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { FakeFirestore } = require('../helpers/fakeFirestore');

const ROOT = path.join(__dirname, '..', '..');
const bqPath = require.resolve(path.join(ROOT, 'lib/bq'));
require.cache[bqPath] = { id: bqPath, filename: bqPath, loaded: true, exports: {
  FQ_TABLE: '`t`',
  runQuery: async (sql) => {
    if (sql.includes('quiz_language')) throw new Error('Unrecognized name: quiz_language');
    if (sql.includes('JSON_QUERY_ARRAY')) return [{ state: 'GJ', quiz_id: 'hi1', qid: 'q1', n: 6, wrong: 3 }, { state: 'Gujarat', quiz_id: 'en1', qid: 'q1', n: 4, wrong: 4 }];
    if (sql.includes('GROUP BY state, district')) return [
      { state: 'GJ', district: 'Surat', quiz_id: 'en1', class_grade: '8', subject: 'Science', lang: 'en', day: '2026-12-01', n: 2, score_sum: 1.5, b0: 0, b1: 0, b2: 1, b3: 1, passed: 2 },
      { state: 'Gujarat', district: 'Surat', quiz_id: 'hi1', class_grade: '8', subject: 'Science', lang: 'en', day: '2026-12-01', n: 1, score_sum: 0.5, b0: 0, b1: 0, b2: 1, b3: 0, passed: 1 },
    ];
    if (sql.includes('GROUP BY state')) return [{ state: 'GJ', d7: 1, d30: 2, d90: 2, d180: 2, dall: 2 }];
    if (sql.includes('WHERE student_id IS NOT NULL')) return [{ d7: 11, d30: 22, d90: 33, d180: 44 }];
    return [{ d7: 1, d30: 2, d90: 2, d180: 2, dall: 3 }];
  },
} };
const { buildQuizRollup } = require(path.join(ROOT, 'lib/quiz_rollup'));

test('rollup merges copies into the quiz and saves meta, rows and hardest', async () => {
  const db = new FakeFirestore({
    quizzes: { en1: { title: 'Cells', class_name: 'Class 8', subject: 'Science' }, hi1: { title: 'कोशिका', translation_group: 'en1' } },
    'quizzes/en1/questions': { a: { question_text: 'First?', sort_order: 1 } },
  });
  const r = await buildQuizRollup(db);
  assert.equal(r.rows, 1);                 // GJ + Gujarat, en1 + hi1 → one row
  const rows = db.all('analytics_quiz').find((d) => d.id === 'rows_0').rows;
  assert.equal(rows[0].n, 3);
  assert.equal(rows[0].s, 'Gujarat');
  const meta = db.all('analytics_quiz').find((d) => d.id === 'meta');
  assert.equal(meta.active_students.d7, 11);
  assert.equal(meta.students.Gujarat['30'], 2);
  const hard = db.all('analytics_quiz').find((d) => d.id === 'hard').rows;
  assert.equal(hard.length, 1);
  assert.equal(hard[0].n, 10); assert.equal(hard[0].w, 7);
  assert.equal(hard[0].t, 'First?');
});