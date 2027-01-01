'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/parse.js');
const B = globalThis.Baseline;
const { parse } = B;

// [text, change, direction, people, anything else worth checking]
// Written by hand before the reader was tuned.
const phrasings = [
  ['New pill cuts risk by 50% in a study of 20,000 people', '50', 'lower', 20000],
  ['cuts risk by 50%, 20,000 people', '50', 'lower', 20000],
  ['50% lower risk, study of 1,200 adults', '50', 'lower', 1200],
  ['Drug lowers heart attack risk 25 percent among 9,361 people', '25', 'lower', 9361],
  ['Daily walk slashes dementia risk by 30 per cent, 78,430 participants', '30', 'lower', 78430],
  ['Risk of stroke reduced by half in trial of 3,000 patients', '50', 'lower', 3000, { loose: true }],
  ['Vaccine 95% effective in 36,523 people', '95', 'lower', 36523],
  ['The vaccine was 95 percent effective, a trial of 40,000 volunteers found', '95', 'lower', 40000],
  ['Processed meat raises cancer risk 18%, study of 500,000 people', '18', 'higher', 500000],
  ['Eating bacon linked to 18% higher risk of cancer in 474,996 adults', '18', 'higher', 474996],
  ['Sleeping pills double the risk of falls, 6,000 patients', '100', 'higher', 6000, { loose: true }],
  ['Drug doubles the risk of clots in 10,000 women', '100', 'higher', 10000, { loose: true }],
  ['Smokers face three times the risk, 12,000 people', '200', 'higher', 12000],
  ['3 times the risk of infection among 2,500 patients', '200', 'higher', 2500],
  ['Risk halved in a study of 800 children', '50', 'lower', 800, { loose: true }],
  ['A third fewer colds in 1,500 students', '33', 'lower', 1500, { loose: true }],
  ['relative risk 0.82, 9,000 people', '18', 'lower', 9000],
  ['RR = 1.18 in 47,000 men', '18', 'higher', 47000],
  ['hazard ratio 0.75, 9,361 participants', '25', 'lower', 9361, { adjusted: true }],
  ['HR 1.26, 16,608 women', '26', 'higher', 16608, { adjusted: true }],
  ['about 50% lower risk in 20k people', '50', 'lower', 20000, { loose: true }],
  ['nearly 40% less likely to get flu, 5,000 nurses', '40', 'lower', 5000, { loose: true }],
  ['12.5% lower risk, 30,000 people', '12.5', 'lower', 30000],
  ['Coffee drinkers 17% less likely to die, study of 0.5 million people', '17', 'lower', 500000],
  ['Heart deaths fell 20% in a 5-year study of 4,444 patients', '20', 'lower', 4444],
  ['In 2019, researchers followed 12,000 adults and saw a 22% drop in diabetes', '22', 'lower', 12000],
  ['Study of 65-year-olds: 34% fewer falls among 1,000 people', '34', 'lower', 1000],
  ['Risk rose by 41% in the 16,608-woman trial', '41', 'higher', 16608],
  ['A 1,200-person study found a 60% reduction in risk', '60', 'lower', 1200],
  ['Risk cut by up to 50% in 20,000 people', '50', 'lower', 20000, { upTo: true }],
  ['25% lower risk (95% confidence interval 0.64 to 0.89), 9,361 people', '25', 'lower', 9361],
  ['cuts risk by 25% (95% CI 11 to 36), n = 9,361', '25', 'lower', 9361],
  ['Risk down 15%, N=2,000', '15', 'lower', 2000],
  ['Teens who vape are twice as likely to cough, 3,000 teens', '100', 'higher', 3000, { loose: true }],
  ['Cuts the risk by a quarter in 8,000 people', '25', 'lower', 8000, { loose: true }],
  ['cuts risk by two-thirds, 900 patients', '67', 'lower', 900, { loose: true }],
  ['1.5 times as likely in 7,000 people', '50', 'higher', 7000],
  ['A 2.5-fold increase in risk among 6,500 adults', '150', 'higher', 6500],
  ['Risk tripled in a study of 4,000 workers', '200', 'higher', 4000, { loose: true }],
  ['New treatment prevents 70% of infections in 2,200 babies', '70', 'lower', 2200],
  ['Aspirin users had a 10% increased risk of bleeding, 19,114 older adults', '10', 'higher', 19114],
  ['Fewer strokes: a 13% decrease in 25,871 Americans', '13', 'lower', 25871],
  ['Risk of death was 28% lower in 6,000 hospital patients', '28', 'lower', 6000],
  ['Diet soda boosts stroke risk by 23%, 80,000 women', '23', 'higher', 80000],
  ['Adjusted risk 17% lower in 6,425 patients', '17', 'lower', 6425, { adjusted: true }],
  ['A spray that reduced colds by 40 percent in 8,000 people', '40', 'lower', 8000],
  ['Fifty percent lower risk in a study of 20,000 people', '50', 'lower', 20000],
  ['Risk jumped 50 percent for the 1.2 million people studied', '50', 'higher', 1200000, { problem: 'too-many' }],
  ['RISK OF CANCER UP 18% IN 40,000 PEOPLE', '18', 'higher', 40000],
  ['cuts risk by 50%', '50', 'lower', null, { problem: 'no-people' }]
];
for (const [text, change, direction, people, more] of phrasings) {
  test(text, () => {
    const r = parse(text);
    assert.equal(r.change, change);
    assert.equal(r.direction, direction);
    assert.equal(r.people, people);
    for (const k of Object.keys(more || {})) assert.equal(r[k], more[k], k);
    if (!more || !more.loose) assert.equal(r.loose, false, 'loose');
    if (!more || !more.problem) assert.equal(r.problem, null, 'problem');
  });
}

