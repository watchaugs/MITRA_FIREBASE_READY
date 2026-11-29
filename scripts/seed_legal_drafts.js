#!/usr/bin/env node
'use strict';
// ─────────────────────────────────────────────────────────────────────────────
// One-time start for Legal & Compliance → Policies: copies today's policy pages
// (public/privacy-policy.html, public/terms-of-service.html) into the ENGLISH
// DRAFT of each document, as plain text with "## " headings and "- " bullets.
// Nothing is published: a master admin reviews, edits and publishes on the
// dashboard.
//
// Runs on YOUR computer with the Admin SDK (same credentials as the server:
// FIREBASE_ADMIN_SDK_PATH in .env, or gcloud application-default login).
// Nothing runs on Cloud Run, nothing is scheduled. Firestore writes only.
//
//   node scripts/seed_legal_drafts.js           dry run: prints the text it would save
//   node scripts/seed_legal_drafts.js --apply   saves it (skips a document whose
//                                               English draft already has text)
// ─────────────────────────────────────────────────────────────────────────────
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { hashText } = require('../lib/legalDocs');

const PAGES = { privacy: 'privacy-policy.html', terms: 'terms-of-service.html' };

const decode = (s) => s
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&mdash;/g, '—').replace(/&ndash;/g, '–')
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const strip = (s) => decode(s.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t]+/g, ' ');

function htmlToText(html) {
  let b = (html.match(/<body[^>]*>([\s\S]*)<\/body>/i) || [, html])[1];
  b = b.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<footer[\s\S]*?<\/footer>/gi, '').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<h1[\s\S]*?<\/h1>/gi, '');
  const out = [];
  const re = /<(h2|h3|p|li|tr|div)[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = re.exec(b))) {
    const tag = m[1].toLowerCase();
    if (tag === 'h2' || tag === 'h3') { out.push('', '## ' + strip(m[2]).trim(), ''); continue; }
    if (tag === 'li') { out.push('- ' + strip(m[2]).trim().replace(/\n+/g, ' ')); continue; }
    if (tag === 'tr') {
      const cells = [...m[2].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => strip(c[1]).trim());
      if (cells.some(Boolean)) out.push('- ' + cells.join(' | '));
      continue;
    }
    if (tag === 'div' && /<(p|li|tr|h2|h3|div)[\s>]/i.test(m[2])) continue; // container
    const t = strip(m[2]).split('\n').map((x) => x.trim()).filter(Boolean).join('\n');
    if (t) out.push(t, '');
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

module.exports = { htmlToText };

if (require.main === module) {
  const APPLY = process.argv.includes('--apply');
  (async () => {
    const fb = require('../lib/firebase');
    await fb.init();
    const db = fb.getFirestore();
    for (const [doc, file] of Object.entries(PAGES)) {
      const text = htmlToText(fs.readFileSync(path.join(__dirname, '..', 'public', file), 'utf8'));
      const ref = db.collection('legal_drafts').doc(doc);
      const cur = await ref.collection('langs').doc('en').get();
      console.log(`\n===== ${doc} (${text.length} characters) =====\n${text.slice(0, 1500)}${text.length > 1500 ? '\n…' : ''}`);
      if (cur.exists && String(cur.data().text || '').trim()) { console.log(`→ ${doc}: English draft already has text — left as it is`); continue; }
      if (!APPLY) { console.log(`→ ${doc}: would save as the English draft (run with --apply)`); continue; }
      const now = new Date();
      await ref.collection('langs').doc('en').set({ text, reviewed: true, machine: false, updated_at: now, updated_by: 'seed_legal_drafts' });
      await ref.set({ en_hash: hashText(text), updated_at: now, updated_by: 'seed_legal_drafts' }, { merge: true });
      console.log(`→ ${doc}: saved as the English draft (not published)`);
    }
    process.exit(0);
  })().catch((e) => { console.error('Failed:', e.message); process.exit(2); });
}
