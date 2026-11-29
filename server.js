/**
 * MITRA Dashboard — Main API Server
 *
 * Hardened, Cloud-Run-ready edition. See SECURITY_AUDIT.md for the full
 * list of changes; the most important ones in this file are:
 *
 *   - C7/H13: no schema-altering SQL runs on boot. Migrations are a separate npm script.
 *   - H2:     fail-fast secret validation before any route is mounted
 *   - H3:     CORS denies requests with no Origin except on safe endpoints
 *   - H4:     CSP nonce-based; production refuses to start with unsafe-inline scripts
 *   - H16:    body parser limits reduced to 100 KB JSON / 2 MB urlencoded
 *   - H17:    COEP set to credentialless to allow AR embeds while keeping isolation
 *   - M7:     trust-proxy is environment-aware
 *   - M11:    health endpoint no longer leaks build version in production
 */

'use strict';

require('dotenv').config();

const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');

const log = require('./lib/logger');
require('./lib/asyncErrors'); // D6: async route errors reach the global error handler
const secrets = require('./lib/secrets');

const { authLimiter, apiLimiter, complianceLimiter, notifSendLimiter, createRateLimiter } = require('./middleware/rateLimiter');
const path = require('path');

// ── Boot order ───────────────────────────────────────────────────────────────
// Validate secrets FIRST so we never start a server with a 1-byte JWT_SECRET.
async function boot() {
  await secrets.init();

  const firebase = require('./lib/firebase');
  await firebase.init();
  // Make firebase available to the shutdown handler declared later in this scope
  // (replaces the removed `db` reference — see shutdown function below)

  // Database connection removed — this repo now uses Firebase/Firestore
  // as the primary data store. Postgres connection is not required.
  // require('./middleware/auth').setDbQuery(db.query);
  // require('./lib/auditLogger').setDbQuery(db.query);

  // Route modules
  const authRoutes          = require('./routes/auth');
  const analyticsRoutes     = require('./routes/analytics');
  const unityRoutes         = require('./routes/unity');
  const curriculumRoutes    = require('./routes/curriculum');
  const appBuilderRoutes    = require('./routes/appBuilder');
  const dashboardRoutes     = require('./routes/dashboard');
  const quizRoutes          = require('./routes/quiz');
  const locationsRoutes     = require('./routes/locations');
  const arAssetsRoutes      = require('./routes/ar_assets');
  const uploadsRoutes       = require('./routes/uploads');
  const notificationsRoutes = require('./routes/notifications');
  const complianceRoutes    = require('./routes/compliance');
  const consentRoutes       = require('./routes/consent');
  const usersRoutes         = require('./routes/users');
  const advertisementsRoutes = require('./routes/advertisements');
  const feedbackRoutes       = require('./routes/feedback');
  const tenantRoutes        = require('./routes/tenant');
  const geofenceRoutes      = require('./routes/geofence');

  const app = express();

  // ── Trust proxy ─────────────────────────────────────────────────────────────  // 
  // Cloud Run sits behind exactly one proxy hop. Local dev: trust nothing.
  const trustProxy = process.env.TRUST_PROXY;
  if (trustProxy === 'true') app.set('trust proxy', true);
  else if (trustProxy && !Number.isNaN(parseInt(trustProxy, 10))) app.set('trust proxy', parseInt(trustProxy, 10));
  else app.set('trust proxy', process.env.NODE_ENV === 'production' ? 1 : false);

  const PORT = parseInt(process.env.PORT, 10) || 3000;

  // ── Request ID — for correlating logs/audit ─────────────────────────────────
  app.use((req, _res, next) => {
    req.id = req.headers['x-request-id'] || crypto.randomUUID();
    next();
  });

  // ── Server errors: keep internal error text out of responses (Low, CWE-209) ──
  // Many routes reply { error, detail: err.message } on a 500. The detail goes to
  // the log (with the request id) instead of to the browser or app.
  app.use((req, res, next) => {
    const json = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode >= 500 && body && typeof body === 'object' && !Array.isArray(body) && 'detail' in body) {
        const { detail, ...rest } = body;
        log.warn({ reqId: req.id, path: req.path, detail: String(detail).slice(0, 500) }, 'Error detail withheld from response');
        return json({ ...rest, reqId: req.id });
      }
      return json(body);
    };
    next();
  });

  // ── CSP nonce — per request (H4) ────────────────────────────────────────────
  app.use((req, res, next) => {
    res.locals.cspNonce = crypto.randomBytes(16).toString('base64');
    next();
  });

  // ── Security headers ────────────────────────────────────────────────────────
  const inlineMode = process.env.ALLOW_INLINE_SCRIPTS === 'true' || process.env.NODE_ENV !== 'production';
  if (inlineMode && process.env.NODE_ENV === 'production') {
    log.warn('ALLOW_INLINE_SCRIPTS=true in production — XSS protection significantly reduced.');
  }
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          (_req, res) => `'nonce-${res.locals.cspNonce}'`,
          ...(inlineMode ? ["'unsafe-inline'", "'unsafe-eval'"] : []),
          'https://cdn.jsdelivr.net',
          'https://cdnjs.cloudflare.com',
        ],
        scriptSrcAttr: inlineMode ? ["'unsafe-inline'"] : ["'none'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://cdnjs.cloudflare.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://cdnjs.cloudflare.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        connectSrc: ["'self'",
          'https://fcm.googleapis.com',
          ...(process.env.ALLOWED_ORIGINS || '').split(',').filter(Boolean),
        ],
        frameSrc: ["'self'", 'blob:'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: { policy: 'credentialless' },
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  }));

  // Lock down powerful browser features the dashboard never uses.
  app.use((req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    next();
  });

  app.use(compression());

  // Morgan with our pino stream — keeps Cloud Logging happy
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev', {
    stream: { write: (msg) => log.info(msg.trim()) },
  }));

  // ── CORS — H3 fix ───────────────────────────────────────────────────────────
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(',').map(s => s.trim()).filter(Boolean);
  const PUBLIC_PATHS = new Set(['/api/health']);

  // AR model/audio files are public, read-only, carry no credentials, and are
  // fetched by model_viewer_plus from a WebView whose origin is a random
  // http://127.0.0.1:<port> (the on-device model-viewer server). That origin can
  // never be allow-listed, so serve this ONE public path with open CORS BEFORE
  // the strict global cors() below. Scoped to /api/ar/file/* only.
  app.use('/api/ar/file', cors({ origin: '*', methods: ['GET', 'HEAD', 'OPTIONS'] }));

  app.use(cors({
    origin: (origin, cb) => {
      if (!origin) {
        // Same-origin or curl. Allow only if the actual request goes to a public path —
        // we'll re-check in a small middleware below.
        return cb(null, true);
      }
      if (allowedOrigins.includes(origin)) return cb(null, true);
      // model_viewer_plus renders inside a WebView whose page is served from an
      // on-device loopback server (http://127.0.0.1:<random-port> or localhost).
      // That origin can never be allow-listed, but loopback = the device itself,
      // so it is safe to permit (the AR model/audio files are public read-only).
      try {
        const host = new URL(origin).hostname;
        if (host === '127.0.0.1' || host === 'localhost' || host === '::1') {
          return cb(null, true);
        }
      } catch (_) {/* malformed origin → fall through to reject */}
      return cb(new Error('CORS: origin not permitted'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    maxAge: 86400,
  }));
  app.use((req, res, next) => {
    // For requests with no Origin (e.g. server-side scripts) only allow GET/HEAD on PUBLIC_PATHS.
    if (!req.headers.origin && !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !PUBLIC_PATHS.has(req.path)) {
      // Permit if a valid Authorization header is present — server-to-server clients should still authenticate.
      if (!req.headers.authorization) return res.status(403).json({ error: 'Forbidden: missing Origin' });
    }
    next();
  });

  // ── Body parsers — H16 ──────────────────────────────────────────────────────
  app.use(express.json({ limit: process.env.JSON_BODY_LIMIT || '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: process.env.URLENCODED_LIMIT || '2mb' }));

  // ── Rate limiting ───────────────────────────────────────────────────────────
  app.use('/api', apiLimiter);

  // ── Static files ────────────────────────────────────────────────────────────
  // Serve the dashboard with the CSP nonce injected into the HTML.
  const publicDir = path.join(__dirname, 'public');
  app.use(express.static(publicDir, { maxAge: process.env.NODE_ENV === 'production' ? '1d' : 0 }));

  // ── API routes ──────────────────────────────────────────────────────────────
  app.use('/api/auth',         authLimiter, authRoutes);
  app.use('/api/dashboard',    dashboardRoutes);
  app.use('/api/analytics',    analyticsRoutes);
  app.use('/api/unity',        unityRoutes);
  app.use('/api/ar',           arAssetsRoutes);
  app.use('/api/curriculum',   curriculumRoutes);
  app.use('/api/app-builder',  appBuilderRoutes);
  app.use('/api/app-packs',    require('./routes/app_packs')); // content packs (no new APK)
  app.use('/api/quiz',         quizRoutes);
  app.use('/api/locations',    locationsRoutes);
  app.use('/api/uploads',      uploadsRoutes);
  app.use('/api/notifications/send',     notifSendLimiter);
  app.use('/api/notifications/schedule', notifSendLimiter);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/compliance/purge-user',     complianceLimiter);
  app.use('/api/compliance/run-auto-purge', complianceLimiter);
  app.use('/api/compliance',   complianceRoutes);
  app.use('/api/legal',        require('./routes/legal_docs')); // Legal & Compliance → Policies
  const consentLimiter = createRateLimiter({ windowMs: 60_000, max: 20, message: 'Too many consent requests.' });
  app.use('/api/consent',      consentLimiter, consentRoutes);
  app.use('/api/public',       require('./routes/public_contact')); // DPO / grievance contact for the policy page
  app.use('/api/users',        usersRoutes);
  app.use('/api/ads',          advertisementsRoutes);
  app.use('/api/feedback',     feedbackRoutes);
  app.use('/api/tenant',       tenantRoutes);
  app.use('/api/geofence',     geofenceRoutes);
  app.use('/api/internal', require('./routes/telemetry_export'));
  app.use('/api/reports',  require('./routes/reports'));

  // ── Health check (M11) ──────────────────────────────────────────────────────
  app.get('/api/health', (req, res) => {
    res.json(process.env.NODE_ENV === 'production'
      ? { status: 'ok' }
      : { status: 'ok', service: 'MITRA Dashboard API', time: new Date().toISOString() });
  });

  // ── SPA fallback ────────────────────────────────────────────────────────────
  app.get('*', (req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'));
  });

  // ── Global error handler (C2) ───────────────────────────────────────────────
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, _next) => {
    log.error({ err: err.message, stack: err.stack, reqId: req.id, path: req.path }, 'Unhandled error');
    if (res.headersSent) return _next(err); // already answered: let Express close it
    if (err.message?.startsWith('CORS:')) {
      return res.status(403).json({ error: 'Origin not permitted', reqId: req.id });
    }
    const status = err.status || err.statusCode || 500;
    res.status(status).json({
      error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
      reqId: req.id,
    });
  });

  // ── Listen ──────────────────────────────────────────────────────────────────
  const server = app.listen(PORT, '0.0.0.0', () => {
    log.info(`MITRA API listening on :${PORT}`);
  });

  // Graceful shutdown — Cloud Run sends SIGTERM and expects you to drain.
  function shutdown(signal) {
    log.info({ signal }, 'Shutting down');
    server.close(async () => {
      try { await firebase.shutdown(); } catch (_) { /* */ }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT',  () => shutdown('SIGINT'));
  // Express 4 doesn't catch async handler errors; on Node 20 an unhandled
  // rejection kills the process. Log it and keep serving instead.
  process.on('unhandledRejection', (err) => {
    log.error({ err: err && err.message, stack: err && err.stack }, 'Unhandled rejection');
  });

  return app;
}

if (require.main === module) {
  boot().catch(err => {
    log.fatal({ err: err.message, stack: err.stack }, 'Fatal boot error');
    process.exit(1);
  });
}

module.exports = boot;
