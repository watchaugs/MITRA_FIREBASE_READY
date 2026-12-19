/* ═══════════════════════════════════════════════════════════════════════════
   MITRA maths & chemistry text — one engine for the dashboard, the server
   (voice + translation) and, line for line in Dart, the student app.

   Two ways to write a formula in any question, option, explanation or
   narration:
   1. Real characters (most cases): H₂O  CO₂  x²  10⁻³  Fe³⁺  √2  ∛27  ½  π  45°
      × ÷ ± ≤ ≥ ≠ ≈ → ⇌. Shorthand typed in the dashboard or in the Excel
      sheet is turned into these: x^2 → x²,  H_2O → H₂O,  sqrt( → √(, -> → →.
   2. Between $ … $ (layout the characters cannot do), a small LaTeX subset
      that the app draws itself (no extra fonts, Shorebird-patchable):
        $\frac{a+b}{2}$   $\sqrt{x+1}$   $\sqrt[3]{x}$   $x^{n+1}$   $a_{12}$
        $\text{speed} = \frac{\text{distance}}{\text{time}}$
        symbols: \times \div \pm \cdot \le \ge \ne \approx \infty \pi \theta
        \alpha \beta \Delta \lambda \mu \omega \Omega \angle \degree \to
        \rightleftharpoons \therefore ... (see SYM)
      Anything else is shown as typed and flagged on the dashboard.
   ═══════════════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MitraMath = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
    '+': '⁺', '-': '⁻', '−': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', 'n': 'ⁿ', 'i': 'ⁱ' };
  const SUB = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
    '+': '₊', '-': '₋', '−': '₋', '=': '₌', '(': '₍', ')': '₎',
    'a': 'ₐ', 'e': 'ₑ', 'o': 'ₒ', 'x': 'ₓ', 'h': 'ₕ', 'k': 'ₖ', 'l': 'ₗ', 'm': 'ₘ', 'n': 'ₙ', 'p': 'ₚ', 's': 'ₛ', 't': 'ₜ' };
  const invert = (m) => Object.fromEntries(Object.entries(m).filter(([k]) => k !== '−').map(([k, v]) => [v, k]));
  const UNSUP = invert(SUP), UNSUB = invert(SUB);
  const SUP_CHARS = Object.keys(UNSUP).join(''), SUB_CHARS = Object.keys(UNSUB).join('');

  // \command → character, inside $ … $ (the app has the same table).
  const SYM = {
    times: '×', div: '÷', pm: '±', mp: '∓', cdot: '·', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠',
    approx: '≈', equiv: '≡', infty: '∞', pi: 'π', theta: 'θ', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ',
    Delta: 'Δ', lambda: 'λ', mu: 'μ', sigma: 'σ', Sigma: 'Σ', omega: 'ω', Omega: 'Ω', phi: 'φ', rho: 'ρ',
    angle: '∠', degree: '°', circ: '°', to: '→', rightarrow: '→', leftarrow: '←', rightleftharpoons: '⇌',
    therefore: '∴', because: '∵', propto: '∝', perp: '⊥', parallel: '∥', triangle: '△', percent: '%',
  };

  function mapAll(s, m) {
    let o = '';
    for (const ch of String(s)) { if (!(ch in m)) return null; o += m[ch]; }
    return o;
  }
  const toSup = (s) => mapAll(s, SUP);
  const toSub = (s) => mapAll(s, SUB);

  // ── $ … $ segments ──────────────────────────────────────────────────────────
  // Returns [{math:false|true, s}]. "\$" is a literal dollar; an unpaired $ is text.
  function segments(text) {
    const t = String(text == null ? '' : text), out = [];
    let i = 0, buf = '';
    while (i < t.length) {
      if (t[i] === '\\' && t[i + 1] === '$') { buf += '$'; i += 2; continue; }
      if (t[i] === '$') {
        let j = i + 1;
        while (j < t.length && !(t[j] === '$' && t[j - 1] !== '\\')) j++;
        if (j < t.length && j > i + 1) {
          if (buf) out.push({ math: false, s: buf });
          buf = '';
          out.push({ math: true, s: t.slice(i + 1, j) });
          i = j + 1;
          continue;
        }
      }
      buf += t[i++];
    }
    if (buf) out.push({ math: false, s: buf });
    return out;
  }

  // ── the LaTeX subset parser ────────────────────────────────────────────────
  // Node: {t:'text',v} {t:'sup',b} {t:'sub',b} {t:'frac',n,d} {t:'sqrt',i,b} {t:'err',v}
  function parse(src) {
    const s = String(src);
    let p = 0;
    function pushText(arr, v) {
      if (!v) return;
      const last = arr[arr.length - 1];
      if (last && last.t === 'text') last.v += v; else arr.push({ t: 'text', v });
    }
    function command() { // after "\"
      if (p >= s.length) return { t: 'text', v: '\\' };
      if (!/[A-Za-z]/.test(s[p])) {
        const c = s[p++];
        if (c === ',' || c === ';' || c === ' ' || c === '!') return { t: 'text', v: ' ' };
        return { t: 'text', v: c }; // \{ \} \$ \% \\ …
      }
      let name = '';
      while (p < s.length && /[A-Za-z]/.test(s[p])) name += s[p++];
      if (name === 'frac') return { t: 'frac', n: atom(), d: atom() };
      if (name === 'sqrt') {
        let idx = null;
        if (s[p] === '[') {
          p++;
          idx = seq(']');
          if (s[p] === ']') p++;
        }
        return { t: 'sqrt', i: idx, b: atom() };
      }
      if (name === 'text' || name === 'mathrm' || name === 'mbox') {
        if (s[p] === '{') {
          let depth = 0, v = '';
          p++;
          while (p < s.length && !(s[p] === '}' && depth === 0)) {
            if (s[p] === '{') depth++;
            if (s[p] === '}') depth--;
            v += s[p++];
          }
          if (s[p] === '}') p++;
          return { t: 'text', v };
        }
        return { t: 'text', v: '' };
      }
      if (name === 'left' || name === 'right') return { t: 'text', v: '' }; // \left( → (
      if (Object.prototype.hasOwnProperty.call(SYM, name)) return { t: 'text', v: SYM[name] };
      return { t: 'err', v: '\\' + name };
    }
    function atom() { // one argument: {group}, \command or one character
      while (s[p] === ' ') p++;
      if (p >= s.length) return [];
      if (s[p] === '{') {
        p++;
        const b = seq('}');
        if (s[p] === '}') p++;
        return b;
      }
      if (s[p] === '\\') { p++; return [command()]; }
      return [{ t: 'text', v: s[p++] }];
    }
    function seq(end) {
      const out = [];
      while (p < s.length && s[p] !== end) {
        const c = s[p];
        if (c === '{') { p++; const g = seq('}'); if (s[p] === '}') p++; for (const n of g) n.t === 'text' ? pushText(out, n.v) : out.push(n); continue; }
        if (c === '^' || c === '_') { p++; out.push({ t: c === '^' ? 'sup' : 'sub', b: atom() }); continue; }
        if (c === '\\') { p++; const n = command(); n.t === 'text' ? pushText(out, n.v) : out.push(n); continue; }
        if (c === '}') { p++; continue; } // stray brace
        pushText(out, c);
        p++;
      }
      return out;
    }
    return seq(null);
  }

  // Unsupported \commands inside $ … $ (shown as typed in the app).
  function check(text) {
    const bad = [];
    const walk = (nodes) => {
      for (const n of nodes || []) {
        if (n.t === 'err') bad.push(n.v);
        if (n.b) walk(n.b);
        if (n.n) walk(n.n);
        if (n.d) walk(n.d);
        if (n.i) walk(n.i);
      }
    };
    for (const sg of segments(text)) if (sg.math) walk(parse(sg.s));
    return [...new Set(bad)];
  }

  // ── HTML (dashboard preview and review) ────────────────────────────────────
  const esc = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function nodesHtml(nodes) {
    return (nodes || []).map((n) => {
      switch (n.t) {
        case 'text': return esc(n.v);
        case 'sup': return `<sup class="mm-sup">${nodesHtml(n.b)}</sup>`;
        case 'sub': return `<sub class="mm-sub">${nodesHtml(n.b)}</sub>`;
        case 'frac': return `<span class="mm-frac"><span class="mm-num">${nodesHtml(n.n)}</span><span class="mm-den">${nodesHtml(n.d)}</span></span>`;
        case 'sqrt': return `<span class="mm-sqrt">${n.i ? `<sup class="mm-idx">${nodesHtml(n.i)}</sup>` : ''}<span class="mm-rad">√</span><span class="mm-body">${nodesHtml(n.b)}</span></span>`;
        case 'err': return `<span class="mm-err" title="Not supported in the app: shown as typed">${esc(n.v)}</span>`;
        default: return '';
      }
    }).join('');
  }
  function html(text) {
    return segments(text).map((sg) => (sg.math ? `<span class="mm">${nodesHtml(parse(sg.s))}</span>` : esc(sg.s))).join('');
  }

  // Plain text (screen readers, CSV, notifications): $…$ flattened with Unicode where possible.
  function plainNodes(nodes) {
    return (nodes || []).map((n) => {
      switch (n.t) {
        case 'text': return n.v;
        case 'sup': { const v = plainNodes(n.b); return toSup(v) || `^(${v})`; }
        case 'sub': { const v = plainNodes(n.b); return toSub(v) || `_(${v})`; }
        case 'frac': return `(${plainNodes(n.n)})/(${plainNodes(n.d)})`;
        case 'sqrt': { const i = n.i ? plainNodes(n.i) : ''; return (i === '3' ? '∛' : i ? (toSup(i) || i) + '√' : '√') + `(${plainNodes(n.b)})`; }
        case 'err': return n.v;
        default: return '';
      }
    }).join('');
  }
  function plain(text) {
    return segments(text).map((sg) => (sg.math ? plainNodes(parse(sg.s)) : sg.s)).join('');
  }

  // ── shorthand → real characters (outside $ … $) ────────────────────────────
  // Safe rules only: ^ / _ need a letter, digit or ")" just before them, so
  // fill-in blanks "____" and words stay as they are.
  function shorthandPlain(s) {
    return String(s)
      .replace(/([A-Za-z0-9)\]])\^(\{([^{}]+)\}|[+\-−]?[0-9]+|n)/g, (m, b, all, inner) => {
        const v = toSup(inner != null ? inner : all);
        return v ? b + v : m;
      })
      // Ion charge typed as SO4^2- / Ca^2+ : the sign joins the power only after a
      // capital letter or digit and before a space, punctuation or the end.
      .replace(/([A-Z0-9][a-z]?)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)([+\-−])(?=$|[\s,.;:)\]])/g, (m, b, p, sg) => b + p + (sg === '+' ? '⁺' : '⁻'))
      .replace(/([A-Za-z)\]])_(\{([^{}]+)\}|[0-9]+)/g, (m, b, all, inner) => {
        const v = toSub(inner != null ? inner : all);
        return v ? b + v : m;
      })
      .replace(/\bsqrt\s*\(/g, '√(')
      .replace(/\bcbrt\s*\(/g, '∛(')
      .replace(/<=>|<->/g, '⇌')
      .replace(/(^|[^<=!-])->/g, '$1→')
      .replace(/<=/g, '≤')
      .replace(/>=/g, '≥')
      .replace(/!=/g, '≠');
  }
  function shorthand(text) {
    return segments(text).map((sg) => (sg.math ? '$' + sg.s + '$' : shorthandPlain(sg.s))).join('');
  }

  // ── chemical formulas: H2SO4 → H₂SO₄, Fe3+ → Fe³⁺, NO3- → NO₃⁻, SO4^2- → SO₄²⁻
  const ELEMENTS = new Set(('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr '
    + 'Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt '
    + 'Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og').split(' '));
  // One candidate: optional coefficient, formula body, optional charge.
  const FORMULA_RE = /(^|[^A-Za-z0-9])(\d*)((?:[A-Z][a-z]?\d*|\((?:[A-Z][a-z]?\d*)+\)\d*)+)(?:(\^)?(\d*)([+\-−]))?(?=$|[^A-Za-z0-9])/g;
  function validBody(body) {
    const parts = body.replace(/[()\d]/g, ' ').match(/[A-Z][a-z]?/g) || [];
    return parts.length > 0 && parts.every((e) => ELEMENTS.has(e));
  }
  function formatFormula(coef, body, caret, chargeDigits, sign, nextCh) {
    const signOk = sign && (caret || nextCh === '' || /[\s,.;:)\]]/.test(nextCh));
    let b = body, q = '';
    if (signOk) {
      if (caret) q = chargeDigits;
      else {
        // Trailing digits before the sign: a single-element ion keeps them all as
        // the charge (Fe3+); a polyatomic ion keeps the last digit as the charge
        // only when two or more digits are there (SO42- → SO₄²⁻, NO3- → NO₃⁻).
        const m = b.match(/(\d+)$/);
        const elems = (b.match(/[A-Z][a-z]?/g) || []).length;
        if (m && elems === 1 && !b.includes('(')) { q = m[1]; b = b.slice(0, -m[1].length); }
        else if (m && m[1].length >= 2) { q = m[1].slice(-1); b = b.slice(0, -1); }
      }
    }
    const sb = b.replace(/([A-Za-z)])(\d+)/g, (m0, a, d) => a + toSub(d));
    return coef + sb + (signOk ? (toSup(q) || '') + (sign === '+' ? '⁺' : '⁻') : '') + (sign && !signOk ? sign : '');
  }
  // Convert every chemical formula in text (use on a selection, or via "Check formulas").
  function chem(text) {
    return segments(text).map((sg) => {
      if (sg.math) return '$' + sg.s + '$';
      let s = sg.s.replace(/<=>|<->/g, '⇌').replace(/(^|[^<=!-])->/g, '$1→');
      s = s.replace(FORMULA_RE, (m, pre, coef, body, caret, cd, sign, off, whole) => {
        if (!validBody(body)) return m;
        const after = whole.charAt(off + m.length);
        const hasDigitOrCharge = /\d/.test(body) || !!sign;
        if (!hasDigitOrCharge) return m;
        return pre + formatFormula(coef, body, caret, cd, sign, after);
      });
      return s;
    }).join('');
  }

  // Suggestions for existing text (dashboard "Check formulas"): what would change and why.
  function suggest(text) {
    const t = String(text == null ? '' : text), out = [];
    const sh = shorthand(t);
    if (sh !== t) out.push({ kind: 'shorthand', from: t, to: sh, why: 'Powers, subscripts or symbols typed as shorthand' });
    const ch = chem(sh);
    if (ch !== sh) out.push({ kind: 'chem', from: sh, to: ch, why: 'Looks like a chemical formula — check before applying' });
    const bad = check(t);
    if (bad.length) out.push({ kind: 'unsupported', from: t, to: t, why: 'Not supported in the app: ' + bad.join(', ') });
    return out;
  }

  // ── speech (narration voice): symbols → words ──────────────────────────────
  // English in full; Hindi and Gujarati for the common school words; other
  // languages get digits read plainly (H₂O → "H 2 O").
  const WORDS = {
    en: { sq: ' squared', cube: ' cubed', pow: (b, e) => `${b} to the power ${e}`, sqrt: (x) => `square root of ${x}`, cbrt: (x) => `cube root of ${x}`,
      nroot: (n, x) => `root ${n} of ${x}`, over: (a, b) => `${a} over ${b}`, plus: 'plus', minus: 'minus',
      sym: { 'π': ' pi ', '°': ' degrees ', '×': ' times ', '÷': ' divided by ', '±': ' plus or minus ', '≤': ' less than or equal to ',
        '≥': ' greater than or equal to ', '≠': ' not equal to ', '≈': ' approximately equal to ', '∞': ' infinity ', '→': ' gives ',
        '⇌': ' is in equilibrium with ', 'Δ': ' delta ', 'θ': ' theta ', '∠': ' angle ', '∴': ' therefore ', '·': ' dot ' },
      frac: { '½': 'one half', '⅓': 'one third', '⅔': 'two thirds', '¼': 'one quarter', '¾': 'three quarters', '⅕': 'one fifth', '⅛': 'one eighth' } },
    hi: { sq: ' का वर्ग', cube: ' का घन', pow: (b, e) => `${b} की घात ${e}`, sqrt: (x) => `${x} का वर्गमूल`, cbrt: (x) => `${x} का घनमूल`,
      nroot: (n, x) => `${x} का ${n} वाँ मूल`, over: (a, b) => `${a} बटा ${b}`, plus: 'प्लस', minus: 'माइनस',
      sym: { 'π': ' पाई ', '°': ' डिग्री ', '×': ' गुणा ', '÷': ' भाग ' }, frac: { '½': 'आधा', '¼': 'एक चौथाई', '¾': 'तीन चौथाई' } },
    gu: { sq: ' નો વર્ગ', cube: ' નો ઘન', pow: (b, e) => `${b} ની ઘાત ${e}`, sqrt: (x) => `${x} નું વર્ગમૂળ`, cbrt: (x) => `${x} નું ઘનમૂળ`,
      nroot: (n, x) => `${x} નું ${n} મું મૂળ`, over: (a, b) => `${a} ભાગ્યા ${b}`, plus: 'પ્લસ', minus: 'માઇનસ',
      sym: { 'π': ' પાઈ ', '°': ' ડિગ્રી ', '×': ' ગુણ્યા ', '÷': ' ભાગ્યા ' }, frac: { '½': 'અડધો', '¼': 'પા', '¾': 'પોણો' } },
  };
  function speakUnicode(s, W) {
    let t = String(s);
    // Superscript runs: ion charge (ends in ⁺/⁻) or a power.
    t = t.replace(new RegExp(`([^\\s${SUP_CHARS}])([${SUP_CHARS}]+)`, 'g'), (m, base, run) => {
      const plainRun = mapAll(run, UNSUP) || '';
      if (!W) return `${base} ${plainRun.replace(/\+$/, ' +').replace(/-$/, ' -')}`;
      const sign = /[+-]$/.test(plainRun) ? plainRun.slice(-1) : '';
      const num = sign ? plainRun.slice(0, -1) : plainRun;
      if (sign) return `${base} ${num ? num + ' ' : ''}${sign === '+' ? W.plus : W.minus}`;
      if (num === '2') return base + W.sq;
      if (num === '3') return base + W.cube;
      return W.pow(base, num);
    });
    // Subscript runs: read the digits apart (H₂O → H 2 O).
    t = t.replace(new RegExp(`[${SUB_CHARS}]+`, 'g'), (run) => ` ${mapAll(run, UNSUB) || ''} `);
    if (W) {
      t = t.replace(/√\s*(\([^)]*\)|[^\s,.;:]+)/g, (m, x) => W.sqrt(x.replace(/^\((.*)\)$/, '$1')));
      t = t.replace(/∛\s*(\([^)]*\)|[^\s,.;:]+)/g, (m, x) => W.cbrt(x.replace(/^\((.*)\)$/, '$1')));
      for (const [k, v] of Object.entries(W.frac)) t = t.split(k).join(` ${v} `);
      for (const [k, v] of Object.entries(W.sym)) t = t.split(k).join(v);
    }
    return t;
  }
  function speakNodes(nodes, W) {
    return (nodes || []).map((n) => {
      switch (n.t) {
        case 'text': return speakUnicode(n.v, W);
        case 'sup': {
          const v = speakNodes(n.b, W).trim();
          if (!W) return ' ' + v + ' ';
          if (v === '2') return W.sq;
          if (v === '3') return W.cube;
          return ' ' + W.pow('', v).trim() + ' ';
        }
        case 'sub': return ' ' + speakNodes(n.b, W).trim() + ' ';
        case 'frac': { const a = speakNodes(n.n, W).trim(), b = speakNodes(n.d, W).trim(); return ' ' + (W ? W.over(a, b) : `${a} / ${b}`) + ' '; }
        case 'sqrt': {
          const x = speakNodes(n.b, W).trim(), i = n.i ? speakNodes(n.i, W).trim() : '';
          if (!W) return ` √ ${x} `;
          return ' ' + (!i ? W.sqrt(x) : i === '3' ? W.cbrt(x) : W.nroot(i, x)) + ' ';
        }
        case 'err': return ' ' + n.v.replace(/^\\/, '') + ' ';
        default: return '';
      }
    }).join('');
  }
  function speak(text, lang) {
    const W = WORDS[String(lang || 'en').toLowerCase().split(/[-_]/)[0]] || null;
    const out = segments(text).map((sg) => (sg.math ? speakNodes(parse(sg.s), W) : speakUnicode(sg.s, W))).join('');
    return out.replace(/[ \t]{2,}/g, ' ').replace(/ ([,.;:?!।])/g, '$1').trim();
  }

  // ── keep formulas out of machine translation ───────────────────────────────
  const MATH_TOKEN = new RegExp(`\\$[^$]+\\$|[A-Za-z0-9().]*[${SUP_CHARS}${SUB_CHARS}√∛∜½⅓⅔¼¾⅕⅛π°×÷±≤≥≠≈∞→⇌Δθ∠][A-Za-z0-9().${SUP_CHARS}${SUB_CHARS}√∛]*`, 'g');
  const mark = (k) => `MMX${String.fromCharCode(65 + k)}XMM`;
  // → { text, restore(translated) → string | null }. null = a marker was lost: translate unprotected instead.
  function protect(text) {
    const t = String(text == null ? '' : text);
    const keep = t.match(MATH_TOKEN) || [];
    if (!keep.length || keep.length > 26) return { text: t, restore: (out) => out };
    let i = 0;
    const masked = t.replace(MATH_TOKEN, () => mark(i++));
    return {
      text: masked,
      restore(out) {
        const s = String(out == null ? '' : out);
        if (!keep.every((_, k) => s.split(mark(k)).length === 2)) return null;
        return keep.reduce((acc, tok, k) => acc.replace(mark(k), () => tok), s);
      },
    };
  }

  return { SUP, SUB, SYM, toSup, toSub, segments, parse, check, html, plain, shorthand, chem, suggest, speak, protect, MATH_TOKEN };
});