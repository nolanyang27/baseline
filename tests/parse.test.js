'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/parse.js');
const { parse } = globalThis.Baseline;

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
  assert.equal(parse('Odds of illness were 40% lower in 3,000 people').problem, 'odds');
  assert.equal(parse('odds ratio 0.60, 3,000 people').problem, 'odds');
  assert.equal(parse('cuts risk by 50% in 3 people').problem, 'too-few');
  assert.equal(parse('cuts risk by 120%, 3,000 people').problem, 'over-100');
});

test('text that looks like code stays text', () => {
  const r = parse('<img src=x onerror=alert(1)> cuts risk by 50%, 20,000 people');
  assert.equal(r.change, '50');
  assert.equal(r.people, 20000);
});
