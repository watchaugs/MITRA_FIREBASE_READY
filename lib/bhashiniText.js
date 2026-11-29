'use strict';
// Long-text handling for Bhashini (moved from routes/ar_assets.js so the
// policy translation can use it too).
// Split text into sentence-sized chunks (~450 chars) so long scripts don't hit
// the engine's request limits; very long sentences are hard-wrapped.
function splitForBhashini(text, max = 450) {
  const sentences = String(text || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?।॥])\s+/);
  const out = [];
  let cur = '';
  for (const sn of sentences) {
    if (!sn) continue;
    if (cur && (cur.length + 1 + sn.length) > max) { out.push(cur); cur = sn; }
    else cur = cur ? cur + ' ' + sn : sn;
    while (cur.length > max) {
      let cut = cur.lastIndexOf(' ', max);
      if (cut < max / 2) cut = max;
      out.push(cur.slice(0, cut).trim());
      cur = cur.slice(cut).trim();
    }
  }
  if (cur) out.push(cur);
  return out;
}

module.exports = { splitForBhashini };
