'use strict';
// The real trials a visitor can open in "Try your own headline": each is read right, its numbers match
// the collected ones, and what the paper counted is told against what Baseline worked out.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
for (const f of ['parse', 'count', 'recover', 'odds', 'agree', 'printed', 'words', 'own-read', 'trials', 'real']) require(path.join(__dirname, '../js', f + '.js'));
const B = globalThis.Baseline, O = B.own;
const extra = require('../results/trials-20.json').trials || require('../results/trials-20.json');
const collected = url => B.trials.find(t => t.url === url) ||
  extra.filter(t => t.url === url).map(t => ({ nc: t.comparison.n, c: t.comparison.events, nt: t.treatment.n, t: t.treatment.events, ratio: t.ratio, low: t.ci_low, high: t.ci_high }))[0];
const open = e => { const r = B.parse(e.text), read = O.check(r, O.fields(r)); assert.equal(read.problem, undefined, e.text); if (e.had) read.names.had = e.had; return read; };

test('every real trial matches the numbers collected from its paper', () => {
  assert.ok(B.real.length >= 12);
  assert.equal(new Set(B.real.map(e => e.url)).size, B.real.length);
  for (const e of B.real) {
    const t = collected(e.url);
    assert.ok(t, e.url);
    assert.deepEqual([e.nc, e.c, e.nt, e.t], [t.nc, t.c, t.nt, t.t], e.label);
    const read = open(e), change = Math.round(Math.abs(t.ratio - 1) * 100);
    assert.equal(Number(read.claim.change), change, e.label);
    assert.equal(read.claim.nc + read.claim.nt, t.nc + t.nt, e.label);
    assert.equal(read.claim.direction, t.ratio > 1 ? 'higher' : 'lower', e.label);
    assert.equal(read.kind, t.ratio > 1 ? 'harmed' : 'helped', e.label);
    const k = B.readInterval(e.clue, read.claim);
    if (!/%/.test(e.clue)) assert.deepEqual([k.low, k.high], [t.low, t.high], e.label);
  }
});

test('what the paper counted is told against the answer, a miss as plainly as a hit', () => {
  const e = B.real[0], read = open(e), got = O.interval(e.clue, read);
  assert.deepEqual(O.counted(e, read, got), {
    inside: true, share: .16022648256680242, low: got.parts[0].risk[0], high: got.parts[0].risk[1],
    words: '1,613 of 10,067 in the comparison group died, or 16.0%. That\u2019s inside the range, and so are the 148 helped.'
  });
  const off = Object.assign({}, e, { c: 3000, t: 2000 });
  const miss = O.counted(off, read, got);
  assert.equal(miss.inside, false);
  assert.equal(miss.words, '3,000 of 10,067 in the comparison group died, or 29.8%. That\u2019s outside the range, and so are the 992 helped.');
  // one of the two
  const half = O.counted(Object.assign({}, e, { c: 1613, t: 200 }), read, got);
  assert.match(half.words, /inside the range, but the 1,403 helped are outside\.$/);
});

test('with two ranges, the paper settles which one', () => {
  const e = B.real.find(x => /odds/.test(x.text)), read = open(e), got = O.interval(e.clue, read);
  assert.equal(got.parts.length, 2);
  const at = got.parts.map(p => O.counted(e, read, Object.assign({}, got, { parts: [p] })).inside);
  assert.deepEqual(at.slice().sort(), [false, true]);
});

test('every real trial on the page lands inside, in one of its ranges if it has two', () => {
  for (const e of B.real) {
    const read = open(e), got = O.interval(e.clue, read);
    assert.ok(got.parts && !got.none, e.label);
    assert.ok(got.parts.some(p => O.counted(e, read, Object.assign({}, got, { parts: [p] })).inside), e.label);
  }
});