test('groups of different sizes', () => {
  const a = parse('Cuts risk 30%. 10,000 got the drug and 5,000 got placebo');
  assert.deepEqual([a.nt, a.nc, a.people], [10000, 5000, 15000]);
  const b = parse('30% lower risk, 5,000 in the control group and 10,000 took the pill');
  assert.deepEqual([b.nt, b.nc], [10000, 5000]);
  const c = parse('30% lower risk, 8,000 vs 4,000 people');
  assert.deepEqual([c.nt, c.nc, c.people], [8000, 4000, 12000]);
});

test('significance', () => {
  assert.deepEqual(parse('25% lower risk, 9,000 people, p = 0.03').significance, { p: '0.03' });
  assert.deepEqual(parse('25% lower risk, 9,000 people, P=.012').significance, { p: '0.012' });
  assert.deepEqual(parse('25% lower risk, 9,000 people, p<0.001').significance, { below: '0.001' });
  assert.equal(parse('25% lower risk, 9,000 people, p<0.05').significance, 'yes');
  assert.equal(parse('25% lower risk, 9,000 people, not statistically significant').significance, 'no');
  assert.equal(parse('25% lower risk, 9,000 people').significance, 'yes');
});

test('claims it must turn down, each with its own reason', () => {
  assert.equal(parse('').problem, 'empty');
  assert.equal(parse('Chocolate is good for you').problem, 'no-change');
  assert.equal(parse('Risk was 5 percentage points lower in 4,000 people').problem, 'points');
  assert.equal(parse('Risk fell from 2% to 1% in 20,000 people').problem, 'absolute');
  assert.equal(parse('cuts risk by 50% in 3 people').problem, 'too-few');
  assert.equal(parse('cuts risk by 120%, 3,000 people').problem, 'over-100');
});

test('text that looks like code stays text', () => {
  const r = parse('<img src=x onerror=alert(1)> cuts risk by 50%, 20,000 people');
  assert.equal(r.change, '50');
  assert.equal(r.people, 20000);
});

