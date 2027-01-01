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
  assert.equal(a.luck, true); // 223 vs 262: chi-squared is 3.2
  assert.equal(a.read.kind, 'neutral'); // no one is called helped by what could be luck
  assert.doesNotMatch(O.unit(a.read), /helped/);
  const flu = C.answer('18 of 167 got flu vs 31 of 167');
  assert.equal(flu.number, 778); assert.equal(flu.read.names.had, 'got flu'); assert.equal(flu.luck, false);
  assert.match(flu.text, /in the second group got flu/);
  const teens = C.answer('1 in 5 teens on acne drug got depressed, compared with 1 in 10 not taking it');
  assert.equal(teens.number, 1000); assert.equal(teens.read.claim.direction, 'higher'); assert.equal(teens.read.names.had, 'got depressed');
  assert.match(teens.doubts, /how many people were studied/);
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

test('two percentages, one for each group, are both numbers too', () => {
  for (const [s, want] of [
    ['Trial: 12 percent of teens on the pill had headaches, 8 percent on placebo', [12, 8, true]],
    ['12% of teens on the pill had headaches vs 8% on placebo', [12, 8, true]],
    ['Strokes hit 4% on placebo compared with 2% on the drug. 8,000 people', [2, 4, true]],
    ['Vaccine cuts flu by 42%: 10.8% of kids got flu vs 18.6% on placebo', [10.8, 18.6, true]],
    ['Pill cuts headaches from 12% to 8%', [8, 12, true]],
    ['Girls 45% vs boys 30%: teens who had depression', [45, 30, false]]]) {
    const b = C.read(s); assert.ok(b, s); assert.deepEqual([b.t, b.c, b.clear], want, s);
  }
  for (const s of ['Pill cuts heart attacks by 30% vs 20% with the old pill', '30% lower risk in men vs 20% in women', 'Pill cuts strokes 30%, 20% on placebo dropped out', 'Vaccine 95% effective vs 60% for the old one', 'Stroke risk fell 20% (95% CI 10% to 29%)', 'Stroke risk down 20%, dementia risk down 30%', '45% of teens say they vape', 'Deaths 30% higher with pill vs placebo, 45% of patients were women', 'Pill cuts risk of stroke by 20% to 30%', 'Drug cuts deaths 30% versus 20% on placebo']) assert.equal(C.read(s), null, s);
  const a = C.answer('Trial: 12 percent of teens on the pill had headaches, 8 percent on placebo');
  assert.equal(a.number, 400); assert.equal(a.read.names.had, 'had headaches'); assert.equal(a.said, '12% and 8%');
  assert.match(a.doubts, /how many people/);
  // With group sizes, chance can be checked: 12% and 8% of 200 each is 24 and 16, chi-squared 1.8
  assert.match(C.answer('12% of teens on the pill had headaches vs 8% on placebo in trial of 400 teens').text, /luck alone/);
  assert.equal(C.answer('12% of teens on the pill had headaches vs 8% on placebo in trial of 4,000 teens').luck, false);
  assert.equal(C.answer('Pill cuts headaches from 12% to 8%').text, 'Of every 10,000 people, 1,200 without it had the outcome and 800 with it did. That\u2019s 400 fewer.');
  assert.equal(C.answer('3 in 100 vaccinated kids got flu, versus 7 in 100 unvaccinated').number, 400);
  const sun = C.answer('Sunscreen cuts melanoma risk in half: 11 of 812 vs 22 of 809');
  assert.equal(sun.number, Math.round((22 / 809 - 11 / 812) * 10000)); assert.equal(sun.clash, '');
  assert.equal(sun.said, '11 of 812 and 22 of 809');
});

