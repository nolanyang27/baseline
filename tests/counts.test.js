// A headline that gives both counts: js/counts.js
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
for (const f of ['parse', 'count', 'recover', 'odds', 'agree', 'printed', 'words', 'own-read', 'counts']) require(path.join(__dirname, '../js', f + '.js'));
const B = globalThis.Baseline, O = B.own, C = B.counts;
const check = s => { const r = B.parse(s); return O.check(r, O.fields(r)); };

test('both counts are found, and the comparison group by its name or its place', () => {
  for (const [s, want] of [
    ['223 of 8,803 on drug died vs 262 of 8,801 on placebo', [223, 8803, 262, 8801, true]],
    ['On placebo, 262 of 8,801 died vs 223 of 8,803 on drug', [223, 8803, 262, 8801, true]],
    ['18 of 167 got flu vs 31 of 167', [18, 167, 31, 167, false]],
    ['1 in 5 teens on acne drug got depressed, compared with 1 in 10 not taking it', [1, 5, 1, 10, true]],
    ['One in five teens on acne drug got depressed, compared with one in 10 not taking it', [1, 5, 1, 10, true]],
    ['Heart drug cuts deaths by 15%: 223 of 8,803 on drug died vs 262 of 8,801 on placebo', [223, 8803, 262, 8801, true]],
    ['12 out of 100 vaccinated children got sick and 30 out of 100 unvaccinated children did', [12, 100, 30, 100, true]],
    ['Strokes: 52/1,200 on the pill versus 71/1,190 on placebo', [52, 1200, 71, 1190, true]],
    ['Depression rises from 1 in 10 to 1 in 5 on acne drug', [1, 5, 1, 10, true]]]) {
    const b = C.read(s); assert.ok(b, s); assert.deepEqual([b.t, b.nt, b.c, b.nc, b.clear], want, s);
  }
  for (const s of ['1 in 5 teens vape', '1 in 5 had headaches and 1 in 10 had nausea', '3 of 4 doctors agree, 20% lower risk', 'Pill cuts strokes by 20% in 9,000 people', '1 in 5 smokers quit, 1 in 10 relapse, 1 in 3 try again vs patches', '4,678 of 9,361 people got the drug', 'Half of adults', '18 in 2019 vs 31 in 2020', '9 of 5 vs 3 of 2 on placebo', '24/7 care vs 9/11 on placebo']) assert.equal(C.read(s), null, s);
});

test('the answer is the counts\u2019 own difference, recounted here', () => {
  const a = C.answer('223 of 8,803 on drug died vs 262 of 8,801 on placebo');
  assert.equal(a.number, Math.round((262 / 8801 - 223 / 8803) * 10000)); assert.equal(a.number, 44);
  assert.equal(a.read.names.had, 'died');
  assert.equal(a.read.claim.direction, 'lower');
  assert.match(a.text, /^Of every 10,000 people, 297\.7 in the comparison group died and 253\.3 in the treated group did\. That.s 44 fewer\./);
  assert.match(a.chance, /luck alone/); // 223 vs 262: chi-squared is 3.2
  assert.equal(a.read.kind, 'neutral'); // no one is called helped by what could be luck
  assert.doesNotMatch(O.unit(a.read), /helped/);
  const flu = C.answer('18 of 167 got flu vs 31 of 167');
  assert.equal(flu.number, 778); assert.equal(flu.read.names.had, 'got flu'); assert.equal(flu.chance, '');
  assert.match(flu.text, /in the second group got flu/);
  const teens = C.answer('1 in 5 teens on acne drug got depressed, compared with 1 in 10 not taking it');
  assert.equal(teens.number, 1000); assert.equal(teens.read.claim.direction, 'higher'); assert.equal(teens.read.names.had, 'got depressed');
  assert.match(teens.chance, /how many people were studied/);
  assert.equal(C.answer('5 of 100 on the drug had a stroke vs 5 of 100 on placebo').number, 0);
});

test('a percentage that doesn\u2019t match the counts beside it is pointed out', () => {
  assert.equal(C.answer('Vaccine halves flu: 18 of 167 got flu vs 31 of 167 on placebo').clash, 'The headline says 50% lower, but its own counts give 42% lower. The study may have adjusted it for other differences, so ask.');
  assert.equal(C.answer('Vaccine cuts flu by 42%: 18 of 167 got flu vs 31 of 167 on placebo').clash, '');
  assert.equal(C.answer('Heart drug cuts deaths by 15%: 223 of 8,803 on drug died vs 262 of 8,801 on placebo').clash, '');
  assert.match(C.answer('Acne drug cuts depression by 20%: 1 in 5 teens on it got depressed, compared with 1 in 10 on placebo').clash, /20% lower, but its own counts give 100% higher/);
  assert.equal(C.answer('18 of 167 got flu vs 31 of 167').clash, '');
});

test('the page opens the counts first, and says helped only for a randomized trial', () => {
  for (const s of ['223 of 8,803 on drug died vs 262 of 8,801 on placebo', 'Heart drug cuts deaths by 15%: 223 of 8,803 on drug died vs 262 of 8,801 on placebo', '18 of 167 got flu vs 31 of 167']) assert.equal(check(s).problem, 'both', s);
  assert.equal(C.answer('18 of 167 got flu vs 31 of 167').read.kind, 'neutral');
  assert.equal(C.answer('Randomized trial: 18 of 167 on vaccine got flu vs 31 of 167 on placebo').read.kind, 'helped');
  assert.equal(C.answer('Randomized trial: 31 of 167 on vaccine quit smoking vs 18 of 167 on placebo').read.kind, 'neutral');
  assert.equal(C.answer('Randomized trial: 31 of 167 on pill had headaches vs 18 of 167 on placebo').read.kind, 'harmed');
});
