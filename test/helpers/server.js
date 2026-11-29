'use strict';
// ═══════════════════════════════════════════════════════════════════════════
// test/helpers/server.js — start the real route files against a fake Firestore.
//
//   const t = await startServer({ seed, routes: { '/api/auth': 'routes/auth' } });
//   const [status, body] = await t.call('POST', '/api/auth/login', { body, token });
//   t.db  → the FakeFirestore (inspect what was written)
//   t.mail → emails "sent" (to, kind, and the code/link)
//   firebaseTokens['FB1'] = { uid, phone_number } → a Firebase ID token the fake accepts
//   await t.close();
//
// lib/firebase and lib/mailer are replaced before any route loads, so tests
// never reach Google or send email. Each test file runs in its own process
// (node --test), so these replacements never leak between files.
// ═══════════════════════════════════════════════════════════════════════════

const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const { FakeFirestore } = require('./fakeFirestore');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-'.padEnd(48, 'x');
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh-secret-'.padEnd(48, 'y');
process.env.LOG_LEVEL = process.env.LOG_LEVEL || 'silent';
delete process.env.STORAGE_BUCKET;

const mail = [];
let db = new FakeFirestore();
// Firebase ID tokens the fake accepts: { 'token-string': { uid, phone_number } }
const firebaseTokens = {};
const verifyFirebase = async (tok) => {
  if (firebaseTokens[tok]) return firebaseTokens[tok];
  throw new Error('not a Firebase token');
};

function stub(modulePath, exportsObj) {
  const file = require.resolve(path.join(ROOT, modulePath));
  require.cache[file] = { id: file, filename: file, loaded: true, exports: exportsObj };
}

stub('lib/firebase', {
  getFirestore: () => db,
  getAuth: () => ({ verifyIdToken: verifyFirebase }),
  getStorage: () => ({}),
  verifyIdToken: verifyFirebase,
  createCustomToken: async () => 'custom-token',
  isInitialized: () => true,
  init: async () => {},
  shutdown: async () => {},
});

stub('lib/mailer', {
  sendMfaCode: async (o) => { mail.push({ kind: 'mfa', ...o }); return {}; },
  sendResetEmail: async (o) => { mail.push({ kind: 'reset', ...o }); return {}; },
  sendWelcomeEmail: async (o) => { mail.push({ kind: 'welcome', ...o }); return {}; },
  sendMail: async (o) => { mail.push({ kind: 'mail', ...o }); return {}; },
});

const express = require(path.join(ROOT, 'node_modules', 'express'));
const jwt = require(path.join(ROOT, 'node_modules', 'jsonwebtoken'));

/** Same rule as server.js: a 5xx reply never carries `detail`. */
function errorDetailGuard(req, res, next) {
  const json = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 500 && body && typeof body === 'object' && !Array.isArray(body) && 'detail' in body) {
      const { detail, ...rest } = body; // eslint-disable-line no-unused-vars
      return json(rest);
    }
    return json(body);
  };
  next();
}

/** A signed access token, like the ones auth.js issues. */
function token(claims, opts = {}) {
  return jwt.sign(claims, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h', ...opts });
}

async function startServer({ seed = {}, routes = {}, extra } = {}) {
  db = new FakeFirestore(seed);
  mail.length = 0;
  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use(errorDetailGuard);
  for (const [mount, mod] of Object.entries(routes)) app.use(mount, require(path.join(ROOT, mod)));
  if (extra) extra(app);
  const server = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  async function call(method, url, { body, token: tok, headers = {} } = {}) {
    const res = await fetch(base + url, {
      method,
      headers: { 'content-type': 'application/json', origin: 'https://test.local', ...(tok ? { authorization: `Bearer ${tok}` } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch (_) { json = text; }
    return [res.status, json, res];
  }
  return { db, mail, call, base, close: () => new Promise((ok) => server.close(ok)) };
}

module.exports = { startServer, token, firebaseTokens, ROOT };
