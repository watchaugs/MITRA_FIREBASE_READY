#!/usr/bin/env node
'use strict';
// ═══════════════════════════════════════════════════════════════════════════
// scripts/build_district_boundaries.js
//
// Turns the official Survey of India / NIC district boundary layer into
// data/india_districts.geojson, the file /api/geofence/locate reads.
//
// Every district is renamed to its LGD name (data/lgd_districts.json), the same
// list the app, dashboard and telemetry already use, so "Gurgaon" in the map
// and "Gurugram" in the records are the same district.
//
// Step 1 (once) — simplify the official file to ~100 m and convert to GeoJSON:
//   npx mapshaper "<official file>.shp" -proj wgs84 -simplify interval=100 keep-shapes ^
//       -o format=geojson precision=0.0001 districts_simplified.geojson
//   (a .geojson input works the same way in place of the .shp)
//
// Step 2 — check (writes nothing), then write:
//   node scripts/build_district_boundaries.js districts_simplified.geojson
//   node scripts/build_district_boundaries.js districts_simplified.geojson --write
//
// Options:
//   --state-field=NAME     property holding the State name   (auto-detected)
//   --district-field=NAME  property holding the district name (auto-detected)
//   --lgd-field=NAME       property holding the LGD district code, if the file has one.
//                          Used only when the code's district is in the same State
//                          and has a similar name (some files carry Census codes
//                          in an "LGD" column — those are then ignored safely).
//   --map=fixes.json       manual name fixes: { "Haryana|Gurgaon": "Gurugram", ... }
//                          A value of null keeps the area but marks its district as
//                          UNCERTAIN (map older than LGD, e.g. a district since split):
//                          students there get the State's district list.
//                          { "Delhi|NAZUL": null }
//   Areas with no State in the file (disputed patches) are kept as uncertain too.
//   --allow-unmatched      write even if some districts have no LGD match
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');
const { toName, toCode } = require('../lib/states');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'data', 'india_districts.geojson');
const LGD = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'lgd_districts.json'), 'utf8'));

