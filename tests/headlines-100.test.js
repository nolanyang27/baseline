'use strict';
const test = require('node:test'), assert = require('node:assert'), { settle, count } = require('../results/headlines-100/score.js');

test('the headline test counts its marks, and rounds its goals against Baseline', () => {
  const ids = Array.from({ length: 95 }, (_, i) => String(i)), first = {};
  ids.forEach((id, i) => { first[id] = { mark: i < 24 ? 'people' : i < 76 ? 'question' : i < 86 ? 'no help' : 'wrong', confident: i > 92 }; });
  const second = Object.assign({}, first, { 3: { mark: 'question' } });
  assert.throws(() => settle(first, second, {}, ids), /Not settled: 3/);
  const { final, differ } = settle(first, second, { 3: { mark: 'people' } }, ids), r = count(final, ids);
  assert.deepStrictEqual(differ, ['3']);
  assert.deepStrictEqual([r.helped, r.people, r.wrong, r.confident], [76, 24, 9, 2]);
  assert.deepStrictEqual(r.goals, [true, true, true, true]);
  final[0] = { mark: 'wrong', confident: true };
  assert.deepStrictEqual(count(final, ids).goals, [false, false, false, false]);
});

test('the 97 headlines: the page and the write-up say what the marks say', () => {
  const fs = require('node:fs'), path = require('node:path'), at = f => path.join(__dirname, '..', f), read = f => fs.readFileSync(at(f), 'utf8'), made = require('./make-headlines.js');
  assert.equal(read('js/headlines.js'), made.js, 'run node tests/make-headlines.js'); assert.equal(read('results/headlines-100/marks.md'), made.md, 'run node tests/make-headlines.js');
  const { all, people, question, noHelp, wrong, confident, helped, goals } = made.all;
  assert.deepStrictEqual([all, people, question, noHelp, wrong, confident, helped], [97, 9, 33, 38, 17, 5, 42]); assert.deepStrictEqual(goals, [false, false, false, false]);
  assert.deepStrictEqual([made.fresh.all, made.fresh.helped, made.fresh.wrong, made.fresh.confident], [96, 41, 17, 5]); assert.deepStrictEqual(made.differ, ['39', '48', '78']);
  assert.deepStrictEqual([made.before.helped, made.before.wrong], [46, 12]);
  const say = read('results/headlines-100/README.md'), kinds = { risk: 'Risk', trend: 'Trend', amount: 'Amount', unclear: 'Unclear' };
  for (const k in kinds) { const r = made.rows.filter(x => x.kind === k), n = m => r.filter(x => x.mark === m).length; assert.match(say, new RegExp('\\| ' + kinds[k] + '[^|]*\\| ' + [r.length, n('people'), n('question'), n('no help'), n('wrong')].join(' \\| ') + ' \\|')); }
  const hash = f => require('node:crypto').createHash('sha256').update(fs.readFileSync(at('results/headlines-100/' + f))).digest('hex'), lock = read('results/rules/headlines-100-lock.md');
  for (const f of ['headlines.json', 'notes.md']) assert.ok(lock.includes(hash(f)), f + ' is not the file that was locked');
  const answers = JSON.parse(read('results/headlines-100/answers.json')); assert.deepStrictEqual(answers.map(a => a.headline), made.rows.map(r => r.headline)); assert.deepStrictEqual(answers.filter(a => a.tapped).map(a => a.id), [6, 20, 54]);
  const page = read('index.html').split('id="real"')[1].split('id="together"')[0].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(page, /It gave a useful answer on 42 of the 97 and was wrong on 17/); assert.match(page, /9 a number of people 33 a question that fits 38 no help, mostly on headlines about an amount or a count 17 wrong, 5 of them with a number/); assert.match(page, /missed all four goals/);
  const risk = made.rows.filter(r => r.kind === 'risk'), of = (...m) => risk.filter(r => m.includes(r.mark)).length; assert.deepStrictEqual([risk.length, of('people', 'question'), of('wrong')], [35, 24, 10]); assert.match(page, /There were 35 of those, and it was useful on 24 and wrong on 10/);
});
