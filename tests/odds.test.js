'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/parse.js');
require('../js/count.js');
require('../js/recover.js');
require('../js/odds.js');
const { woolf, exact, print } = require('./tables.js');
const B = globalThis.Baseline;

const within = (r, v) => v >= r[0] && v <= r[1];
const holds = (found, c, nc, t, nt) => found.risks.some(r => within(r, c / nc)) && within(found.change, (t / nt - c / nc) * 10000);
const near = (a, b, by) => assert.ok(Math.abs(a - b) <= by, a + ' is not within ' + by + ' of ' + b);

// Every table of these sizes, printed to two decimals and worked back
function everyTable(nc, nt, interval, options) {
  const r = { all: 0, refused: 0, held: 0, missed: [] };
  for (let c = 1; c < nc; c++) for (let t = 1; t < nt; t++) {
    const k = print(interval({ c, nc, t, nt }));
    r.all++;
    const found = B.recoverOdds({ nc, nt }, k, options);
    if (found.problem || found.impossible) { r.refused++; continue; }
    if (holds(found, c, nc, t, nt)) r.held++; else r.missed.push([c, t]);
  }
  return r;
}

test('usual formula: the truth is inside for every table it answers, with the group sizes', () => {
  for (const [nc, nt] of [[40, 40], [30, 55], [150, 50]]) {
    const r = everyTable(nc, nt, woolf, { formula: 'usual' });
    assert.deepEqual(r.missed, [], nc + ' and ' + nt);
    assert.ok(r.held > 0.8 * r.all, r.held + ' of ' + r.all);
  }
});

test('exact formula: the truth is inside for every table it answers, with the group sizes', () => {
  for (const [nc, nt] of [[16, 16], [12, 22]]) {
    const r = everyTable(nc, nt, exact);
    assert.deepEqual(r.missed, [], nc + ' and ' + nt);
    assert.ok(r.held > 0.8 * r.all, r.held + ' of ' + r.all);
  }
});

test('the two answers mirror each other, and both help the same number', () => {
  const k = print(woolf({ c: 200, nc: 1000, t: 120, nt: 1000 })), r = B.recoverOdds({ nc: 1000, nt: 1000 }, k, { formula: 'usual' });
  assert.equal(r.risks.length, 2);
  near(r.risks[1][0], 1 - r.treateds[0][1], 0.002);
  near(r.risks[1][1], 1 - r.treateds[0][0], 0.002);
  assert.ok(within(r.risks[0], 0.2));
  assert.ok(within(r.change, -800));
  assert.ok(r.change[1] - r.change[0] < 150, r.change.join(' to '));
});

test('near half, the two answers meet and become one', () => {
  const r = B.recoverOdds({ nc: 100, nt: 100 }, print(woolf({ c: 52, nc: 100, t: 47, nt: 100 })));
  assert.equal(r.risks.length, 1);
  assert.ok(within(r.risks[0], 0.52));
});

test('refusals: no such interval, too rough, or narrower than these groups allow', () => {
  const g = { nc: 100, nt: 100 };
  assert.equal(B.recoverOdds(g, { ratio: 0.5, low: 0.9, high: 0.6 }).problem, 'not-an-interval');
  assert.equal(B.recoverOdds(g, { ratio: 0.5, low: 0.6, high: 0.9 }).problem, 'ratio-outside');
  assert.equal(B.recoverOdds(g, { ratio: 0.01, low: 0.003, high: 0.05, decimals: 2 }).problem, 'too-coarse');
  assert.equal(B.recoverOdds(g, { ratio: 0.8, low: 0.75, high: 0.85 }).impossible, true);
});

test('across 1, touching 1, adjusted and lopsided are all marked', () => {
  const g = { nc: 500, nt: 500 };
  assert.equal(B.recoverOdds(g, { ratio: 0.95, low: 0.6, high: 1.5 }).crosses, true);
  assert.equal(B.recoverOdds(g, { ratio: 0.7, low: 0.49, high: 1.0 }).touches, true);
  assert.deepEqual(B.recoverOdds(g, { ratio: 0.6, low: 0.45, high: 0.8, adjusted: true }).reasons, ['adjusted']);
  assert.deepEqual(B.recoverOdds(g, { ratio: 0.5, low: 0.25, high: 0.9 }).reasons, ['lopsided']);
});

