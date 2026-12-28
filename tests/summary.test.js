'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['parse', 'count', 'recover', 'agree', 'summary', 'trials']) require('../js/' + f + '.js');
const B = globalThis.Baseline;

const read = text => {
  const s = B.readSummary(text);
  return s.results.map(r => [r.name, r.change, r.direction, r.interval.low, r.interval.high, r.p ? r.p.sign + r.p.p : '']);
};

test('a list of results in the short table form', () => {
  const s = B.readSummary('Hormones or placebo for 16,608 women. Hazard ratios (95% CI): heart disease, 1.29 (1.02-1.63); stroke, 1.41 (1.07\u20131.85); bowel cancer, 0.63 (0.43-0.92); womb cancer, 0.83 (0.47-1.47).');
  assert.equal(s.people, 16608);
  assert.deepEqual(s.results.map(r => [r.name, r.change, r.direction]), [
    ['Heart disease', '29', 'higher'], ['Stroke', '41', 'higher'], ['Bowel cancer', '37', 'lower'], ['Womb cancer', '17', 'lower']]);
  assert.deepEqual(B.sameScale(s, { nc: 8304, nt: 8304 }).map(r => r.state), ['extra', 'extra', 'fewer', 'none']);
});

test('ways papers print one result', () => {
  const cases = [
    ['The main outcome was less common with the drug (1.65% per year vs. 2.19% per year; hazard ratio, 0.75; 95% confidence interval [CI], 0.64 to 0.89; P<0.001).', ['The main outcome was less common with the drug', '25', 'lower', 0.64, 0.89, '<0.001']],
    ['In 20 127 patients, death was reduced (relative risk 0\u00b791, 95% CI 0\u00b785\u20130\u00b797; p=0\u00b70035).', ['In 20,127 patients, death was reduced', '9', 'lower', 0.85, 0.97, '=0.0035']],
    ['Adjusted HR for death was 0.83 (95% CI 0.75-0.93).', ['Death', '17', 'lower', 0.75, 0.93, '']],
    ['Vaccine efficacy against severe disease was 95.0% (95% CI, 90.3% to 97.6%).', ['Vaccine efficacy against severe disease', '95.0', 'lower', 0.024, 0.097, '']],
    ['The drug lowered the risk of stroke by 23% (95% CI 11 to 36; P=.002) in 8,442 adults.', ['Stroke', '23', 'lower', 0.64, 0.89, '=0.002']],
    ['Coffee drinkers had RR 0.88 [95% CI: 0.83, 0.93].', ['Coffee drinkers', '12', 'lower', 0.83, 0.93, '']]
  ];
  for (const [text, want] of cases) assert.deepEqual(read(text), [want], text);
});

test('what can\u2019t be used is left out with a reason', () => {
  const why = text => B.readSummary(text).skipped.map(s => s.why);
  assert.deepEqual(why('Weight fell by a mean difference of -5.2 kg (95% CI -7.1 to -3.3).'), ['difference']);
  assert.deepEqual(why('Odds ratio for nausea 1.80 (95% CI 1.20 to 2.70).'), ['odds']);
  assert.deepEqual(why('The hazard ratio was 0.88 (99% CI 0.80 to 0.96).'), ['level']);
  for (const text of ['', 'Chocolate is good', 'New pill cuts risk by 50% in 20,000 people', 'Ages 50-79, from 1993 to 1998, in 40 (1-2) clinics']) {
    assert.deepEqual(B.readSummary(text).results, [], text);
  }
});

test('the numbers of 29 of the 31 published trials agree', () => {
  assert.deepEqual(B.trials.filter(t => !B.agree(t).ok).map(t => t.id).sort(), B.trials.filter(t => /Pfizer|lambda/i.test(t.name)).map(t => t.id).sort());
  assert.ok(B.hormoneTrial.outcomes.every(o => B.agree(o).ok));
});

test('one wrong digit is found, with what would fit', () => {
  const right = { ratio: 0.75, low: 0.64, high: 0.89, p: { sign: '<', p: '0.001' } };
  assert.equal(B.agree(right).ok, true);
  const high = B.agree(Object.assign({}, right, { high: 0.98 }));
  assert.deepEqual(high.odd, ['high']);
  assert.ok(high.should.high[0] <= 0.89 && high.should.high[1] >= 0.89);
  const low = B.agree(Object.assign({}, right, { low: 0.46 }));
  assert.deepEqual(low.odd, ['low']);
  assert.ok(low.should.low[0] <= 0.64 && low.should.low[1] >= 0.64);
  assert.deepEqual(B.agree(Object.assign({}, right, { p: { sign: '=', p: '0.40' } })).odd, ['p']);
});

// Change one digit, or swap two, in every ratio and interval. The p-values here
// are worked out from the right numbers, so this measures the method, not papers.
// A lone suspect is always the changed number, because the other three still fit each other.
test('made-up misprints: most are caught, and about half of those are narrowed to one number', () => {
  let made = 0, caught = 0, named = 0, right = 0;
  for (const t of B.trials) {
    if (!B.agree(t).ok) continue;
    const z = Math.abs(Math.log(t.ratio)) / (Math.log(t.high / t.low) / 3.92), exact = B.pFromChi(z * z);
    const p = exact < 0.001 ? { sign: '<', p: '0.001' } : { sign: '=', p: exact.toFixed(exact < 0.01 ? 3 : 2) };
    const decimals = Math.max(2, ...['ratio', 'low', 'high'].map(k => (String(t[k]).split('.')[1] || '').length));
    for (const field of ['ratio', 'low', 'high']) {
      const s = t[field].toFixed(decimals), wrong = new Set();
      for (let i = 0; i < s.length; i++) {
        if (s[i] === '.') continue;
        for (let d = 0; d < 10; d++) wrong.add(s.slice(0, i) + d + s.slice(i + 1));
        if (i + 1 < s.length && s[i + 1] !== '.') wrong.add(s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2));
      }
      wrong.delete(s);
      for (const v of wrong) {
        const a = B.agree({ ratio: t.ratio, low: t.low, high: t.high, decimals, p, [field]: Number(v) });
        made++;
        if (!a.ok) caught++;
        if (a.odd.length === 1) { named++; if (a.odd[0] === field) right++; }
      }
    }
  }
  assert.deepEqual({ made, caught, named, right }, { made: 2427, caught: 2253, named: 1071, right: 1071 });
});

test('the printed p-values of 27 trials agree with their ratios and intervals', () => {
  const printed = B.trials.filter(t => t.p);
  assert.equal(printed.length, 27); // the other four papers print none for this result
  assert.deepEqual(printed.filter(t => !B.agree(t).ok).map(t => t.id), []);
});

test('it reads the main result as each of the 31 trials printed it', () => {
  const { wording } = require('./wording.json');
  const missed = B.trials.filter(t => !B.readSummary(wording[t.id]).results.some(r =>
    ['ratio', 'low', 'high'].every(k => Math.abs(r.interval[k] - t[k]) < 1e-9)));
  assert.deepEqual(missed.map(t => t.id), ['whi']); // that fragment never says what kind of figure it is, so it's left out
});
