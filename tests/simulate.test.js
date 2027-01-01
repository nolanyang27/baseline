'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['parse', 'count', 'recover', 'odds', 'simulate']) require('../js/' + f + '.js');
const B = globalThis.Baseline;

test('the coin flips are right: every count as often as the binomial formula says', () => {
  for (const [n, p] of [[12, 0.3], [40, 0.9], [60, 0.4], [400, 0.05]]) {
    const draw = B.binomial(n, p, B.randomFrom(11)), seen = new Array(n + 1).fill(0), N = 200000;
    for (let i = 0; i < N; i++) seen[draw()]++;
    let chance = Math.pow(1 - p, n), chi = 0, kinds = 0;
    for (let k = 0; k <= n; k++) {
      if (chance * N >= 10) { chi += (seen[k] - chance * N) ** 2 / (chance * N); kinds++; }
      chance *= (n - k) / (k + 1) * p / (1 - p);
    }
    assert.ok(chi < kinds + 4 * Math.sqrt(2 * kinds), [n, p, chi, kinds].join(' ')); // about 4 standard errors
  }
});

test('the same seed gives the same trials, in one go or in pieces', () => {
  const world = { nc: 4681, nt: 4680, risk: 0.07, ratio: 0.75, seed: 5 };
  const a = B.simulate(world), b = B.simulate(world);
  a.run(600); b.run(200); b.run(400);
  assert.equal(a.n, 600);
  assert.deepEqual(a.c.slice(0, 600), b.c.slice(0, 600));
  assert.deepEqual(a.summary(), b.summary());
  assert.notDeepEqual(B.simulate(Object.assign({}, world, { seed: 6 })).run(600).c.slice(0, 600), a.c.slice(0, 600));
});

test('risk ratios: the range holds the trial\u2019s own risk every time, and chance moves the ratio far more than the answer', () => {
  const s = B.simulate({ nc: 4681, nt: 4680, risk: 0.07, ratio: 0.75, seed: 1 }).run(10000).summary();
  assert.equal(s.n, 10000);
  assert.equal(s.inside, s.answered);
  assert.ok(s.answered + s.refused + s.unclear === s.n && s.answered > 8000, JSON.stringify(s));
  // the middle nine in ten of trials, against the truth the world was built with
  const swing = r => (r[2] - r[0]) / r[1];
  assert.ok(Math.abs(s.helped[1] - 175) < 5, String(s.helped));
  assert.ok(swing(s.helped) > 3 * swing(s.risk), swing(s.helped) + ' and ' + swing(s.risk));
});

test('if only clear results make the news, the news exaggerates', () => {
  const s = B.simulate({ nc: 1000, nt: 1000, risk: 0.1, ratio: 0.8, seed: 2 }).run(5000).summary();
  assert.ok(Math.abs(s.meanAll - 200) < 10, String(s.meanAll));
  assert.ok(s.meanClear > 1.5 * s.meanAll, s.meanClear + ' and ' + s.meanAll);
});

test('odds ratios: the true risk is in one of the ranges, with both answers kept', () => {
  const s = B.simulate({ nc: 1500, nt: 1500, risk: 0.2, ratio: 0.6, measure: 'odds', seed: 3 }).run(400).summary();
  assert.equal(s.inside, s.answered);
  assert.ok(s.two > 300, JSON.stringify(s));
});

test('a trial where nobody had the outcome has no ratio, so it counts as refused', () => {
  const s = B.simulate({ nc: 20, nt: 20, risk: 0.01, ratio: 0.5, seed: 4 }).run(300).summary();
  assert.ok(s.refused > 250 && s.inside <= s.answered);
});

test('ten thousand trials take under half a second', () => {
  const start = performance.now();
  B.simulate({ nc: 50000, nt: 50000, risk: 0.03, ratio: 0.8, seed: 9 }).run(10000);
  assert.ok(performance.now() - start < 500, String(performance.now() - start));
});
