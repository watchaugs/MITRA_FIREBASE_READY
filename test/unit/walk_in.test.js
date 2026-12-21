'use strict';
// Walk-in marker: a life-size model says so in its glTF scene extras.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readWalkIn } = require('../../lib/walk_in');

// Minimal GLB: header + JSON chunk (padded to 4 bytes), no BIN chunk.
function glb(gltf) {
  let json = Buffer.from(JSON.stringify(gltf), 'utf8');
  const pad = (4 - (json.length % 4)) % 4;
  json = Buffer.concat([json, Buffer.alloc(pad, 0x20)]);
  const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + json.length, 8);
  head.writeUInt32LE(json.length, 12);
  head.writeUInt32LE(0x4e4f534a, 16);
  return Buffer.concat([head, json]);
}
const asset = { version: '2.0' };

test('walk-in marker → space in metres', () => {
  const b = glb({ asset, scene: 0, scenes: [{ nodes: [], extras: { mitra: { walkIn: true, space: [28, 32], eyeHeight: 1.4 } } }] });
  assert.deepEqual(readWalkIn(b), { space: [28, 32] });
});

test('walk-in without a usable space still counts', () => {
  const b = glb({ asset, scenes: [{ extras: { mitra: { walkIn: true, space: [0, 'x'] } } }] });
  assert.deepEqual(readWalkIn(b), { space: [] });
});

test('uses the default scene, not always the first', () => {
  const b = glb({ asset, scene: 1, scenes: [{}, { extras: { mitra: { walkIn: true, space: [10.25, 12] } } }] });
  assert.deepEqual(readWalkIn(b), { space: [10.3, 12] });
});

test('ordinary models, other extras and bad files → null', () => {
  assert.equal(readWalkIn(glb({ asset, scenes: [{ nodes: [] }] })), null);
  assert.equal(readWalkIn(glb({ asset, scenes: [{ extras: { mitra: { walkIn: 'yes' } } }] })), null);
  assert.equal(readWalkIn(glb({ asset })), null);
  assert.equal(readWalkIn(Buffer.from('not a glb at all, just text')), null);
  assert.equal(readWalkIn(null), null);
  const cut = glb({ asset, scenes: [{ extras: { mitra: { walkIn: true } } }] }).subarray(0, 30);
  assert.equal(readWalkIn(cut), null);
});
