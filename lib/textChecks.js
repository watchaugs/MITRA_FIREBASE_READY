'use strict';
// Simple checks that let an English-only reviewer judge a machine translation:
// did every number survive, and how much of the meaning came back when the
// text was translated back into English? Used by notifications and policies.

// Indian-script digits (Devanagari, Bengali, Gurmukhi, Gujarati, Odia, Tamil,
// Telugu, Kannada, Malayalam, Arabic-Indic, Extended Arabic, Ol Chiki, Meetei) → 0-9.
const DIGIT_ZEROS = [0x0966, 0x09E6, 0x0A66, 0x0AE6, 0x0B66, 0x0BE6, 0x0C66, 0x0CE6, 0x0D66, 0x0660, 0x06F0, 0x1C50, 0xABF0];
function asciiDigits(s) {
  return String(s || '').replace(/[०-९০-৯੦-੯૦-૯୦-୯௦-௯౦-౯೦-೯൦-൯٠-٩۰-۹᱐-᱙꯰-꯹]/g,
    (ch) => { const c = ch.charCodeAt(0); return String(c - DIGIT_ZEROS.find((z) => c >= z && c <= z + 9)); });
}
// The numbers in a text, sorted: "7 days, 18 years" → "18|7".
const numSig = (t) => (asciiDigits(t).match(/\d+(?:[.,]\d+)?/g) || []).sort().join('|');
// Words of 3+ letters, compared by their first 5 letters so "intro" matches
// "introduction" and "protect" matches "protects".
const enWords = (t) => new Set((String(t || '').toLowerCase().match(/[a-z]{3,}/g) || []).map((w) => w.slice(0, 5)));
// Share of the English words that came back in the back-translation (0–1).
function match(english, back) {
  const A = enWords(english), B = enWords(back);
  if (!A.size) return 1;
  let hit = 0; A.forEach((w) => { if (B.has(w)) hit++; });
  return Math.round((hit / A.size) * 100) / 100;
}

module.exports = { asciiDigits, numSig, match };