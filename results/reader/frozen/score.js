// Marks the reader's output against a key. Used on practice summaries and, once, on the final set.
const fs = require('fs'); require('./net.js'); require('./reader.js');
function mark(found, key) {
  // Each keyed result: right, asked (figures right, sizes left to the visitor), wrong or missed. Extra results count as wrong.
  const used = new Set(), rows = [];
  for (const k of key) {
    const same = (r, j) => !used.has(j) && Number(r.ratio) === Number(k.ratio) && (Number(r.low) === Number(k.low) || Number(r.high) === Number(k.high));
    let j = found.findIndex((r, j) => same(r, j) && (k.at == null || r.spans.ratio[0] === k.at)); if (j < 0) j = found.findIndex(same);
    if (j < 0) { j = found.findIndex((r, j) => !used.has(j) && Number(r.ratio) === Number(k.ratio) && (k.at == null || r.spans.ratio[0] === k.at)); }
    if (j < 0) { rows.push({ k, mark: 'missed' }); continue; }
    used.add(j); const r = found[j];
    if (Number(r.low) !== Number(k.low) || Number(r.high) !== Number(k.high)) { rows.push({ k, r, mark: 'wrong', why: 'interval' }); continue; }
    if (r.type !== k.type) { rows.push({ k, r, mark: 'wrong', why: 'type' }); continue; }
    if (r.nt === null || r.nc === null) { rows.push({ k, r, mark: 'asked', why: k.sizes ? 'sizes were printed' : 'sizes not printed' }); continue; }
    const ok = k.sizes && [k.sizes].concat(k.also || []).some(s => Number(s[0]) === r.nt && Number(s[1]) === r.nc);
    const flip = k.sizes && !ok && [k.sizes].concat(k.also || []).some(s => Number(s[1]) === r.nt && Number(s[0]) === r.nc);
    rows.push({ k, r, mark: ok ? 'right' : 'wrong', why: ok ? '' : flip ? 'groups swapped' : k.sizes ? 'other sizes' : 'sizes not printed' });
  }
  found.forEach((r, j) => { if (!used.has(j)) rows.push({ r, mark: 'wrong', why: 'not a keyed result' }); });
  return rows;
}
module.exports = { mark };
if (require.main === module) (async () => {
  const [, , weights, file, flag] = process.argv; require(require('path').resolve(weights)); const B = Baseline, net = await B.makeReaderNet(B.readerWeights), D = JSON.parse(fs.readFileSync(file));
  for (const o of flag === 'all' ? [{}, { noMath: true }] : [{}]) {
    const c = {}, show = [];
    for (const d of D) for (const m of mark(B.readStudy.readWith(net, d.text, o).results, d.results)) {
      const n = m.mark + (m.why ? ': ' + m.why : ''); c[n] = (c[n] || 0) + 1; c[m.mark + ' (all)'] = (c[m.mark + ' (all)'] || 0) + 1;
      if (flag === 'show' && (m.mark === 'wrong' || m.mark === 'missed' || /were printed/.test(m.why || ''))) show.push([D.indexOf(d), m.mark, m.why, m.k && [m.k.ratio, m.k.low, m.k.high, m.k.type, String(m.k.sizes)].join(' '), m.r && [m.r.ratio, m.r.low, m.r.high, m.r.type, m.r.nt, m.r.nc, 'fits', m.r.fits, JSON.stringify(m.r.sizes)].join(' ')].join(' | '));
    }
    console.log(JSON.stringify(o), c); show.forEach(s => console.log(s));
  }
})();