test('two outcomes, or an outcome that didn\u2019t happen, are not two groups', () => {
  for (const s of ['40 of 500 had a stroke and 20 of 500 died, compared with placebo', '40 of 500 had a stroke vs 20 of 500 who died', '1 in 3 adults slept badly, while 1 in 10 had insomnia', '18 of 167 had headaches and 31 of 167 had nausea on placebo', '30 of 1,000 never got sick on drug vs 10 of 1,000 on placebo', '30 of 1,000 didn\u2019t get sick on drug vs 10 of 1,000 on placebo', '30 of 1,000 did not die on drug vs 10 of 1,000 on placebo', '30 of 1,000 had no strokes on drug vs 10 of 1,000 on placebo', '30 of 1,000 avoided flu on drug vs 10 of 1,000 on placebo', '2 in 3 teens use TikTok, 1 in 4 on a phone without limits']) assert.equal(C.read(s), null, s);
  for (const s of ['10 of 100 who never smoked got cancer vs 30 of 100 smokers', '5% of patients who did not exercise and 3% who did had a stroke', '40 of 500 had a stroke on the drug vs 20 of 500 had strokes on placebo', '18 of 167 got flu vs 31 of 167 who got the flu on placebo']) assert.ok(C.read(s), s);
  const kids = C.read('Kids without the shot: 31 of 167 got flu, vs 18 of 167 with it'); assert.deepEqual([kids.t, kids.c, kids.clear], [18, 31, true]);
});

// Every way to split the same totals, counted here with whole numbers, for the exact test
function exact(t, nt, c, nc) {
  const choose = (n, k) => { let r = 1n; for (let i = 1n; i <= BigInt(k); i++) r = r * (BigInt(n) - i + 1n) / i; return r; };
  const ways = a => a < 0 || a > nt || t + c - a > nc || t + c - a < 0 ? 0n : choose(nt, a) * choose(nc, t + c - a), mine = ways(t);
  let low = 0n; for (let a = 0; a <= t + c; a++) if (ways(a) <= mine) low += ways(a);
  return Number(low * 1000000n / choose(nt + nc, t + c)) / 1e6;
}
test('a few cases aren\u2019t enough to call anyone helped', () => {
  for (const [t, nt, c, nc] of [[0, 25, 4, 25], [0, 40, 5, 45], [3, 30, 10, 31], [0, 25, 7, 25], [1, 30, 9, 30]]) {
    const a = C.answer(t + ' of ' + nt + ' got flu on the vaccine vs ' + c + ' of ' + nc + ' on placebo, randomized trial'), p = exact(t, nt, c, nc);
    assert.equal(a.luck, p >= 0.05, [t, nt, c, nc, p].join()); assert.equal(a.read.kind, p < 0.05 ? 'helped' : 'neutral');
  }
  assert.ok(Math.abs(exact(0, 25, 4, 25) - 0.11) < 0.005);
});

test('the warnings say what kind of comparison it is', () => {
  const link = C.answer('1 in 5 smokers got sick vs 1 in 10 non-smokers'); assert.match(link.doubts, /link, not (?:a )?cause|link, not proof/);
  assert.doesNotMatch(C.answer('18 of 167 got flu vs 31 of 167 on placebo, randomized trial').doubts, /link/);
  assert.match(C.answer('50 of 1,000 on the drug died vs 30 of 1,000 on placebo').doubts, /^If these are rounded rates, ask how many people were studied\./);
  for (const [s, x, y, word] of [['1 in 5 teens vape, compared with 1 in 10 in 2015', '1,000', '2,000', 'more'], ['Autism rises from 1 in 1,000 to 2 in 1,000', '10', '20', 'more'], ['1 in 10 kids had asthma in 2000, compared with 1 in 8 in 2020', '1,000', '1,250', 'more'], ['1 in 8 kids had asthma, compared with 1 in 10 twenty years ago', '1,000', '1,250', 'more']]) {
    const a = C.answer(s); assert.ok(a, s); assert.match(a.text, new RegExp('^Of every 10,000 people, ' + x + ' .+ before and ' + y + ' after\\. That.s [\\d,]+ ' + word + '\\.'), s + a.text);
    assert.match(a.doubts, /Other things may have changed/);
  }
});

test('what could be luck is said beside the number and in the copied sentence', () => {
  const a = C.answer('223 of 8,803 on drug died vs 262 of 8,801 on placebo');
  assert.equal(a.luck, true); assert.match(a.text, /44 fewer\. A gap this size could be luck alone\.$/); assert.doesNotMatch(a.doubts, /luck/);
  assert.equal(C.answer('18 of 167 got flu vs 31 of 167').luck, false);
});

