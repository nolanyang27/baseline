'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/count.js');
require('../js/recover.js');
require('../js/trials.js');
const B = globalThis.Baseline;

const equal = t => { const n = t.nc + t.nt; return { nc: Math.ceil(n / 2), nt: Math.floor(n / 2) }; };
const inside = (range, risk) => risk >= range[0] && risk <= range[1];
const sprint = { kind: 'interval', ratio: 0.75, low: 0.64, high: 0.89 };
const sprintClaim = () => B.makeClaim({ change: 25, direction: 'lower', people: 9361 });

test('SPRINT: 109,520 results, and the interval leaves 227', () => {
  assert.deepEqual(B.funnel(sprintClaim(), [sprint]).map(s => s.left), [21916442, 109576, 109520, 227]);
  const r = B.count(sprintClaim(), [sprint]);
  assert.deepEqual([Math.round(r.least.helped), Math.round(r.most.helped)], [152, 194]);
  const out = B.ruledOut(sprintClaim(), [sprint]);
  assert.equal(out.reduce((n, b) => n + (b === 0), 0), 227);
});

test('SPRINT: about 6 to 8 in every 100 with standard treatment', () => {
  const r = B.recover({ nc: 4681, nt: 4680 }, sprint);
  assert.deepEqual(r.risk.map(x => (100 * x).toFixed(1)), ['6.1', '7.7']);
  assert.ok(inside(r.risk, 319 / 4683));
});

test('the 31 trials the rule was chosen on: 29 inside with equal groups, 30 with real sizes', () => {
  const missed = B.trials.filter(t => !inside(B.recover(equal(t), t).risk, t.c / t.nc)).map(t => t.id);
  assert.deepEqual(missed.sort(), ['rakai', 'recovery']);
  const real = B.trials.filter(t => !inside(B.recover(t, t).risk, t.c / t.nc)).map(t => t.id);
  assert.deepEqual(real, ['rakai']);
});

test('every result without a "less certain" reason is inside, on those 31', () => {
  const flagged = B.trials.filter(t => B.recover(equal(t), t).reasons.length).map(t => t.id).sort();
  assert.deepEqual(flagged, ['csection', 'kisumu', 'lambda', 'pfizer', 'rakai', 'recovery', 'termbreech']);
});

test('one trial, 22 outcomes: 21 inside with equal groups, 22 with real sizes', () => {
  const h = B.hormoneTrial, risk = o => o.c / h.nc;
  const missed = h.outcomes.filter(o => !inside(B.recover({ nc: 8304, nt: 8304 }, o).risk, risk(o)));
  assert.deepEqual(missed.map(o => o.id), ['pe']);
  assert.ok(h.outcomes.every(o => inside(B.recover(h, o).risk, risk(o))));
});

test('intervals it refuses, and why', () => {
  const g = { nc: 500, nt: 500 };
  assert.equal(B.recover(g, { ratio: 0.5, low: 0.9, high: 0.6 }).problem, 'not-an-interval');
  assert.equal(B.recover(g, { ratio: 0.5, low: 0.6, high: 0.9 }).problem, 'ratio-outside');
  assert.equal(B.recover(g, { ratio: 0.01, low: 0.003, high: 0.05, decimals: 2 }).problem, 'too-coarse');
});

test('an interval across 1 is marked, and one that touches 1 is borderline', () => {
  const g = { nc: 8304, nt: 8304 };
  assert.equal(B.recover(g, { ratio: 0.98, low: 0.82, high: 1.18 }).crosses, true);
  const breast = B.recover(g, { ratio: 1.26, low: 1.0, high: 1.59 });
  assert.equal(breast.crosses, false);
  assert.equal(breast.touches, true);
});
