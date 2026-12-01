'use strict';
// F11: drop-in replacement for the GPL-3.0 package `country-state-city`.
// States come from public/mitra-states.js (already used by lib/states.js);
// districts come from data/lgd_districts.json, built from the Government of
// India's Local Government Directory (LGD) by scripts/build_lgd_districts.js.
const path = require('path');
const fs = require('fs');
const STATES = require('../public/mitra-states.js');

let _districts = null;
function districts() {
  if (_districts) return _districts;
  try {
    _districts = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'lgd_districts.json'), 'utf8'));
  } catch (_) { _districts = {}; }
  return _districts; // { "<STATE CODE>": [{ name, lgd_code }] }
}

const State = {
  getStatesOfCountry(country) {
    if (String(country).toUpperCase() !== 'IN') return [];
    return STATES.map(s => ({ isoCode: s.code, name: s.name, countryCode: 'IN' }));
  },
};

const City = {
  // Kept under the old name so callers need no change; returns LGD districts.
  getCitiesOfState(country, stateCode) {
    if (String(country).toUpperCase() !== 'IN') return [];
    return (districts()[String(stateCode).toUpperCase()] || [])
      .map(d => ({ name: d.name, lgd_code: d.lgd_code, stateCode, countryCode: 'IN' }));
  },
};

module.exports = { State, City };