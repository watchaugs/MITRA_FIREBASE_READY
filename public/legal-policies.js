// ═══════════════════════════════════════════════════════════════════
// legal-policies.js — Legal & Compliance → Policies
// (Privacy Policy and Terms of Service, written and published here; shown in
// the app and on /privacy-policy and /terms-of-service.)
// Loaded by index.html; draws into <div id="legal-policies-section">.
// Server: routes/legal_docs.js (/api/legal). Officer contacts are NOT part of
// the text: they always come from the Officers section.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  const LANG_NAMES = {
    en: 'English', as: 'Assamese', bn: 'Bengali', brx: 'Bodo', doi: 'Dogri', gu: 'Gujarati',
    hi: 'Hindi', kn: 'Kannada', ks: 'Kashmiri', kok: 'Konkani', mai: 'Maithili', ml: 'Malayalam',
    mni: 'Manipuri', mr: 'Marathi', ne: 'Nepali', or: 'Odia', pa: 'Punjabi', sa: 'Sanskrit',
    sat: 'Santali', sd: 'Sindhi', ta: 'Tamil', te: 'Telugu', ur: 'Urdu',
  };
  const DOC_NAMES = { privacy: 'Privacy Policy', terms: 'Terms of Service' };

  const S = { doc: 'privacy', data: null, lang: 'en', dirty: false, busy: false };

  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const when = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
  const toastOk = (m) => (typeof showToast === 'function' ? showToast(m) : console.info(m));
  const toastErr = (m) => (typeof showToastError === 'function' ? showToastError(m) : console.warn(m));

  async function api(url, opts = {}) {
    const token = localStorage.getItem('mitra_token') || '';
    // D5: same request path as safeFetch (sign-in renewal on an expired token).
    const send = (window.MitraAPI && window.MitraAPI.api) || fetch;
    const res = await send(url, {
      ...opts,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || ('Request failed (' + res.status + ')'));
    return data;
  }

  const root = () => document.getElementById('legal-policies-section');
  const langRow = (lang) => (S.data ? S.data.draft.languages.find((l) => l.lang === lang) : null);

  function badge(l) {
    if (l.lang === 'en') return l.text ? '<span class="tag tag-g">Source</span>' : '<span class="tag" style="background:rgba(239,68,68,.15);color:#fca5a5">Empty</span>';
    if (!l.text) return '<span class="tag" style="opacity:.6">Empty → English</span>';
    if (l.outdated) return '<span class="tag" style="background:rgba(245,158,11,.15);color:#fcd34d">English changed</span>';
    if (l.reviewed) return '<span class="tag tag-g">Reviewed</span>';
    return '<span class="tag" style="background:rgba(99,102,241,.15);color:#a5b4fc">' + (l.machine ? (l.check ? 'Checked — review' : 'Machine — check') : 'Not reviewed') + '</span>';
  }

  // 🔍 English check: each line of the English next to the translation brought
  // back into English. Flagged lines (wrong script, a number changed, little
  // meaning came back) come first; the rest are folded away.
  function checkPanel(cur, en) {
    if (!cur.text) return '';
    const c = cur.check;
    if (!c) return `<div style="margin-top:10px;font-size:12px;color:var(--text2)">${cur.machine
      ? 'Machine translation: run <b>🔍 Check in English</b> to read it back in English before marking it reviewed.'
      : 'Optional: run <b>🔍 Check in English</b> to read this text back in English.'}</div>`;
    const E = String(en.text || '').split('\n');
    const FL = { script: 'wrong script', numbers: 'number changed', meaning: 'meaning unclear' };
    const row = (l) => `<tr style="border-top:1px solid var(--border, #334155);${l.flags.length ? 'background:rgba(245,158,11,.08)' : ''}">
      <td style="padding:6px;vertical-align:top;color:var(--text2)">${l.n}</td>
      <td style="padding:6px;vertical-align:top">${c.aligned ? esc(E[l.n - 1] || '') : '—'}</td>
      <td style="padding:6px;vertical-align:top">${esc(l.back)}</td>
      <td style="padding:6px;vertical-align:top;white-space:nowrap">${l.flags.length
        ? l.flags.map((f) => `<span style="color:${f === 'meaning' ? '#fcd34d' : '#fca5a5'}">⚠ ${FL[f]}</span>`).join('<br>')
        : (l.match == null ? '' : `<span style="color:#6ee7b7">✓ ${Math.round(l.match * 100)}%</span>`)}</td></tr>`;
    const head = '<tr style="text-align:left;color:var(--text2)"><th style="padding:6px">Line</th><th>English (source)</th><th>Back to English (from the translation)</th><th>Check</th></tr>';
    const flagged = c.lines.filter((l) => l.flags.length), passed = c.lines.filter((l) => !l.flags.length);
    return `<div style="margin-top:12px;padding:12px;border:1px solid var(--border, #334155);border-radius:8px">
      <div style="font-size:13px;margin-bottom:6px"><b>🔍 English check</b> · ${esc(when(c.at))} ·
        ${c.flagged ? `<span style="color:#fcd34d">${c.flagged} of ${c.total} lines need a look — shown first</span>` : `<span style="color:#6ee7b7">all ${c.total} lines passed</span>`}
        ${c.aligned ? '' : '<br><span style="color:#fcd34d">The line count differs from the English, so lines are not paired — read the back-translation as a whole.</span>'}</div>
      <table style="width:100%;font-size:12px;border-collapse:collapse">${head}${flagged.map(row).join('')}</table>
      ${passed.length ? `<details style="margin-top:6px"><summary style="cursor:pointer;color:var(--text2);font-size:12px">${passed.length} line(s) passed — show</summary>
        <table style="width:100%;font-size:12px;border-collapse:collapse">${passed.map(row).join('')}</table></details>` : ''}
    </div>`;
  }

  // Same rule as the server (lib/legalDocs.js publishPlan): English always,
  // others only when reviewed against the current English.
  function plan() {
    const langs = S.data.draft.languages;
    const inc = [], skip = [];
    langs.forEach((l) => {
      if (l.lang === 'en') { if (l.text.trim()) inc.push('en'); return; }
      if (!l.text.trim()) return;
      if (l.reviewed && !l.outdated) inc.push(l.lang); else skip.push(l.lang);
    });
    return { inc, skip };
  }

  function render() {
    const el = root();
    if (!el) return;
    if (!S.data) { el.innerHTML = '<div style="color:var(--text2)">Loading policies…</div>'; return; }
    const d = S.data, p = d.published, cur = langRow(S.lang) || { lang: S.lang, text: '' };
    const en = langRow('en') || { text: '' };
    const pl = plan();
    const docBtn = (k) => `<button class="btn ${S.doc === k ? 'btn-p' : 'btn-s'}" data-act="doc" data-doc="${k}">${DOC_NAMES[k]}</button>`;

    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">
        <div>
          <div class="card-title" style="margin-bottom:4px">📜 Policies — what students read in the app</div>
          <div style="font-size:12px;color:var(--text2);max-width:640px;line-height:1.6">
            Write the English text, translate and review each language, then a master admin publishes.
            ${d.requires_reconsent
              ? '<b>A new Privacy Policy version asks every student to accept it again.</b>'
              : 'A new Terms version shows students a one-time notice (no new consent).'}
            Officer contacts are not part of the text — they come from the Officers section.
          </div>
        </div>
        <div style="display:flex;gap:8px">${docBtn('privacy')}${docBtn('terms')}</div>
      </div>

      <div style="margin:14px 0;padding:10px 14px;border-radius:8px;background:var(--bg3, rgba(148,163,184,.08));font-size:13px">
        ${p ? `<b>Published:</b> version ${esc(p.version)} · ${esc(when(p.published_at))} · ${p.languages.length} of 23 languages
               (${p.languages.map((l) => esc(LANG_NAMES[l] || l)).join(', ')})${p.external_url ? ` · external link: <a href="${esc(p.external_url)}" target="_blank" rel="noopener">${esc(p.external_url)}</a>` : ''}`
            : '<b>Not published yet.</b> The app and the web page still show the built-in text.'}
      </div>

      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:14px">
        <label style="font-size:12px;color:var(--text2)">External link (optional — opened by "Open full policy" in the app)</label>
        <input id="lp-ext" type="url" placeholder="https://…" value="${esc(d.draft.external_url)}" style="flex:1;min-width:260px;padding:8px;border-radius:6px">
        <button class="btn btn-s" data-act="save-ext">Save link</button>
      </div>

      <div style="display:grid;grid-template-columns:220px 1fr;gap:14px">
        <div style="max-height:520px;overflow:auto;border:1px solid var(--border, #334155);border-radius:8px">
          ${d.draft.languages.map((l) => `
            <div data-act="lang" data-lang="${l.lang}" style="cursor:pointer;padding:8px 10px;display:flex;justify-content:space-between;gap:6px;align-items:center;border-bottom:1px solid var(--border, #334155);${l.lang === S.lang ? 'background:rgba(99,102,241,.15)' : ''}">
              <span style="font-size:13px">${esc(LANG_NAMES[l.lang] || l.lang)}</span>${badge(l)}
            </div>`).join('')}
        </div>
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;flex-wrap:wrap;gap:6px">
            <b>${esc(LANG_NAMES[S.lang] || S.lang)}</b>
            <span style="font-size:11px;color:var(--text2)">Format: a line starting with "## " is a heading, "- " is a bullet. Last saved ${esc(when(cur.updated_at))}</span>
          </div>
          <div style="display:grid;grid-template-columns:${S.lang === 'en' ? '1fr' : '1fr 1fr'};gap:10px">
            ${S.lang === 'en' ? '' : `<textarea readonly style="min-height:420px;padding:10px;border-radius:6px;opacity:.75;font-size:13px;line-height:1.6" title="English (source)">${esc(en.text)}</textarea>`}
            <textarea id="lp-text" style="min-height:420px;padding:10px;border-radius:6px;font-size:13px;line-height:1.6" placeholder="${S.lang === 'en' ? 'Write the English policy here' : 'Translation (Translate from English, then edit and review)'}">${esc(cur.text)}</textarea>
          </div>
          <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
            <button class="btn btn-p" data-act="save">💾 Save draft</button>
            ${S.lang === 'en' ? '' : `
              <button class="btn btn-s" data-act="translate">🌐 Translate from English</button>
              ${cur.text ? '<button class="btn btn-s" data-act="check">🔍 Check in English</button>' : ''}
              ${cur.text && cur.reviewed && !cur.outdated
                ? '<button class="btn btn-s" data-act="unreview">↩️ Mark not reviewed</button>'
                : '<button class="btn btn-s" data-act="review">✅ Mark reviewed</button>'}`}
          </div>
          ${S.lang !== 'en' && cur.outdated ? '<div style="margin-top:8px;font-size:12px;color:#fcd34d">The English text changed after this translation was reviewed. Translate again or check it, then mark it reviewed.</div>' : ''}
          ${S.lang !== 'en' ? checkPanel(cur, en) : ''}
        </div>
      </div>

      <div style="margin-top:18px;padding:14px;border:1px solid var(--border, #334155);border-radius:8px">
        <b>Publish ${esc(DOC_NAMES[S.doc])}${p ? ` as version ${p.version + 1}` : ' (version 1)'}</b>
        <div style="font-size:12px;color:var(--text2);margin:6px 0 10px;line-height:1.6">
          Will publish: ${pl.inc.length ? pl.inc.map((l) => esc(LANG_NAMES[l])).join(', ') : '<span style="color:#fca5a5">nothing — write the English text first</span>'}.
          ${pl.skip.length ? `<br>Shown in English (not reviewed or out of date): ${pl.skip.map((l) => esc(LANG_NAMES[l])).join(', ')}.` : ''}
          ${S.dirty ? '<br><span style="color:#fcd34d">You have unsaved changes — save them first.</span>' : ''}
        </div>
        ${d.can_publish
          ? `<div style="display:flex;gap:8px;flex-wrap:wrap">
               <input id="lp-note" type="text" maxlength="500" placeholder="What changed (kept in the history)" style="flex:1;min-width:260px;padding:8px;border-radius:6px">
               <button class="btn" data-act="publish" style="background:linear-gradient(135deg,#4f46e5,#06b6d4);color:#fff;border:none" ${pl.inc.length ? '' : 'disabled'}>🚀 Publish</button>
             </div>`
          : '<div style="font-size:12px;color:var(--text2)">Only a master admin can publish.</div>'}
      </div>

      <div style="margin-top:18px">
        <b>History</b>
        ${d.history.length ? `
          <table style="width:100%;margin-top:8px;font-size:12px;border-collapse:collapse">
            <tr style="text-align:left;color:var(--text2)"><th style="padding:6px">Version</th><th>Published</th><th>By</th><th>Languages</th><th>Note</th></tr>
            ${d.history.map((h) => `<tr style="border-top:1px solid var(--border, #334155)">
              <td style="padding:6px">${esc(h.version)}</td><td>${esc(when(h.published_at))}</td><td>${esc(h.published_by)}</td>
              <td>${h.languages.length}</td><td>${esc(h.note)}</td></tr>`).join('')}
          </table>` : '<div style="font-size:12px;color:var(--text2);margin-top:6px">No versions published yet.</div>'}
      </div>`;
  }

  async function load() {
    S.data = null; S.dirty = false; render();
    try {
      S.data = await api('/api/legal/' + S.doc);
    } catch (e) {
      const el = root();
      if (el) el.innerHTML = `<div style="color:#fca5a5">Could not load the policies: ${esc(e.message)}</div>`;
      return;
    }
    render();
  }

  function leaveOk() {
    return !S.dirty || window.confirm('You have unsaved changes in this language. Leave without saving?');
  }

  async function run(label, fn) {
    if (S.busy) return;
    S.busy = true;
    const el = root();
    el && el.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    try { await fn(); } catch (e) { toastErr(label + ': ' + e.message); }
    finally { S.busy = false; render(); }
  }

  async function onClick(ev) {
    const t = ev.target.closest('[data-act]');
    if (!t || !root().contains(t)) return;
    const act = t.dataset.act;
    if (act === 'doc') {
      if (t.dataset.doc === S.doc || !leaveOk()) return;
      S.doc = t.dataset.doc; S.lang = 'en'; return load();
    }
    if (act === 'lang') {
      if (t.dataset.lang === S.lang || !leaveOk()) return;
      S.lang = t.dataset.lang; S.dirty = false; return render();
    }
    const base = '/api/legal/' + S.doc;
    if (act === 'save-ext') {
      return run('Saving the link', async () => {
        await api(base + '/draft', { method: 'PUT', body: JSON.stringify({ external_url: document.getElementById('lp-ext').value }) });
        S.data = await api(base); toastOk('✅ Link saved (shown after the next publish)');
      });
    }
    if (act === 'save') {
      const text = document.getElementById('lp-text').value;
      return run('Saving', async () => {
        await api(base + '/draft', { method: 'PUT', body: JSON.stringify({ lang: S.lang, text }) });
        S.dirty = false; S.data = await api(base); toastOk('✅ Draft saved');
      });
    }
    if (act === 'translate') {
      const cur = langRow(S.lang);
      if (cur && cur.text && !window.confirm('Replace the current ' + LANG_NAMES[S.lang] + ' text with a new machine translation?')) return;
      return run('Translating', async () => {
        toastOk('⏳ Translating into ' + LANG_NAMES[S.lang] + '… this can take a minute');
        await api(base + '/translate', { method: 'POST', body: JSON.stringify({ lang: S.lang }) });
        S.dirty = false; S.data = await api(base); toastOk('✅ Translated — read it, correct it, then mark it reviewed');
      });
    }
    if (act === 'check') {
      if (S.dirty) return toastErr('Save your changes first');
      return run('Checking', async () => {
        toastOk('⏳ Translating ' + LANG_NAMES[S.lang] + ' back into English… this can take a minute');
        await api(base + '/check', { method: 'POST', body: JSON.stringify({ lang: S.lang }) });
        S.data = await api(base); toastOk('✅ Check ready — read the flagged lines, then mark it reviewed');
      });
    }
    if (act === 'review' || act === 'unreview') {
      if (S.dirty) return toastErr('Save your changes first');
      return run('Updating review', async () => {
        await api(base + '/review', { method: 'POST', body: JSON.stringify({ lang: S.lang, reviewed: act === 'review' }) });
        S.data = await api(base); toastOk(act === 'review' ? '✅ Marked reviewed' : 'Marked not reviewed');
      });
    }
    if (act === 'publish') {
      if (S.dirty) return toastErr('Save your changes first');
      const pl = plan();
      const msg = 'Publish the ' + DOC_NAMES[S.doc] + ' now?\n\nLanguages: ' + pl.inc.map((l) => LANG_NAMES[l]).join(', ') +
        (pl.skip.length ? '\nShown in English: ' + pl.skip.map((l) => LANG_NAMES[l]).join(', ') : '') +
        (S.data.requires_reconsent ? '\n\nEvery student will be asked to accept the new Privacy Policy.' : '\n\nStudents will see a one-time notice.');
      if (!window.confirm(msg)) return;
      const note = (document.getElementById('lp-note') || {}).value || '';
      return run('Publishing', async () => {
        const r = await api(base + '/publish', { method: 'POST', body: JSON.stringify({ confirm: true, note }) });
        S.data = await api(base); toastOk('🚀 Published version ' + r.version);
      });
    }
  }

  function onInput(ev) {
    if (ev.target && ev.target.id === 'lp-text' && !S.dirty) {
      S.dirty = true;
      const el = root();
      // Re-render only the publish note, not the textarea (keeps the cursor).
      const pub = el && el.querySelector('[data-act="publish"]');
      if (pub) pub.title = 'Save your changes first';
    }
  }

  let wired = false;
  window.initLegalPolicies = function () {
    const el = root();
    if (!el) return;
    if (!wired) {
      el.addEventListener('click', onClick);
      el.addEventListener('input', onInput);
      window.addEventListener('beforeunload', (e) => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });
      wired = true;
    }
    if (!S.dirty) load();
  };
})();