test('headlines that aren\u2019t a comparison of risk are refused, with the reason', () => {
  const cases = {
    'per-step': ['Every extra hour of sitting linked to 6% higher risk of death. 12,000 people', 'Each additional 10 grams of fiber a day cut risk by 10%. 200,000 people'],
    'not-risk': ['New drug cuts cholesterol by 50% in trial of 2,000 adults', 'Blood pressure fell 10% in 500 patients', 'Symptom scores dropped by 30% in 500 people', 'Depression scores improved 30% over a year. 500 people'],
    'share': ['35% of teens say they sleep less than eight hours. 5,000 teens'],
    'absolute': ['Among 17,604 patients, the drug reduced heart attacks (6.5% vs 8.0%; hazard ratio, 0.80; 95% CI, 0.72 to 0.90; P<0.001)']
  };
  for (const problem of Object.keys(cases)) for (const text of cases[problem]) assert.equal(B.parse(text).problem, problem, text);
});

test('news wording with everyday words close to the figure', () => {
  const cases = [
    ['Made-up pill lowers risk of made-up illness by 40%. 2,000 people', '40', 'lower', 2000],
    ['Weight-loss drug cuts heart attacks by 20% in 17,604 adults', '20', 'lower', 17604],
    ['Lowering blood pressure cuts stroke risk by 25% in 9,361 people', '25', 'lower', 9361],
    ['Eating the most ultra-processed food tied to 32% higher risk of early death. 114,064 adults', '32', 'higher', 114064],
    ['Women who took aspirin were a third less likely to develop pre-eclampsia. 1,776 women', '33', 'lower', 1776],
    ['Children exposed to smoke had 1.5 times the risk of asthma. 6,800 children', '50', 'higher', 6800]
  ];
  for (const [text, change, direction, people] of cases) {
    const r = B.parse(text);
    assert.deepEqual([r.problem, r.change, r.direction, r.people], [null, change, direction, people], text);
  }
});

test('a story that says nothing changed isn\u2019t counted as a clear result', () => {
  for (const text of ['Drug fails to cut deaths: 3% lower risk in 20,000 patients', 'Pill did not significantly lower risk, 4% lower in 9,000 people', 'No clear benefit: 5% fewer strokes in 8,000 adults']) {
    assert.equal(B.parse(text).significance, 'no', text);
  }
});

test('a randomized trial is only assumed when the story says so', () => {
  for (const yes of ['Drug cuts deaths by 9% in trial of 20,127 patients', 'We randomly assigned 900 adults to placebo or the drug']) assert.equal(B.isTrial(yes), true, yes);
  for (const no of ['This was not a randomized trial', 'The study emulated a target trial', 'A non-randomized study of 900 adults', 'Coffee drinkers live longer, study of 900 adults']) assert.equal(B.isTrial(no), false, no);
});

test('where a rate ended up isn\u2019t how much it changed', () => {
  const cases = {
    'absolute': ['Dementia rates fall 5% to 2% in study of 900', 'Deaths dropped to 2% from 5%, 900 people', 'Risk rose from 5 to 8 percent in 4,000 adults', 'Infections went from 10% down to 4% in 700 patients',
      'Strokes hit 4% on placebo compared with 2% on the drug. 8,000 people'],
    'level': ['Deaths dropped to 2% in study of 900', 'Infections fell below 5% in 2,000 patients', 'Heart risk rises to 12% in 3,000 adults'],
    'two-figures': ['Pill cuts strokes by 20% and heart attacks by 30% in 9,000 people', 'Cuts strokes 20% and deaths 30% in 9,000 people', 'Coffee lowers risk by 20% to 30% in 9,000 people', 'Lowers risk between 10% and 20% in 9,000 people']
  };
  for (const problem of Object.keys(cases)) for (const text of cases[problem]) assert.equal(B.parse(text).problem, problem, text);
});

test('with other percentages around, only the one tied to the change is used', () => {
  const cases = [
    ['Drug cuts deaths by 30% in 9,000 people, 45% of them women', '30', 'lower', 9000],
    ['30% lower risk of stroke in 9,000 adults. About 12% dropped out', '30', 'lower', 9000],
    ['Risk down 25% (95% CI 11% to 36%) in 9,361 people', '25', 'lower', 9361],
    ['25% lower risk (95% CI, 11%-36%) in 9,361 people', '25', 'lower', 9361]
  ];
  for (const [text, change, direction, people] of cases) {
    const r = B.parse(text);
    assert.deepEqual([r.problem, r.change, r.direction, r.people], [null, change, direction, people], text);
  }
});

