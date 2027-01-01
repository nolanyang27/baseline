// Putting two to five trials together: js/combine.js
const test = require('node:test'), assert = require('node:assert');
for (const f of ['parse', 'count', 'recover', 'odds', 'agree', 'printed', 'combine']) require('../js/' + f + '.js');
const B = globalThis.Baseline;
const near = (a, b, d) => assert.ok(Math.abs(a - b) <= d, `${a} should be within ${d} of ${b}`);
const trial = (ratio, low, high, nc, nt, more) => Object.assign({ name: 'x', measure: 'risk', interval: B.readRow({ name: 'x', ratio, low, high }).interval, nc, nt, common: null }, more);

test('the chance of a spread matches printed chi-squared tables', () => {
  for (const [q, f, p] of [[3.841, 1, 0.05], [5.991, 2, 0.05], [7.815, 3, 0.05], [9.488, 4, 0.05], [13.277, 4, 0.01], [0.455, 1, 0.5]]) near(B.spreadChance(q, f), p, 0.0006);
  assert.equal(B.spreadChance(0, 3), 1);
});

test('equal trials combine to the same ratio with a tighter interval', () => {
  const r = B.combine([trial('0.80', '0.60', '1.07', 500, 500), trial('0.80', '0.60', '1.07', 500, 500)]);
  near(r.answer.ratio, 0.8, 1e-9);
  near(Math.log(r.answer.high / r.answer.low), Math.log(1.07 / 0.6) / Math.SQRT2, 1e-6);
  assert.equal(r.agree, 'yes');
  assert.ok(r.cautions.includes('two'));
});

test('Mantel and Haenszel from counts matches ratios printed in published reviews', () => {
  const t = list => list.map(([a, n1, c, n2]) => ({ a, n1, c, n2 }));
  const check = (rows, odds, want) => { const m = B.mantel(t(rows), odds), s = 1.959964 * Math.sqrt(m.v); [0, -s, s].forEach((d, i) => near(Math.exp(m.y + d), want[i], 0.0051)); };
  check([[38, 47, 37, 45], [55, 57, 24, 32], [22, 25, 14, 25]], false, [1.20, 1.05, 1.37]); // doi.org/10.3389/fnagi.2026.1797567
  check([[5, 20, 2, 10], [2, 45, 4, 41]], false, [0.76, 0.26, 2.21]); // doi.org/10.3389/fnut.2026.1796272
  check([[40, 111, 28, 108], [6, 27, 11, 27], [19, 51, 19, 52]], true, [1.17, 0.76, 1.79]); // PMC13107491
});

test('the counts a summary leaves out come back from small trials', () => {
  const r = B.combine([trial('0.98', '0.81', '1.19', 45, 47), trial('1.29', '1.05', '1.58', 32, 57), trial('1.57', '1.08', '2.29', 25, 25)], { model: 'common', method: 'mantel' });
  assert.equal(r.method, 'mantel');
  assert.deepEqual(r.trials.map(x => [x.table.a, x.table.c]), [[38, 37], [55, 24], [22, 14]]);
  near(r.answer.ratio, 1.20, 0.005); near(r.answer.low, 1.05, 0.005); near(r.answer.high, 1.37, 0.005);
  assert.ok(r.ratio[0] <= r.answer.ratio && r.answer.ratio <= r.ratio[1]);
});

test('rebuilt counts, turned back into a ratio and interval, give what was printed', () => {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  let whole = 0, all = 0;
  for (let i = 0; i < 150; i++) {
    const make = () => {
      const n1 = 30 + Math.floor(rnd() * 400), n2 = 30 + Math.floor(rnd() * 400), c = 3 + Math.floor(rnd() * n2 * 0.4), a = 3 + Math.floor(rnd() * n1 * 0.4);
      const x = a * n2 / (c * n1), e = 1.959964 * Math.sqrt(1 / a - 1 / n1 + 1 / c - 1 / n2);
      return { a, n1, c, n2, t: trial(x.toFixed(2), (x * Math.exp(-e)).toFixed(2), (x * Math.exp(e)).toFixed(2), n2, n1) };
    };
    const two = [make(), make()], r = B.combine(two.map(x => x.t), { model: 'common', method: 'mantel' });
    if (r.method !== 'mantel') continue;
    const real = B.mantel(two, false);
    all += 2; whole += r.trials.filter(t => t.whole).length;
    assert.ok(r.ratio[0] - 0.011 <= Math.exp(real.y) && Math.exp(real.y) <= r.ratio[1] + 0.011, `${Math.exp(real.y)} outside ${r.ratio}`);
  }
  assert.ok(all > 200 && whole / all > 0.9, `${whole} of ${all}`);
});

