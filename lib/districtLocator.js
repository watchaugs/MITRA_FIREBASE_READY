'use strict';
// ─────────────────────────────────────────────────────────────────────────────
// lib/districtLocator.js — which district (and State) a point is in, using the
// official Survey of India / NIC district boundaries in
// data/india_districts.geojson (built by scripts/build_district_boundaries.js).
//
// Border-aware: when the point is closer to a district border than the phone's
// reported accuracy, it returns the 2–3 districts the student could be in, so
// the app shows ONLY those (never the full list).
//
// "Uncertain" areas (district: null) — places where the official map is older
// than the current LGD districts (e.g. a district since split) or a disputed
// patch. In or near one, no district is guessed: check 'none', and the app
// shows the State's official district list.
//
// DPDP F1/F2: the point is used in memory only. Nothing here stores or logs a
// coordinate.
// ─────────────────────────────────────────────────────────────────────────────
const fs = require('fs');
const path = require('path');

const DEFAULT_FILE = path.join(__dirname, '..', 'data', 'india_districts.geojson');
const KM_PER_DEG_LAT = 110.574;
const MAX_CANDIDATES = 3;

let _cache = null;

function load(file = process.env.DISTRICTS_FILE || DEFAULT_FILE) {
  if (_cache) return _cache;
  try {
    const fc = JSON.parse(fs.readFileSync(file, 'utf8'));
    _cache = (fc.features || [])
      .filter(f => f && f.geometry && f.properties
        && (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon'))
      .map(f => {
        const polys = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates];
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const poly of polys) for (const ring of poly) for (const [x, y] of ring) {
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
        const p = f.properties;
        return {
          state: p.state || null,
          district: p.district || null, // null = uncertain area
          lgd_code: p.lgd_code != null ? String(p.lgd_code) : null,
          polys,
          bbox: [x0, y0, x1, y1],
        };
      });
  } catch (_) {
    _cache = [];
  }
  return _cache;
}

// For tests and after replacing the file.
function reset() { _cache = null; }

function inRing(lat, lng, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (((yi > lat) !== (yj > lat)) && (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}

// Inside the outer ring and not inside a hole.
function inside(lat, lng, polys) {
  for (const poly of polys) {
    if (!poly.length || !inRing(lat, lng, poly[0])) continue;
    let inHole = false;
    for (let h = 1; h < poly.length; h++) if (inRing(lat, lng, poly[h])) { inHole = true; break; }
    if (!inHole) return true;
  }
  return false;
}

// Shortest distance (km) from the point to any edge of the district.
// Local flat projection — accurate to well under 1% over a few km.
function edgeKm(lat, lng, polys) {
  const kx = 111.320 * Math.cos(lat * Math.PI / 180);
  const ky = KM_PER_DEG_LAT;
  let best = Infinity;
  for (const poly of polys) for (const ring of poly) {
    for (let i = 0; i + 1 < ring.length; i++) {
      const ax = (ring[i][0] - lng) * kx, ay = (ring[i][1] - lat) * ky;
      const bx = (ring[i + 1][0] - lng) * kx, by = (ring[i + 1][1] - lat) * ky;
      const dx = bx - ax, dy = by - ay;
      const len2 = dx * dx + dy * dy;
      let t = len2 ? -(ax * dx + ay * dy) / len2 : 0;
      t = Math.max(0, Math.min(1, t));
      const px = ax + t * dx, py = ay + t * dy;
      const d = Math.sqrt(px * px + py * py);
      if (d < best) best = d;
    }
  }
  return best;
}

/**
 * @param {number} lat
 * @param {number} lng
 * @param {number} radiusKm  how far the true position may be from the point
 *                           (phone accuracy + rounding + map simplification)
 * @returns {{available:boolean, check:'auto'|'border'|'none'|'unavailable',
 *            district:?string, state:?string, lgd_code:?string,
 *            candidates:Array<{district:string,state:?string,lgd_code:?string}>}}
 */
function locateDistrict(lat, lng, radiusKm) {
  const all = load();
  const none = { district: null, state: null, lgd_code: null, candidates: [] };
  if (!all.length) return { available: false, check: 'unavailable', ...none };

  const r = Math.max(0, Number(radiusKm) || 0);
  const dLat = r / KM_PER_DEG_LAT;
  const dLng = r / (111.320 * Math.cos(lat * Math.PI / 180));

  const near = [];
  for (const d of all) {
    const [x0, y0, x1, y1] = d.bbox;
    if (lng < x0 - dLng || lng > x1 + dLng || lat < y0 - dLat || lat > y1 + dLat) continue;
    const isIn = inside(lat, lng, d.polys);
    const edge = edgeKm(lat, lng, d.polys);
    if (isIn || edge <= r) near.push({ d, isIn, edge });
  }
  // The district the point is in first, then the nearest neighbours.
  near.sort((a, b) => (Number(b.isIn) - Number(a.isIn)) || ((a.isIn ? 0 : a.edge) - (b.isIn ? 0 : b.edge)));

  // One entry per district (a district can be several features).
  const seen = new Set();
  const uniq = [];
  for (const n of near) {
    const k = n.d.district ? `${n.d.state}|${n.d.district}`.toLowerCase() : `?${uniq.length}|${near.indexOf(n)}`;
    if (seen.has(k)) continue;
    seen.add(k);
    uniq.push(n);
  }
  // Not inside any mapped area (sea, gap), or in / near an uncertain area:
  // don't guess — the app shows the State's district list.
  if (!uniq.length || !uniq[0].isIn || uniq.some(n => !n.d.district)) {
    const st = uniq.length && uniq[0].isIn ? uniq[0].d.state : null;
    return { available: true, check: 'none', ...none, state: st };
  }

  const pick = (n) => ({ district: n.d.district, state: n.d.state, lgd_code: n.d.lgd_code });
  const top = pick(uniq[0]);
  // Only one district within reach (deep inside, or on a coast / national
  // border): certain.
  if (uniq.length === 1) return { available: true, check: 'auto', ...top, candidates: [] };
  return { available: true, check: 'border', ...top, candidates: uniq.slice(0, MAX_CANDIDATES).map(pick) };
}

module.exports = { locateDistrict, load, reset, _internal: { inside, edgeKm } };