test('numbers written the European way', () => {
  for (const text of ['Pill cuts risk by 12,5% in 20.000 people', 'Pill cuts risk by 12.5% in 20 000 people', 'Pill cuts risk by 12,5% in study of 20.000']) {
    const r = B.parse(text);
    assert.deepEqual([r.problem, r.change, r.people], [null, '12.5', 20000], text);
  }
});

test('a percentage is never taken for the number of people', () => {
  for (const text of ['Asthma falls 30 percent when children get a cat', 'Risk drops 40 per cent when older adults walk daily']) {
    assert.equal(B.parse(text).problem, 'no-people', text);
  }
});

test('two counts joined by "and"', () => {
  const read = text => { const r = B.parse(text); return [r.problem, r.nt, r.nc, r.people]; };
  assert.deepEqual(read('Pill cuts strokes by 30%. 2,000 patients took it and 1,950 got placebo'), [null, 2000, 1950, 3950]);
  assert.deepEqual(read('Drug lowers risk 25% in trial of 4,000 adults on the drug and 3,900 on placebo'), [null, 4000, 3900, 7900]);
  assert.deepEqual(read('Nuts lower risk 20% in 1,000 men and 2,000 women'), [null, null, null, 3000]);
  assert.deepEqual(read('Shot cuts risk 50%. 8,000 people took part and 120 cases were seen').slice(0, 1).concat(B.parse('Shot cuts risk 50%. 8,000 people took part and 120 cases were seen').people), [null, 8000]);
});

test('a change in a body measurement or a price isn\u2019t a risk', () => {
  for (const text of ['Patients lost 12% of their body weight in study of 900 adults', 'Firm cuts the price of its inhaler by 60% for 30,000 patients', 'People on the diet had 10% lower cholesterol, 400 adults']) {
    assert.equal(B.parse(text).problem, 'not-risk', text);
  }
  assert.equal(B.parse('Stretching cuts risk of pain by 20% in 900 adults').problem, null);
  assert.equal(B.parse('Weight-loss drug cuts heart attacks by 20% in 17,604 adults').problem, null);
});

test('other ways newspapers write it', () => {
  const cases = [
    ['Vaping quadruples risk of cough in 3,000 teens', '300', 'higher', 3000],
    ['Tea lowers dementia risk by 12pc in 8,000 adults', '12', 'lower', 8000],
    ['Skipping sleep hikes risk of colds by 45% in 1,200 adults', '45', 'higher', 1200],
    ['Flu shot cuts hospital stays 35%, study enrolled 6,300 tots', '35', 'lower', 6300],
    ['Salt raises risk 8% in review of half a million medical records', '8', 'higher', 500000],
    ['Deaths plunged 22% in trial of 5,000 patients', '22', 'lower', 5000]
  ];
  for (const [text, change, direction, people] of cases) {
    const r = B.parse(text);
    assert.deepEqual([r.problem, r.change, r.direction, r.people], [null, change, direction, people], text);
  }
  for (const how of ['up to', 'as much as', 'as high as']) assert.equal(B.parse('Cuts risk by ' + how + ' 40% in 9,000 people').upTo, true, how);
  assert.equal(B.parse('Cuts risk by 40% in up to 9,000 people').upTo, false);
});

test('more of something good is never called harm', () => {
  for (const text of ['New drug raises survival by 20%', 'Patch makes smokers 50% more likely to quit', 'Twice as many in remission']) assert.equal(B.isGood(text), true, text);
  assert.equal(B.isGood('Hormone pills raise breast cancer risk 26%'), false);
});

