'use strict';
// ── Rebuild a student's progress copy from what the server already holds ────
// Used when a student's progress copy (student_progress/{uid}) is missing or
// older than their real progress (e.g. the app's data was cleared before the
// phone uploaded it).
//
// Built ONLY from records that prove something:
//   • quiz_attempts (student_id == uid): best % per quiz = max(score/max_score).
//     The app keeps its best % under the same quiz id (the set key), so this
//     is exact for every attempt that reached the server.
//   • the ids of quizzes taken and AR lessons opened (quiz_attempts and the
//     app's ar_views telemetry: ar_id): the app shows a subject's hero once
//     one of its lessons or quizzes was opened ("engaged" ids).
// NOT rebuilt (the server never receives them): how much of each AR lesson's
// narration was heard (it unlocks quizzes), XP / streak / badges, hero cards.
//
// The result is stored under student_progress/{uid}.rebuild — a field the
// app never uploads over — and the app merges it max-wins at its next sign-in
// merge, so it can only raise progress, never lower it.

function pctOf(a) {
  const s = Number(a && a.score);
  const m = Number(a && a.max_score);
  if (!(m > 0) || !(s >= 0)) return null;
  return Math.max(0, Math.min(100, Math.round((s / m) * 100)));
}

/**
 * @param {object[]} attempts   quiz_attempts docs of ONE student
 * @param {object[]} arEvents   ar_views telemetry events of the same student
 * @returns {{ modules: object, fun: { engaged: string[] }, counts: object }}
 */
function buildRebuild(attempts, arEvents) {
  const modules = {};
  const engaged = new Set();
  let usedAttempts = 0;
  for (const a of attempts || []) {
    const id = String((a && a.quiz_id) || '').trim();
    if (!id) continue;
    engaged.add(id);
    const p = pctOf(a);
    if (p === null) continue;
    usedAttempts++;
    if (!modules[id] || p > modules[id].best) modules[id] = { best: p };
  }
  let usedAr = 0;
  for (const e of arEvents || []) {
    const id = String((e && (e.ar_id || e.topic_id)) || '').trim();
    if (!id) continue;
    if (e.event_type && e.event_type !== 'ar_start' && e.event_type !== 'ar_end') continue;
    usedAr++;
    engaged.add(id);
  }
  return {
    modules,
    fun: { engaged: [...engaged].sort() },
    counts: { quiz_attempts: usedAttempts, ar_events: usedAr, quizzes: Object.keys(modules).length, opened: engaged.size },
  };
}

/** Max-wins merge of a new rebuild into an earlier one (never lowers). */
function mergeRebuild(prev, next) {
  const modules = { ...((prev && prev.modules) || {}) };
  for (const [id, m] of Object.entries(next.modules || {})) {
    const old = modules[id] && Number(modules[id].best);
    if (!(old >= m.best)) modules[id] = { best: m.best };
  }
  const engaged = new Set([...(((prev && prev.fun) || {}).engaged || []), ...((next.fun || {}).engaged || [])]);
  return { modules, fun: { engaged: [...engaged].sort() } };
}

/** Short summary of a progress copy for the dashboard (no answers / texts). */
function summarizeProgress(d) {
  if (!d) return null;
  const toIso = (v) => (v && typeof v.toDate === 'function') ? v.toDate().toISOString() : (v ? new Date(v).toISOString() : null);
  const modules = d.modules || {};
  const ids = Object.keys(modules);
  const fun = d.fun || {};
  const profile = d.profile || {};
  return {
    updated_at: toIso(d.updatedAt),
    schema: d.schema || 1,
    xp: Number(profile.totalXp) || 0,
    streak_days: Number(profile.currentStreakDays) || 0,
    badges: Array.isArray(profile.unlockedBadges) ? profile.unlockedBadges.length : 0,
    quizzes_tried: ids.filter((k) => Number(modules[k] && modules[k].best) > 0).length,
    lessons_watched: ids.filter((k) => modules[k] && (modules[k].arSeen === true)).length,
    hero_cards: fun.cards && typeof fun.cards === 'object' ? Object.keys(fun.cards).length : 0,
    rebuilt_at: d.rebuild ? toIso(d.rebuild.at) : null,
  };
}

module.exports = { buildRebuild, mergeRebuild, summarizeProgress, pctOf };
