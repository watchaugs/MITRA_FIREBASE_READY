'use strict';
// ═══════════════════════════════════════════════════════════════════════════
// Legal documents (Privacy Policy, Terms of Service) published from
// Legal & Compliance → Policies.
//
// Firestore layout (one document per language, so 23 languages never hit the
// 1 MiB document limit):
//   legal_drafts/{doc}                 { external_url, en_hash, updated_at, updated_by }
//   legal_drafts/{doc}/langs/{lang}    { text, reviewed, machine, source_hash, updated_at, updated_by }
//   legal_published/{doc}              { version, published_at, published_by, external_url,
//                                        languages, requires_reconsent }
//   legal_published/{doc}/langs/{lang} { text, version }
//   legal_versions/{doc}_v{n}          the same, kept unchanged for audit
//   legal_versions/{doc}_v{n}/langs/{lang}
// Readable by anyone: legal_published (a published policy is public).
// Everything else: server only.
// ═══════════════════════════════════════════════════════════════════════════
const crypto = require('crypto');

const DOCS = ['privacy', 'terms'];
// The app's languages (lib/main.dart supportedLocales).
const LANGS = ['en', 'as', 'bn', 'brx', 'doi', 'gu', 'hi', 'kn', 'ks', 'kok', 'mai', 'ml', 'mni',
  'mr', 'ne', 'or', 'pa', 'sa', 'sat', 'sd', 'ta', 'te', 'ur'];
// A new published Privacy Policy needs the student's consent again;
// a new Terms version only shows a notice in the app.
const REQUIRES_RECONSENT = { privacy: true, terms: false };
const MAX_CHARS = 60000; // per language (~180 KB in Indic scripts)

const hashText = (s) => crypto.createHash('sha256').update(String(s || '')).digest('hex').slice(0, 16);

// Which draft languages go into a publish: English always (it must be filled),
// other languages only if ticked "Reviewed" against the CURRENT English text.
// A translation reviewed against older English is left out, so the app shows
// English instead of an out-of-date translation.
function publishPlan(langDocs) {
  const en = langDocs.en;
  if (!en || !String(en.text || '').trim()) return { error: 'Write the English text first' };
  const enHash = hashText(en.text);
  const include = ['en'], skipped = [];
  for (const lang of LANGS) {
    if (lang === 'en') continue;
    const d = langDocs[lang];
    if (!d || !String(d.text || '').trim()) continue;
    if (!d.reviewed) skipped.push({ lang, reason: 'not reviewed' });
    else if (d.source_hash !== enHash) skipped.push({ lang, reason: 'English changed after review' });
    else include.push(lang);
  }
  return { enHash, include, skipped };
}

module.exports = { DOCS, LANGS, REQUIRES_RECONSENT, MAX_CHARS, hashText, publishPlan };
