'use strict';
// What simpler methods get on version 2's 20 trials. Written after the one run, so it's a comparison, not a test.
// node compare.js <repository folder>
const fs = require('node:fs'), path = require('node:path'), repo = path.resolve(process.argv[2] || '.');
for (const f of ['parse', 'count', 'recover', 'odds']) require(path.join(repo, 'js', f + '.js'));
const B = globalThis.Baseline;
let T = JSON.parse(fs.readFileSync(path.join(repo, 'results', 'trials-second.json'), 'utf8')); T = T.trials || T;
const within = (r, v) => v >= r[0] && v <= r[1], hit = (ranges, v) => ranges.some(r => within(r, v));
const middle = l => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// Solve width(p) = w for p, on each stretch where width only falls or only rises
function roots(width, w, top) {
  const out = [], N = 20000; let before = width(top / N * .01) - w, at = top / N * .01;
  for (let i = 1; i < N; i++) { const p = top * i / N, now = width(p) - w; if (before * now <= 0) { let a = at, b = p; for (let j = 0; j < 60; j++) { const m = (a + b) / 2; if ((width(m) - w) * before > 0) a = m; else b = m; } out.push((a + b) / 2); } before = now; at = p; }
  return out;
}
// The one standard formula for the kind of ratio the study names, every printed digit's rounding carried through
function standard(t, n, decimals) {
  const u = .5 * 10 ** -decimals, found = [];
  for (const dr of [-u, 0, u]) for (const dl of [-u, 0, u]) for (const dh of [-u, 0, u]) {
    const R = t.ratio + dr, w = (Math.log((t.ci_high + dh) / (t.ci_low + dl)) / 3.92) ** 2;
    if (/^OR$|odds/i.test(t.measure)) {
      const q = p => R * p / (1 - p + R * p);
      found.push(roots(p => 1 / (n.nc * p * (1 - p)) + 1 / (n.nt * q(p) * (1 - q(p))), w, 1));
    } else {
      const less = /^RR$|risk/i.test(t.measure) ? 1 / n.nc + 1 / n.nt : 0;
      found.push([(1 / n.nc + 1 / (R * n.nt)) / (w + less)]);
    }
  }
  const most = Math.max(...found.map(f => f.length));
  return Array.from({ length: most }, (_, i) => { const v = found.filter(f => f.length === most).map(f => f[i]); return [Math.min(...v), Math.max(...v)]; });
}
const rows = T.map(t => {
  const all = t.comparison.n + t.treatment.n, odds = /^OR$|odds/i.test(t.measure);
  const decimals = Math.max(2, ...[t.ratio, t.ci_low, t.ci_high, ...((t.ratio_as_printed || []).join(' ').match(/\d*\.\d+/g) || [])].map(v => (String(v).split('.')[1] || '').length));
  const k = { ratio: t.ratio, low: t.ci_low, high: t.ci_high, decimals, adjusted: t.adjusted === true }, equal = { nc: Math.ceil(all / 2), nt: Math.floor(all / 2) };
  const full = B.workBack(equal, k, { measure: odds ? 'odds' : /^RR$|risk/i.test(t.measure) ? 'risk' : null, cluster: /cluster/i.test(t.design || ''), assumed: true });
  return { id: t.id, kind: t.measure, risk: t.comparison.events / t.comparison.n, ranges: full.risks || [], simple: standard(t, equal, decimals) };
});
const wide = l => middle(l.flatMap(r => r.map(x => x[1] / x[0]))).toFixed(2);
let swapped = 0, pairs = 0;
for (const a of rows) for (const b of rows) if (a !== b) { pairs++; swapped += hit(b.ranges, a.risk); }
// The best single range, picked with hindsight: as wide as Baseline's typical one, placed to catch the most trials
const factor = middle(rows.flatMap(r => r.ranges.map(x => x[1] / x[0])));
const best = Math.max(...rows.map(a => rows.filter(b => b.risk >= a.risk && b.risk <= a.risk * factor).length));
const simple = rows.filter(r => hit(r.simple, r.risk));
console.log('Baseline, version 2:', rows.filter(r => hit(r.ranges, r.risk)).length, ' typical width', wide(rows.map(r => r.ranges)));
console.log('The standard formula for each kind of ratio, rounding included:', simple.length, ' typical width', wide(rows.map(r => r.simple)), ' ids', simple.map(r => r.id.slice(-2)).join(' '));
console.log('The best single guess, picked with hindsight, for every trial:', best);
console.log('Baseline\u2019s own ranges, each handed to another trial, on average:', (rows.length * swapped / pairs).toFixed(1));
if (process.argv[3]) for (const r of rows) console.log(r.id, r.kind, r.risk.toFixed(3), r.simple.map(x => x.map(v => v.toFixed(3)).join('-')).join(' / '), '|', r.ranges.map(x => x.map(v => v.toFixed(3)).join('-')).join(' / '));
