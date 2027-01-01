'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
for (const f of ['parse', 'count', 'recover', 'odds', 'agree', 'printed', 'words', 'own-read']) require(path.join(__dirname, '../js', f + '.js'));
const B = globalThis.Baseline, O = B.own, START = 'Drug cuts heart problems by 25% (95% CI 0.64 to 0.89)';
const sizes = end => { const r = B.parse(START + end); return [r.nt, r.nc, r.people]; };
const answer = end => { const r = B.parse(START + end), c = O.check(r, O.fields(r)); return c.problem || O.ends(O.interval(O.carried(r), c).helped).join(' to '); };

// Each one means 4,678 treated and 4,683 not
const BOTH = [
  ', 4,678 people treated and 4,683 not, in a randomized trial', ' in 4,678 and 4,683 people', ', n=4678 vs n=4683', ' (n = 4,678 vs. n = 4,683)', ', 4,678 patients versus 4,683 patients',
  ', 4,678 on the drug and 4,683 on placebo', ', 4,678 got the drug; 4,683 got a placebo', ', 4,678 treated, 4,683 controls', ', 4678 treated vs 4683 control',
  ' in a trial with 4,678 in the drug group and 4,683 in the placebo group', ', 4,678 assigned to the drug and 4,683 to usual care', ', drug group 4,678, placebo group 4,683', ', drug (n=4,678) or placebo (n=4,683)',
  ', treatment arm: 4,678; control arm: 4,683', ' with 4,678 taking it and 4,683 not taking it', ', 4,678 given the pill compared with 4,683 who were not', ', 4,678 people who took it and 4,683 people who didn\u2019t',
  ', 4,678 people on the drug, 4,683 on a dummy pill', ', placebo 4,683, drug 4,678', ', 4,683 on placebo and 4,678 on the drug', ', 4,678 patients took the drug while 4,683 did not', ', randomized 4,678 to the drug and 4,683 to placebo',
  ', 4,678 intervention and 4,683 control patients', ', 4,678 in one group and 4,683 in the other', ', groups of 4,678 and 4,683', ', 4,678/4,683 people', ', two groups (4,678 and 4,683)', ', 4,678 people treated, 4,683 people untreated',
  ', 9,361 people, 4,678 treated and 4,683 not', ', trial of 9,361 people (4,678 on the drug, 4,683 on placebo)', '. Of 9,361 people, 4,678 had the drug and 4,683 had standard care', ', placebo: 4,683 people, drug: 4,678 people', ', 9,361 people, 4,678 of them treated', ', 9,361 people, half of them (4,683) on placebo'
];
test('two group sizes are read however they\u2019re written', () => {
  for (const end of BOTH) { assert.deepEqual(sizes(end), [4678, 4683, 9361], end); assert.equal(answer(end), '150 to 196', end); }
});
test('one size that goes for both groups counts twice', () => {
  for (const end of [' in 2 groups of 4,680 people', ', two groups of 4,680', ', two equal groups of 4,680 patients', ', 4,680 people in each group', ', 4,680 per group', ', 4,680 patients in both arms', ', 9,360 people, 4,680 in each group', ', 4,680 people per arm']) { assert.deepEqual(sizes(end), [4680, 4680, 9360], end); assert.equal(answer(end), '150 to 196', end); }
  assert.deepEqual(sizes(', three groups of 3,000 people'), [null, null, null]);
});
test('uneven groups go the right way round, or the page asks', () => {
  assert.deepEqual(sizes(', 6,000 on the drug and 3,000 on placebo'), [6000, 3000, 9000]);
  assert.deepEqual(sizes(', placebo 3,000, drug 6,000'), [6000, 3000, 9000]);
  assert.deepEqual(sizes(', drug group 6,000; control group 3,000'), [6000, 3000, 9000]);
  assert.equal(answer(', groups of 6,000 and 3,000'), 'which-sizes');
});
test('a number of people that was left over stops the answer', () => {
  for (const end of [
    ', 3,000 of 9,000 people took it and 50 left', ', 2,000 on a low dose, 2,100 on a high dose and 1,900 on placebo', ', 9,361 people enrolled, 6,200 finished', ' in 9,361 people. Another 5,000 joined later'
  ]) {
    const r = B.parse(START + end), c = O.check(r, O.fields(r));
    assert.deepEqual([c.problem, c.opens, c.box], ['which-sizes', ['nt', 'nc'], 'nt'], end);
    assert.deepEqual([r.nt, r.nc, r.people], [null, null, null], end);
    assert.match(c.words, /more than one number of people/);
    // typed in, it goes on as usual
    assert.equal(O.check(r, Object.assign(O.fields(r), { nt: '4,678', nc: '4,683' })).problem, undefined);
  }
});
test('how many got sick is never taken for the size of a group', () => {
  const r = s => { const x = B.parse(s); return [x.nt, x.nc, x.problem]; };
  assert.deepEqual(r('Ventilator setting cut lung trouble by 58%: 8 of 145 patients against 18 of 147 controls'), [145, 147, null]);
  assert.deepEqual(r('Program cut relapse by 54%, 12 [14%] of 86 patients vs 27 [31%] of 87 patients'), [86, 87, null]);
  assert.deepEqual(r('App raised quitting by 14%: 39/60 in the app group, 36/58 in the control group'), [60, 58, null]);
  for (const s of ['Vitamin raised asthma risk by 18%, 50 children (7.7%) in the vitamin group and 43 (6.6%) in the placebo group', 'Freezing raised relapse risk by 71%, 60 women (30%) against 37 (19%)']) assert.equal(r(s)[0], null, s);
});
test('one group by itself asks for the other', () => {
  const r = B.parse(START + ', 4,678 people treated'), c = O.check(r, O.fields(r));
  assert.deepEqual([c.problem, c.box, O.fields(r).nt], ['one-group', 'nc', '4,678']);
});
test('years, ages, places, doses and the people who got sick aren\u2019t group sizes', () => {
  for (const end of [
    ', trial of 9,361 people', ', 9,361 people, 562 heart problems', ', 9,361 people in 2015', ', 9,361 people over 50 followed for 3 years', ', 9,361 people at 102 hospitals', ', 9,361 people, 3,332 of them women', ', 9,361 people, 262 had a heart problem'
  ]) assert.equal(answer(end), '150 to 196', end);
  for (const [s, people] of [
    ['Pill cuts strokes by 30% in 2,400 people in 2015', 2400], ['Pill cuts strokes by 30% in 60 people aged 50 to 75', 60], ['Pill cuts strokes by 30% in 90 people over 65', 90], ['A 50 mg pill cuts strokes by 30% in 120 people', 120],
    ['Walking 7,000 steps cuts deaths by 30% in 9,000 people', 9000], ['Pill cuts strokes by 30% in 200 people, 90 died', 200], ['Pill cuts strokes by 30% in 1,000 men and 1,100 women', 2100]
  ]) { const r = B.parse(s); assert.deepEqual([r.people, r.problem], [people, null], s); }
});
test('an interval with no study size asks for the sizes', () => {
  const r = B.parse(START), c = O.check(r, O.fields(r));
  assert.deepEqual([c.problem, O.carried(r)], ['no-people', '0.64 to 0.89']);
});
