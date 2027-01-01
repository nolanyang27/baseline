'use strict';
// Writes js/headlines.js and results/headlines-100/marks.md from the marks of the test on real headlines.
//   node tests/make-headlines.js
const fs = require('node:fs'), path = require('node:path'), at = f => path.join(__dirname, '..', f), { settle, count } = require('../results/headlines-100/score.js');
const read = f => JSON.parse(fs.readFileSync(at('results/headlines-100/' + f + '.json'), 'utf8'));
const list = read('headlines'), first = read('marks-1'), second = read('marks-2'), used = read('used').map(String), ids = list.map(h => String(h.number));
const recount = read('recount'), before = count(settle(first, second, read('settled'), ids).final, ids);
const { final, differ } = settle(first, second, read('settled'), ids, recount), all = count(final, ids), fresh = count(final, ids.filter(i => !used.includes(i)));
const ORDER = ['people', 'question', 'no help', 'wrong'], name = m => m.confident ? 'wrong, with a number' : m.mark, cell = s => s.replace(/\|/g, '\\|');
const rows = list.map(h => ({ n: h.number, headline: h.headline, site: h.site, link: h.link, kind: h.kind, mark: final[h.number].mark, number: !!final[h.number].confident, why: final[h.number].why }));
const curl = s => s.replace(/(^|[\s(])'/g, '$1\u2018').replace(/'/g, '\u2019').replace(/(^|[\s(])"/g, '$1\u201c').replace(/"/g, '\u201d');
const shown = rows.slice().sort((a, b) => ORDER.indexOf(a.mark) - ORDER.indexOf(b.mark) || b.number - a.number || a.n - b.n).map(({ kind, number, why, ...r }) => Object.assign(r, { why: curl(why) }, number ? { number } : {}));
const js = '// The 97 real headlines and how each answer was marked, from results/headlines-100/. Made by tests/make-headlines.js.\nwindow.Baseline = window.Baseline || {};\nwindow.Baseline.headlines = [\n' + shown.map(r => '  ' + JSON.stringify(r)).join(',\n') + '\n];\n';
const md = '# Every headline and its marks\n\nMade from the marks by [make-headlines.js](../../tests/make-headlines.js). What the page said for each is in [answers.json](answers.json). "Counted as" is the mark that counts.\n\n| | Headline | Kind in the key | First marks | Second marks | Recount | Counted as | Why |\n|---|---|---|---|---|---|---|---|\n' +
  rows.map(r => `| ${r.n} | [${cell(r.headline)}](${r.link}), ${r.site} | ${r.kind} | ${name(first[r.n])} | ${name(second[r.n])} | ${recount[r.n] ? name(recount[r.n]) : ''} | **${name(final[r.n])}** | ${cell(r.why)} |`).join('\n') + '\n';
if (require.main === module) { fs.writeFileSync(at('js/headlines.js'), js); fs.writeFileSync(at('results/headlines-100/marks.md'), md); }
module.exports = { js, md, rows, before, all, fresh, differ };