test('getting better is never harm', () => {
  for (const s of ['20% got better on the drug vs 10% on placebo', 'Cure rate 60% on the drug vs 40% on placebo', '60 of 100 on the drug slept well vs 40 of 100 on placebo']) { const a = C.answer(s); assert.equal(a.read.kind, 'neutral', s); assert.notEqual(O.look(a.read), 'harmed', s); }
});

test('two changes are never called complete', () => {
  const missed = ['Strokes fell 20% with the drug vs 5% with placebo', 'Risk of stroke cut 20% on drug vs 5% on placebo', 'Risk rose 12% in smokers vs 8% in non-smokers', 'Vaccine 95% effective vs 70%', 'Vaccine efficacy 95% vs 70% for the old one', 'Vaccine efficacy fell from 95% to 70%', 'Deaths down 20% vs 5%', 'Strokes 20% lower vs 5% lower on placebo', 'A 20% drop in strokes on the drug vs 5% on placebo', 'Drug trimmed strokes by 20% versus 5% on placebo', 'Stroke risk rose among smokers 12% vs 8%', 'Drug brings a stroke reduction of 20% vs 5% with placebo', 'Heart attacks dropped 30 percent compared with 10 percent on placebo', 'Mortality plunged 20% against 5% in controls'];
  for (const s of missed) { const c = check(s); assert.equal(c.problem, 'two-changes', s); assert.match(c.words, /look like two changes, not two rates\. Ask how many people it happened to in each group\./); assert.equal(C.read(s), null, s); }
  // Two bare percentages might be either, so the page says what has to be true
  for (const s of ['Drug cut strokes more than placebo, 20% vs 5%', 'Strokes: 20% vs 5%', 'Teens spend 20% of the day on phones vs 10%', 'Vaccine prevents 95% of cases vs 70% for old shot', 'Vaccine protects 95% of kids from flu vs 70% for old shot']) { const c = check(s); assert.doesNotMatch(c.words, /^Nothing is missing|no other group/, s); }
  // Rates stay rates
  for (const s of ['Deaths fell to 4% on the drug vs 8% on placebo', 'Heart drug cuts deaths: 4% died vs 8% on placebo', 'Strokes rose in 12% of smokers vs 8% of non-smokers']) assert.ok(C.read(s), s);
});

test('a change in an amount is not a share of people', () => {
  for (const s of ['Ozempic users lost 15% of their weight vs 2% on placebo', '15% weight loss with drug vs 2%', 'Tumors shrank 30%', 'Tumors shrank 30% on drug vs 5% on placebo', 'Pain improved 40%', 'Pain improved 40% vs 20% on placebo', 'Pain eased 40% vs 20% on placebo', 'Cholesterol down 30% vs 2%', 'Patients lost 15% vs 2% on placebo', 'Symptoms 40% better on drug vs 10% on placebo', '40% less pain on drug vs 20% on placebo', 'Patients improved 40% vs 20% on placebo', 'A 40% improvement in sleep vs 10% on placebo', 'Drug cleared 45% of acne vs 20% on placebo']) { const c = check(s); assert.equal(c.problem, 'not-risk', s); assert.equal(C.read(s), null, s); }
  for (const s of ['15% of patients on the drug lost weight vs 2% on placebo', '12% on the drug died vs 15% on placebo', 'Pain eased in 40% of patients vs 20% on placebo', '40% improved on the drug vs 20% on placebo']) assert.ok(C.read(s), s);
});

test('relief, healing and improvement are good, whatever the numbers do', () => {
  for (const s of ['40% on drug had pain relief vs 20% on placebo', 'Trial: 40% had pain relief on the drug vs 20% on placebo', 'Tumors shrank in 40% of patients on the drug vs 20% on placebo', 'Pain eased in 40% of patients vs 20% on placebo', '40% improved on the drug vs 20% on placebo', '40 of 100 on the drug healed vs 20 of 100 on placebo', '20% on the drug had pain relief vs 40% on placebo']) {
    const a = C.answer(s); assert.ok(a, s); assert.equal(a.read.kind, 'neutral', s); assert.doesNotMatch(O.unit(a.read), /harmed|helped/, s); assert.notEqual(O.look(a.read), 'harmed', s);
  }
  assert.equal(C.answer('Migraines halved in 50% of patients on the drug vs 30% on placebo').clash, '');
  const bad = C.answer('Trial of a drug that improves sleep: 12% had strokes on the drug vs 8% on placebo'); assert.equal(bad.read.kind, 'harmed');
});

