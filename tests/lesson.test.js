'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), { mark } = require('../js/lesson.js');
for (const f of ['parse', 'count', 'recover', 'odds']) require('../js/' + f + '.js');
const B = globalThis.Baseline, page = read('class.html'), key = read('answers.html'), plain = s => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

test('the check is scored on the device, out of three', () => {
  assert.deepEqual(mark([1, 2, 0], [1, 2, 0]), [true, true, true]);
  assert.deepEqual(mark([1, 2, 0], [0, 2, null]), [false, true, false]);
  const code = read('js/lesson.js');
  assert.doesNotMatch(code, /fetch|XMLHttp|sendBeacon|localStorage|sessionStorage|cookie|indexedDB/);
});
test('both checks have three questions, and the key has the same answers', () => {
  const rows = [...key.split('The three questions')[1].matchAll(/<tr><th scope="row">(\d)<\/th><td><strong>(\w)<\/strong>.*?<td><strong>(\w)<\/strong>/g)];
  assert.equal(rows.length, 3);
  ['before', 'after'].forEach((id, c) => {
    const form = page.split(`id="${id}"`)[1].split('</form>')[0], sets = form.split('<fieldset').slice(1);
    assert.equal(sets.length, 3);
    sets.forEach((s, i) => {
      const right = +s.match(/data-right="(\d)"/)[1], count = s.match(/type="radio"/g).length;
      assert.ok(right < count);
      assert.equal('ABCD'[right], rows[i][2 + c]);
    });
  });
});
test('the six stories are marked as the story count marks them', () => {
  const marks = read('results/missing-risk.md').split('\n').filter(l => /^\| [A-D]\d/.test(l));
  const six = [...page.split('id="stories"')[1].split('</section>')[0].matchAll(/<h3><a href="([^"]+)"[\s\S]*?<details>([\s\S]*?)<\/details>/g)];
  assert.equal(six.length, 6);
  const said = six.map(([, url, answer]) => {
    const row = marks.find(l => l.includes(url)), no = /\| No/.test(row), key6 = key.split(url)[1].split('</tr>')[0];
    assert.ok(row, url);
    assert.equal(/leaves the number out/.test(answer), no, url);
    assert.equal(/<strong>No<\/strong>/.test(key6), no, url);
    return no;
  });
  assert.equal(said.filter(Boolean).length, 4);
  assert.match(plain(page), /Four of the six stories never say/);
});
test('the key’s answer for the real trial is what the page works out', () => {
  const r = B.workBack({ nc: 4683, nt: 4678 }, { ratio: .75, low: .64, high: .89, decimals: 2 }, { measure: null });
  const span = r.risks[0].map(v => (100 * v).toFixed(1) + '%').join(' to ');
  assert.ok(plain(key).includes(span), span);
  assert.ok(plain(key).includes((100 * 319 / 4683).toFixed(1) + '%'));
  assert.match(plain(key), /from 12 to 5,049 of 10,000/);
  assert.match(plain(key), /at least 8 in 10 students get question 1 right/);
  assert.match(plain(key) + plain(page), /No class has tried it yet/);
});
test('the usual rate in the key is the one the page uses', () => {
  require('../js/usual-rates.js');
  const r = globalThis.Baseline.usual.find(u => u.id === 'dementia');
  assert.equal(Math.round(1000 * r.count[0] / r.per), 28);
  assert.match(plain(key), /66 and older, is about 28 in every 1,000 in one year/);
  assert.match(r.who, /66 and older/);
});
test('the key says how far the two stories’ own figures are from their headlines', () => {
  assert.equal(Math.round(100 * (1 - 9.5 / 12)), 21);
  assert.equal((72.5 / 61.1).toFixed(2), '1.19');
  assert.match(plain(key), /is a 21% cut, not 31%/);
  assert.match(plain(key), /is 1\.19 times, not 1\.25/);
});
test('the six practice headlines are labeled as made up, and the key answers each one', () => {
  const cards = page.split('id="cards"')[1].split('</section>')[0], lines = [...cards.matchAll(/<h3>“(.*?)”<\/h3>/g)].map(m => m[1]), answers = [...cards.matchAll(/<details>.*?<p>(.*?)<\/p>/g)].map(m => plain(m[1]));
  assert.equal(lines.length, 6); assert.equal(cards.match(/Made up for practice/g).length, 6);
  assert.doesNotMatch(cards, /href=/); // nothing on it needs the internet
  const rows = key.split('The six practice headlines')[1].split('</table>')[0].split('<tr>').slice(2);
  assert.deepEqual(rows.map(r => r.match(/<strong>(.*?)<\/strong>/)[1]), ['Missing', 'Amount', 'Both', 'Trend', 'Missing', 'Both']);
  rows.forEach((r, i) => assert.ok(plain(r).includes(answers[i]), lines[i]));
  // the ones that give both numbers: 8 fewer in 100, and 1 more in 10,000
  const [used, without] = lines[2].match(/(\d+) had a flare.*?, (\d+) did/).slice(1).map(Number); assert.ok(answers[2].includes('it helped ' + (without - used) + ' of every 100'));
  assert.match(lines[5], /double the risk.*from 1 in every 10,000 people to 2 in every 10,000/); assert.match(answers[5], /1 more person in every 10,000/);
  assert.equal(B.parse(lines[1]).problem, 'not-risk'); // the amount
  for (const i of [0, 4]) assert.equal(B.parse(lines[i]).nc, null); // the missing ones
});
test('both plans fill their time with no gap', () => {
  const rows = [...page.matchAll(/<tr><th scope="row">(\d+) to (\d+)<\/th><td class="short">(?:(\d+) to (\d+)|Skip)<\/td>/g)];
  for (const [at, end] of [[1, 45], [3, 30]]) { let now = 0; for (const r of rows) { if (r[at] == null) continue; assert.equal(+r[at], now); now = +r[at + 1]; } assert.equal(now, end); }
  const steps = [...read('index.html').split('class="lesson-steps"')[1].split('</ol>')[0].matchAll(/--m:(\d+)"><b>(\d+) to (\d+)/g)]; let now = 0;
  for (const [, m, a, b] of steps) { assert.equal(+a, now); assert.equal(b - a, +m); now = +b; } assert.equal(now, 45);
});
