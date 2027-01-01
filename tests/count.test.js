'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/recover.js');
require('../js/count.js');
const B = globalThis.Baseline;

const example = (more = {}) => B.makeClaim({ change: 50, direction: 'lower', people: 20000, ...more });
const shown = r => [Math.ceil(r.most.treatedPer - 1e-9), Math.ceil(r.least.treatedPer - 1e-9)];

test('the example claim: 500,039 results, 2 to 834 treated for each one helped', () => {
  const r = B.count(example());
  assert.equal(r.total, 500039);
  assert.deepEqual([r.least.c, r.least.t], [24, 12]);
  assert.deepEqual([r.most.c, r.most.t], [9999, 4950]);
  assert.deepEqual(shown(r), [2, 834]);
  assert.equal(Math.round(r.least.helped), 12);
  assert.equal(Math.round(r.most.helped), 5049);
  assert.equal(r.gaps, false);
  assert.equal(r.values, 5038);
});

test('the running count: every table, the change, then significance', () => {
  assert.deepEqual(B.funnel(example()).map(s => s.left), [100020001, 500050, 500039]);
});

const rows = [
  ['no significance test', { significance: 'any' }, 500050, 2, 10000],
  ['19,500 people', { people: 19500 }, 475362, 2, 813],
  ['20,498 people', { people: 20498 }, 525262, 2, 855],
  ['about half', { loose: true }, 5000472, 2, 910],
  ['1,000 people', { people: 1000 }, 1241, 2, 42],
  ['200 people', { people: 200 }, 41, 2, 10],
  ['20% lower', { change: 20 }, 499904, 5, 295],
  ['18% higher', { change: 18, direction: 'higher' }, 358900, 7, 223]
];
for (const [name, change, total, low, high] of rows) {
  test(name, () => {
    const r = B.count(example(change));
    assert.equal(r.total, total);
    assert.deepEqual(shown(r), [low, high]);
  });
}

test('unequal groups, both ways round', () => {
  const treatedMore = B.count(example({ people: null, nc: 6667, nt: 13333 }));
  const treatedLess = B.count(example({ people: null, nc: 13333, nt: 6667 }));
  assert.equal(treatedMore.total, 444521);
  assert.deepEqual(shown(treatedMore), [2, 834]);
  assert.equal(treatedLess.total, 444484);
  assert.deepEqual(shown(treatedLess), [2, 667]);
});

test('results in each doubling', () => {
  const table = B.doublings(example());
  assert.equal(table.reduce((sum, d) => sum + d.results, 0), 500039);
  const between = (a, b) => table.filter(d => d.from >= a && d.from < b).reduce((sum, d) => sum + d.results, 0);
  // The very top results treat 1.98 people for each one helped, which prints as 2.
  assert.equal(between(1, 4), 374975);
  assert.deepEqual([4, 8, 16, 32, 64].map(n => between(n, 2 * n)), [93788, 23450, 5875, 1467, 360]);
  assert.equal(between(128, 1e9), 124);
});

/* The fast count against the slow, obvious one. */
function slow(claim, clues) {
  const { nc, nt, sign, lo, hi, scale } = claim;
  const w = clues.find(k => k.kind === 'interval');
  let total = 0, low = Infinity, high = -1;
  for (let c = 1; c <= nc; c++) for (let t = 0; t <= nt; t++) {
    // change in [lo, hi) over scale, in whole numbers
    const change = sign * (t * nc - c * nt) * scale;
    if (change <= 0 || change < lo * c * nt || change >= hi * c * nt) continue;
    const x = B.chiSquare(c, nc, t, nt), s = claim.significance;
    if (s === 'yes' && !(x > B.CRITICAL)) continue;
    if (s === 'no' && x > B.CRITICAL) continue;
    if (s.p != null) {
      const half = 0.5 * Math.pow(10, -s.p.split('.')[1].length), p = B.pFromChi(x);
      if (p < Number(s.p) - half || p >= Number(s.p) + half) continue;
    }
    if (w) {
      const [w0, w1] = B.widthRange(w);
      if (t === 0) continue;
      const rate = 1 / c + 1 / t, plain = rate - 1 / nc - 1 / nt;
      if (!((rate >= w0 && rate <= w1) || (plain >= w0 && plain <= w1))) continue;
    }
    const k = clues.find(k => k.kind === 'total');
    if (k && (c + t < k.low || c + t > k.high)) continue;
    total++;
    const h = B.per10k(c, nc, t, nt);
    low = Math.min(low, h); high = Math.max(high, h);
  }
  return { total, low, high };
}

