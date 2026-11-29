'use strict';
// Legal & Compliance → Policies: drafts, review, publish rules, public read.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, token } = require('../helpers/server');
const { publishPlan, hashText } = require('../../lib/legalDocs');

let t;
const M = token({ id: 'm', role: 'master_admin' });
const NAT = token({ id: 'nat', role: 'content_manager' });            // national compliance staff
const GJ = token({ id: 'gj', role: 'content_manager' });              // state officer
const ST = token({ id: 's1', role: 'student', state: 'Gujarat' });
const PERMS = { perm_view_legal: true, perm_manage_compliance: true };

before(async () => {
  t = await startServer({
    seed: {
      dashboard_users: {
        m: { role: 'master_admin', is_active: true },
        nat: { role: 'content_manager', is_active: true, ...PERMS },
        gj: { role: 'content_manager', assigned_state: 'Gujarat', is_active: true, ...PERMS },
      },
      audit_log: {}, legal_drafts: {}, legal_published: {}, legal_versions: {},
    },
    routes: { '/api/legal': 'routes/legal_docs', '/api/public': 'routes/public_contact' },
  });
});
after(() => t.close());

const put = (tok, body) => t.call('PUT', '/api/legal/privacy/draft', { token: tok, body });

test('only national compliance staff edit; students and state officers cannot', async () => {
  assert.equal((await put(ST, { lang: 'en', text: 'x' }))[0], 403);
  assert.equal((await put(GJ, { lang: 'en', text: 'x' }))[0], 403);
  assert.equal((await t.call('GET', '/api/legal/nope', { token: M }))[0], 404);
  assert.equal((await put(NAT, { external_url: 'http://insecure.example' }))[0], 400);
  assert.equal((await put(NAT, { lang: 'en', text: '## 1. Intro\nWe protect your data.' }))[0], 200);
  assert.equal((await put(NAT, { external_url: 'https://example.gov.in/privacy' }))[0], 200);
});

test('nothing is public before the first publish', async () => {
  assert.equal((await t.call('GET', '/api/public/legal/privacy'))[0], 404);
});

test('publish: master admin only, English required, unreviewed languages fall back to English', async () => {
  await put(NAT, { lang: 'hi', text: 'हिंदी पाठ' });          // typed in, not reviewed
  await put(NAT, { lang: 'ta', text: 'தமிழ் உரை' });
  assert.equal((await t.call('POST', '/api/legal/privacy/review', { token: NAT, body: { lang: 'ta', reviewed: true } }))[0], 200);
  assert.equal((await t.call('POST', '/api/legal/privacy/publish', { token: NAT, body: { confirm: true } }))[0], 403);
  assert.equal((await t.call('POST', '/api/legal/privacy/publish', { token: M, body: {} }))[0], 400);
  const [s, j] = await t.call('POST', '/api/legal/privacy/publish', { token: M, body: { confirm: true, note: 'first' } });
  assert.equal(s, 200);
  assert.equal(j.version, 1);
  assert.deepEqual(j.languages, ['en', 'ta']);
  assert.deepEqual(j.skipped.map((x) => x.lang), ['hi']);
  assert.equal(j.requires_reconsent, true);
  assert.ok(t.db.all('audit_log').some((a) => a.action === 'legal_policy_published'));
});

test('public read: chosen language if published, otherwise English; external link included', async () => {
  const [, ta] = await t.call('GET', '/api/public/legal/privacy?lang=ta');
  assert.equal(ta.lang, 'ta'); assert.equal(ta.text, 'தமிழ் உரை'); assert.equal(ta.version, 1);
  assert.equal(ta.external_url, 'https://example.gov.in/privacy');
  const [, hi] = await t.call('GET', '/api/public/legal/privacy?lang=hi');
  assert.equal(hi.lang, 'en'); assert.match(hi.text, /We protect your data/);
});

test('changing English makes old reviews out of date; the next version drops them and keeps v1 archived', async () => {
  await put(NAT, { lang: 'en', text: '## 1. Intro\nWe protect your data. Updated.' });
  const [, g] = await t.call('GET', '/api/legal/privacy', { token: NAT });
  assert.equal(g.draft.languages.find((l) => l.lang === 'ta').outdated, true);
  assert.equal(g.can_publish, false);
  const [, j] = await t.call('POST', '/api/legal/privacy/publish', { token: M, body: { confirm: true } });
  assert.equal(j.version, 2);
  assert.deepEqual(j.languages, ['en']);
  const [, ta] = await t.call('GET', '/api/public/legal/privacy?lang=ta');
  assert.equal(ta.lang, 'en');                                   // old Tamil no longer shown
  assert.equal(t.db.get('legal_versions/privacy_v1/langs', 'ta').text, 'தமிழ் உரை'); // archived
  const [, h] = await t.call('GET', '/api/legal/privacy', { token: M });
  assert.deepEqual(h.history.map((x) => x.version), [2, 1]);
  assert.equal(h.can_publish, true);
});

test('terms: a new version does not ask for consent again', async () => {
  await t.call('PUT', '/api/legal/terms/draft', { token: NAT, body: { lang: 'en', text: 'Terms' } });
  const [, j] = await t.call('POST', '/api/legal/terms/publish', { token: M, body: { confirm: true } });
  assert.equal(j.requires_reconsent, false);
});

test('publishPlan rules', () => {
  assert.ok(publishPlan({}).error);
  const en = { text: 'E' };
  const p = publishPlan({ en, hi: { text: 'H', reviewed: true, source_hash: hashText('E') }, mr: { text: 'M', reviewed: true, source_hash: 'old' } });
  assert.deepEqual(p.include, ['en', 'hi']);
  assert.deepEqual(p.skipped, [{ lang: 'mr', reason: 'English changed after review' }]);
});

test('translate keeps headings, bullets and blank lines; result is a draft, not reviewed', async () => {
  const bh = require('../../lib/bhashini');
  const orig = { translate: bh.translate, isConfigured: bh.isConfigured };
  bh.isConfigured = () => true;
  bh.translate = async (text, src, lang) => `[${lang}]${text}`;
  try {
    await put(NAT, { lang: 'en', text: '## Heading\n\n- Point one\nPlain line.' });
    const [s, j] = await t.call('POST', '/api/legal/privacy/translate', { token: NAT, body: { lang: 'mr' } });
    assert.equal(s, 200);
    assert.equal(j.text, '## [mr]Heading\n\n- [mr]Point one\n[mr]Plain line.');
    const [, g] = await t.call('GET', '/api/legal/privacy', { token: NAT });
    const mr = g.draft.languages.find((l) => l.lang === 'mr');
    assert.equal(mr.reviewed, false); assert.equal(mr.machine, true); assert.equal(mr.outdated, false);
  } finally { Object.assign(bh, orig); }
});