test('a treatment gives \u201cwithout\u201d and \u201cwith\u201d, time gives \u201cbefore\u201d and \u201cafter\u201d', () => {
  for (const s of ['Drug cut deaths by 33%, from 12% to 8%', 'Depression rises from 1 in 10 to 1 in 5 on acne drug', 'Smoking raises lung cancer risk from 1 in 100 to 15 in 100', 'Vaccine cuts flu from 12% to 8%', 'Aspirin lowers stroke risk from 2% to 1%', 'Death rate cut from 12% to 8% by new drug']) {
    const a = C.answer(s); assert.ok(a, s); assert.match(a.text, / without it .+ with it /, s); assert.doesNotMatch(a.text, /before/, s); assert.doesNotMatch(a.doubts, /over that time/, s); assert.match(a.doubts, /link, not a cause/, s);
  }
  assert.equal(C.answer('Drug cut deaths by 33%, from 12% to 8%').text, 'Of every 10,000 people, 1,200 without it died and 800 with it did. That\u2019s 400 fewer.');
  for (const s of ['Teen vaping rises from 1 in 10 to 1 in 5', 'Deaths fell from 12% to 8%', 'Vaccine era: flu deaths fell from 12% in 2000 to 8% in 2020', 'Autism rises from 1 in 1,000 to 2 in 1,000']) { const a = C.answer(s); assert.ok(a, s); assert.match(a.text, /before and .+ after/, s); }
});

test('a percentage counts people only when the words beside it say so', () => {
  const changes = ['Patients were 20% likelier to die on drug vs 5% on placebo', 'Drug users 20% riskier vs 5% on placebo', 'Smoking 20% deadlier vs 5% for vaping', 'Stroke rate change of 20% on drug vs 5% on placebo', 'Stroke rate difference 20% on drug vs 5% on placebo', 'A 20% change in strokes on drug vs 5% on placebo', 'New pill 20% safer vs 5% for the old one',
    'Strokes eased 20% on drug vs 5% on placebo', 'Drug slices stroke deaths 20% vs 5% on placebo', 'Strokes off 20% on drug vs 5% on placebo', 'Excess stroke risk 20% in smokers vs 5% in vapers', 'Stroke gains of 20% on drug vs 5% on placebo', 'Drug adds 20% to survival vs 5% on placebo'];
  for (const s of changes) { assert.equal(check(s).problem, 'two-changes', s); assert.equal(C.read(s), null, s); }
  const unclear = ['Stroke risk: minus 20% on drug vs minus 5% on placebo', 'Stroke risk +20% in smokers vs +5% in vapers', 'Strokes: 20% vs 5%', 'Deaths 20% vs 5%', '20% of patients on drug died less vs 5%', '20% of patients had strokes less often vs 5% on placebo', 'Strokes nudged 20% on drug vs 5% on placebo', 'Strokes wobbled 20% on drug vs 5% on placebo', 'Patients with 20% blockage had a stroke vs 5% blockage', 'Patients with 20% body fat had a stroke vs 5% on placebo'];
  for (const s of unclear) { assert.equal(C.read(s), null, s); assert.doesNotMatch(check(s).words, /^Nothing is missing|already gives both/, s); }
  assert.match(check('Strokes: 20% vs 5%').words, /^If 20% and 5% are how many people it happened to in each group/);
  for (const s of ['Strokes: 20% on drug vs 5% on placebo', 'Side effects 12% on drug vs 3% on placebo', 'Death rate 12% vs 8%', '12% died vs 8%', '12% of patients died on the drug, more than the 8% on placebo', 'Strokes: drug 20% vs placebo 5%']) assert.ok(C.read(s), s);
});

test('a change in something else isn\u2019t set against the two numbers', () => {
  for (const s of ['12% dropped out on drug vs 8% on placebo, and strokes fell 20%', 'Drug cuts strokes by 20%, but 12% dropped out vs 8% on placebo']) { const a = C.answer(s); assert.ok(a, s); assert.equal(a.clash, '', s); }
  assert.match(C.answer('18 of 167 got flu vs 31 of 167 on placebo, a 50% drop').clash, /50% lower, but its own counts give 42% lower/);
});

