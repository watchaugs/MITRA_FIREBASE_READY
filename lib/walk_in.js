'use strict';
// ═══════════════════════════════════════════════════════════════════════════
// Walk-in models — "this model is life-size, walk inside it".
//
// A walk-in GLB says so INSIDE the file: its glTF scene's extras carry
//   { "mitra": { "walkIn": true, "space": [width, length], ... } }
// (metres). compressGlb keeps scene extras in both tiers, so the app reads
// the details (eye height, walkable areas) from the model itself. The
// dashboard only records the fact on the asset (walk_in), so the app's lesson
// list can badge the card and offer "Walk inside" from the same topic's
// tabletop lesson without downloading any model.
// ═══════════════════════════════════════════════════════════════════════════

const GLB_MAGIC = 0x46546c67; // 'glTF'
const JSON_CHUNK = 0x4e4f534a; // 'JSON'

/**
 * @param {Buffer} buf a .glb file
 * @returns {{ space: number[] } | null} null when the model is not walk-in
 *   (or not a readable GLB). space is [width, length] in metres, or [].
 */
function readWalkIn(buf) {
  try {
    if (!Buffer.isBuffer(buf) || buf.length < 20) return null;
    if (buf.readUInt32LE(0) !== GLB_MAGIC) return null;
    const len = buf.readUInt32LE(12);
    if (buf.readUInt32LE(16) !== JSON_CHUNK || 20 + len > buf.length) return null;
    const gltf = JSON.parse(buf.toString('utf8', 20, 20 + len));
    const scenes = Array.isArray(gltf.scenes) ? gltf.scenes : [];
    const scene = scenes[Number.isInteger(gltf.scene) ? gltf.scene : 0];
    const m = scene && scene.extras && scene.extras.mitra;
    if (!m || m.walkIn !== true) return null;
    const s = Array.isArray(m.space) ? m.space.map(Number) : [];
    const space = s.length === 2 && s.every(v => Number.isFinite(v) && v > 0)
      ? s.map(v => Math.round(v * 10) / 10)
      : [];
    return { space };
  } catch (_) {
    return null;
  }
}

module.exports = { readWalkIn };
