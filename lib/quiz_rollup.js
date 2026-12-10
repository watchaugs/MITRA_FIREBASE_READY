'use strict';
// ════════════════════════════════════════════════════════════════════════════
// lib/quiz_rollup.js — full quiz numbers from BigQuery, saved at each manual
// 🔄 Refresh (never on page load, never on a schedule).
//
// Quiz Analytics used to read the newest 2,000 attempts from Firestore; the
// Dashboard tile counted the newest 5,000 session batches. This keeps:
//   analytics_quiz/meta     refreshed_at, unique quiz students per state and
//                           period, active students (7 and 30 days)
//   analytics_quiz/rows_<n> attempts by quiz × state × district × class ×
//                           subject × language × day (≤ 2,000 rows per doc)
//   analytics_quiz/hard     % answered wrong per question, hardest first
// A language copy's attempts count under its quiz (translation set).
// ════════════════════════════════════════════════════════════════════════════
const { runQuery, FQ_TABLE } = require('./bq');
const { toName } = require('./states');

const QUIZ = `event_collection='quiz_attempts' AND event_type='quiz_submit'`;
const TS = 'SAFE_CAST(timestamp AS TIMESTAMP)';
const CHUNK = 2000;
const WINDOWS = [7, 30, 90, 180];

function rowsSql(langExpr) {
  return `
    SELECT COALESCE(state,'') state, COALESCE(district,'') district, quiz_id,
      COALESCE(class_grade,'') class_grade, COALESCE(subject,'') subject,
      ${langExpr} lang,
      FORMAT_TIMESTAMP('%Y-%m-%d', ${TS}) day,
      COUNT(*) n, SUM(IFNULL(score_pct,0)) score_sum,
      COUNTIF(score_pct < 0.25) b0, COUNTIF(score_pct >= 0.25 AND score_pct < 0.5) b1,
      COUNTIF(score_pct >= 0.5 AND score_pct < 0.75) b2, COUNTIF(score_pct >= 0.75) b3,
      COUNTIF(score_pct >= 0.4) passed
    FROM ${FQ_TABLE}
    WHERE ${QUIZ} AND quiz_id IS NOT NULL
    GROUP BY state, district, quiz_id, class_grade, subject, lang, day`;
}
const windowCols = (expr) => WINDOWS.map(d =>
  `COUNT(DISTINCT IF(${expr} >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL ${d} DAY), student_id, NULL)) d${d}`).join(', ');

