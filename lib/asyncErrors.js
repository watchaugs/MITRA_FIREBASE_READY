'use strict';
// D6 — one error path for every async route.
//
// Express 4 does not catch a rejected promise from an `async` handler: the
// request hangs until Cloud Run times it out, and Node only logs an
// "Unhandled rejection". This sends such errors to the app's global error
// handler (server.js), which logs them and answers 500 with a request id and
// no internal detail in production. Express 5 does the same on its own.
//
// It patches Express 4's Layer once, at start-up (same approach as the
// express-async-errors package, without the extra dependency). Handlers that
// already catch their errors are unaffected.
const Layer = require('express/lib/router/layer');
const log = require('./logger');

if (!Layer.prototype._mitraAsyncPatched) {
  const original = Layer.prototype.handle_request;
  Layer.prototype.handle_request = function handle(req, res, next) {
    const fn = this.handle;
    if (fn.length > 3) return original.call(this, req, res, next); // not a request handler
    let nextCalled = false;
    const once = (err) => { nextCalled = true; return next(err); };
    let ret;
    try {
      ret = fn(req, res, once);
    } catch (err) {
      return once(err);
    }
    if (ret && typeof ret.then === 'function' && typeof ret.catch === 'function') {
      ret.catch((err) => {
        // The handler already moved on (called next) or answered: log only.
        if (nextCalled || res.headersSent) {
          log.error({ err: err && err.message, path: req.path, reqId: req.id }, 'Error after the response was sent');
          return;
        }
        once(err || new Error('Request failed'));
      });
    }
    return undefined;
  };
  Layer.prototype._mitraAsyncPatched = true;
}

module.exports = {};
