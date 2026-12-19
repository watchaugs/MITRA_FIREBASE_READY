'use strict';
// Formula engine shared by the dashboard, the server (voice + translation) and the app.
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../../lib/mathText');

test('shorthand: powers, subscripts and symbols become real characters', () => {
  assert.equal(M.shorthand('x^2 + y^2 = r^2'), 'x² + y² = r²');
  assert.equal(M.shorthand('10^-3 m'), '10⁻³ m');
  assert.equal(M.shorthand('a_1 + a_{12}'), 'a₁ + a₁₂');
  assert.equal(M.shorthand('x^{n+1}'), 'xⁿ⁺¹');
  assert.equal(M.shorthand('sqrt(16) = 4, cbrt(27) = 3'), '√(16) = 4, ∛(27) = 3');
  assert.equal(M.shorthand('a <= b, c >= d, e != f'), 'a ≤ b, c ≥ d, e ≠ f');
  assert.equal(M.shorthand('N2 <=> 2N, A -> B'), 'N2 ⇌ 2N, A → B');
  assert.equal(M.shorthand('SO4^2- ion'), 'SO4²⁻ ion');
});

test('shorthand leaves blanks, plain words and $…$ alone', () => {
  assert.equal(M.shorthand('Fill in the ____ .'), 'Fill in the ____ .');
  assert.equal(M.shorthand('file_name and x^y'), 'file_name and x^y');
  assert.equal(M.shorthand('$x^{2}$ and x^2'), '$x^{2}$ and x²');
  assert.equal(M.shorthand('x^2 - 1'), 'x² - 1');
});

test('chem: formulas, ions, coefficients and arrows', () => {
  assert.equal(M.chem('H2O and CO2'), 'H₂O and CO₂');
  assert.equal(M.chem('2H2 + O2 -> 2H2O'), '2H₂ + O₂ → 2H₂O');
  assert.equal(M.chem('Ca(OH)2'), 'Ca(OH)₂');
  assert.equal(M.chem('Fe3+ and NO3- and SO42-'), 'Fe³⁺ and NO₃⁻ and SO₄²⁻');
  assert.equal(M.chem('Na+ Cl- ions'), 'Na⁺ Cl⁻ ions');
  assert.equal(M.chem('SO4^2-'), 'SO₄²⁻');
});

test('chem leaves non-formulas alone', () => {
  for (const s of ['CO is a gas', 'I am in the UK', 'NaCl is salt', 'Class 10', 'x - 3 = 5', 'Q1 and Std 6']) {
    assert.equal(M.chem(s), s);
  }
});

test('parse + html: fractions, roots, powers; text escaped; unknown flagged', () => {
  const h = M.html('$\\frac{1}{2} \\times x^{n+1}$ \\$5 <b>');
  assert.match(h, /mm-frac/);
  assert.match(h, /<sup class="mm-sup">n\+1<\/sup>/);
  assert.match(h, /×/);
  assert.match(h, /\$5 &lt;b&gt;$/);
  assert.match(M.html('$\\sqrt[3]{27}$'), /mm-idx">3</);
  assert.deepEqual(M.check('$\\int x \\foo$ and $\\frac{1}{2}$'), ['\\int', '\\foo']);
  assert.deepEqual(M.check('price is $5 only'), []);
  assert.match(M.html('$\\text{speed} = \\frac{\\text{distance}}{\\text{time}}$'), /mm-num">distance</);
});

test('plain: flattens $…$ for places that cannot draw it', () => {
  assert.equal(M.plain('$x^{2}$ + $\\sqrt{9}$'), 'x² + √(9)');
  assert.equal(M.plain('$\\frac{a}{b}$'), '(a)/(b)');
});

test('speak: English words for symbols', () => {
  assert.equal(M.speak('x² + y² = r²', 'en'), 'x squared + y squared = r squared');
  assert.equal(M.speak('√16 = 4', 'en'), 'square root of 16 = 4');
  assert.equal(M.speak('∛27 = 3', 'en'), 'cube root of 27 = 3');
  assert.equal(M.speak('H₂O is water', 'en'), 'H 2 O is water');
  assert.equal(M.speak('Fe³⁺', 'en'), 'Fe 3 plus');
  assert.equal(M.speak('$\\frac{a}{b}$', 'en'), 'a over b');
  assert.equal(M.speak('45° angle', 'en-IN'), '45 degrees angle');
  assert.equal(M.speak('2H₂ + O₂ → 2H₂O', 'en'), '2H 2 + O 2 gives 2H 2 O');
});

test('speak: Gujarati/Hindi words; other languages read digits', () => {
  assert.equal(M.speak('x²', 'gu'), 'x નો વર્ગ');
  assert.equal(M.speak('√16', 'hi'), '16 का वर्गमूल');
  assert.equal(M.speak('H₂O', 'ta'), 'H 2 O');
  assert.equal(M.speak('plain text, no maths.', 'en'), 'plain text, no maths.');
});

test('protect/restore keeps formulas out of translation', () => {
  const p = M.protect('Water is H₂O and x² grows $\\frac12$');
  assert.ok(!/H₂O|x²|frac/.test(p.text));
  assert.equal(p.restore(p.text.replace('Water', 'Pani')), 'Pani is H₂O and x² grows $\\frac12$');
  assert.equal(p.restore('marker lost'), null);
  const none = M.protect('no maths here');
  assert.equal(none.text, 'no maths here');
  assert.equal(none.restore('x'), 'x');
});