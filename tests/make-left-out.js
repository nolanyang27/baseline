'use strict';
// Writes js/left-out.js: what each of the 16 summaries printed, Baseline's answer worked out again, and the paper's count.
//   node tests/make-left-out.js
const fs = require('node:fs'), path = require('node:path'), at = f => path.join(__dirname, '..', f);
for (const f of ['parse', 'count', 'recover', 'odds']) require('../js/' + f + '.js');
const B = globalThis.Baseline;
const NAMES = { 6: 'Exercise website', 7: 'Prostate cancer drug', 10: 'Breast cancer drug', 11: 'Lung cancer drug', 21: 'Stomach cancer drug', 26: 'Pain in lung cancer', 49: 'Squamous lung cancer', 60: 'Rare blood disorder', 64: 'Krill oil, 40 people', 79: 'Drug after a stroke', 87: 'Lung cancer mix', 92: 'Stroke clot removal', 115: 'Bile duct cancer', 118: 'Prostate gene therapy', 124: 'Bone health chatbot', 139: 'HIV and cancer' };
const counts = new Map(fs.readFileSync(at('results/left-out/counts.csv'), 'utf8').trim().split(/\r?\n/).slice(1).map(l => { const [pmid, c, nc, , , ...note] = l.split(','); return [pmid, { c: +c, nc: +nc, known: c !== '', note: note.join(',') }]; }));
const rows = JSON.parse(fs.readFileSync(at('results/left-out/inputs.json'), 'utf8')).map(t => {
  const sizes = t.total ? { nc: Math.ceil(t.total / 2), nt: Math.floor(t.total / 2) } : { nc: t.nc, nt: t.nt };
  const r = B.workBack(sizes, { ratio: +t.ratio, low: +t.low, high: +t.high, decimals: t.ratio.split('.')[1].length, adjusted: !!t.adjusted }, { measure: { odds: 'odds', risk: 'risk' }[t.kind] || null, assumed: !!t.total });
  const n = counts.get(t.pmid), truth = n.known ? n.c / n.nc : null, why = /^"?not read/i.test(n.note) ? 'The paper wasn\u2019t read, because its publisher reserves text and data mining.' : /^"?count not used/i.test(n.note) ? 'The count is only in a supplement whose license doesn\u2019t allow this use.' : 'The paper doesn\u2019t print this count.';
  return Object.assign({ name: NAMES[t.place], place: t.place, ranges: r.risks, truth, inside: truth != null && r.risks.some(q => truth >= q[0] && truth <= q[1]) },
    n.known ? /prints no counts/.test(n.note) ? {} : { counted: n.c + ' of ' + n.nc } : { why }, { url: t.url, outcome: t.outcome, kind: t.kind + ' ratio', printed: t.ratio + ' (' + t.low + ' to ' + t.high + ')' });
});
const text = '// The 16 summaries that leave the number out, from results/left-out/. Made by tests/make-left-out.js.\nwindow.Baseline = window.Baseline || {};\nwindow.Baseline.leftOut = [\n' + rows.map(r => '  ' + JSON.stringify(r)).join(',\n') + '\n];\n';
if (require.main === module) fs.writeFileSync(at('js/left-out.js'), text);
module.exports = { text, rows };
