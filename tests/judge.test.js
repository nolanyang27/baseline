'use strict';
// Headlines that a careful stranger tried and Baseline got wrong
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
for (const f of ['parse', 'count', 'recover', 'odds', 'agree', 'printed', 'words', 'own-read', 'real']) require(path.join(__dirname, '../js', f + '.js'));
const B = globalThis.Baseline, O = B.own;
const check = text => { const r = B.parse(text); return Object.assign({ r }, O.check(r, O.fields(r))); };

test('ages, years, doses and weeks are never group sizes', () => {
  for (const s of ['HPV vaccine cuts cervical cancer by 87% in women vaccinated at 12 or 13', 'Vaccine cuts cancer by 87% in girls aged 12 and 13', 'Vaccine cuts cancer by 87% in 12 and 13 year olds', 'Vaccine cuts cancer by 87% in women who had it between 12 and 13', 'Pill cuts strokes by 30% after 8 or 12 weeks',
    'Pill cuts strokes by 30% at 10 or 20 mg', 'Pill cuts strokes by 30% at doses of 10 and 20 mg', 'Diet cut strokes by 30% between 2015 and 2019', 'Diet cut strokes by 30% in 2015 and 2019', 'Pill cut strokes by 30%, study of March 12 and 13 finds', 'Pill cuts strokes by 30% at 5 and 10 years', 'Walking 30 or 60 minutes cuts strokes by 30%', 'Pill cuts strokes by 30% in people aged 50 and over']) {
    const c = check(s);
    assert.deepEqual([c.problem, c.r.nt, c.r.nc, c.r.people], ['no-people', null, null, null], s);
  }
  for (const [s, people] of [['Pill cuts strokes by 30% in over 60 people', 60], ['HPV vaccine cuts cervical cancer by 87% in 1,200 women vaccinated at 12 or 13', 1200], ['Pill cuts strokes by 30% in 12 men and 13 women', 25], ['Pill cuts strokes by 30% at 10 or 20 mg in 400 people', 400]]) assert.equal(check(s).r.people, people, s);
});
test('two printed rates mean nothing is missing', () => {
  const c = check('Screening cut lung cancer deaths by 20%, from 309 to 247 per 100,000 person-years, 53,454 people');
  assert.equal(c.problem, 'absolute');
  assert.match(c.words, /^Nothing is missing\. This story gives both rates: 309 and 247 per 100,000 person-years\./);
  assert.match(check('Pill cut strokes by 25%, from 12 in 1,000 to 9 in 1,000').words, /both rates: 12 and 9 per 1,000\. Ask how long/);
  assert.match(check('Pill cut strokes by 25%, 9 vs 12 per 1,000 people').words, /both rates: 9 and 12 per 1,000\./);
  for (const s of ['Pill cuts strokes by 30% in people aged from 50 to 75 in 1,000 people', 'Pill cut strokes by 30% from 2015 to 2019 in 10,000 people', 'Pill cuts deaths by 30%, 45 vs 64 in 1,000 people', 'Pill cut strokes by 30% from 3 to 5 years in 1,000 people']) assert.notEqual(check(s).problem, 'absolute', s);
});
test('a headline that gives the plain difference is told so', () => {
  for (const s of ['Statin users had 15 fewer heart attacks per 1,000 people', 'Statins mean 15 fewer heart attacks for every 1,000 people', 'Statins prevent 15 heart attacks per 1,000 people', 'Statins cut heart attacks by 25%, 15 fewer per 1,000 people treated']) {
    const c = check(s);
    assert.equal(c.problem, 'difference', s);
    assert.equal(c.words, 'This headline already gives the difference: 15 fewer in every 1,000. Ask two things: how many it happened to without the change, and over how long.');
  }
  assert.match(check('Hormone pills mean 8 more breast cancers per 10,000 women').words, /difference: 8 more in every 10,000\./);
});
test('a printed number of events is checked against the answer', () => {
  const c = check('Mediterranean diet cut heart attacks by 30%: 288 events among 7,447 people, 95% CI 0.54 to 0.92'), got = O.interval(O.carried(c.r), c);
  assert.equal(c.r.events, 288);
  assert.match(O.eventsNote(c.r, c, got), /^The headline counts 288 events, but these group sizes and this interval would give about \d+ to \d+\. The study may have more than two groups\./);
  const fits = check('25% lower risk of stroke (95% CI 0.64 to 0.89) in 9,361 people, 562 strokes');
  assert.equal(O.eventsNote(fits.r, fits, O.interval(O.carried(fits.r), fits)), '');
  // with no interval, it says what the count would mean if it covers both groups
  const open = check('Treatment cut heart problems by 25% in a trial of 9,361 people, with 562 events');
  assert.equal(O.eventsMean(open.r, open), 'The headline also counts 562 events. If that\u2019s both groups together, it\u2019s about 170 to 176 fewer of every 10,000.');
  assert.equal(O.eventsMean(check('Pill cuts strokes by 30% in 2,000 people').r, check('Pill cuts strokes by 30% in 2,000 people')), '');
});
test('a percentage outside its own interval is named', () => {
  const c = check('Drug cuts risk of death by 20% (95% CI 0.95 to 1.30), 5,000 patients');
  assert.equal(c.problem, 'ratio-outside');
  assert.equal(c.words, '20% lower is a ratio of 0.80, and that can\u2019t sit inside the printed interval, 0.95 to 1.30. They may belong to different results, or one may be a misprint.');
});
test('the headline\u2019s own word for the outcome is kept', () => {
  const had = s => check(s).names.had;
  assert.equal(had('Drug cuts risk of early death by 20%, 5,000 patients'), 'died early');
  assert.equal(had('Pill cuts breast cancer recurrence by 30% in 3,000 women'), 'had a recurrence');
  assert.equal(had('Pill cuts risk of recurrence by 30% in 3,000 women'), 'had a recurrence');
  assert.equal(had('Therapy cuts relapse by 30% in 3,000 people'), 'had a relapse');
  assert.equal(had('Vaccine cuts flu by 40% in 2,000 children'), 'got the flu');
  assert.equal(had('Zinc cuts risk of a cold by 40% in 2,000 children'), 'got a cold');
  assert.equal(had('Pill cuts migraines by 40% in 2,000 adults'), 'had a migraine');
  assert.equal(had('Pill cuts hip fractures by 40% in 2,000 adults'), 'had a hip fracture');
  // not safe, so it stays general
  assert.equal(had('Pill cuts depression relapse risk in cancer by 30% in 3,000 people'), 'had the outcome');
  assert.equal(had('Pill cuts early death from cancer by 30% in 3,000 people'), 'had the outcome');
});
