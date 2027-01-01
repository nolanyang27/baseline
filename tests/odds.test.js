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
function everyTable(nc, nt, interval) {
  const r = { all: 0, refused: 0, held: 0, missed: [] };
  for (let c = 1; c < nc; c++) for (let t = 1; t < nt; t++) {
    const k = print(interval({ c, nc, t, nt }));
    r.all++;
    const found = B.recoverOdds({ nc, nt }, k);
    if (found.problem || found.impossible) { r.refused++; continue; }
    if (holds(found, c, nc, t, nt)) r.held++; else r.missed.push([c, t]);
  }
  return r;
}

test('usual formula: the truth is inside for every table it answers, with the group sizes', () => {
  for (const [nc, nt] of [[40, 40], [30, 55], [150, 50]]) {
    const r = everyTable(nc, nt, woolf);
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

test('across 1, touching 1, adjusted and few people are all marked', () => {
  const g = { nc: 500, nt: 500 };
  assert.equal(B.recoverOdds(g, { ratio: 0.95, low: 0.6, high: 1.5 }).crosses, true);
  assert.equal(B.recoverOdds(g, { ratio: 0.7, low: 0.49, high: 1.0 }).touches, true);
  assert.deepEqual(B.recoverOdds(g, { ratio: 0.6, low: 0.4, high: 0.9, adjusted: true }).reasons, ['adjusted']);
});