test('two counts of sick people and one total: a trial is split in half, and says so', () => {
  for (const [s, t, c, all] of [['COVID vaccine 95% effective: 8 cases vs 162 in trial of 43,448', 8, 162, 43448], ['Statin cuts heart attacks by 37% in trial of 17,802 people; 142 on the drug and 227 on placebo had one', 142, 227, 17802], ['Trial of 9,000 people: 40 deaths on the drug compared with 90 on placebo', 40, 90, 9000], ['Placebo-controlled trial of 3,000 adults found 15 strokes with aspirin and 40 with placebo', 15, 40, 3000], ['Trial of 9,000 people: 90 on placebo died and 40 on the drug did', 40, 90, 9000]]) {
    const a = C.answer(s); assert.ok(a, s);
    assert.equal(a.number, Math.round((c - t) / (all / 2) * 10000), s); assert.equal(a.read.kind, 'helped', s); assert.equal(a.read.claim.direction, 'lower');
    assert.match(a.doubts, /assumes two equal groups/, s); assert.equal(check(s).problem, 'both', s);
  }
  assert.equal(C.answer('COVID vaccine 95% effective: 8 cases vs 162 in trial of 43,448').number, 71);
  assert.equal(C.answer('Statin cuts heart attacks by 37% in trial of 17,802 people; 142 on the drug and 227 on placebo had one').read.names.had, 'had a heart attack');
  for (const s of ['COVID vaccine 95% effective: 8 cases vs 162 in study of 43,448', 'Statin cuts heart attacks by 50% in trial of 17,802 people; 142 on the drug and 227 on placebo had one', 'Pill cuts strokes by 20% in trial of 9,000 people, 4,400 on the pill and 4,600 on placebo', 'Trial of 9,000 people in three groups: 40 deaths on the drug vs 90 on placebo', 'Trial of 9,000 people: 50 mg vs 100 mg cut strokes by 20%', 'Trial of 9,000 people at 40 clinics vs 50 clinics cut strokes', 'Pill cuts strokes by 20% in trial of 9,000 people over 5 years vs 2 years']) assert.equal(C.read(s), null, s);
});

test('\u201cup from\u201d is a change over time, and a treatment after \u201cwith\u201d isn\u2019t', () => {
  for (const [s, x, y] of [['1 in 5 teens now has anxiety, up from 1 in 9', '1,111', '2,000'], ['20% of teens have anxiety, up from 11%', '1,100', '2,000'], ['Autism now affects 1 in 31 kids, up from 1 in 36', '278', '323'], ['Smoking now at 1 in 10 adults, down from 1 in 5', '2,000', '1,000'], ['Teen vaping rate rose to 20% from 11%', '1,100', '2,000']]) {
    const a = C.answer(s); assert.ok(a, s); assert.match(a.text, new RegExp('^Of every 10,000 people, ' + x + ' .+ before and ' + y + ' after'), s); assert.match(a.doubts, /over that time/);
  }
  assert.equal(C.answer('1 in 5 teens now has anxiety, up from 1 in 9').read.names.had, 'had anxiety');
  for (const s of ['Stroke risk jumps from 1% to 2% with this painkiller', 'Stroke risk rises from 1% to 2% with daily ibuprofen', 'Clot risk doubles from 1 in 7,000 to 2 in 7,000 on newer pills', 'Heart drug cut deaths to 8% from 12%']) assert.match(C.answer(s).text, / without it .+ with it /, s);
  for (const s of ['Stroke risk rises from 1% to 2% with age', 'Deaths fell from 12% to 8% with time']) assert.doesNotMatch(C.answer(s).text, / with it /, s);
});

test('round counts are tested as they stand, and the page says what that assumes', () => {
  const a = C.answer('Trial: 30 of 100 on the drug got sick vs 40 of 100 on placebo');
  assert.equal(a.read.kind, 'neutral'); assert.match(a.text, /If that\u2019s 100 people in each group, this gap could be luck alone\.$/); assert.match(a.luckSays, /^If that\u2019s 100 people/);
  assert.equal(C.answer('Trial: 20 of 100 on the drug got sick vs 40 of 100 on placebo').read.kind, 'helped'); // chi-squared 9.5
  assert.doesNotMatch(C.answer('3 in 100 vaccinated kids got flu, versus 7 in 100 unvaccinated').text, /luck/); // "in 100" is a rate
});