test('workBack: one answer for every kind of ratio, and the reasons it turns one down', () => {
  const g = { nc: 4681, nt: 4680 }, sprint = { ratio: 0.75, low: 0.64, high: 0.89 };
  const risk = B.workBack(g, sprint);
  assert.deepEqual(risk.risks, [B.recover(g, sprint).risk]);
  assert.deepEqual(risk.change, B.recover(g, sprint).change);
  assert.equal(B.workBack(g, sprint, { measure: 'odds' }).risks.length, 2);
  assert.equal(B.workBack(g, sprint, { measure: 'odds' }).odds, true);
  assert.equal(B.workBack(g, sprint, { cluster: true }).problem, 'cluster');
  assert.equal(B.workBack({ nc: 20, nt: 20 }, sprint).problem, 'impossible');
  assert.equal(B.workBack({ nc: 100, nt: 100 }, { ratio: 0.8, low: 0.75, high: 0.85 }, { measure: 'odds' }).problem, 'impossible');
  assert.equal(B.workBack({ nc: 100, nt: 100 }, { ratio: 0.5, low: 0.2, high: 0.9 }).problem, 'wrong-method');
});

test('a hazard ratio for a common outcome: the number helped allows for how it grows over time', () => {
  // Nearly everyone had the outcome in the end, so a hazard ratio of 0.61 can leave almost no difference
  const g = { nc: 80, nt: 80 }, k = { ratio: 0.61, low: 0.42, high: 0.89 };
  const either = B.workBack(g, k), known = B.workBack(g, k, { measure: 'risk' });
  assert.deepEqual(known.change, B.recover(g, k).change);
  assert.ok(either.change[1] > known.change[1], either.change + ' and ' + known.change);
  assert.ok(within(either.change, (Math.pow(1 - 0.6, 1) - Math.pow(1 - 0.6, 0.61)) * 10000));
  // With a rare outcome the two agree, so nothing changes
  const sprint = { ratio: 0.75, low: 0.64, high: 0.89 };
  assert.deepEqual(B.workBack({ nc: 4681, nt: 4680 }, sprint).change, B.recover({ nc: 4681, nt: 4680 }, sprint).change);
});

// A hazard ratio above 1 for a common outcome: fewer treated people have it than ratio x risk,
// so taking it as a risk ratio gives a starting risk that's too low. Found by the fact checker.
test('hazard ratios, up or down: a study with known rates is always inside the range', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [low, high] of [[0.005, 0.05], [0.05, 0.1], [0.1, 0.2], [0.2, 0.5], [0.5, 0.9]]) {
    let made = 0, risk = 0, helped = 0;
    while (made < 150) {
      const n = Math.round(500 + rnd() * 4000), p = low + rnd() * (high - low), ratio = Math.exp((rnd() - 0.5) * 2), q = 1 - Math.pow(1 - p, ratio);
      const s = Math.sqrt(1 / (n * p) + 1 / (n * q)), print = v => Number(v.toFixed(2));
      if (Math.abs(Math.log(ratio)) < 1.97 * s || n * Math.min(p, q) < 50) continue;
      const r = B.workBack({ nc: n, nt: n }, { ratio: print(ratio), low: print(ratio * Math.exp(-1.96 * s)), high: print(ratio * Math.exp(1.96 * s)), decimals: 2 });
      made++;
      assert.equal(r.problem, undefined);
      risk += p >= r.risk[0] - 1e-9 && p <= r.risk[1] + 1e-9;
      helped += (q - p) * 10000 >= r.change[0] - 1e-6 && (q - p) * 10000 <= r.change[1] + 1e-6;
    }
    assert.ok(risk === made && helped === made, [low, high, risk, helped, made].join(' '));
  }
});

test('nobody can be harmed twice: the change never goes past everyone, and a peak inside the range counts', () => {
  const found = B.workBack({ nc: 21, nt: 21 }, { ratio: 4.31, low: 1.87, high: 9.97, decimals: 2 });
  assert.ok(!found.problem && found.change[1] <= 10000, String(found.change));
  // For a hazard ratio of 2 the gap is widest at 50%, inside a range from 40% to 70%
  const wide = B.workBack({ nc: 150, nt: 150 }, { ratio: 2, low: 1.5, high: 2.7, decimals: 1 });
  assert.ok(wide.risk[0] < 0.5 && wide.risk[1] > 0.5, String(wide.risk));
  for (let p = wide.risk[0]; p <= wide.risk[1]; p += 0.01) assert.ok(within(wide.change, ((1 - p) - Math.pow(1 - p, 2)) * 10000));
});
