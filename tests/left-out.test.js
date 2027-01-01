'use strict';
// The ten streets on the page are the published answers and the papers' counts, worked out again here.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
for (const f of ['parse', 'count', 'recover', 'odds', 'left-out']) require(path.join(__dirname, '../js', f + '.js'));
const B = globalThis.Baseline, at = f => path.join(__dirname, '../results/left-out', f);
const inputs = JSON.parse(fs.readFileSync(at('inputs.json'), 'utf8'));
const counts = new Map(fs.readFileSync(at('counts.csv'), 'utf8').trim().split(/\r?\n/).slice(1).map(l => { const [pmid, c, nc] = l.split(','); return [pmid, { c, nc }]; }));

test('every paper with a count is on the page, with the engine\u2019s own answer', () => {
  const known = inputs.filter(t => counts.get(t.pmid).c !== '');
  assert.equal(known.length, 10);
  assert.deepEqual(B.leftOut.map(r => r.place).sort((a, b) => a - b), known.map(t => t.place));
  for (const t of known) {
    const r = B.leftOut.find(x => x.place === t.place), n = counts.get(t.pmid), groups = t.total ? { nc: Math.ceil(t.total / 2), nt: Math.floor(t.total / 2) } : { nc: t.nc, nt: t.nt };
    const k = { ratio: +t.ratio, low: +t.low, high: +t.high, decimals: t.ratio.split('.')[1].length, adjusted: !!t.adjusted };
    const got = B.workBack(groups, k, { measure: { odds: 'odds', risk: 'risk' }[t.kind] || null, assumed: !!t.total });
    assert.deepEqual(r.ranges, got.risks.map(s => s.map(v => Number((v * 100).toFixed(1)))), t.pmid);
    assert.deepEqual([r.c, r.nc, r.url], [Number(n.c), Number(n.nc), t.url]);
  }
});

test('nine are inside, and four of those answers span 30 points or more', () => {
  const inside = B.leftOut.filter(r => r.ranges.some(([a, b]) => r.c / r.nc * 100 >= a && r.c / r.nc * 100 <= b));
  assert.equal(inside.length, 9);
  assert.equal(inside.filter(r => r.ranges[0][1] - r.ranges[0][0] >= 30).length, 4);
  const page = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  assert.match(page, /9 of the 10 that could be checked were inside/);
});
