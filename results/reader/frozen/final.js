// The one final run. node final.js weights.js key.json rival.json out.json
// Marks three readers on the same summaries with the same rule: the reader, the reader without its arithmetic, and the plain-rule rival.
const fs = require('fs'), path = require('path'); require('./net.js'); require('./reader.js'); const { mark } = require('./score.js');
(async () => {
  const [, , weights, key, rival, out] = process.argv; require(path.resolve(weights)); const B = Baseline, net = await B.makeReaderNet(B.readerWeights), D = JSON.parse(fs.readFileSync(key)), R = JSON.parse(fs.readFileSync(rival)), full = {};
  const tally = (name, found) => {
    const c = { right: 0, asked: 0, wrong: 0, missed: 0 }, why = {}, rows = [];
    D.forEach((d, i) => mark(found(d, i), d.results).forEach(m => { c[m.mark]++; if (m.mark !== 'right') { const w = m.mark + (m.why ? ': ' + m.why : ''); why[w] = (why[w] || 0) + 1; } rows.push({ id: d.id || d.pmid, mark: m.mark, why: m.why || '', key: m.k ? [m.k.ratio, m.k.low, m.k.high, m.k.type, m.k.sizes] : null, read: m.r ? [m.r.ratio, m.r.low, m.r.high, m.r.type, m.r.nt, m.r.nc] : null, fits: m.r ? m.r.fits : null }); }));
    full[name] = { total: c, why, rows }; console.log(name, JSON.stringify(c), JSON.stringify(why));
  };
  const t0 = Date.now(); tally('reader', d => B.readStudy.readWith(net, d.text).results); const ms = Math.round((Date.now() - t0) / D.length);
  tally('reader without the arithmetic', d => B.readStudy.readWith(net, d.text, { noMath: true }).results);
  tally('plain rules', (d, i) => R.found[R.pick || 0][i]);
  // Every other setting of the rules too, so the best one can be named with hindsight
  const all = R.grid.map((g, k) => { const c = { right: 0, asked: 0, wrong: 0, missed: 0 }; D.forEach((d, i) => mark(R.found[k][i], d.results).forEach(m => c[m.mark]++)); return { setting: g, total: c }; });
  full['plain rules, every setting'] = all; const t = full.reader.total, cap = all.filter(x => x.total.wrong <= t.wrong).sort((x, y) => y.total.right - x.total.right)[0];
  console.log('best rules with no more wrong than the reader', cap ? JSON.stringify(cap.total) : 'none');
  console.log('about', ms, 'ms a summary on this computer'); fs.writeFileSync(out, JSON.stringify(full, null, 1));
})();
