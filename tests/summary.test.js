'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['parse', 'count', 'recover', 'agree', 'summary', 'trials', 'examples']) require('../js/' + f + '.js');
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
    ['The main outcome was less common with the drug (1.65% per year vs. 2.19% per year; hazard ratio, 0.75; 95% confidence interval [CI], 0.64 to 0.89; P<0.001).', ['Main outcome', '25', 'lower', 0.64, 0.89, '<0.001']],
    ['In 20 127 patients, death was reduced (relative risk 0\u00b791, 95% CI 0\u00b785\u20130\u00b797; p=0\u00b70035).', ['Death', '9', 'lower', 0.85, 0.97, '=0.0035']],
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

// Texts a reviewer broke an earlier version with
const row = r => [r.name, r.change, r.direction];
test('a name printed after its figure stays with that figure', () => {
  const odds = B.readSummary('The odds ratios were 1.24 (0.91 to 1.82) for celecoxib, 1.48 (1.00 to 2.26) for ibuprofen, and 1.70 (1.19 to 2.46) for diclofenac.');
  assert.equal(odds.results.length, 0);
  assert.deepEqual(odds.skipped.map(s => s.why), ['odds', 'odds', 'odds']);
  const risk = B.readSummary('In 20,000 patients, the hazard ratios were 1.24 (95% CI, 0.91 to 1.82) for celecoxib, 1.48 (95% CI, 1.00 to 2.26) for ibuprofen, and 1.70 (95% CI, 1.19 to 2.46) for diclofenac.');
  assert.deepEqual(risk.results.map(row), [['Celecoxib', '24', 'higher'], ['Ibuprofen', '48', 'higher'], ['Diclofenac', '70', 'higher']]);
});

test('two group sizes are read as two groups', () => {
  const s = B.readSummary('A total of 2104 patients were assigned to receive dexamethasone and 4321 to receive usual care. Death within 28 days: rate ratio, 0.83; 95% CI, 0.75 to 0.93; P<0.001.');
  assert.deepEqual([s.people, s.nt, s.nc], [6425, 2104, 4321]);
  assert.deepEqual([s.results[0].change, s.results[0].p.p], ['17', '0.001']);
});

test('averages and test accuracy are never read as risks', () => {
  for (const text of ['The average weight was 80.5 kg (95% CI, 79.1 to 81.9) in 900 adults.', 'Sensitivity was 0.92 (95% CI, 0.88 to 0.95) in 1,200 people.']) assert.equal(B.readSummary(text).results.length, 0, text);
});

test('a smaller group is worked out with its own size', () => {
  const s = B.readSummary('We enrolled 17,604 patients. The hazard ratio was 0.80 (95% CI, 0.72 to 0.90). In the subgroup of 2,100 patients with heart failure, the hazard ratio was 0.75 (95% CI, 0.58 to 0.97).');
  assert.equal(s.people, 17604);
  assert.deepEqual(s.results.map(r => r.people), [null, 2100]);
});

test('a p-value for noninferiority is not used to check a ratio against no difference', () => {
  const s = B.readSummary('In 14,000 patients the primary outcome was less common: hazard ratio, 0.87; 95% CI, 0.78 to 0.97; P<0.001 for noninferiority; P=0.01 for superiority.');
  assert.equal(s.results[0].p.p, '0.01');
  assert.equal(B.sameScale(s, { nc: 7000, nt: 7000 })[0].agree.ok, true);
  const only = B.readSummary('In 14,000 patients: hazard ratio, 0.96; 95% CI, 0.85 to 1.08; P<0.001 for noninferiority.');
  assert.equal(only.results[0].p, null);
});

test('an interval close to 95% still counts as one', () => {
  const s = B.readSummary('In 7,020 patients, the primary outcome: hazard ratio, 0.86; 95.02% CI, 0.74 to 0.99; P=0.04 for superiority.');
  assert.deepEqual(s.results.map(r => r.change), ['14']);
  assert.equal(B.readSummary('In 7,020 patients: hazard ratio, 0.86; 90% CI, 0.74 to 0.99.').results.length, 0);
});

test('a result with both risks printed says so', () => {
  const s = B.readSummary('Among 17,604 patients, semaglutide reduced heart attack (6.5% vs 8.0%; hazard ratio, 0.80; 95% CI, 0.72 to 0.90; P<0.001)');
  assert.equal(s.results.length, 1);
  assert.deepEqual(s.results[0].printed, ['6.5', '8.0']);
});

test('a result with a number that doesn\u2019t fit is never worked out', () => {
  const s = B.readSummary(B.summaryExamples.find(e => /wrong/i.test(e.label)).text);
  const bad = B.sameScale(s, { nc: Math.ceil(s.people / 2), nt: Math.floor(s.people / 2) }).filter(r => !r.agree.ok);
  assert.ok(bad.length);
  for (const r of bad) { assert.equal(r.state, 'misprint'); assert.equal(r.low, undefined); }
});

