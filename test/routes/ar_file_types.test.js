'use strict';
// GET /api/ar/file/:name — every narration format the dashboard stores must be
// served (Opus is the app's default narration; it was refused with 400).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'arfile-'));
process.env.UPLOAD_DIR = DIR;
fs.mkdirSync(path.join(DIR, 'ar_assets'), { recursive: true });
const BYTES = Buffer.from('OggS-test-narration-bytes');
fs.writeFileSync(path.join(DIR, 'ar_assets', 'x1_audio_gu.opus'), BYTES);
fs.writeFileSync(path.join(DIR, 'ar_assets', 'x1_audio_gu.m4a'), BYTES);

const { startServer } = require('../helpers/server');
let t;
before(async () => { t = await startServer({ seed: {}, routes: { '/api/ar': 'routes/ar_assets' } }); });
after(() => { t.close(); fs.rmSync(DIR, { recursive: true, force: true }); });

async function get(name, headers = {}) {
  const res = await fetch(`${t.base}/api/ar/file/${name}`, { headers });
  return { status: res.status, type: res.headers.get('content-type'), body: Buffer.from(await res.arrayBuffer()) };
}

test('Opus narration is served whole as audio/ogg', async () => {
  const r = await get('x1_audio_gu.opus');
  assert.equal(r.status, 200);
  assert.equal(r.type, 'audio/ogg');
  assert.deepEqual(r.body, BYTES);
});

test('Opus narration answers a byte range', async () => {
  const r = await get('x1_audio_gu.opus', { Range: 'bytes=0-3' });
  assert.equal(r.status, 206);
  assert.equal(r.body.toString(), 'OggS');
});

test('AAC narration is still served', async () => {
  assert.equal((await get('x1_audio_gu.m4a')).status, 200);
});