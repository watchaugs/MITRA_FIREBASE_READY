'use strict';
// F11: build data/lgd_districts.json from the LGD district download.
// 1. Download "All Districts of India" as CSV from https://lgdirectory.gov.in
//    (Download Directory → District).
// 2. node scripts/build_lgd_districts.js path/to/districts.csv
const fs = require('fs');
const path = require('path');
const { findState } = require('../lib/states');

const file = process.argv[2];
if (!file) { console.error('Usage: node scripts/build_lgd_districts.js <lgd_districts.csv>'); process.exit(1); }

function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const rows = parseCsv(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
// LGD files can start with a title line — use the first row that has the column names.
const hi = Math.max(0, rows.findIndex(r => r.some(c => /district name/i.test(c))));
const head = rows[hi].map(h => h.trim().toLowerCase());
const col = (re) => head.findIndex(h => re.test(h));
const iState = col(/state name/), iDist = col(/district name/), iCode = col(/district code/);
if (iState < 0 || iDist < 0) { console.error('Could not find "State Name" / "District Name" columns. Headers:', head); process.exit(1); }

const out = {}; let n = 0, unknown = new Set();
for (const r of rows.slice(hi + 1)) {
  const st = findState((r[iState] || '').trim().replace(/^the\s+/i, ''));
  const name = (r[iDist] || '').trim();
  if (!name) continue;
  if (!st) { unknown.add(r[iState]); continue; }
  (out[st.code] = out[st.code] || []).push({ name, lgd_code: iCode >= 0 ? (r[iCode] || '').trim() : null });
  n++;
}
for (const k of Object.keys(out)) out[k].sort((a, b) => a.name.localeCompare(b.name));
fs.writeFileSync(path.join(__dirname, '..', 'data', 'lgd_districts.json'), JSON.stringify(out));
console.log('Wrote', n, 'districts for', Object.keys(out).length, 'states/UTs');
if (unknown.size) console.log('Unmatched state names (add aliases in public/mitra-states.js):', [...unknown]);