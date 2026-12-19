/* ═══════════════════════════════════════════════════════════════════════════
   MITRA formula toolbar (dashboard).
   - A small "∑" button appears at the corner of any quiz-builder field, the
     Narration Studio text, its per-language review boxes and the re-voice
     boxes when they get focus. It opens the toolbar under the field (closed
     by default so it never covers the next field; Esc closes it): x² x₂ √ ∛ fraction, n-th root,
     ½ ⅓ ¼ ¾ π θ ° × ÷ ± ≤ ≥ ≠ ≈ → ⇌ Δ and a "H₂O" button for chemical formulas.
   - A live preview line shows the field the way the app will draw it.
   - Leaving a field turns typed shorthand into real characters
     (x^2 → x², H_2O → H₂O, sqrt( → √(, -> → →). Chemical formulas typed
     plainly (H2O) are only changed by the H₂O button or "Check formulas",
     because "B2" or "F1" might not be chemistry.
   - MitraMathToolbar.check(root) lists every suggested change in a dialog
     with Apply buttons.
   Needs /js/math-text.js (window.MitraMath) loaded first.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const M = window.MitraMath;
  if (!M) { console.warn('math-toolbar: math-text.js not loaded'); return; }

  const TARGETS = '#mqs-questions-container textarea, #mqs-questions-container input.inp:not([type=file]), #studio-text, textarea.studio-review-text, textarea[id^="revoice-text-"]';

  const css = `
  .mm{white-space:nowrap}
  .mm-frac{display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;font-size:.85em;margin:0 .1em}
  .mm-num{border-bottom:1px solid currentColor;padding:0 .15em;line-height:1.15}
  .mm-den{padding:0 .15em;line-height:1.15}
  .mm-sqrt{display:inline-flex;align-items:flex-start;white-space:nowrap}
  .mm-rad{font-size:1.05em;line-height:1}
  .mm-body{border-top:1px solid currentColor;padding:0 .1em;line-height:1.15;margin-top:.12em}
  .mm-idx{font-size:.6em;margin-right:-.35em;position:relative;top:-.2em}
  .mm-sup,.mm-sub{font-size:.72em}
  .mm-err{color:#ef4444;border-bottom:1px dotted #ef4444}
  #mm-chip{position:fixed;z-index:100000;display:none;height:20px;padding:0 7px;border-radius:10px;border:1px solid var(--border2,#334155);background:var(--bg2,#1e293b);color:var(--text,#e2e8f0);font-size:12px;line-height:18px;cursor:pointer;opacity:.85}
  #mm-chip:hover,#mm-chip.on{opacity:1;border-color:var(--accent,#6366f1)}
  #mm-bar{position:fixed;z-index:100000;display:none;background:var(--bg2,#1e293b);border:1px solid var(--border2,#334155);border-radius:8px;padding:5px;box-shadow:0 6px 20px rgba(0,0,0,.35);max-width:min(560px,96vw)}
  #mm-bar .mm-row{display:flex;flex-wrap:wrap;gap:3px}
  #mm-bar button{min-width:28px;height:26px;padding:0 6px;border-radius:5px;border:1px solid var(--border2,#334155);background:var(--bg3,#0f172a);color:var(--text,#e2e8f0);font-size:13px;cursor:pointer}
  #mm-bar button:hover{border-color:var(--accent,#6366f1)}
  #mm-bar .mm-prev{margin-top:5px;padding:4px 6px;border-radius:5px;background:var(--bg,#0b1220);color:var(--text,#e2e8f0);font-size:14px;line-height:1.6;display:none;max-height:90px;overflow:auto;white-space:normal}
  #mm-bar .mm-warn{margin-top:4px;font-size:11px;color:#f59e0b;display:none}
  #mm-check{position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center}
  #mm-check .mm-box{background:var(--bg2,#1e293b);color:var(--text,#e2e8f0);border:1px solid var(--border2,#334155);border-radius:10px;padding:16px;width:min(680px,94vw);max-height:80vh;overflow:auto}
  #mm-check .mm-item{border:1px solid var(--border2,#334155);border-radius:8px;padding:8px;margin:8px 0;font-size:13px}
  #mm-check .mm-item .mm-why{font-size:11px;color:var(--text2,#94a3b8);margin-bottom:4px}
  `;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  // [label, title, action]
  const KEYS = [
    ['x²', 'Superscript: makes the selected text small and raised, or adds ²', (f) => raise(f, true)],
    ['x₂', 'Subscript: makes the selected text small and lowered, or adds ₂', (f) => raise(f, false)],
    ['√', 'Square root (wraps the selection)', (f) => wrapOr(f, '√(', ')', '√')],
    ['∛', 'Cube root (wraps the selection)', (f) => wrapOr(f, '∛(', ')', '∛')],
    ['a/b', 'Fraction drawn as top over bottom', (f) => template(f, '$\\frac{', '}{b}$', 'a')],
    ['ⁿ√', 'n-th root', (f) => template(f, '$\\sqrt[n]{', '}$', 'x')],
    ['H₂O', 'Chemical formula: H2SO4 → H₂SO₄, Fe3+ → Fe³⁺ (selection, or the whole field)', (f) => chemify(f)],
    ...['½', '⅓', '¼', '¾', 'π', 'θ', '°', '×', '÷', '±', '≤', '≥', '≠', '≈', '→', '⇌', 'Δ'].map((c) => [c, 'Insert ' + c, (f) => insert(f, c)]),
  ];

  const bar = document.createElement('div');
  bar.id = 'mm-bar';
  bar.innerHTML = `<div class="mm-row">${KEYS.map((k, i) => `<button type="button" data-k="${i}" title="${k[1].replace(/"/g, '&quot;')}">${k[0]}</button>`).join('')}<button type="button" data-x title="Close (Esc)">✕</button></div>
    <div class="mm-prev"></div><div class="mm-warn"></div>`;
  document.body.appendChild(bar);
  const prev = bar.querySelector('.mm-prev'), warn = bar.querySelector('.mm-warn');
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'mm-chip';
  chip.title = 'Formula tools: x², H₂O, √, fractions…';
  chip.textContent = '∑';
  document.body.appendChild(chip);
  chip.addEventListener('mousedown', (e) => e.preventDefault());
  chip.addEventListener('click', () => { open = !open; refresh(); });
  let field = null, open = false;

  // Keep focus in the field while the toolbar is used.
  bar.addEventListener('mousedown', (e) => e.preventDefault());
  bar.addEventListener('click', (e) => {
    if (e.target.closest('button[data-x]')) { open = false; return refresh(); }
    const b = e.target.closest('button[data-k]');
    if (!b || !field) return;
    KEYS[+b.dataset.k][2](field);
    fire(field);
    refresh();
  });

  function fire(f) {
    f.dispatchEvent(new Event('input', { bubbles: true }));
    f.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function setRange(f, start, end, text, selFrom, selTo) {
    f.setRangeText(text, start, end, 'end');
    if (selFrom != null) f.setSelectionRange(start + selFrom, start + selTo);
  }
  function insert(f, text) {
    setRange(f, f.selectionStart, f.selectionEnd, text);
  }
  function raise(f, up) {
    const s = f.selectionStart, e = f.selectionEnd, sel = f.value.slice(s, e);
    if (!sel) return insert(f, up ? '²' : '₂');
    const u = up ? M.toSup(sel) : M.toSub(sel);
    setRange(f, s, e, u != null ? u : `$${up ? '^' : '_'}{${sel}}$`);
  }
  function wrapOr(f, a, b, bare) {
    const s = f.selectionStart, e = f.selectionEnd, sel = f.value.slice(s, e);
    if (!sel) return insert(f, bare);
    setRange(f, s, e, a + sel + b);
  }
  function template(f, a, b, ph) {
    const s = f.selectionStart, e = f.selectionEnd, sel = f.value.slice(s, e) || ph;
    // Select the placeholder (or the wrapped text) so it can be typed over.
    setRange(f, s, e, a + sel + b, a.length, a.length + sel.length);
  }
  function chemify(f) {
    const s = f.selectionStart, e = f.selectionEnd;
    if (e > s) setRange(f, s, e, M.chem(f.value.slice(s, e)));
    else f.value = M.chem(f.value);
  }

  const MATHY = /[$⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻₀₁₂₃₄₅₆₇₈₉√∛½⅓¼¾π°×÷±≤≥≠≈→⇌Δθ^]|_\{|[A-Za-z)]_\d/;
  function refresh() {
    if (!field) return;
    const v = field.value || '';
    const show = MATHY.test(v);
    prev.style.display = show ? 'block' : 'none';
    if (show) prev.innerHTML = '<span style="font-size:10px;opacity:.6">App preview: </span>' + M.html(M.shorthand(v));
    const bad = M.check(v);
    warn.style.display = bad.length ? 'block' : 'none';
    warn.textContent = bad.length ? `⚠️ Not supported in the app (shown as typed): ${bad.join(', ')}` : '';
    chip.textContent = bad.length ? '∑ ⚠️' : show ? '∑ ✓' : '∑';
    chip.classList.toggle('on', open);
    place();
  }
  function place() {
    if (!field) return;
    const r = field.getBoundingClientRect();
    if (!r.width) return hide();
    chip.style.display = 'block';
    chip.style.top = (r.top + 3) + 'px';
    chip.style.left = Math.max(4, r.right - chip.offsetWidth - 6) + 'px';
    if (!open) { bar.style.display = 'none'; return; }
    bar.style.display = 'block';
    const h = bar.offsetHeight, w = bar.offsetWidth;
    let top = r.bottom + 4;
    if (top + h > window.innerHeight - 4) top = Math.max(4, r.top - h - 4);
    bar.style.top = top + 'px';
    bar.style.left = Math.max(4, Math.min(r.left, window.innerWidth - w - 4)) + 'px';
  }
  function hide() { bar.style.display = 'none'; chip.style.display = 'none'; field = null; open = false; }

  document.addEventListener('focusin', (e) => {
    const t = e.target;
    if (t && t.matches && t.matches(TARGETS)) { if (field !== t) open = false; field = t; refresh(); }
  });
  document.addEventListener('focusout', (e) => {
    const t = e.target;
    if (!t || !t.matches || !t.matches(TARGETS)) return;
    const v = t.value || '', s = M.shorthand(v);
    if (s !== v) { t.value = s; fire(t); }
    setTimeout(() => { if (document.activeElement !== t && field === t) hide(); }, 0);
  });
  document.addEventListener('input', (e) => { if (e.target === field) refresh(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && field && open) { open = false; refresh(); } });
  window.addEventListener('scroll', () => field && place(), true);
  window.addEventListener('resize', () => field && place());

  // ── "Check formulas" dialog ────────────────────────────────────────────────
  function check(root) {
    const scope = typeof root === 'string' ? document.querySelector(root) : (root || document);
    const fields = [...(scope ? scope.querySelectorAll('textarea, input.inp:not([type=file])') : [])].filter((f) => f.offsetParent !== null || f.id === 'studio-text');
    const items = [];
    fields.forEach((f) => {
      const v = f.value || '';
      if (!v.trim()) return;
      const s = M.suggest(v);
      if (!s.length) return;
      const fix = s.filter((x) => x.kind !== 'unsupported').pop();
      const bad = s.find((x) => x.kind === 'unsupported');
      items.push({ f, from: v, to: fix ? fix.to : v, why: s.map((x) => x.why).join(' · '), canApply: !!fix, bad: !!bad });
    });
    const old = document.getElementById('mm-check');
    if (old) old.remove();
    const ov = document.createElement('div');
    ov.id = 'mm-check';
    const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    ov.innerHTML = `<div class="mm-box">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
        <strong>🧮 Check formulas</strong>
        <span>${items.some((i) => i.canApply) ? '<button type="button" class="btn btn-g btn-sm" data-all>Apply all</button> ' : ''}<button type="button" class="btn btn-s btn-sm" data-close>Close</button></span>
      </div>
      ${items.length ? items.map((it, i) => `<div class="mm-item" data-i="${i}">
          <div class="mm-why">${esc(it.why)}</div>
          <div><span style="opacity:.6">Now:</span> ${esc(it.from)}</div>
          ${it.canApply ? `<div><span style="opacity:.6">After:</span> ${M.html(it.to)}</div>
          <div style="margin-top:6px"><button type="button" class="btn btn-g btn-sm" data-apply="${i}">Apply</button></div>` : ''}
        </div>`).join('') : '<div style="margin-top:12px;color:var(--text2,#94a3b8)">Nothing to change — no shorthand, plain chemical formulas or unsupported commands found.</div>'}
      <div style="margin-top:10px;font-size:11px;color:var(--text2,#94a3b8)">Check each "After" before applying: a code like B2 or F1 can look like a chemical formula.</div>
    </div>`;
    document.body.appendChild(ov);
    const apply = (i) => {
      const it = items[i];
      if (!it || !it.canApply) return;
      it.f.value = it.to;
      fire(it.f);
      const row = ov.querySelector(`[data-i="${i}"]`);
      if (row) row.innerHTML = `<div class="mm-why">✅ Applied</div><div>${M.html(it.to)}</div>`;
      it.canApply = false;
    };
    ov.addEventListener('click', (e) => {
      if (e.target === ov || e.target.closest('[data-close]')) return ov.remove();
      const a = e.target.closest('[data-apply]');
      if (a) return apply(+a.dataset.apply);
      if (e.target.closest('[data-all]')) items.forEach((_, i) => apply(i));
    });
  }

  window.MitraMathToolbar = { check, refresh };
})();