const args = process.argv.slice(2);
const opt = (k) => { const a = args.find(x => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const flag = (k) => args.includes(`--${k}`);
const input = args.find(a => !a.startsWith('--'));
if (!input) {
  console.error('Usage: node scripts/build_district_boundaries.js <simplified.geojson> [--write]');
  process.exit(1);
}

const fc = JSON.parse(fs.readFileSync(input, 'utf8'));
const feats = (fc.features || []).filter(f => f && f.geometry
  && (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon'));
if (!feats.length) { console.error('No polygon features found in', input); process.exit(1); }

// ── Which properties hold the State / district / LGD code ────────────────────
const keys = Object.keys(feats[0].properties || {});
const findKey = (given, guesses) => {
  if (given) return given;
  const low = keys.map(k => k.toLowerCase());
  for (const g of guesses) { const i = low.indexOf(g); if (i >= 0) return keys[i]; }
  return null;
};
const stateKey = findKey(opt('state-field'), ['state', 'state_name', 'st_nm', 'stname', 'state_ut', 'statename', 'st_name', 'name_1']);
const distKey = findKey(opt('district-field'), ['district', 'district_name', 'dtname', 'dist_name', 'districtname', 'dt_name', 'name_2', 'distname']);
const lgdKey = findKey(opt('lgd-field'), ['lgd_code', 'lgd_dist_code', 'district_lgd', 'lgd']);
if (!stateKey || !distKey) {
  console.error('Could not find the State/district properties. Properties in this file:', keys.join(', '));
  console.error('Re-run with --state-field=... --district-field=...');
  process.exit(1);
}
console.log(`Using properties: state="${stateKey}", district="${distKey}"${lgdKey ? `, lgd="${lgdKey}"` : ''}`);

// ── Name matching ────────────────────────────────────────────────────────────
const fixes = opt('map') ? JSON.parse(fs.readFileSync(opt('map'), 'utf8')) : {};
// State names some official files use that MITRA's State list doesn't.
const STATE_ALIASES = { keralam: 'Kerala' };
const norm = (s) => String(s || '').toLowerCase().replace(/&/g, 'and')
  .replace(/\bdistrict\b/g, '').replace(/[^a-z0-9]/g, '');
function lev(a, b) {
  const m = a.length, n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[m][n];
}
const byLgdCode = new Map();
for (const [code, list] of Object.entries(LGD)) for (const d of list) byLgdCode.set(String(d.lgd_code), { code, d });

const out = [];
const uncertain = [];
const unmatched = [];
const fuzzy = [];
const badState = new Set();
for (const f of feats) {
  const p = f.properties || {};
  const rawState = String(p[stateKey] || '').trim();
  const rawDist = String(p[distKey] || '').trim();
  // Keep 4 decimals (~11 m) — more is noise after simplification.
  const r4 = (v) => Math.round(v * 1e4) / 1e4;
  const roundRings = (rings) => rings.map(ring => ring.map(([x, y]) => [r4(x), r4(y)]));
  const geometry = { type: f.geometry.type, coordinates: f.geometry.type === 'Polygon'
    ? roundRings(f.geometry.coordinates) : f.geometry.coordinates.map(roundRings) };
  const keepUncertain = (state, stateCode, note) => {
    uncertain.push(note);
    out.push({ type: 'Feature', properties: { state, state_code: stateCode, district: null, lgd_code: null, note }, geometry });
  };

  if (!rawState) { keepUncertain(null, null, `(no State) ${p.REMARKS || rawDist || ''}`.trim()); continue; }
  const stateForm = STATE_ALIASES[rawState.toLowerCase()] || rawState;
  const stateName = toName(stateForm);
  const code = toCode(stateForm);
  if (!code) { badState.add(rawState); continue; }
  const list = LGD[code] || [];
  let match = null;

  // 0. Manual fix (null = leave this area out on purpose)
  const fixKey = [`${stateName}|${rawDist}`, `${rawState}|${rawDist}`].find(k => k in fixes);
  if (fixKey && fixes[fixKey] == null) { keepUncertain(stateName, code, `${stateName}|${rawDist}`); continue; }
  if (fixKey) match = list.find(d => norm(d.name) === norm(fixes[fixKey])) || null;
  // 1. LGD code in the file — only if it points into the SAME State with a
  //    similar name (guards against Census codes in an "LGD" column).
  if (!match && lgdKey && p[lgdKey] != null) {
    const hit = byLgdCode.get(String(p[lgdKey]).replace(/^0+/, ''));
    if (hit && hit.code === code) {
      const a = norm(hit.d.name), b = norm(rawDist);
      if (1 - lev(a, b) / Math.max(a.length, b.length, 1) >= 0.85) match = hit.d;
    }
  }
  // 3. Same name
  if (!match) match = list.find(d => norm(d.name) === norm(rawDist)) || null;
  // 4. Close spelling (reported for review)
  if (!match && norm(rawDist)) {
    let best = null, bestScore = 0;
    for (const d of list) {
      const a = norm(d.name), b = norm(rawDist);
      const score = 1 - lev(a, b) / Math.max(a.length, b.length);
      if (score > bestScore) { best = d; bestScore = score; }
    }
    if (best && bestScore >= 0.8) { match = best; fuzzy.push(`${stateName}: "${rawDist}" → "${best.name}"`); }
  }
  if (!match) { unmatched.push(`${stateName}|${rawDist}`); continue; }

  out.push({
    type: 'Feature',
    properties: { state: stateName, state_code: code, district: match.name, lgd_code: String(match.lgd_code) },
    geometry,
  });
}

// ── Report ───────────────────────────────────────────────────────────────────
const covered = new Set(out.filter(f => f.properties.district).map(f => `${f.properties.state_code}|${f.properties.lgd_code}`));
const missing = [];
for (const [code, list] of Object.entries(LGD)) {
  for (const d of list) if (!covered.has(`${code}|${d.lgd_code}`)) missing.push(`${toName(code) || code}|${d.name}`);
}
console.log(`\nFeatures read: ${feats.length}   matched: ${out.length - uncertain.length}   uncertain: ${uncertain.length}   LGD districts covered: ${covered.size}`);
if (uncertain.length) console.log(`\nKept as "district uncertain" (students there get the State's district list):\n  ${uncertain.join('\n  ')}`);
if (badState.size) console.log(`\nUnknown State names (fix with --state-field or in the file):\n  ${[...badState].join('\n  ')}`);
if (fuzzy.length) console.log(`\nMatched by close spelling — please check:\n  ${fuzzy.join('\n  ')}`);
if (unmatched.length) console.log(`\nNo LGD match (add to a --map file as "State|Map name": "LGD name"):\n  ${unmatched.join('\n  ')}`);
if (missing.length) console.log(`\nLGD districts with no boundary in this file (often newly created districts):\n  ${missing.join('\n  ')}`);

if (!flag('write')) { console.log('\nCheck only — nothing written. Add --write to save.'); process.exit(0); }
if ((unmatched.length || badState.size) && !flag('allow-unmatched')) {
  console.error('\nNot written: fix the unmatched names above (or add --allow-unmatched).');
  process.exit(1);
}
fs.writeFileSync(OUT, JSON.stringify({ type: 'FeatureCollection', features: out }));
console.log(`\nWritten ${OUT} (${(fs.statSync(OUT).size / 1048576).toFixed(1)} MB, ${out.length} features).`);