test('the direction comes from the word tied to the figure, never from "more than" or a hyphenated word', () => {
  const cases = [
    ['Tablet cuts risk of ulcers by more than half in 3,000 patients', '50', 'lower'],
    ['Risk of burns fell by more than a third in 3,000 cooks and other workers', '33', 'lower'],
    ['Regular check-ups cut deaths by 20% in 3,000 adults', '20', 'lower'],
    ['Routine follow-ups tied to 20% fewer falls in 3,000 adults', '20', 'lower'],
    ['Noise raises risk of stroke by less than 10% in 3,000 adults', '10', 'higher'],
    ['Eating more beans linked to 20% lower risk of gout in 3,000 adults', '20', 'lower'],
    ['Cutting sleep raises risk of colds 40% in 3,000 adults', '40', 'higher'],
    ['People who eat less fiber have 30% higher risk of illness, 3,000 adults', '30', 'higher'],
    ['People on lower incomes have 30% higher risk of asthma, 3,000 adults', '30', 'higher'],
    ['Higher-dose shot reduces flu by over 25% in 3,000 seniors', '25', 'lower'],
    ['Lowering salt cuts strokes by a quarter in 3,000 adults', '25', 'lower'],
    ['Poor eyesight increases the risk of falls by 40 per cent in 3,000 adults', '40', 'higher'],
    ['Balance classes reduce falls by 23% in 3,000 older adults', '23', 'lower'],
    ['New boots cut the risk of falls 20% in 3,000 adults', '20', 'lower']
  ];
  for (const [text, change, direction] of cases) {
    const r = B.parse(text);
    assert.deepEqual([r.problem, r.change, r.direction], [null, change, direction], text);
  }
  for (const text of ['Pill cuts strokes 30% more than the old one in 3,000 adults', 'Heart deaths drop as pill use rises 20% in 3,000 adults', 'More rest, less stress: illness risk 20% different in 3,000 adults']) {
    assert.equal(B.parse(text).problem, 'direction', text);
  }
});

test('a share of a group, a waiting time and points are turned down', () => {
  for (const text of ['Fewer than half of adults get enough sleep, survey of 3,000 people', 'Less than a third of nurses feel rested. 3,000 nurses', 'Shot is effective in 90% of people, 3,000 adults']) {
    assert.equal(B.parse(text).problem, 'share', text);
  }
  for (const text of ['Clinic waiting times rise 40% for 3,000 patients', 'Average wait jumped 25% for 3,000 patients']) assert.equal(B.parse(text).problem, 'not-risk', text);
  assert.equal(B.parse('Risk fell five percentage points in 3,000 adults').problem, 'points');
});

test('two group sizes need no word for people when one is the comparison', () => {
  const r = B.parse('Drug cuts risk 30%. 2,000 got the drug and 1,900 got placebo');
  assert.deepEqual([r.problem, r.nt, r.nc], [null, 2000, 1900]);
});

test('the direction never flips, over thousands of made-up headlines', () => {
  const subjects = ['New pill', 'Eating more nuts', 'Lower-dose aspirin', 'Cutting sugar', 'Raising the dose', 'Less sleep', 'Regular check-ups', 'Growing up near a park', 'Weight-loss surgery', 'Going up stairs'];
  const verbs = [['cuts', 'lower'], ['reduces', 'lower'], ['lowers', 'lower'], ['slashed', 'lower'], ['raises', 'higher'], ['increases', 'higher'], ['ups', 'higher'], ['hiked', 'higher']];
  const outcomes = ['the risk of falls', 'strokes', 'heart attack risk', 'cancer', 'risk of high blood pressure', 'the risk of growths', 'back pain risk'];
  const figures = ['by 40%', '40%', 'by more than 40%', 'by up to 40 percent', 'by less than 40%'], ends = ['in 3,000 adults', 'among more than 3,000 older women'];
  let read = 0, all = 0;
  for (const s of subjects) for (const [verb, direction] of verbs) for (const o of outcomes) for (const f of figures) for (const e of ends) {
    const text = [s, verb, o, f, e].join(' '), r = B.parse(text);
    all++;
    if (r.problem) { assert.equal(r.problem, 'direction', text); continue; } // it asked, which is fine
    assert.deepEqual([r.direction, r.change, r.people], [direction, '40', 3000], text);
    read++;
  }
  assert.ok(read / all > 0.9, read + ' of ' + all);
});

