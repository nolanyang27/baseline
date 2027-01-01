'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['parse', 'count', 'recover', 'odds']) require('../js/' + f + '.js');
const { woolf, exact, print } = require('./tables.js');
const B = globalThis.Baseline;

/* The fast count of an odds headline against the slow, obvious one. */
function slow(claim, clue) {
  const { nc, nt, sign, lo, hi, scale } = claim, out = [];
  for (let c = 1; c < nc; c++) for (let t = 0; t < nt; t++) {
    const mine = t * (nc - c), other = c * (nt - t), change = sign * (mine - other) * scale; // whole numbers
    if (change <= 0 || change < lo * other || change >= hi * other) continue;
    const x = B.chiSquare(c, nc, t, nt);
    if (claim.significance === 'yes' && !(x > B.CRITICAL) || claim.significance === 'no' && x > B.CRITICAL) continue;
    if (clue) {
      if (!t) continue;
      const [w0, w1] = B.widthRange(clue), table = { c, nc, t, nt };
      if (![woolf(table), exact(table)].some(k => { const w = Math.pow(Math.log(k.high / k.low) / 3.92, 2); return w >= w0 && w <= w1; })) continue;
    }
    out.push([c, t]);
  }
  return out;
}

test('odds headlines: the fast count matches brute force on 400 random claims', () => {
  let seed = 11, some = 0;
  const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 400; i++) {
    const nc = 5 + rnd(60), nt = 5 + rnd(60), direction = rnd(3) ? 'lower' : 'higher';
    const claim = B.makeClaim({
      measure: 'odds', direction, nc, nt, loose: rnd(4) === 0, significance: ['yes', 'any', 'no'][rnd(3)],
      change: rnd(4) ? 5 + rnd(direction === 'lower' ? 95 : 300) : (5 + rnd(90)) + '.' + rnd(10)
    });
    let clue = null;
    if (rnd(3) === 0) {
      const ratio = 1 + claim.sign * claim.change / 100;
      if (ratio > 0.05) clue = { kind: 'interval', ratio, low: +(ratio * (0.3 + rnd(30) / 100)).toFixed(2), high: +(ratio * (1.5 + rnd(200) / 100)).toFixed(2), decimals: 2 };
    }
    const want = slow(claim, clue), got = B.count(claim, clue ? [clue] : []);
    assert.equal(got.total, want.length, JSON.stringify({ i, claim, clue }));
    if (!want.length) continue;
    some++;
    const helped = want.map(([c, t]) => B.per10k(c, nc, t, nt));
    assert.ok(Math.abs(got.least.helped - Math.min(...helped)) < 1e-6);
    assert.ok(Math.abs(got.most.helped - Math.max(...helped)) < 1e-6);
  }
  assert.ok(some > 100, some + ' with results');
});

test('an odds headline draws each result once, inside its rounding', () => {
  const claim = B.makeClaim({ measure: 'odds', change: '40', direction: 'lower', people: 3000 }), p = B.points(claim), seen = new Set();
  assert.equal(p.n, B.count(claim).total);
  for (let i = 0; i < p.n; i++) {
    seen.add(p.c[i] * 5000 + p.t[i]);
    assert.ok(p.y[i] >= 0 && p.y[i] <= 1, 'y ' + p.y[i]);
  }
  assert.equal(seen.size, p.n);
});

test('a real table always survives its own odds ratio and interval', () => {
  for (const [c, nc, t, nt] of [[34, 314, 32, 312], [800, 1000, 700, 1000], [12, 2000, 30, 2000], [450, 900, 380, 910]]) {
    for (const interval of [woolf, exact]) {
      const k = Object.assign({ kind: 'interval' }, print(interval({ c, nc, t, nt })));
      const claim = B.makeClaim({ measure: 'odds', change: Math.abs(100 * (k.ratio - 1)).toFixed(0), direction: k.ratio < 1 ? 'lower' : 'higher', nc, nt, significance: 'any' });
      const mine = B.count(claim, [k, { kind: 'comparison', low: c, high: c }, { kind: 'treated', low: t, high: t }]);
      assert.equal(mine.total, 1, interval.name + ' ' + [c, nc, t, nt]);
    }
  }
});

test('a million people: an odds headline and its interval count in under three seconds', () => {
  const claim = B.makeClaim({ measure: 'odds', change: '30', direction: 'lower', people: 1000000 }), start = performance.now();
  assert.ok(B.count(claim).total > 1e8);
  assert.ok(B.count(claim, [{ kind: 'interval', ratio: 0.7, low: 0.66, high: 0.74, decimals: 2 }]).total > 0);
  assert.ok(performance.now() - start < 3000);
});
