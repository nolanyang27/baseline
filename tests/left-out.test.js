'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const at = f => path.join(__dirname, '..', f), { text, rows } = require('./make-left-out.js');

test('the page shows the 16 summaries as the result files have them', () => {
  assert.equal(fs.readFileSync(at('js/left-out.js'), 'utf8'), text, 'run node tests/make-left-out.js');
  const known = rows.filter(r => r.truth != null);
  assert.deepEqual([rows.length, known.length, known.filter(r => r.inside).length], [16, 10, 9]);
  assert.deepEqual(known.filter(r => !r.inside).map(r => r.place), [64]);
  const page = fs.readFileSync(at('index.html'), 'utf8').split('id="left-out"')[1].split('</section>')[0].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
  assert.match(page, /Baseline answered 16 summaries like that before any of the papers was opened\. 10 could be checked, and 9 were inside\. The other 6 couldn’t be checked\./);
  assert.match(page, /Four of those 9 ranges are wide, spanning 30 percentage points or more/);
  assert.match(page, /No class, student or reporter has tried Baseline yet/);
  assert.match(page, /no person has reviewed the marks in any of these tests/);
});
test('wide answers and the standard formulas match the score file', () => {
  const score = fs.readFileSync(at('results/left-out/score.md'), 'utf8');
  assert.match(score, /standard formula for each kind of ratio: 4 of 10/);
  assert.equal(rows.filter(r => r.inside && Math.max(...r.ranges.map(q => q[1] - q[0])) >= .3).length, 4);
});