test('"did not" about one outcome isn\u2019t taken for the other', () => {
  const says = text => { const r = B.parse(text); return [r.problem, r.direction, r.significance]; };
  for (const text of ['Diet did not significantly cut strokes but lowered heart attack risk by 30% in 9,000 people', 'Pill had no effect on weight, yet cut deaths by 30% in 9,000 people',
    'Shot cut deaths by 30% but did not reduce infections in 9,000 people', 'Deaths fell 30% although there was no difference in strokes. 9,000 people', 'Drug did not cut strokes and lowered deaths by 30% in 9,000 people']) {
    assert.deepEqual(says(text), [null, 'lower', 'yes'], text);
  }
  for (const text of ['Risk was 4% lower, but the difference was not significant. 9,000 people', 'Drug failed to cut deaths: 3% lower risk in 9,000 people', 'Deaths were 5% lower in 9,000 people, not statistically significant',
    'Pill did not cut deaths by 30% as hoped in 9,000 people']) {
    assert.deepEqual(says(text), [null, 'lower', 'no'], text);
  }
  assert.deepEqual(says('Yoga cuts risk of lower back pain by 30% in 900 adults'), [null, 'lower', 'yes']);
});

test('"1 in 100 people" is a rate, not the size of the study', () => {
  const people = text => { const r = B.parse(text); return [r.problem, r.people]; };
  assert.deepEqual(people('Aspirin cuts heart attacks by 50% for 1 in 100 people, study of 40,000 women'), [null, 40000]);
  assert.deepEqual(people('One in 200 people has a stroke. New pill cuts strokes by 30% in 5,000 adults'), [null, 5000]);
  assert.deepEqual(people('Pill cuts risk by 30% for the one in 200 people at risk, trial of 3,000'), [null, 3000]);
  assert.deepEqual(people('It strikes 3 out of 100 people. Pill cuts risk by 30% in trial of 3,000'), [null, 3000]);
  assert.deepEqual(people('One in 1,000 women are affected. Pill cuts risk by 30%'), ['no-people', null]);
  assert.deepEqual(people('Pill cuts deaths from diabetes type 1 in 3,000 adults by 30%'), [null, 3000]);
  assert.deepEqual(people('New pill cuts strokes by 30%, unlike the old one in 3,000 adults'), [null, 3000]);
  assert.deepEqual(people('Newer pill cuts strokes by 30% next to an older one in 3,000 adults'), [null, 3000]);
});

test('"no better than placebo" is not a clear result', () => {
  const says = text => { const r = B.parse(text); return [r.problem, r.direction, r.significance]; };
  assert.deepEqual(says('New pill no better than placebo: risk fell 8% in trial of 2,000'), [null, 'lower', 'no']);
  assert.deepEqual(says('New pill works no better than a dummy pill, with 8% lower risk in 2,000 adults'), [null, 'lower', 'no']);
  assert.deepEqual(says('Pill cut strokes by 30% in 2,000 adults but was no better than placebo for heart attacks'), [null, 'lower', 'yes']);
});

test('both group sizes are read, or the page asks', () => {
  const groups = text => { const r = B.parse('Spray cuts colds by 30%. ' + text); return [r.problem, r.nt, r.nc, r.people]; };
  assert.deepEqual(groups('In the trial, 310 patients used the cream and 305 were given a placebo'), [null, 310, 305, 615]);
  for (const text of ['500 adults had the spray; 480 did not', '500 adults had the spray, 480 did not', '500 adults had the spray. Another 480 did not.', '500 adults had the spray while 480 had a dummy']) {
    assert.deepEqual(groups(text), [null, 500, 480, 980], text);
  }
  assert.deepEqual(groups('500 adults were followed closely at home for two whole years, unlike 480 in a control group'), [null, 500, 480, 980]);
  for (const text of ['3,000 adults, 1,500 on placebo', '3,000 adults took part, 1,500 on placebo']) assert.deepEqual(groups(text), [null, 1500, 1500, 3000], text);
  // Part of the study, not a second group
  for (const text of ['3,000 adults and 40 had side effects', '3,000 adults, 1,600 were women']) {
    assert.deepEqual(groups(text), [null, null, null, 3000], text);
  }
  // Nothing says what the second number is, so it asks
  for (const text of ['3,000 adults took the pill; 900 did not finish', '3,000 adults had a stroke; 2,800 did not']) assert.deepEqual(groups(text), ['which-sizes', null, null, null], text);
});