async function buildQuizRollup(db) {
  // Quiz copies → their quiz (set), for attempts saved under a copy's id.
  const qs = await db.collection('quizzes').limit(5000).get();
  const setOf = {}, quiz = {};
  qs.forEach(d => { const q = d.data(); setOf[d.id] = q.translation_group || d.id; quiz[d.id] = q; });

  // quiz_language exists once the one-time ALTER TABLE has run; else the
  // profile language is used.
  let raw;
  try { raw = await runQuery(rowsSql("COALESCE(quiz_language, language, '')")); }
  catch (_) { raw = await runQuery(rowsSql("COALESCE(language, '')")); }

  const [byState, overall, active, hardRaw] = await Promise.all([
    runQuery(`SELECT COALESCE(state,'') state, ${windowCols('ts')}, COUNT(DISTINCT student_id) dall
              FROM (SELECT state, student_id, ${TS} ts FROM ${FQ_TABLE} WHERE ${QUIZ}) GROUP BY state`),
    runQuery(`SELECT ${windowCols('ts')}, COUNT(DISTINCT student_id) dall
              FROM (SELECT student_id, ${TS} ts FROM ${FQ_TABLE} WHERE ${QUIZ})`),
    runQuery(`SELECT ${windowCols('ts')} FROM (SELECT student_id, ${TS} ts FROM ${FQ_TABLE} WHERE student_id IS NOT NULL)`),
    runQuery(`SELECT COALESCE(state,'') state, quiz_id, JSON_VALUE(r, '$.question_id') qid,
                COUNT(*) n, COUNTIF(JSON_VALUE(r, '$.correct') = 'false') wrong
              FROM ${FQ_TABLE}, UNNEST(SAFE.JSON_QUERY_ARRAY(mcq_responses)) r
              WHERE ${QUIZ} AND mcq_responses IS NOT NULL
              GROUP BY state, quiz_id, qid`).catch(() => []),
  ]);

  const st = (s) => (s ? (toName(s) || s) : '');
  const num = (v) => Number(v) || 0;
  // ── attempts rows (merged per quiz set) ──
  const merged = new Map();
  for (const r of raw || []) {
    const set = setOf[r.quiz_id] || r.quiz_id;
    const q = quiz[set] || quiz[r.quiz_id] || {};
    const row = { s: st(r.state), d: r.district || '', q: set, c: r.class_grade || q.class_name || '',
                  sub: r.subject || q.subject || '', l: String(r.lang || '').toLowerCase(), day: r.day || '' };
    const k = [row.s, row.d, row.q, row.c, row.sub, row.l, row.day].join('\u0001');
    const cur = merged.get(k) || Object.assign(row, { n: 0, sum: 0, b: [0, 0, 0, 0], p: 0 });
    cur.n += num(r.n); cur.sum += num(r.score_sum); cur.p += num(r.passed);
    cur.b[0] += num(r.b0); cur.b[1] += num(r.b1); cur.b[2] += num(r.b2); cur.b[3] += num(r.b3);
    merged.set(k, cur);
  }
  const rows = [...merged.values()];

  // ── unique quiz students per state and period; active students ──
  const win = (r) => Object.fromEntries([...WINDOWS.map(d => [String(d), num(r && r[`d${d}`])]), ['all', num(r && r.dall)]]);
  const students = { '': win(overall && overall[0]) };
  for (const r of byState || []) {
    const name = st(r.state);
    if (!name) continue;
    const w = win(r), cur = students[name];
    // Two spellings of one state can't be added (a student may be in both); keep the larger.
    students[name] = cur ? Object.fromEntries(Object.keys(w).map(k => [k, Math.max(w[k], cur[k])])) : w;
  }
  const act = (active && active[0]) || {};

  // ── hardest questions (merged per quiz set, with the question text) ──
  const hm = new Map();
  for (const r of hardRaw || []) {
    if (!r.qid) continue;
    const set = setOf[r.quiz_id] || r.quiz_id;
    const k = [st(r.state), set, r.qid].join('\u0001');
    const cur = hm.get(k) || { s: st(r.state), q: set, qid: String(r.qid), n: 0, w: 0 };
    cur.n += num(r.n); cur.w += num(r.wrong);
    hm.set(k, cur);
  }
  let hard = [...hm.values()].filter(h => h.n >= 5)
    .sort((a, b) => (b.w / b.n) - (a.w / a.n) || b.n - a.n).slice(0, 3000);
  // Question text from the quiz itself (q1 = first question by sort order).
  const texts = {};
  for (const set of [...new Set(hard.map(h => h.q))].slice(0, 300)) {
    try {
      const s = await db.collection('quizzes').doc(set).collection('questions').orderBy('sort_order').get();
      texts[set] = s.docs.map(d => String(d.data().question_text || '').slice(0, 160));
    } catch (_) { texts[set] = []; }
  }
  hard = hard.map(h => {
    const i = parseInt(String(h.qid).replace(/\D/g, ''), 10) - 1;
    const q = quiz[h.q] || {};
    return { ...h, t: (texts[h.q] || [])[i] || '', title: q.title_en || q.title || h.q,
             c: q.class_name || '', sub: q.subject || '' };
  });

  // ── save: chunks first, then meta, then drop chunks no longer used ──
  const col = db.collection('analytics_quiz');
  const old = await col.doc('meta').get();
  const oldChunks = old.exists ? (Number(old.data().chunks) || 0) : 0;
  const chunks = Math.ceil(rows.length / CHUNK);
  for (let i = 0; i < chunks; i++) await col.doc('rows_' + i).set({ rows: rows.slice(i * CHUNK, (i + 1) * CHUNK) });
  await col.doc('hard').set({ rows: hard });
  const refreshed_at = new Date().toISOString();
  await col.doc('meta').set({
    refreshed_at, chunks, row_count: rows.length, students,
    active_students: { d7: num(act.d7), d30: num(act.d30) },
  });
  for (let i = chunks; i < oldChunks; i++) await col.doc('rows_' + i).delete().catch(() => {});
  return { rows: rows.length, hard: hard.length, refreshed_at, hardRows: hard };
}

module.exports = { buildQuizRollup, WINDOWS };