test('without group sizes it still combines, by the intervals, and says so', () => {
  const r = B.combine([trial('0.80', '0.60', '1.07', 500, 500), trial('0.70', '0.50', '0.98', null, null)], { method: 'mantel' });
  assert.equal(r.method, 'inverse');
  assert.ok(r.cautions.includes('unknown-start'));
});

test('different kinds of ratio meet on one scale through the starting risk', () => {
  const counts = [[120, 400, 160, 400], [90, 300, 120, 300]];
  const show = (a, n1, c, n2, odds) => { const x = odds ? a * (n2 - c) / ((n1 - a) * c) : a * n2 / (c * n1), e = 1.959964 * Math.sqrt(odds ? 1 / a + 1 / (n1 - a) + 1 / c + 1 / (n2 - c) : 1 / a - 1 / n1 + 1 / c - 1 / n2); return [x, x * Math.exp(-e), x * Math.exp(e)].map(v => v.toFixed(2)); };
  const r = B.combine([trial(...show(...counts[0], false), 400, 400), trial(...show(...counts[1], true), 300, 300, { measure: 'odds', common: false })], { method: 'mantel' });
  assert.ok(r.converted); assert.equal(r.scale, 'risk');
  near(r.answer.ratio, 0.75, 0.01);
  assert.ok(r.change[0] <= -995 && r.change[1] >= -1005, String(r.change));
});

test('trials that point opposite ways are called out', () => {
  const r = B.combine([trial('0.50', '0.40', '0.63', 900, 900), trial('1.60', '1.30', '1.97', 900, 900)], { method: 'mantel' });
  assert.equal(r.agree, 'no'); assert.ok(r.opposite);
});

test('it takes two to five trials, and refuses a broken interval', () => {
  const one = trial('0.80', '0.60', '1.07', 500, 500);
  assert.equal(B.combine([one]).problem, 'one');
  assert.equal(B.combine(Array(6).fill(one)).problem, 'many');
  assert.equal(B.combine([one, trial('0.80', '0.90', '1.07', 500, 500)]).problem, 'trial');
});

test('the flu shot trials on studies.html: printed ratios fit their counts, and the answer fits the real numbers', () => {
  const page = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'js', 'studies.js'), 'utf8');
  const rows = [...page.matchAll(/ratio: '([\d.]+)', low: '([\d.]+)', high: '([\d.]+)', nt: '(\d+)', nc: '(\d+)', counts: \[([\d, ]+)\]/g)];
  assert.equal(rows.length, 5);
  let had = 0, people = 0;
  const trials = rows.map(([, ratio, low, high, nt, nc, counts]) => {
    const [a, n1, c, n2] = counts.split(', ').map(Number), e = 1.959964 * Math.sqrt(1 / a - 1 / n1 + 1 / c - 1 / n2), x = a * n2 / (c * n1);
    assert.deepEqual([n1, n2], [Number(nt), Number(nc)]);
    assert.deepEqual([x, x * Math.exp(-e), x * Math.exp(e)].map(v => v.toFixed(2)), [ratio, low, high]);
    had += c; people += n2;
    return Object.assign(trial(ratio, low, high, n2, n1), { real: c / n2 });
  });
  const r = B.combine(trials, { method: 'mantel' }), real = had / people * (0.36 - 1) * 10000;
  r.trials.forEach((t, i) => assert.ok(t.start[0] <= trials[i].real && t.start[1] >= trials[i].real, `starting risk ${i + 1}`));
  near(r.answer.ratio, 0.36, 0.01); near(r.answer.low, 0.28, 0.01); near(r.answer.high, 0.48, 0.01);
  assert.ok(r.change[0] <= real && r.change[1] >= real, String(r.change));
});