test('a spread with one percent sign is still two figures', () => {
  for (const text of ['Pill cuts risk by 26 to 32% in 3,000 adults', 'Pill cuts risk 26-32% in 3,000 adults', 'Pill cuts risk by between 26 and 32 percent in 3,000 adults', 'Pill cuts risk by 26% to 32% in 3,000 adults']) {
    assert.equal(B.parse(text).problem, 'two-figures', text);
  }
  for (const text of ['Pill cuts risk by 30% in 3,000 adults aged 26 to 32', 'Pill cuts risk by 30% (95% CI 26 to 32%) in 3,000 adults', 'Covid-19 pill cuts risk 30% in 3,000 adults']) {
    assert.deepEqual([B.parse(text).problem, B.parse(text).change], [null, '30'], text);
  }
});

test('odds are read as odds, and the figure is the change in them', () => {
  const cases = [
    ['Odds of illness were 40% lower in 3,000 people', '40', 'lower', 3000],
    ['odds ratio 0.60, 3,000 people', '40', 'lower', 3000],
    ['Odds ratio for death was 1.28 in 5,000 adults', '28', 'higher', 5000],
    ['Pill cuts the odds of a stroke by 30%, 9,000 people', '30', 'lower', 9000],
    ['Lupus patients had 1.28 times the odds of depression. 14,000 people', '28', 'higher', 14000],
    ['Vaping doubles the odds of asthma, 6,000 teens', '100', 'higher', 6000],
    ['OR 0.75 (95% CI 0.60 to 0.93), n = 4,000', '25', 'lower', 4000],
    ['aOR = 1.50, 2,000 children', '50', 'higher', 2000]
  ];
  for (const [text, change, direction, people] of cases) {
    const r = B.parse(text);
    assert.deepEqual([r.problem, r.measure, r.change, r.direction, r.people], [null, 'odds', change, direction, people], text);
  }
});

test('"against the odds" isn\u2019t an odds ratio', () => {
  for (const text of ['Against all odds, pill cuts strokes by 30% in 3,000 adults', 'Experts at odds over pill that cuts strokes by 30% in 3,000 adults', 'Cuts risk by 50%, 20,000 people', 'Cuts stroke or heart attack risk by 30% in 3,000 adults']) {
    const r = B.parse(text);
    assert.equal(r.problem, null, text);
    assert.notEqual(r.measure, 'odds', text);
  }
});

test('a figure for each step of a dose is refused, whatever the unit', () => {
  for (const text of [
    'Risk of death from Parkinson\u2019s more than doubles per 100 mGy of radiation. 180,000 workers',
    'Each 10 mmHg rise in blood pressure raises stroke risk by 30%. 9,000 adults', 'Risk up 12% for every 5 \u00b5g/m3 of fine particles. 60,000 people',
    '11% higher risk per 2.5-unit yearly drop in kidney function. 6,000 patients', 'Risk rose 20% per standard deviation. 9,000 adults', '8% higher risk per SD increase, 9,000 adults',
    'Risk falls 15% for every 2,000 steps. 70,000 adults', 'Risk rises 7% per decade of life in 9,000 people', 'Each 1 mmol/L drop cuts heart attacks by 22%. 90,000 people'
  ]) assert.equal(B.parse(text).problem, 'per-step', text);
  for (const text of ['Pill cuts deaths by 30% to 5 per 1,000 people a year in 9,000 adults', 'Two pills per day cut risk by 30% in 3,000 adults', 'A 100 mg pill cuts risk by 30% in 3,000 adults']) {
    assert.notEqual(B.parse(text).problem, 'per-step', text);
  }
});

