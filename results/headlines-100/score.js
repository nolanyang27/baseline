/*
 * Counts the marks for the test on real headlines. Rules: ../rules/headlines-100-goals.md
 *
 *   cd results/headlines-100 && node score.js marks-1.json marks-2.json settled.json headlines.json used.json recount.json
 *
 * Each marks file maps a headline's id to { mark: "people" | "question" | "no help" | "wrong", confident: true or false }.
 * recount.json holds marks a later check made worse. It can't make one better.
 * settled.json holds only the headlines where the two sets of marks differ. used.json lists ids already used to build Baseline.
 */
'use strict';
const fs = require('fs'), read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const MARKS = ['people', 'question', 'no help', 'wrong'];

function settle(first, second, settled, ids, recount = {}) {
  const final = {}, differ = [];
  for (const id of ids) {
    const a = first[id], b = second[id];
    for (const m of [a, b]) if (!m || !MARKS.includes(m.mark)) throw new Error('No mark for ' + id);
    const same = a.mark === b.mark && !!a.confident === !!b.confident;
    if (!same) differ.push(id);
    if (!same && !settled[id]) throw new Error('Not settled: ' + id);
    final[id] = same ? a : settled[id];
    if (recount[id]) {
      if (MARKS.indexOf(recount[id].mark) <= MARKS.indexOf(final[id].mark)) throw new Error('A recount only makes a mark worse: ' + id);
      final[id] = recount[id];
    }
    if (!MARKS.includes(final[id].mark) || final[id].confident && final[id].mark !== 'wrong') throw new Error('Bad mark for ' + id);
  }
  return { final, differ };
}

function count(final, ids) {
  const n = mark => ids.filter(id => final[id].mark === mark).length, all = ids.length;
  const r = { all, people: n('people'), question: n('question'), noHelp: n('no help'), wrong: n('wrong'), confident: ids.filter(id => final[id].confident).length };
  r.helped = r.people + r.question;
  // Shares of 100, rounded against Baseline when there are fewer headlines.
  r.goals = [r.helped >= Math.ceil(all * 0.8), r.people >= Math.ceil(all * 0.25), r.wrong <= Math.floor(all * 0.1), r.confident <= Math.floor(all * 0.03)];
  return r;
}

module.exports = { settle, count };

if (require.main === module) {
  const [first, second, settled, list, used, recount] = process.argv.slice(2), items = read(list);
  const ids = (Array.isArray(items) ? items : items.headlines).map(h => String(h.number || h.id));
  const { final, differ } = settle(read(first), read(second), read(settled), ids, recount ? read(recount) : {}), skip = new Set((used ? read(used) : []).map(String));
  console.log('All', count(final, ids));
  if (skip.size) console.log('Without the ' + skip.size + ' used before', count(final, ids.filter(id => !skip.has(id))));
  console.log('Marked differently at first: ' + (differ.join(', ') || 'none'));
}