test('the share of people who do something, before and after', () => {
  const a = C.answer('Nicotine pouch use rose from 3% to 5.4%, an 80% rise'); assert.ok(a);
  assert.match(a.text, /^Of every 10,000 people, 300 .+ before and 540 .*after\. That\u2019s 240 more\./); assert.equal(a.clash, '');
  assert.ok(C.answer('Teen vaping fell from 20% to 8%')); assert.equal(C.read('Sugar prices rose from 3% to 5.4%'), null);
});
test('only people are counted as people: not spending, news, beds or water', () => {
  for (const s of ['Obesity spending rose from 3% to 5.4%', 'Spending on obesity rose from 3% to 5.4%', 'News coverage of obesity rose from 3% to 5%', 'Media coverage of strokes rose from 3% to 5%', 'Bed use rose from 80% to 95%', 'Hospital bed use rose from 80% to 95%', 'Hospital bed occupancy rate rose from 80% to 95%', 'Alcohol use in beer rose from 3% to 5.4%', 'Drinking water fluoride use rose from 3% to 5.4%', 'Water use rose from 3% to 5%', 'Energy use in hospitals fell from 50% to 30%', 'Antibiotic use in cows fell from 50% to 30%', 'Smoking in movies fell from 50% to 30%', 'Concern about vaping rose from 20% to 30%', 'Diabetes costs up to 5% from 3%', 'Coverage of vaping is at 5%, up from 3%']) assert.equal(C.read(s), null, s);
  for (const [s, before, after] of [['Teen vaping fell from 20% to 8%', '2,000 vaped', '800'], ['Smoking fell from 42% to 11% since 1965', '4,200 smoked', '1,100'], ['Smoking among teens fell from 28% to 5% since 1991', '2,800 smoked', '500'], ['Teen drinking fell from 50% to 30%', '5,000 drank', '3,000'], ['Insulin use rose from 3% to 5.4%', '300 used it', '540'], ['Use of e-cigarettes rose from 3% to 5%', '300 used them', '500'], ['Measles vaccine coverage is down to 92% from 95%', '9,500 were covered', '9,200'], ['Insurance coverage rose from 80% to 92%', '8,000 were covered', '9,200'], ['Obesity in children rose from 5% to 20%', '500 had obesity', '2,000'], ['Vaping use rose from 3% to 5.4%', '300 vaped', '540'], ['Vaping use fell from 5.4% to 3%', '540 vaped', '300'], ['Teen vaping use rose from 3% to 5.4%', '300 vaped', '540'], ['Smoking in Britain fell from 42% to 11%', '4,200 smoked', '1,100'], ['Severe obesity rose from 5% to 9%', '500 had severe obesity', '900'], ['Binge drinking fell from 20% to 10%', '2,000 did this', '1,000'], ['Quitting smoking rose from 3% to 5%', '300 did this', '500'], ['Daily cannabis use rose from 3% to 5%', '300 did this', '500'], ['Use of cannabis rose from 3% to 5%', '300 used it', '500'], ['Smoking now at 1 in 10 adults, down from 1 in 5', '2,000 smoked', '1,000'], ['Teen vaping rate rose to 20% from 11%', '1,100 vaped', '2,000']]) {
    const a = C.answer(s); assert.ok(a, s); assert.ok(a.text.startsWith('Of every 10,000 people, ' + before + ' before and ' + after + ' after.'), s + ': ' + a.text);
  }
});
test('\u201c3 in 100 to 1 in 100\u201d is before and after, without a \u201cfrom\u201d', () => {
  const a = C.answer('Nut allergies 3 in 100 kids to 1 in 100'); assert.ok(a); assert.match(a.text, /^Of every 10,000 people, 300 had a nut allergy before and 100 after\. That\u2019s 200 fewer\./);
  for (const s of ['1 in 5 to 1 in 3 teens vape', 'Between 1 in 100 to 3 in 100 people get it']) assert.equal(C.read(s), null, s);
});