test('a bare number at the end is the number of people', () => {
  assert.equal(B.parse('Pill cuts strokes by 30%. 160').people, 160);
  assert.equal(B.parse('Pill cuts strokes by 30%. 1,160').people, 1160);
  assert.equal(B.parse('Pill cuts strokes by 30%. 2026').people, null);
  assert.equal(B.parse('Pill cuts strokes by 30%, 42').people, 42);
  assert.equal(B.parse('Pill cuts strokes by 30').people, null);
});

test('rates per 1,000 people are not the size of the study', () => {
  assert.equal(B.parse('Deaths fell 30% to 5 per 1,000 people a year in 9,000 adults').people, 9000);
  assert.equal(B.parse('Drug cuts strokes by 20%, or 3 fewer for every 1,000 people, in 12,000 adults').people, 12000);
});

test('whole places put in groups together are told apart from people', () => {
  for (const s of ['A cluster-randomised trial of 40 villages', 'Thirty schools were randomly assigned', 'We randomly assigned 30 rural clinics', 'cluster randomized trial', 'a clustered trial',
    'In 40 villages randomly assigned, nets cut malaria risk by 30%', '20 schools were split at random', 'Villages were assigned by lottery', 'Researchers randomized 24 nursing homes', 'We split 20 schools at random'])
    assert.equal(B.isCluster(s), true, s);
  for (const s of ['4,000 patients at 30 hospitals were randomly assigned', 'A randomized trial in 12 schools of 900 teens', 'Trial of a drug for cluster headache', 'Randomly assigned patients in 40 clinics',
    'In 40 hospitals, patients were randomly assigned', '900 teens from 20 schools were split at random', 'Nurses in 12 wards randomly assigned 400 patients', 'In 30 clinics, 2,000 people were randomized', 'Patients at 12 centers randomly assigned to the drug'])
    assert.equal(B.isCluster(s), false, s);
});

test('one percentage with no direction asks for the direction', () => {
  for (const s of ['Pill improves survival by 25%, randomized trial of 3,000 people', '50%']) assert.equal(B.parse(s).problem, 'direction', s);
  for (const s of ['hello world', '20,000 people']) assert.equal(B.parse(s).problem, 'no-change', s);
});

test('"one in five fewer" and a verb far from its "by 23%" are read', () => {
  const same = (text, change, direction) => { const r = B.parse(text); assert.deepEqual([r.change, r.direction, r.people, r.problem], [change, direction, 10000, null], text); };
  same('One in five fewer heart attacks with new pill, trial of 10k people', '20', 'lower');
  same('New pill prevents one in five heart attacks, trial of 10,000 people', '20', 'lower');
  same('Deaths cut by 1 in 4, trial of 10,000 people', '25', 'lower');
  same('One in three more strokes with this drug, trial of 10,000 people', '33', 'higher');
  same('Researchers found the pill reduced the chance of having a heart attack or stroke or dying early by as much as 23%, trial of 10,000 people', '23', 'lower');
  same('Walking reduced the chance of dying from heart disease for women who are over 60 by as much as 23%, study of 10,000 women', '23', 'lower');
  assert.equal(B.parse('One in five fewer heart attacks, trial of 10,000 people').loose, true);
});
test('"one in five" that says how common something is stays unread', () => {
  for (const text of ['One in five adults had a stroke, study of 10,000 people', '1 in 10 fewer people died, trial of 10,000 people', 'Pill prevents strokes in one in five patients, trial of 10,000 people', 'One in five strokes happen at night, study of 10,000 people', 'Risk cut to 1 in 5, trial of 10,000 people']) {
    assert.equal(B.parse(text).change, null, text);
  }
});
test('two verbs that disagree far from the figure still ask', () => {
  const r = B.parse('The pill reduced strokes in the older half of the patients who took part and raised bleeding in all of the others who were in it by 23%, trial of 10,000 people');
  assert.equal(r.problem, 'direction');
});