// Texts written for this test in the many ways studies are written up. The figures aren't quotes.
test('27 study texts, each with its results, names and what was left out', () => {
  for (const t of require('./studies.json')) {
    const s = B.readSummary(t.text);
    assert.deepEqual({ people: s.people, results: s.results.map(r => [r.name, r.change, r.direction, r.p ? r.p.sign + r.p.p : '']), leftOut: s.skipped.map(x => x.why) },
      { people: t.people, results: t.results, leftOut: t.leftOut }, t.text);
  }
});

test('numbers printed to one decimal don\u2019t raise a false alarm, and aren\u2019t worked out', () => {
  const s = B.readSummary('In 116,000 women, relative risk 1.35 (95% CI, 1.1 to 1.7).');
  const [r] = B.sameScale(s, { nc: 58000, nt: 58000 });
  assert.equal(r.agree.ok, true);
  assert.equal(r.problem, 'too-coarse');
  assert.equal(B.readInterval('1.1 to 1.7', { sign: 1, change: 35 }).rough, true);
  assert.equal(B.readInterval('0.64 to 0.89', { sign: -1, change: 25 }).rough, undefined);
});

test('several studies put together are not worked back as one', () => {
  const s = B.readSummary('In this meta-analysis of 23 trials (68,000 participants), relative risk of falls 0.90 (95% CI, 0.84 to 0.96).');
  assert.equal(B.sameScale(s, { nc: 34000, nt: 34000 })[0].problem, 'pooled');
});

test('group sizes: two groups, one total, or a question when the text names several', () => {
  const cases = [
    ['We randomly assigned 15,603 patients to receive the drug (75 mg per day) plus aspirin or placebo plus aspirin. The rate was 6.8 percent with the drug and 7.3 percent with placebo.', 15603, null, null],
    ['A total of 933 patients were assigned to receive the drug (2 were later excluded) and 1018 were assigned to receive placebo. Patients with Covid-19 were enrolled.', 1951, 1018, 933],
    ['4996 healthy men aged 15-49 years were enrolled in this randomised trial. Men were randomly assigned to treatment now (n=2474) or treatment delayed for 24 months (2522).', 4996, 2522, 2474],
    ['We randomly assigned 8351 patients to receive the drug (n=4174) or placebo (n=4177).', 8351, 4177, 4174],
    ['Of 19342 patients randomised to one of two regimens, 10305 were randomly assigned the drug 10 mg or placebo.', null, null, null],
    ['We randomly assigned 1000 adults in a 2:1 ratio to the drug or placebo.', 1000, 333, 667],
    ['A total of 25,871 participants underwent randomization. Cancer was diagnosed in 1617 participants (793 in the drug group and 824 in the placebo group).', 25871, null, null],
    ['We randomly assigned 27,395 participants to receive the drug (5 mg) plus aspirin, the drug alone, or aspirin alone.', null, null, null]
  ];
  for (const [text, people, nc, nt] of cases) {
    const h = B.headCount(text);
    assert.deepEqual([h.people, h.nc, h.nt], [people, nc, nt], text);
  }
});

test('printed risks are taken only from the result they belong to', () => {
  const s = B.readSummary('We randomly assigned 8442 patients. A total of 711 patients (17.0%) receiving the drug and 835 (19.8%) receiving the older one died (hazard ratio for death, 0.84; 95% CI, 0.76 to 0.93); of these, 558 (13.3%) and 693 (16.5%) died from heart causes (hazard ratio, 0.80; 95% CI, 0.71 to 0.89). Admissions were fewer (hazard ratio, 0.79; 95% CI, 0.71 to 0.89).');
  assert.deepEqual(s.results.map(r => r.printed), [['17.0', '19.8'], ['13.3', '16.5'], null]);
});

test('a ratio named once is followed through the bare figures after it', () => {
  const s = B.readSummary('We randomly assigned 8351 patients. The endpoint was reached less often (hazard ratio 0.84, 95% CI 0.70-0.99; p=0.0399). Heart attack was less common (0.73, 0.60-0.89; p=0.0017). The mean stay changed (1.20, 0.90-2.90).');
  assert.deepEqual(s.results.map(r => r.change), ['16', '27']);
  assert.deepEqual(s.skipped.map(x => x.why), ['difference']);
});

test('nothing is worked out until group sizes are given', () => {
  const s = B.readSummary('We randomly assigned 9361 people (hazard ratio, 0.75; 95% CI, 0.64 to 0.89).');
  assert.equal(B.sameScale(s, null)[0].state, 'waiting');
});