test('the fast count matches a brute-force count on 600 random claims', () => {
  let seed = 7;
  const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
  let nonEmpty = 0;
  for (let i = 0; i < 600; i++) {
    const nc = 2 + rnd(90), nt = 2 + rnd(90);
    const direction = rnd(3) ? 'lower' : 'higher';
    const change = rnd(4) ? 5 + rnd(direction === 'lower' ? 95 : 180) : (5 + rnd(90)) + '.' + rnd(10);
    const claim = B.makeClaim({
      change, direction, nc, nt, loose: rnd(4) === 0,
      significance: ['yes', 'any', 'no', { p: '0.0' + (1 + rnd(8)) }][rnd(4)]
    });
    const clues = [];
    if (rnd(3) === 0) {
      const ratio = direction === 'lower' ? 0.6 : 1.7;
      clues.push({ kind: 'interval', ratio, low: +(ratio * (0.4 + rnd(40) / 100)).toFixed(2), high: +(ratio * (1.3 + rnd(90) / 100)).toFixed(2) });
    }
    if (rnd(4) === 0) { const a = rnd(60); clues.push({ kind: 'total', low: a, high: a + rnd(30) }); }
    const want = slow(claim, clues), got = B.count(claim, clues);
    assert.equal(got.total, want.total, JSON.stringify({ i, claim, clues }));
    if (want.total) {
      nonEmpty++;
      assert.ok(Math.abs(got.least.helped - want.low) < 1e-6, 'least ' + i);
      assert.ok(Math.abs(got.most.helped - want.high) < 1e-6, 'most ' + i);
    }
  }
  assert.ok(nonEmpty > 200, 'enough claims with results: ' + nonEmpty);
});

test('the drawn points are the same results, once each', () => {
  const claim = example(), p = B.points(claim);
  assert.equal(p.n, 500039);
  const seen = new Set();
  for (let i = 0; i < p.n; i++) seen.add(p.c[i] * 20000 + p.t[i]);
  assert.equal(seen.size, p.n);
  for (let i = 0; i < p.n; i += 997) {
    assert.ok(p.y[i] >= 0 && p.y[i] <= 1);
    assert.ok(Math.abs(Math.pow(2, p.x[i]) - B.per10k(p.c[i], 10000, p.t[i], 10000)) < 0.01);
  }
});

test('significance agrees with known chi-square values', () => {
  assert.ok(Math.abs(B.pFromChi(3.841458820694124) - 0.05) < 1e-12);
  assert.ok(Math.abs(B.pFromChi(6.634896601021213) - 0.01) < 1e-12);
  assert.ok(Math.abs(B.pFromChi(23.92812697687947) / 1e-6 - 1) < 1e-6);
  assert.ok(Math.abs(B.chiFromP(0.05) - 3.841458820694124) < 1e-9);
});

test('a million people counts in under three seconds', () => {
  const start = performance.now();
  const r = B.count(B.makeClaim({ change: 50, direction: 'lower', people: 1000000 }));
  assert.ok(r.total > 1e9);
  assert.ok(performance.now() - start < 3000);
});

test('asking for the count settles more than the other questions', () => {
  const rows = B.questions(B.makeClaim({ change: 50, direction: 'lower', people: 20000 }));
  assert.deepEqual(rows.map(r => [r.ask, r.answer, Math.round(r.least), Math.round(r.most)]), [
    ['sizes', null, 12, 5049], ['p', '0.001', 33, 5049], ['percent', 1, 25, 75], ['count', 100, 50, 50]]);
  for (const claim of [{ change: 25, direction: 'lower', people: 9361 }, { change: 26, direction: 'higher', people: 16608 }, { change: 60, direction: 'lower', people: 120 }]) {
    const spread = B.questions(B.makeClaim(claim)).map(r => r.most / r.least);
    assert.equal(Math.min(...spread), spread[spread.length - 1]);
  }
});

test('a sky too full to draw still has its first and last star', () => {
  for (const claim of [B.makeClaim({ change: '95', direction: 'lower', people: 36523 }), B.makeClaim({ change: '10', direction: 'higher', people: 200000 })]) {
    const all = B.count(claim), s = B.sample(claim, 600000);
    let low = Infinity, high = 0; const seen = new Set();
    for (let i = 0; i < s.n; i++) { const h = B.per10k(s.c[i], s.nc, s.t[i], s.nt); low = Math.min(low, h); high = Math.max(high, h); seen.add(s.c[i] + ' ' + s.t[i]); }
    assert.deepEqual([low, high], [all.least.helped, all.most.helped]);
    assert.equal(seen.size, s.n, 'no star twice');
    assert.ok(s.n <= 600000);
  }
});
