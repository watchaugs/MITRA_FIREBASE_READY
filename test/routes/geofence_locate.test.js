'use strict';
// /api/geofence/locate: district from the official boundaries, border-aware.
// Fixture: A (Haryana) | B (Delhi) side by side at lng 77.5; C (Haryana) below A;
// an uncertain Delhi area (district: null) east of B, from lng 78.
const path = require('path');
process.env.DISTRICTS_FILE = path.join(__dirname, '..', 'fixtures', 'districts_sample.geojson');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, token } = require('../helpers/server');

let t;
const S = token({ id: 's1', role: 'student' });
before(async () => {
  t = await startServer({ seed: { geofences: {} }, routes: { '/api/geofence': 'routes/geofence' } });
});
after(() => t.close());

const locate = (body) => t.call('POST', '/api/geofence/locate', { body, token: S });

test('deep inside a district: one district, no choice', async () => {
  const [st, b] = await locate({ lat: 28.25, lng: 77.25, acc: 20 });
  assert.equal(st, 200);
  assert.equal(b.district, 'A');
  assert.equal(b.state, 'Haryana');
  assert.equal(b.district_check, 'auto');
  assert.deepEqual(b.candidates, []);
});

test('approximate fix 1 km from a State border: only the two neighbouring districts', async () => {
  const [, b] = await locate({ lat: 28.25, lng: 77.49, acc: 2000 });
  assert.equal(b.district_check, 'border');
  assert.deepEqual(b.candidates.map(c => c.district), ['A', 'B']);
  assert.deepEqual(b.candidates.map(c => c.state), ['Haryana', 'Delhi']);
});

test('good fix 2 km from the border: certain', async () => {
  const [, b] = await locate({ lat: 28.25, lng: 77.48, acc: 20 });
  assert.equal(b.district_check, 'auto');
  assert.equal(b.district, 'A');
});

test('approximate fix (no acc sent) 2 km from the border: asks between the two', async () => {
  const [, b] = await locate({ lat: 28.25, lng: 77.48 });
  assert.equal(b.district_check, 'border');
  assert.equal(b.candidates.length, 2);
});

test('three-district corner: at most three choices', async () => {
  const [, b] = await locate({ lat: 28.01, lng: 77.49, acc: 2000 });
  assert.deepEqual(b.candidates.map(c => c.district), ['A', 'B', 'C']);
});

test('approximate fix 6 km inside: certain', async () => {
  const [, b] = await locate({ lat: 28.25, lng: 77.44, acc: 2000 });
  assert.equal(b.district_check, 'auto');
});

test('inside an uncertain area (map older than LGD): no guess, State only', async () => {
  const [, b] = await locate({ lat: 28.25, lng: 78.25, acc: 2000 });
  assert.equal(b.district_check, 'none');
  assert.equal(b.district, null);
  assert.equal(b.state, 'Delhi');
});

test('near an uncertain area: no guess either', async () => {
  const [, b] = await locate({ lat: 28.25, lng: 77.99, acc: 2000 });
  assert.equal(b.district_check, 'none');
  assert.equal(b.district, null);
});

test('bad input is refused', async () => {
  const [st] = await locate({ lat: 'x', lng: 77 });
  assert.equal(st, 400);
});
