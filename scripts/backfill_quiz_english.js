'use strict';
// One-time backfill for the English-first dashboard.
//  1. Every quiz gets title_en (own title if English → English quiz in its
//     translation group → Bhashini).
//  2. Every machine translation without review data gets it (English reference,
//     back-translation, checks, grade) and translation_review 'pending'.
// A quiz that fails (e.g. Bhashini error) is tried once more, then listed under
// "Could not process" and skipped; run the script again later to retry them.
// Usage (Cloud Shell, repo root, after `npm ci --omit=dev`):
//   GCP_PROJECT_ID=watchaugs-mitra BHASHINI_USER_ID=... BHASHINI_API_KEY=... node scripts/backfill_quiz_english.js [--dry-run]
const { init, getFirestore } = require('../lib/firebase');
const { _english: E } = require('../routes/quiz');
const bhashini = require('../lib/bhashini');

const DRY = process.argv.includes('--dry-run');
// --regrade=<id>,<id> : check these translations again (not ones already approved)
const REGRADE = ((process.argv.find(a => a.startsWith('--regrade=')) || '').split('=')[1] || '').split(',').map(s => s.trim()).filter(Boolean);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const why = (e) => {
  const r = e && e.response;
  const where = r && r.config && r.config.url ? ` at ${String(r.config.url).split('?')[0]}` : '';
  const body = r && r.data ? ' — ' + JSON.stringify(r.data).slice(0, 160) : '';
  return `${(e && e.message) || e}${where}${body}`;
};
const sig = (t) => (String(t).match(/\d+(?:[.,]\d+)?/g) || []).sort().join('|');
const words = (t) => new Set(String(t || '').toLowerCase().match(/[a-z]{3,}/g) || []);

async function processQuiz(db, q, all, report) {
  // 1. English title
  if (!q.title_en) {
    const en = await E._englishTitle(db, q, q.translation_group || null);
    if (en.title_en) { if (!DRY) await q.ref.update(en); q.title_en = en.title_en; report.titles++; }
    else report.noEnglish.push(`${q.id} — ${q.title}`);
  }
  // 2. Review data for machine translations made before the review step
  const redo = REGRADE.includes(q.id) && (q.translation_review || {}).status !== 'approved';
  if (q.machine_translated !== true || (q.translation_review && !redo)) return;
  const lang = E._langCode(q.language);
  const src = all.find(x => x.id === q.translated_from);
  const qDocs = (await q.ref.collection('questions').orderBy('sort_order').get()).docs;
  let grade = 'red', checks = [], reason = 'the quiz it was translated from no longer exists';
  const writes = [];
  if (src) {   // judged on the questions, not the title (old translations kept the English title)
    const srcCode = E._langCode(src.language);
    const srcDocs = (await src.ref.collection('questions').orderBy('sort_order').get()).docs;
    const refs = await E._englishRefs(db, srcDocs, srcCode, q.translation_group || null, !DRY);
    for (let i = 0; i < qDocs.length; i++) {
      const cur = qDocs[i].data(), ref = refs[i] || { question_text: '', options: [] };
      const back = { question_text: await E._tr(cur.question_text || '', lang, 'en'), options: [] };
      for (const o of (cur.options || [])) back.options.push(await E._tr(o, lang, 'en'));
      const srcQ = (srcDocs[i] && srcDocs[i].data()) || cur;
      const c = {
        script_ok: bhashini.isInScript([cur.question_text, ...(cur.options || [])].join(' '), lang),
        numbers_ok: sig([srcQ.question_text, ...(srcQ.options || [])].join(' ')) === sig([cur.question_text, ...(cur.options || [])].join(' ')),
        match: 0,
      };
      const A = words([ref.question_text, ...(ref.options || [])].join(' ')), B = words([back.question_text, ...back.options].join(' '));
      let hit = 0; A.forEach(w => { if (B.has(w)) hit++; });
      c.match = A.size ? Math.round((hit / A.size) * 100) / 100 : 1;
      checks.push(c);
      writes.push([qDocs[i].ref, { en_ref: { question_text: ref.question_text, options: ref.options || [] }, back_en: back, checks: c }]);
    }
    grade = E._grade(checks);
    const bad = (k) => checks.filter(c => !c[k]).length;
    reason = bad('script_ok') ? `${bad('script_ok')} question(s) not in ${lang} script`
      : bad('numbers_ok') ? `numbers changed in ${bad('numbers_ok')} question(s)`
      : `back-translation matches the English poorly (${Math.round(100 * checks.reduce((s, c) => s + c.match, 0) / (checks.length || 1))}%)`;
  }
  // Save only after every question worked, so a failure leaves the quiz untouched.
  if (!DRY) {
    for (const [ref, data] of writes) await ref.set(data, { merge: true });
    // Text not in its own language (e.g. Odia labelled Hindi) stays red.
    await q.ref.update({ translation_review: { status: 'pending', grade, legacy: true, created_at: new Date() } });
  }
  report.reviews++;
  if (grade === 'red') report.red.push(`${q.id} — ${q.title_en || q.title} [${lang}]: ${reason}`);
  if (['live', 'published'].includes(q.status)) report.liveUnreviewed.push(`${q.id} — ${q.title_en || q.title} [${lang}] (${grade})`);
}

(async () => {
  await init();                       // start Firebase (uses your gcloud login)
  const db = getFirestore();
  const snap = await db.collection('quizzes').get();
  const all = snap.docs.map(d => ({ ref: d.ref, id: d.id, ...d.data() }));
  const report = { titles: 0, reviews: 0, red: [], liveUnreviewed: [], noEnglish: [], failed: [] };
  console.log(`${DRY ? '[dry run — nothing is saved] ' : ''}Checking ${all.length} quizzes…`);

  let n = 0;
  for (const q of all) {
    n++;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try { await processQuiz(db, q, all, report); break; }
      catch (e) {
        if (attempt === 2) report.failed.push(`${q.id} — ${q.title_en || q.title} [${q.language || '?'}]: ${why(e)}`);
        else await sleep(3000);       // Bhashini sometimes fails once and then works
      }
    }
    if (n % 10 === 0) console.log(`  …${n} of ${all.length}`);
  }

  console.log(`\n${DRY ? '[dry run] ' : ''}English titles added: ${report.titles}`);
  console.log(`Translations given review data: ${report.reviews}`);
  console.log(`\nRED — do not approve (wrong language or numbers changed): ${report.red.length}`);
  report.red.forEach(l => console.log('  ' + l));
  console.log(`\nLIVE but not reviewed yet (pause them or review them): ${report.liveUnreviewed.length}`);
  report.liveUnreviewed.forEach(l => console.log('  ' + l));
  console.log(`\nNo English title found (type one in the dashboard): ${report.noEnglish.length}`);
  report.noEnglish.forEach(l => console.log('  ' + l));
  console.log(`\nCould not process (skipped — run the script again later): ${report.failed.length}`);
  report.failed.forEach(l => console.log('  ' + l));
  process.exit(0);
})().catch(e => { console.error(why(e)); process.exit(1); });