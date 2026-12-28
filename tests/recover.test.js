'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/parse.js');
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

test('SPRINT on the page: 150 to 196 helped per 10,000, with every grain inside', () => {
  const claim = sprintClaim(), left = B.count(claim, [sprint]);
  const s = B.answerSpan(B.recover(claim, sprint), left);
  assert.deepEqual([Math.floor(s.helped[0]), Math.ceil(s.helped[1])], [150, 196]);
  assert.ok(left.least.helped >= s.helped[0] && left.most.helped <= s.helped[1]);
  assert.ok(inside(s.helped, B.per10k(319, 4683, 243, 4678)));
});

test('intervals people might type', () => {
  const lower = sprintClaim();
  const ends = (text, claim) => { const k = B.readInterval(text, claim); return k && [k.ratio, +k.low.toFixed(3), +k.high.toFixed(3)]; };
  for (const text of ['0.64 to 0.89', '0.64-0.89', '0.64\u20130.89', '95% CI 0.64 to 0.89', '95% confidence interval [CI], 0.64 to 0.89', '(0\u00b764, 0\u00b789)', '11% to 36%', '11 to 36']) {
    assert.deepEqual(ends(text, lower), [0.75, 0.64, 0.89], text);
  }
  const higher = B.makeClaim({ change: 26, direction: 'higher', people: 16608 });
  assert.deepEqual(ends('1.00 to 1.59', higher), [1.26, 1, 1.59]);
  assert.deepEqual(ends('0% to 59%', higher), [1.26, 1, 1.59]);
  assert.equal(ends('no idea', lower), null);
  assert.deepEqual(ends('0,64 to 0,89', lower), [0.75, 0.64, 0.89]);
  assert.deepEqual(ends('0.75 (0.64 to 0.89)', lower), [0.75, 0.64, 0.89]);
  assert.deepEqual(ends('0.64 to 0.89, p<0.001', lower), [0.75, 0.64, 0.89]);
  assert.equal(ends('0.6 to 0.89 to 0.95', lower), null);
});

test('groups too small for the interval are noticed', () => {
  const k = { ratio: 0.75, low: 0.64, high: 0.89 };
  assert.equal(B.recover({ nc: 3, nt: 3 }, k).impossible, true);
  assert.equal(B.recover({ nc: 100, nt: 100 }, k).impossible, false); // 86 and 65 of 100 would do it
  assert.ok(B.trials.every(t => !B.recover(t, t).impossible));
});
