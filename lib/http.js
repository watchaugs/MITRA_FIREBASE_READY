'use strict';
// D2 — small route helpers that were copied into several route files.
const { isAppCaller } = require('./release');
const { scopeState } = require('./stateScope');

/** Middleware: dashboard staff only (refuses the student/teacher app). */
const staffOnly = (req, res, next) => (isAppCaller(req)
  ? res.status(403).json({ error: 'Dashboard staff only' }) : next());

/** Body for a 403 when a state officer touches another state's record. */
const OUT_OF_STATE = (req) => ({ error: `Your account can only manage ${scopeState(req)}.` });

module.exports = { staffOnly, OUT_OF_STATE };
