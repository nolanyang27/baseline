'use strict';
// Headlines that a careful stranger tried and Baseline got wrong
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
for (const f of ['parse', 'count', 'recover', 'odds', 'agree', 'printed', 'words', 'own-read', 'counts', 'real']) require(path.join(__dirname, '../js', f + '.js'));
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
  assert.equal(check('Pill cut strokes by 25%, from 12 in 1,000 to 9 in 1,000').problem, 'both'); // shown as an answer, tests/counts.test.js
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
  const c = check('Trial: Mediterranean diet cut heart attacks by 30%: 288 events among 7,447 people, 95% CI 0.54 to 0.92'), got = O.interval(O.carried(c.r), c);
  assert.equal(c.r.events, 288);
  assert.match(O.eventsNote(c.r, c, got), /^The headline counts 288 events, but these group sizes and this interval would give about \d+ to \d+\. The study may have more than two groups\./);
  const fits = check('Trial: 25% lower risk of stroke (95% CI 0.64 to 0.89) in 9,361 people, 562 strokes');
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

// A third round of headlines, from another careful stranger
test('a number counts as people only beside a word for people', () => {
  for (const s of ['Cutting 2,300 mg of sodium lowers heart attack risk by 20%', 'Cutting 2,300 mg sodium in adults lowers heart attack risk by 20%', 'Walking 7,000 steps a day cuts risk of dementia by 38%', 'Walking 7,000 to 10,000 steps cuts dementia by 38%', 'Walking 7,000 vs 3,000 steps cuts dementia by 38%', 'People who walked 7,000 a day cut dementia by 38%', 'Cutting 1,500 calories lowers stroke risk by 20%',
    'Running 1,200 minutes a month cuts deaths by 20%', 'A $4,000 drug cuts deaths by 20%', 'Drug cuts deaths by 20% and costs 2,500 dollars', 'Drug cuts deaths by 20% for \u00a31,200', 'After 10,000 hours of sun, skin cancer risk rises 20%', 'Drinking 1,000 cups a year cuts stroke risk by 20%', '10,000 IU of vitamin D cuts flu by 20%', 'In 2,015 years, strokes fell 20%', 'Living 1,500 meters up cuts strokes by 20%', 'Earning $75k cuts stroke risk by 20%', 'Cutting strokes by 20% saves $2 million', 'Diet cuts strokes by 20% with calories of 1,738', 'Cutting strokes by 20% needs steps 7,738']) {
    const c = check(s);
    assert.deepEqual([c.problem, c.r.people, c.r.nt], ['no-people', null, null], s);
  }
  for (const s of ['Walking 7,000 steps cuts dementia by 38% in 5,000 adults', 'Pill cuts risk by 50%, 5,000', 'Trial of 5,000 finds pill cuts strokes by 20%', 'Pill cuts strokes by 20% after 5,000 were randomized', 'Pill cuts strokes by 20% (n=5,000)', 'Pill cuts strokes by 20% in 5,000', 'Pill cuts strokes by 20% in 5,000 Swedes', 'Diet cuts strokes by 20% in 5,000 healthy older adults', 'A $4,000 drug cuts deaths by 20% in 5,000 people']) {
    const c = check(s);
    assert.deepEqual([c.problem, c.r.people], [undefined, 5000], s);
  }
});
test('"1.5 in 1,000 extra risk" is the difference already', () => {
  for (const s of ['1.5 in 1,000 extra risk of breast cancer', 'Pill carries an extra risk of 1.5 in 1,000', 'Pill means an extra 1.5 cases per 1,000 women', 'Pill raises breast cancer risk by 20%, or 1.5 more in every 1,000 women', '1.5 per 1,000 more women got breast cancer']) {
    const c = check(s);
    assert.equal(c.problem, 'difference', s);
    assert.match(c.words, /^This headline already gives the difference: 1\.5 more in every 1,000\./, s);
  }
  assert.match(check('Jab means 2 in 1,000 fewer deaths').words, /2 fewer in every 1,000/);
  assert.notEqual(check('Pill cuts strokes by 20%, which hit 1 in 100 people').problem, 'difference');
});
test('a multiple means the same in a word as in a number', () => {
  const fits = s => { const c = check(s).claim; return [c.lo, c.hi].map(v => Math.round(v / c.scale * 100)); };
  for (const list of [['triples', 'trebles'], ['quadruples']]) for (const w of list) {
    const n = w === 'quadruples' ? ['four', '4'] : ['three', '3'];
    const want = fits('Smoking makes cancer ' + n[0] + ' times as likely in 2,000 people');
    assert.deepEqual(fits('Smoking ' + w + ' cancer risk in 2,000 people'), want, w);
    assert.deepEqual(fits('Smoking brings ' + n[1] + ' times the risk of cancer in 2,000 people'), want, w);
  }
  const twice = fits('Smoking doubles cancer risk in 2,000 people');
  for (const s of ['Smoking brings twice the risk of cancer in 2,000 people', 'Smoking brings two times the risk of cancer in 2,000 people', 'Smoking brings 2 times the risk of cancer in 2,000 people', 'Smoking brings a twofold risk of cancer in 2,000 people']) assert.deepEqual(fits(s), twice, s);
});
test('two outcomes with two percentages: pick one, and only its words go on', () => {
  const pick = (s, i) => { const r = B.parse(s), f = r.figures[i]; return [f.change, f.direction, O.about(r, f), O.label(f)]; };
  const walk = 'Walking 7,000 steps a day cuts risk of dementia by 38% and early death by 47%';
  assert.equal(check(walk).problem, 'two-figures');
  assert.deepEqual(pick(walk, 0), ['38', 'lower', 'Walking 7,000 steps a day cuts risk of dementia by 38%', '38% lower, dementia']);
  assert.deepEqual(pick(walk, 1), ['47', 'lower', 'early death by 47%', '47% lower, early death']);
  const after = 'Coffee linked to 20% lower risk of stroke and 30% higher risk of heart failure';
  assert.deepEqual(pick(after, 0).slice(2), ['Coffee linked to 20% lower risk of stroke', '20% lower, stroke']);
  assert.deepEqual(pick(after, 1).slice(2), ['30% higher risk of heart failure', '30% higher, heart failure']);
  assert.deepEqual(B.parse('Nuts cut heart deaths by 29% and all deaths by 20% in 119,000 health workers').figures.map(O.label), ['29% lower, heart deaths', '20% lower, all deaths']);
  const r = B.parse(walk + ' in 5,000 adults'), c = O.check(r, Object.assign(O.fields(r), { change: '47', direction: 'lower' }));
  assert.equal(c.names.had, 'died early');
  assert.equal(O.about(B.parse('Pill cuts strokes by 30%'), { change: '30', direction: 'lower' }), 'Pill cuts strokes by 30%');
});

test('double, twice, triple and half count only when they describe the risk', () => {
  for (const s of ['Double-blind trial finds lower stroke risk', 'Double blind trial finds lower stroke risk', 'Triple therapy lowers stroke risk', 'Triple vaccine lowers flu risk', 'Twice-daily pill lowers stroke risk', 'Twice a week exercise lowers stroke risk', 'Eating fish two times a week lowers risk of stroke', 'Eating fish 3 times a week lowers risk of stroke', 'Double mastectomy lowers breast cancer risk',
    'Half a cup of nuts lowers stroke risk', 'Half of adults could lower stroke risk', 'Double dose raises stroke risk', 'Doubling your steps lowers stroke risk', 'Doubling fiber intake cuts cancer risk', 'Half-hour walk lowers stroke risk', 'Two-thirds of adults could lower stroke risk', 'A third of people with lower stroke risk ate nuts', 'Third dose lowers flu risk', 'A third dose lowers flu risk', 'A quarter cup of nuts lowers stroke risk',
    'Halving salt lowers stroke risk', 'Tripled dose lowers stroke risk', 'Drug given twice lowers stroke risk', 'Patients on double therapy had higher stroke risk', 'People who walked twice as far had lower stroke risk', 'Drug is twice as good at lowering stroke risk']) {
    const c = check(s);
    assert.equal(c.r.change, null, s + ' ' + c.r.change);
    assert.ok(['no-change', 'direction'].includes(c.problem), s + ' ' + c.problem);
  }
  for (const [s, change, direction] of [['Pill doubles risk of stroke', '100', 'higher'], ['Pill doubles the risk of stroke', '100', 'higher'], ['Stroke risk doubled in pill users', '100', 'higher'], ['Smokers have double the risk of stroke', '100', 'higher'], ['Smokers face twice the risk of stroke', '100', 'higher'], ['Smokers are twice as likely to have a stroke', '100', 'higher'], ['Stroke risk is two times higher in smokers', '100', 'higher'],
    ['Smokers are 3 times more likely to have a stroke', '200', 'higher'], ['Smoking triples stroke risk', '200', 'higher'], ['Triple the risk of stroke in smokers', '200', 'higher'], ['Pill halves stroke risk', '50', 'lower'], ['Pill cuts stroke risk in half', '50', 'lower'], ['Pill cuts strokes by half', '50', 'lower'], ['Half the risk of stroke in walkers', '50', 'lower'], ['Walkers are half as likely to have a stroke', '50', 'lower'],
    ['Pill cuts stroke risk by a third', '33', 'lower'], ['Pill cuts strokes by two-thirds', '67', 'lower'], ['A third fewer strokes with pill', '33', 'lower'], ['Stroke risk fell by a quarter', '25', 'lower'], ['Double-blind trial finds pill halves stroke risk', '50', 'lower'], ['Double-blind trial finds 20% lower stroke risk', '20', 'lower'], ['Twice-daily pill doubles stroke risk', '100', 'higher'], ['Breast cancer risk is doubled by pill', '100', 'higher'], ['Strokes doubled in pill users', '100', 'higher'], ['Smoking leads to a threefold risk of stroke', '200', 'higher'], ['Pill more than doubles risk of stroke', '100', 'higher']]) {
    const r = B.parse(s);
    assert.deepEqual([r.change, r.direction], [change, direction], s);
  }
});
test('one of two different percentages is never dropped', () => {
  const list = s => { const c = check(s); return [c.problem, (c.r.figures || []).map(O.label)]; };
  assert.deepEqual(list('Stroke risk down 20%, dementia risk down 30%'), ['two-figures', ['20% lower, stroke', '30% lower, dementia']]);
  assert.deepEqual(list('Pill cuts heart attacks by 30% in men and 20% in women'), ['two-figures', ['30% lower, heart attacks in men', '20% lower, heart attacks in women']]);
  assert.deepEqual(list('Long sleepers had 30% higher risk of dementia, stroke risk 20% higher in short sleepers'), ['two-figures', ['30% higher, dementia', '20% higher, stroke']]);
  assert.equal(check('Fish cuts strokes by 20% in women and 30% in men').problem, 'two-figures');
  assert.equal(check('Stroke risk dropped 20 percent and dementia 30 percent').problem, 'two-figures');
  // a percentage that isn't about the change is not a second change
  for (const s of ['Pill cuts strokes by 30%, 45% of patients were women', 'Pill cuts strokes by 30% in a trial where 90% finished']) assert.equal(check(s).r.change, '30', s);
  assert.equal(check('Pill cuts strokes by 20% after 7,000').r.people, null);
});
test('one percentage given to two outcomes asks which', () => {
  const list = s => { const c = check(s); return [c.problem, (c.r.figures || []).map(O.label)]; };
  assert.deepEqual(list('Pill cuts heart attacks by 30% and raises bleeding by 30%'), ['two-figures', ['30% lower, heart attacks', '30% higher, bleeding']]);
  assert.deepEqual(list('Pill cuts stroke risk by 30% and dementia risk by 30%'), ['two-figures', ['30% lower, stroke', '30% lower, dementia']]);
  const r = B.parse('Pill cuts stroke risk by 30% and dementia risk by 30%');
  r.picked = r.figures[1];
  assert.equal(O.happened(O.about(r, { change: '30', direction: 'lower' })), 'got dementia');
  r.picked = null; // a link says 30% lower but not which one
  assert.equal(O.happened(O.about(r, { change: '30', direction: 'lower' })), null);
  assert.equal(B.words.problem(r), 'This gives 30% twice. Pick one to check. Either way, ask how many of every 10,000 people it happens to without this.');
  // said twice about the same thing is one change
  for (const s of ['Pill cuts strokes by 30%. Stroke risk fell 30% in the trial', 'Stroke risk 30% lower: pill cuts strokes by 30%']) assert.equal(check(s).r.change, '30', s);
});
test('a multiple and a percentage that disagree ask which', () => {
  for (const s of ['Pill doubles stroke risk but cuts cancer risk by 30%', 'Pill cuts cancer risk by 30% but doubles stroke risk', 'Pill halves stroke risk and doubles bleeding risk']) assert.ok(['two-figures', 'direction'].includes(check(s).problem), s);
  for (const [s, c] of [['Pill halves stroke risk, with a 52% lower risk in a trial', '52'], ['Pill cuts strokes by a third (35% lower risk)', '35']]) assert.equal(check(s).r.change, c, s);
});
test('a third of the risk is two-thirds lower', () => {
  for (const [s, c] of [['Walkers are a third as likely to have a stroke', '67'], ['Walkers have a quarter of the risk of stroke', '75'], ['Walkers have half the risk of stroke', '50'], ['Walkers are two-thirds as likely to have a stroke', '33']]) {
    const r = B.parse(s); assert.deepEqual([r.change, r.direction], [c, 'lower'], s);
  }
  assert.equal(B.parse('Pill cuts stroke risk by a quarter').change, '25');
  assert.equal(B.parse('Pill cuts a quarter of the risk of stroke').change, '25');
});
test('twofold after the risk counts, and half of the patients does not', () => {
  for (const [s, c] of [['Loneliness raises risk of death twofold', '100'], ['Stroke risk threefold in smokers', '200'], ['Triple negative breast cancer risk cut by 20%', '20'], ['Pill halves stroke risk in half the time', '50']]) assert.equal(B.parse(s).change, c, s);
  for (const s of ['Statins cut risk of heart attacks in half the patients', 'Pill cuts stroke risk in half of patients', 'Pill cuts stroke risk in a third of adults', 'Pill cuts strokes in two-thirds of women']) assert.equal(B.parse(s).change, null, s);
});
test('twice as much of something else is not the change, and a year can tell two changes apart', () => {
  assert.equal(B.parse('Eating twice as much fish cuts stroke risk 20%').change, '20');
  assert.equal(check('Twice as many steps lowers stroke risk').problem, 'no-change');
  assert.equal(B.parse('Twice as many strokes in pill users').change, '100');
  assert.deepEqual(B.parse('Risk of stroke rose 20% in 2019 and 30% in 2020').figures.map(O.label), ['20% higher, stroke in 2019', '30% higher, stroke in 2020']);
  assert.equal(B.parse('Pills double risk of dementia').change, '100');
});
test('no longer doubled, 2x, and a direction shared by two percentages', () => {
  for (const s of ['Stroke risk no longer doubled in smokers', 'Pill does not double stroke risk', 'Coffee doesn\u2019t double stroke risk', 'Stroke risk not doubled in pill users', 'Smokers no longer have twice the risk of stroke', 'Pill never doubled stroke risk', 'Pill did not halve stroke risk', 'Smokers are not three times as likely to have a stroke']) {
    const c = check(s); assert.equal(c.r.change, null, s + ' ' + c.r.change); assert.ok(c.problem, s);
  }
  for (const [s, c] of [['2x the risk of stroke for smokers', '100'], ['Smokers have 3x higher risk of stroke', '200'], ['Smokers are 2.5x as likely to have a stroke', '150'], ['Pill doubles stroke risk, not cancer risk', '100'], ['Pill not only doubles stroke risk but worries doctors', '100']]) assert.equal(B.parse(s).change, c, s);
  assert.equal(B.parse('2x daily pill lowers stroke risk').change, null);
  assert.deepEqual(B.parse('Risk of stroke 20%, heart attack 30% lower').figures.map(O.label), ['20% lower, stroke', '30% lower, heart attack']);
  assert.deepEqual(B.parse('Risk of stroke 20% and heart attack 30% higher in smokers').figures.map(O.label), ['20% higher, stroke', '30% higher, heart attack']);
});
test('a change the headline says did not happen is not checked', () => {
  for (const s of ['Drug does not cut stroke risk by 20%', 'Drug didn\u2019t cut stroke risk by 20%, 10,000 people', 'Drug failed to cut strokes by 20%', 'Coffee doesn\u2019t raise stroke risk by 20%', 'Pill did not cut deaths by 30% as hoped in 9,000 people', 'Drug did not actually lower risk of stroke by more than 20%', 'Aspirin no longer cuts strokes by 20%', 'Drug fails to halve stroke risk', 'Drug failed to cut stroke risk by half', 'Drug did not cut stroke risk in half']) {
    const c = check(s);
    assert.ok(['denied', 'no-change'].includes(c.problem), s + ' ' + c.problem);
    assert.equal(c.r.change, null, s);
  }
  assert.match(check('Drug does not cut stroke risk by 20%').words, /didn.t happen/);
  const r = B.parse('Drug does not cut stroke risk by 20%'); // the visitor can still type one
  assert.equal(O.check(r, { ...O.fields(r), change: '5', direction: 'lower' }).problem, 'no-people');
  for (const [s, c, sure] of [['Drug did not cut strokes but lowered heart attacks by 30%', '30', 'yes'], ['Pill did not cut strokes and lowered deaths by 30%', '30', 'yes'], ['Not smoking cuts stroke risk by 20%', '20', 'yes'], ['Pill not only cut strokes by 20% but saved money', '20', 'yes'],
    ['Drug failed to cut deaths: 3% lower risk', '3', 'no'], ['Drug did not significantly cut strokes, 12% lower', '12', 'no'], ['People who did not exercise cut their risk by 20%', '20', 'yes']]) {
    const r = B.parse(s); assert.deepEqual([r.change, r.significance], [c, sure], s);
  }
});

// The fourth test judge
const wholeAnswer = s => { const c = check(s), k = O.carried(c.r); return { c, k, got: O.interval(k, c) }; };
const COLON = 'Colonoscopy cuts colon cancer risk by 18%, trial of 84,585 people finds (95% CI 0.70 to 0.93)';
test('one total split in half says so, and how far the answer moves if it isn\u2019t', () => {
  const { c, k, got } = wholeAnswer(COLON);
  assert.deepEqual(O.ends(got.helped), [15, 21]);
  // Recounted here with each group twice the other
  const ends = [28195, 56390].map(nc => O.interval(k, { ...c, claim: { ...c.claim, nc, nt: 84585 - nc } }).helped);
  assert.deepEqual(O.ends([Math.min(...ends.map(e => e[0])), Math.max(...ends.map(e => e[1]))]), [17, 24]);
  assert.equal(O.split(c, k), 'This assumes two equal groups. If one group was twice the other, it could be 17 to 24.');
  for (const s of ['Drug cuts odds of stroke by 20% in trial of 10,000 people (95% CI 0.68 to 0.94)']) assert.match(O.split(wholeAnswer(s).c, wholeAnswer(s).k), /could be [\d,]+ to [\d,]+\.$/);
  // Two sizes in the story, or typed by the visitor, are no guess
  const r = B.parse(COLON), typed = O.check(r, { ...O.fields(r), nt: '28,220', nc: '56,365' });
  assert.equal(O.split(typed, k), '');
  const two = wholeAnswer('Pill cuts stroke risk by 18%, 28,220 people on the pill and 56,365 on placebo (95% CI 0.70 to 0.93)');
  assert.equal(O.split(two.c, two.k), '');
  // An interval only just clear of no change, in groups this size, can still be answered or is said to differ
  assert.equal(O.split({ ...c, claim: { ...c.claim, equalAssumed: false } }, k), '');
});
test('deaths that have fallen, risen or dropped are read', () => {
  for (const [s, c, d] of [['Breast cancer deaths have fallen 44% since 1989', '44', 'lower'], ['Dementia deaths have risen 20% since 2010', '20', 'higher'], ['Stroke deaths have dropped 30% in a decade', '30', 'lower'], ['Heart attack deaths are down 25% since 2000', '25', 'lower'], ['Asthma deaths are up 15% in ten years', '15', 'higher'], ['Measles cases had fallen by 80%', '80', 'lower'], ['Colon cancer rates have gone down 30%', '30', 'lower'], ['Stroke rates have gone up by 12%', '12', 'higher'], ['Stroke deaths have been falling, down 12%', '12', 'lower'], ['Smoking rates have sunk 20%', '20', 'lower']]) {
    const r = B.parse(s); assert.deepEqual([r.change, r.direction], [c, d], s);
  }
  assert.equal(check('Breast cancer deaths have fallen to 44%').r.change, null);
});
test('more people doing something good is never called a higher risk', () => {
  for (const s of ['Vapes help 50% more smokers quit than patches', 'New drug raises cancer survival by 20%', 'Smokers using vapes 50% more likely to quit', 'Therapy raises chance of recovery from depression by 30%', 'Walkers 20% more likely to stay healthy in old age', 'Coffee doubles your chance of living longer']) {
    const c = check(s), r = c.r;
    assert.equal(O.good(r.text), true, s);
    assert.ok(!/risk/.test(O.how(O.fields(r), r)), O.how(O.fields(r), r));
    assert.match(O.how(O.fields(r), r), /% higher chance|100% higher chance/, s);
    assert.equal(c.problem, 'good', s);
    assert.ok(c.words && !/risk/.test(c.words), c.words);
    const sized = O.check(r, { ...O.fields(r), nt: '5,000', nc: '5,000' });
    assert.equal(sized.problem, undefined, s); assert.equal(sized.kind, 'neutral', s);
  }
  assert.match(check('New drug improves cancer survival by 20%').words, /^It isn.t clear if this went up or down/);
  for (const s of ['Cancer survivors have 30% higher risk of stroke', 'Quitting smoking cuts heart attacks by 30%', 'Heart attack survivors 30% more likely to have a stroke', 'Women who quit smoking had 20% more strokes', 'Successful trial: pill cuts strokes by 30%', 'Pill cuts strokes by 30%']) {
    assert.equal(O.good(B.parse(s).text), false, s);
    assert.equal(check(s).problem, 'no-people', s);
  }
});
test('the key never says more on top', () => {
  const c = O.check(B.parse('Coffee raises stroke risk by 20%, 10,000 people'), O.fields(B.parse('Coffee raises stroke risk by 20%, 10,000 people')));
  const row = (read, part) => O.key(read, { changed: 12, maybe: 6, still: 80, kind: 'x' }).find(r => r.part === part).text;
  assert.equal(row(c, 'maybe'), 'Up to 6 more');
  const d = O.check(B.parse('Coffee cuts stroke risk by 20%, 10,000 people'), O.fields(B.parse('Coffee cuts stroke risk by 20%, 10,000 people')));
  assert.deepEqual([row(d, 'changed'), row(d, 'maybe')], ['12 fewer', 'Up to 18 in all']);
});
test('the number in "type 2 diabetes" or "stage 3" is never people', () => {
  for (const s of ['Diet cuts type 2 diabetes risk in women 20%', 'Coffee cuts risk of type 2 diabetes in adults by 30%', 'Covid raises risk of type 1 diabetes in children by 60%', 'Stage 3 cancer patients 20% more likely to die', 'Stage 4 patients 20% less likely to die on new drug', 'Phase 3 trial in adults finds 20% lower stroke risk', 'Type-2 diabetes patients 20% more likely to have a stroke', 'Diabetes type 2 patients have 20% higher stroke risk', 'Grade 3 tumor patients 20% more likely to die', 'HPV 16 women 40% more likely to get cancer', 'Covid-19 patients 20% more likely to have a stroke', 'Covid 19 patients 20% more likely to have a stroke', 'Omega-3 users have 20% lower stroke risk', 'Omega 3 adults have 20% lower stroke risk', 'Level 1 trauma patients 20% less likely to die', 'Types 1 and 2 diabetes patients 20% more likely to have a stroke', 'Stage II patients 20% less likely to die', 'Vitamin B12 users have 20% lower stroke risk']) {
    const c = check(s); assert.equal(c.r.people, null, s + ' ' + c.r.people); assert.equal(c.problem, 'no-people', s + ' ' + c.problem);
  }
  for (const [s, n] of [['Diet cuts type 2 diabetes in 5,000 women 20%', 5000], ['Phase 3 trial in 900 adults finds 20% lower stroke risk', 900], ['Type 2 diabetes drug cuts strokes by 20% in 9,340 patients', 9340]]) assert.equal(B.parse(s).people, n, s);
});

// The fifth test judge
test('a good result is never harm, and never red', () => {
  for (const s of ['Mounjaro beats Wegovy: 47% more weight loss in randomized trial of 751 adults', 'New gel clears 45% more acne than placebo in randomized trial of 1,500 teens']) assert.equal(check(s).problem, 'not-risk', s);
  for (const s of ['Therapy helps 30% more teens in randomized trial of 1,500 teens', 'Cream works for 45% more people in randomized trial of 1,500 adults', 'New pill 45% more effective in randomized trial of 1,500 adults', 'App makes teens 30% more likely to exercise in randomized trial of 1,500', 'Coaching gets 20% more people walking, randomized trial of 2,000 adults', 'Vapes help 50% more smokers quit, randomized trial of 900 adults']) {
    const c = check(s); if (c.problem) { assert.ok(!/harm/.test(c.words), s); continue; }
    assert.equal(c.kind, 'neutral', s); assert.notEqual(O.look(c), 'harmed', s);
  }
  for (const s of ['Pill raises risk of stroke by 30% in randomized trial of 9,000 people', 'Hormone pills raise breast cancer 26%, randomized trial of 16,608 women', 'Drug causes 30% more side effects in randomized trial of 9,000 people', 'Pill makes people 40% more likely to faint in randomized trial of 9,000', 'Jab leads to 40% more headaches in randomized trial of 9,000 people']) {
    const c = check(s); assert.equal(c.kind, 'harmed', s); assert.equal(O.look(c), 'harmed', s);
  }
});
test('amounts of something are turned down', () => {
  for (const s of ['Drug cuts BMI by 16%', 'Drug cuts BMI by 16% in trial of 1,961 adults', 'Weight loss 15% greater with new drug', '15% more weight loss with new drug', 'Creatine raises strength by 8%', 'Creatine boosts muscle strength 8% in 300 adults', 'Teens who quit social media had 24% less depression in a week', 'App users felt 20% less anxious', 'Walking cuts anxiety by 16%', 'Yoga lowers stress by 20%', 'Gel clears 45% more acne', 'Running raises fitness 12%', 'Diet led to 20% more fat loss']) assert.equal(check(s).problem, 'not-risk', s + ' ' + check(s).problem);
  for (const s of ['Walking cuts depression risk by 26%', 'Exercise cuts risk of depression by 26%', 'Weight loss drug cuts heart attacks by 20%', 'Weight loss cuts diabetes risk by 20%', 'People with high BMI have 30% higher risk of stroke', 'Strength training cuts risk of falls by 30%', 'Women 20% less likely to get depression', 'Acne drug raises risk of depression 20%']) assert.equal(check(s).problem, 'no-people', s + ' ' + check(s).problem);
});
test('an interval that includes no change says so, with or without group sizes', () => {
  for (const s of ['Aspirin and heart attack: odds ratio 0.99 (95% CI 0.89 to 1.10), trial of 20,000 people', 'Aspirin: 1% lower risk of heart attack (95% CI 0.89 to 1.10), trial of 20,000 people', 'Aspirin: risk ratio 0.99 (0.89-1.10), trial of 20,000 people']) {
    const c = check(s), r = B.parse(s); assert.equal(c.problem, undefined, s + ' ' + c.problem); assert.equal(O.interval(O.carried(r), c).none, true, s);
  }
  for (const s of ['Aspirin and heart attack: odds ratio 0.99 (0.89 to 1.10)', 'Aspirin and heart attack: odds ratio 0.99 (0.89 to 1.10), 20,000 people', 'Aspirin: 1% lower risk of heart attack (95% CI 0.89 to 1.10)']) { const c = check(s); assert.equal(c.problem, 'no-difference', s + ' ' + c.problem); assert.match(c.words, /No clear difference/); }
  // without a 95% label, one that leaves no change out isn't taken as a 95% interval
  assert.equal(O.carried(B.parse('Aspirin: risk ratio 0.80 (0.70 to 0.92), trial of 20,000 people')), '');
});
test('a range of multiples asks, and "1.7x less likely" is read', () => {
  for (const s of ['Vaping tied to 2-8x higher risk of stroke', 'Vaping tied to 2 to 8 times higher risk of stroke', 'Vaping tied to a two- to eight-fold risk of stroke', 'Vaping: between 2 and 8 times the risk of stroke']) {
    const c = check(s); assert.equal(c.problem, 'two-figures', s); assert.deepEqual(c.r.figures.map(O.label), ['2 times the risk, stroke', '8 times the risk, stroke'], s);
    assert.match(c.words, /^This gives a range, 2 to 8 times\./);
    assert.deepEqual(c.r.figures.map(f => f.change), ['100', '700']);
  }
  for (const [s, c, d] of [['Vaccinated people 1.7x less likely to get Covid', '41', 'lower'], ['Walkers 3 times less likely to have a stroke', '67', 'lower'], ['Walkers two times less likely to have a stroke', '50', 'lower'], ['Smokers 5.6 times more likely to get lung cancer', '460', 'higher'], ['Smokers 1.9x more likely to get dementia', '90', 'higher'], ['Walkers have 4 times fewer strokes', '75', 'lower']]) { const r = B.parse(s); assert.deepEqual([r.change, r.direction], [c, d], s); }
  const r = B.parse('Vaccinated people 1.7x less likely to get Covid'); // 1.65 to 1.75 times is 39.4% to 42.9%
  assert.ok(r.within >= 1.9 && r.within <= 2.2, String(r.within));
});
test('the range says it counts only results that pass the usual test for chance', () => {
  const c = check('Wegovy cuts heart attacks by 20% in trial of 17,604 people'), all = B.count(c.claim), any = B.count({ ...c.claim, significance: 'any' });
  assert.equal(O.luck(c, all), 'This counts only results that pass the usual test for chance. If this one didn\u2019t, it could be as low as ' + O.ends([any.least.helped, any.least.helped]).map(v => v < 1 ? 'under 1' : v)[0] + '.');
  assert.ok(any.least.helped < 44);
  assert.equal(O.luck(check('Pill did not significantly cut strokes, 12% lower, in 5,000 people'), all), '');
  assert.equal(O.luck(check('Pill significantly cut strokes, 20% lower, in 15,000 people'), all), 'This counts only results that pass the usual test for chance, as the headline says it did.');
});
test('a headline\u2019s interval goes along to the study page', () => {
  assert.deepEqual(O.printedRows('Stroke hazard ratio 0.80 (95% CI 0.70 to 0.92) and death hazard ratio 0.90, 95% CI, 0.81\u20130.99, in 4,678 and 4,683 people'), [{ ratio: '0.80', low: '0.70', high: '0.92' }, { ratio: '0.90', low: '0.81', high: '0.99' }]);
  assert.deepEqual(O.printedRows('20% lower risk of stroke (95% CI 0.70 to 0.92; 90% CI 0.72 to 0.90)'), [{ ratio: '0.8', low: '0.70', high: '0.92' }]);
  assert.deepEqual(O.printedRows('Pill cuts strokes by 20%'), []);
});
test('"by 1 in 10,000" is the real difference, not a percentage', () => {
  for (const [s, d] of [['Energy drinks raise heart attack risk by 1 in 10,000', '1 more in every 10,000'], ['Pill raises clot risk by 3 in 10,000 women', '3 more in every 10,000'], ['Pill raises clot risk by about 1 in 1,000', '1 more in every 1,000'], ['Statin cuts heart attack risk by 1 in 50', '1 fewer in every 50'], ['Statin lowers risk by 12 per 1,000', '12 fewer in every 1,000']]) {
    const c = check(s); assert.equal(c.problem, 'difference', s); assert.match(c.words, new RegExp('gives the difference: ' + d + '\\.'), s);
  }
  for (const s of ['Pill cuts strokes by one in five', 'Pill prevents 1 in 5 strokes', 'One in five fewer heart attacks with pill', 'Pill cuts strokes by 1 in 5']) assert.equal(B.parse(s).change, '20', s);
  assert.equal(B.parse('Pill prevents 1 in 10,000 strokes').change, null);
  assert.equal(B.parse('Pill cuts strokes by 30% in 10,000 people').change, '30');
});
test('faster and slower are times, not risks', () => {
  for (const s of ['Melatonin helps teens fall asleep 20% faster', 'Patients recover 30% faster on new drug', 'Cream heals wounds 30 percent faster', 'Runners 20% slower after bad sleep', 'Kids with tutors read 15% quicker', 'Patients left the hospital 20% sooner']) assert.equal(check(s).problem, 'not-risk', s + ' ' + check(s).problem);
});
test('a multiplier after the risk is read', () => {
  for (const [s, c] of [['Ibuprofen ups risk of stomach bleeding 2.4x', '140'], ['Heavy phone use raises brain tumor risk 5.6 times', '460'], ['Smoking raises stroke risk by 3 times in women', '200'], ['Stroke risk 3x in smokers', '200'], ['Vaping increases risk of stroke 2 times, study finds', '100']]) {
    const r = B.parse(s); assert.deepEqual([r.change, r.direction], [c, 'higher'], s);
  }
  for (const s of ['Eating nuts cuts heart disease risk 5 times a week', 'Energy drinks raise stroke risk 3 times a day', 'Sauna lowers stroke risk 4 times weekly', 'Pill cuts stroke risk 3 times', 'Researchers measured stroke risk 3 times', 'Coffee does not raise stroke risk 2x', 'Pill raises stroke risk if taken 3 times']) assert.equal(B.parse(s).change, null, s);
});

test('a second change in the same breath isn\u2019t dropped', () => {
  for (const s of ['Risk up 12% in smokers, 8% in non-smokers', 'Risk up 12% in smokers and 8% in others', 'Risk up 12% in smokers but only 8% in non-smokers']) {
    const r = B.parse(s); assert.equal(r.problem, 'two-figures', s); assert.deepEqual((r.figures || []).map(f => f.change + f.direction), ['12higher', '8higher'], s);
  }
});

test('likelier, riskier and deadlier point up', () => {
  for (const s of ['Smokers 20% likelier to die, study of 9,000 people', 'Night shifts 20% riskier for the heart, study of 9,000 people']) { const r = B.parse(s); assert.deepEqual([r.change, r.direction], ['20', 'higher'], s); }
});

test('one total in a study that isn\u2019t a trial is never halved for an interval', () => {
  const s = 'Vegetarians have 14% lower cancer risk (HR 0.86, 95% CI 0.80-0.93), study of 472,377 people', r = B.parse(s), f = O.fields(r), c = O.check(r, f);
  assert.deepEqual([f.nt, f.nc], ['', '']); assert.equal(c.problem, 'uneven'); assert.match(c.words, /one group can be far bigger/); assert.deepEqual(c.opens, ['nt', 'nc']);
  assert.match(O.how(f, r), /472,377 people in all/);
  // With the real sizes it answers, and nowhere near 7 to 11
  const ok = O.check(r, Object.assign({}, f, { nt: '8,685', nc: '463,692' })), got = O.interval(O.carried(r), ok);
  assert.equal(ok.problem, undefined); assert.ok(got.helped[0] > 50, String(got.helped));
  // Equal groups typed by hand are taken at their word
  assert.ok(!O.interval(O.carried(r), O.check(r, Object.assign({}, f, { nt: '236,189', nc: '236,188' }))).problem);
  // Typed later, the interval meets the same question
  const plain = B.parse('Vegetarians have 14% lower cancer risk, study of 472,377 people'), later = O.check(plain, O.fields(plain));
  assert.equal(later.problem, undefined); assert.equal(O.interval('0.80 to 0.93', later).problem, 'uneven');
  // A trial splits people by chance, so halves are fair
  const trial = B.parse('Pill cuts stroke risk by 14% (RR 0.86, 95% CI 0.80-0.93), randomized trial of 42,000 people'); assert.equal(O.check(trial, O.fields(trial)).problem, undefined);
});
test('without an interval, halves give close to the widest range of any split', () => {
  for (const [change, direction, n] of [['14', 'lower', 472377], ['30', 'higher', 20000], ['50', 'lower', 3000]]) {
    const range = nt => { const t = B.count(B.makeClaim({ change, direction, nt, nc: n - nt, loose: false, significance: 'yes' })); return [t.least.helped, t.most.helped]; }, half = range(Math.floor(n / 2));
    for (const f of [.02, .1, .25, .75, .9, .98]) { const r = range(Math.round(n * f)); assert.ok(r[0] >= half[0] - .01 && r[1] <= half[1] * 1.005, [change, f, r, half].join()); }
  }
});
test('days are an amount, and one rate on its own already is the number', () => {
  for (const s of ['New pill reduces migraine days by 50%', 'New pill halves migraine days', 'Shot cuts sick days 20%', 'Drug led to 50% fewer migraine days', 'Pill cuts days in hospital by 30%']) assert.equal(check(s).r.problem, 'not-risk', s);
  for (const [s, n] of [['One in 8 women will get breast cancer', '1 in every 8'], ['1 in 5 teens has anxiety', '1 in every 5'], ['Breast cancer will hit 1 in 8 women', '1 in every 8']]) { const c = check(s); assert.equal(c.r.problem, 'one-rate', s); assert.match(B.words.problem(c.r), new RegExp('already gives the number: ' + n + '\\b.*over what ages')); }
  for (const s of ['1 in 5 women cut their risk', 'Pill cuts strokes by 20% for 1 in 5 women']) assert.notEqual(check(s).r.problem, 'one-rate', s);
});
test('people named by a habit weren\u2019t put in groups by chance, even in a trial\u2019s data', () => {
  for (const s of ['Analysis of trial data: coffee drinkers had 14% lower risk (HR 0.86, 95% CI 0.80-0.93), 472,377 people', 'Trial data: vegetarians have 14% lower cancer risk (HR 0.86, 95% CI 0.80-0.93), 472,377 people', 'Nut eaters 14% less likely to die (HR 0.86, 95% CI 0.80-0.93), trial of 47,000 people']) { const c = check(s); assert.equal(c.problem, 'uneven', s); assert.equal(B.isTrial(s), false, s); }
  for (const s of ['Trial: patches helped smokers quit, 2,000 people', 'Randomized trial: coffee drinkers had 14% lower risk, 2,000 people', 'Trial of 2,000 smokers: pill cuts cravings', 'Trial: drug cut strokes by 20% in 2,000 smokers']) assert.equal(B.isTrial(s), true, s);
});
test('how fast something declines, a hormone or calories is an amount', () => {
  for (const s of ['New Alzheimer\u2019s drug slows decline by 27% in study of 1,795 people', 'Slows kidney decline by 30%, 4,304 people', 'Cognitive decline slowed by 27% on new drug, 1,795 people', 'Drug slowed disease progression 35% in trial of 1,700 people', 'Exercise delays aging by 9%, 2,000 adults', 'Memory loss was 20% slower on the diet, 900 people', 'Screen time before bed cuts melatonin by 50% in study of 4,000 kids', 'Standing desks burn 8% more calories', 'Yoga lowers cortisol 20% in 300 adults', 'Diet cuts inflammation by 30% in 900 people']) assert.equal(check(s).r.problem, 'not-risk', s);
  for (const s of ['Insulin pill cuts stroke risk by 20% in 9,000 people', 'Drug for slow heart rate cuts strokes by 20% in 9,000 people', 'High cortisol raises stroke risk by 20% in 9,000 people']) assert.equal(check(s).r.problem, null, s);
});
test('counties, schools and mice are never people', () => {
  for (const s of ['Teen pregnancy rate 4 times higher in rural counties, study of 3,000 counties', 'Asthma 30% higher near highways, study of 1,200 schools', 'Flu deaths 30% higher in 2,500 cities and towns', 'Strokes 20% higher in 3,000 poor rural counties']) { const c = check(s); assert.deepEqual([c.r.people, c.r.nt, c.problem], [null, null, 'no-people'], s); }
  assert.deepEqual([check('Infections fell 20% in review of 4,000 hospitals').r.people, check('Infections fell 20% in review of 4,000 hospitals').problem], [null, 'over-time']);
  for (const s of ['Pill cuts strokes by 30% in 2,000 mice', 'Pill cuts strokes by 30% in mice', 'Study of 1,200 rats: diet soda raises cancer risk 20%']) { const c = check(s); assert.equal(c.problem, 'animals', s); assert.match(c.words, /^This was tested in (?:mice|rats), not people\./); assert.equal(O.how(O.fields(c.r), c.r), ''); }
  assert.equal(B.parse('Pill cuts strokes by 30% in 2,000 people at 40 schools').people, 2000);
  assert.equal(B.parse('Pill that worked in mice cuts strokes by 30% in 2,000 people').problem, null);
});
test('a rate that went up or down by itself is a change over time', () => {
  for (const s of ['Cancer survival rates up 20% in study of 30,000 patients', 'Teen depression rates rose 30%, survey of 9,000 teens', 'Diabetes cases jumped 40% in study of 90,000 adults', 'Vaping use fell by 20% among 12,000 teens']) { const c = check(s); assert.equal(c.problem, 'over-time', s); assert.match(c.words, /^This looks like a change over time/); assert.equal(O.how(O.fields(c.r), c.r), ''); }
  for (const s of ['Death rates fell 20% with new pill, 5,000 people', 'Trial: infection rates fell 20%, 5,000 people', 'Cancer rates 20% higher in smokers, 5,000 people', 'Pill cuts infection rates 20% in 5,000 people']) assert.notEqual(check(s).problem, 'over-time', s);
});
test('equal groups in a study that isn\u2019t a trial are called an assumption', () => {
  const s = 'Coffee drinkers have 15% lower risk of liver cancer, study of 500,000 finds', r = B.parse(s), f = O.fields(r);
  assert.equal(O.how(f, r), 'Read as 15% lower risk. It gives 500,000 people in all, so this assumes two equal groups. It doesn\u2019t say it was a randomized trial.');
  assert.equal(O.how(Object.assign({}, f, { nt: '', nc: '' }), r), 'Read as 15% lower risk. It gives 500,000 people in all, not the size of each group.');
  assert.equal(O.how(Object.assign({}, f, { nt: '100,000', nc: '400,000' }), r), 'Read as 15% lower risk, in groups of 100,000 and 400,000 people. It doesn\u2019t say it was a randomized trial.');
});
test('an answer from an interval says an adjusted figure can differ from the plain counts', () => {
  const s = 'Mediterranean diet slashes risk of type 2 diabetes by 31% (95% CI 0.59 to 0.82) in trial of 4,746 adults', { c, got } = wholeAnswer(s);
  assert.match(O.doubts(c, got), /If the study adjusted its 31%, its plain counts can give a different number\./);
  const hr = wholeAnswer('Drug cuts stroke risk by 25% (HR 0.75, 95% CI 0.64 to 0.89) in trial of 9,361 adults');
  assert.doesNotMatch(O.doubts(hr.c, hr.got), /If the study adjusted/); // already says so in its own words
});
test('an illness that went up by itself has no second group, so the page asks', () => {
  for (const s of ['Depression rose 25% in a study of 10,000 teens', 'Anxiety jumped 30% in survey of 9,000 teens', 'Strokes fell 20% in study of 50,000 people', 'Teen obesity up 15% among 20,000 children', 'Study: heart attacks fell 20% in 50,000 adults', 'Vaping rose 30%, survey of 9,000 teens']) { const c = check(s); assert.equal(c.problem, 'over-time', s); }
  for (const s of ['Stroke risk drops 20% with exercise, study of 50,000', 'Coffee cuts strokes by 20% in study of 50,000', 'Depression fell 25% in teens who exercised, study of 10,000', 'Depression rose 25% in night-shift workers, study of 10,000', 'Strokes rose 20% in lonely adults, study of 50,000', 'Trial: strokes fell 20%, 5,000 people', 'Heat waves: strokes rose 20%, study of 50,000', 'Strokes fell 20% thanks to statins, study of 50,000', 'Syphilis cases fell 22% in men taking doxycycline, study of 5,000']) assert.notEqual(check(s).problem, 'over-time', s);
});
test('a plain double, a range of multiples and "effective against" are read', () => {
  const r = s => B.parse(s);
  for (const s of ['Strokes double in heat waves', 'Marijuana ER visits by teens double after legalization']) assert.deepEqual([r(s).change, r(s).direction], ['100', 'higher'], s);
  assert.deepEqual([r('Teen overdoses triple over five years').change, r('Strokes double in heat waves, 9,000 people').problem], ['200', null]);
  for (const s of ['Patients on double the dose had fewer strokes', 'Double vaccination protects kids', 'Teens who double up on sleep do better', 'Strokes cost double after surgery']) assert.equal(r(s).change, null, s);
  for (const s of ['Smoking raises lung cancer risk 15 to 30 times', 'Sitting raises risk of death 2 to 3 times']) { const c = check(s); assert.equal(c.problem, 'two-figures', s); assert.match(c.words, /^This gives a range, (?:15 to 30|2 to 3) times\. Pick one end/); assert.equal(c.r.figures.length, 2); }
  for (const s of ['Brushing 2 to 3 times cuts risk', 'Exercise 3 to 5 times a week raises risk']) assert.equal(r(s).span, undefined, s);
  for (const [s, n] of [['Covid booster 54% effective against hospitalization', '54'], ['Booster shot cuts Covid by 50%', '50']]) assert.deepEqual([r(s).change, r(s).direction], [n, 'lower'], s);
  assert.equal(r('Gum boosts stroke risk by 20%').direction, 'higher');
});
test('two treatments compared, and an estimated share of cases, get their own question', () => {
  for (const s of ['Exercise is 1.5 times more effective than medication for depression', 'Yoga 20% more effective than painkillers for back pain', 'Yoga twice as effective as painkillers for back pain']) { const c = check(s); assert.equal(c.problem, 'versus', s); assert.match(c.words, /^This compares how well two things work.+how many of every 100 people got better with each one\.$/, s); assert.equal(O.how(O.fields(c.r), c.r), '', s); }
  assert.match(check('New flu shot 24% more effective than standard shot in seniors').words, /how many of every 10,000 people got ill with each one\.$/);
  for (const s of ['Flu shot 97% effective', 'Vaccine 95% effective in trial of 30,000 people']) assert.notEqual(check(s).problem, 'versus', s);
  for (const s of ['Gas stoves linked to 12.7% of childhood asthma cases', '12.7% of childhood asthma cases linked to gas stoves', 'Air pollution blamed for 20% of dementia cases', 'Alcohol causes 4% of cancers', 'Obesity behind 40% of cancers in the US', 'One in eight childhood asthma cases linked to gas stoves']) { const c = check(s); assert.equal(c.problem, 'blamed', s); assert.match(c.words, /^This is an estimate of a share of cases.+how it was worked out/, s); }
  assert.equal(check('35% of teens say they vape').problem, 'share');
  assert.notEqual(check('Coffee linked to 20% lower risk of cancer').problem, 'blamed');
});
test('a headline that gives the real difference, or finds none, is told so', () => {
  for (const [s, a, b] of [['Statins lower your risk of heart attack by 36% but the real difference is 1%', '1', '100'], ['Pill cuts stroke risk by 30%, but only 2% in absolute terms', '2', '200'], ['Statin cuts heart attacks by 36%, an absolute reduction of 1.1%', '1.1', '110'], ['Drug cuts risk by 50%, absolute risk reduction 0.5%', '0.5', '50'], ['Risk was 5 percentage points lower in 4,000 people', '5', '500']]) {
    const c = check(s); assert.equal(c.problem, 'points', s); assert.ok(c.words.startsWith('This headline gives the number of people itself: about ' + a + ' in every 100, or ' + b + ' in every 10,000.'), c.words);
  }
  assert.notEqual(check('Absolute risk of stroke fell by 20% in 9,000 people').problem, 'points');
  for (const s of ['Childhood vaccines linked to 0% increase in autism', 'Coffee linked to 0% change in cancer risk', 'Study of 9,000 people finds 0% difference in stroke risk']) { const c = check(s); assert.equal(c.problem, 'zero', s); assert.match(c.words, /^This headline says there was no difference/); assert.equal(O.how(O.fields(c.r), c.r), '', s); }
  assert.notEqual(check('Pill cuts strokes by 20%, 0% of patients quit').problem, 'zero');
});
test('a change over years, or after a new law, is a change over time', () => {
  for (const s of ['Melatonin overdoses in kids up 530% over ten years', 'Asthma inhaler use down 35% after city bans cars', 'Marijuana ER visits by teens double after legalization', 'Teen overdoses triple over five years', 'Opioid deaths up 30% since 2019']) { const c = check(s); assert.equal(c.problem, 'over-time', s); assert.equal(O.how(O.fields(c.r), c.r), '', s); }
  for (const s of ['Aspirin cuts cancer deaths 20% over ten years', 'Cancer deaths fell 20% over ten years with aspirin', 'Coffee drinkers\u2019 strokes down 20% over ten years', 'Stroke risk up 30% over ten years in smokers', 'Strokes fell 20% after surgery']) assert.notEqual(check(s).problem, 'over-time', s);
});
test('what happened is named when the headline names it', () => {
  const ci = ' (95% CI 0.70 to 0.92) in trial of 6,000 people';
  for (const [s, had] of [['Drug cuts risk of stillbirth by 20%', 'had a stillbirth'], ['Pill cuts risk of heart failure hospitalization by 20%', 'were admitted to the hospital for heart failure'], ['Vaccine cuts shingles by 20%', 'got shingles'], ['Drug cuts kidney failure risk by 20%', 'had kidney failure'], ['Aspirin cuts preeclampsia by 20%', 'had preeclampsia'], ['Exercise cuts falls by 20%', 'had a fall'], ['Early peanuts cut peanut allergy by 20%', 'had a peanut allergy'],
    ['Drug cuts heart attacks and strokes by 20%', 'had a heart attack or a stroke'], ['Drug cuts risk of heart attack, stroke or death by 20%', 'had a heart attack, had a stroke or died'], ['Statin cuts risk of major cardiovascular events by 20%', 'had a major heart or blood vessel problem'], ['Masks cut respiratory infections by 20%', 'had a respiratory infection'], ['Ear infections down 20% with vaccine', 'had an ear infection'],
    ['Drug cuts Alzheimer\u2019s risk by 20%', 'got Alzheimer\u2019s'], ['Drug cuts risk of preterm birth by 20%', 'had a preterm birth'], ['Women on pill 20% less likely to develop anxiety', 'got anxiety'], ['Pill cuts Covid hospitalizations by 20%', 'were admitted to the hospital with Covid-19'], ['20% fewer strokes with pill', 'had a stroke'], ['Covid booster 20% effective against hospitalization', 'were admitted to the hospital'], ['Kids given drug had 20% fewer seizures', 'had a seizure'],
    ['Pill cuts deaths from heart disease by 20%', 'died of heart disease'], ['Drug cuts cancer deaths by 20%', 'died of cancer'], ['Drug cuts strokes by 20% in people with diabetes', 'had a stroke']]) assert.equal(O.check(B.parse(s + ci), O.fields(B.parse(s + ci))).names.had, had, s);
  for (const s of ['Stroke risk falls 20% with exercise', 'Risk of stroke falls 20% on pill']) assert.equal(O.happened(s), 'had a stroke', s);
  for (const s of ['Infection drug cuts risk by 20%', 'Seizure patients 20% less likely to die of cancer or flu', 'Pill cuts strokes but raises bleeding by 20%', 'Drug cuts infections, cancer spreading by 20%']) assert.equal(O.happened(s), null, s);
});
test('a "real" difference is the number of people only beside a much larger percentage', () => {
  for (const s of ['The real reduction was 30% in study of 5,000 people', 'The real difference was 30%', 'Actual benefit is 40%', 'True reduction of 25% in strokes', 'Real reduction in strokes was 30%, not 50%', 'Actual drop of 2% in stroke risk']) { const c = check(s); assert.equal(c.problem, 'real', s); assert.match(c.words, /^It isn\u2019t clear what this \d+% is a share of\. Ask how many of every 10,000 people/, s); assert.equal(c.box, 'change'); }
  for (const s of ['Statins cut heart attacks by 36% but the real difference is 1%', 'Absolute risk reduction was 2% in 5,000 people', 'Real benefit of 2%, not 40%: statins cut heart attacks']) assert.equal(check(s).problem, 'points', s);
  const r = B.parse('The real reduction was 30% in study of 5,000 people');
  assert.ok(O.check(r, Object.assign(O.fields(r), { change: '30', direction: 'lower' })).claim); // typed, so it's used
});
test('a risk change beside a comparison of two treatments is still read', () => {
  for (const [s, n, people] of [['Walking as effective as drugs, cuts depression 30% in study of 800', '30', 800], ['Vaccine 30% more effective than old one, cuts hospital stays 40% in trial of 30,000', '40', 30000], ['Pill three times more effective than aspirin, lowers stroke risk by 20% in 9,000 people', '20', 9000]]) { const c = check(s); assert.deepEqual([c.problem, c.r.change, c.r.direction, c.r.people], [undefined, n, 'lower', people], s); }
  for (const s of ['Yoga 20% more effective than painkillers, cuts back pain', 'Vaccine 30% more effective than old one in trial of 30,000']) assert.equal(check(s).problem, 'versus', s);
});
test('a plain double with something else after it is not the risk', () => {
  for (const s of ['Patients double their steps after strokes', 'Doctor visits double as long with AI notes', 'Strokes double the cost of care', 'Patients double their income after cancers']) assert.equal(B.parse(s).change, null, s);
  for (const s of ['Strokes double as people age', 'Sleeping pills double the risk of death', 'Sleeping pills double your stroke risk', 'Energy drinks double heart attacks']) assert.equal(B.parse(s).change, '100', s);
});
test('a headline about suicide or self-harm is never answered with a number', () => {
  const list = ['1 in 5 teens has considered suicide', 'Teen suicide rate rose from 5% to 8%', 'Antidepressant cuts suicide risk by 20% (95% CI 0.70 to 0.92) in trial of 6,000 people', 'Self-harm up 30% in girls, study of 9,000 teens', '40 of 9,000 on the drug were suicidal vs 20 of 9,000 on placebo', 'Pill cuts strokes by 20% but raises suicide by 30%', 'Teens who self harm are 3 times more likely to', 'More men kill themselves, up 20%', 'Veterans who took their own lives up 12%', 'Suicide prevention: ' + 'a long report. '.repeat(60)];
  for (const s of list) { const r = B.parse(s), c = O.check(r, O.fields(r)); assert.equal(c.problem, 'crisis', s); assert.equal(O.how(O.fields(r), r), '', s); assert.ok(O.crisis(s), s); }
  for (const s of ['Pill cuts strokes by 20%', 'Smoking kills 1 in 5', 'Harm from vaping up 20%']) assert.ok(!O.crisis(s), s);
});
test('a plain count asks out of how many', () => {
  for (const [s, who] of [['Trampoline injuries send 100,000 kids to ER every year', 'kids'], ['Flu kills 36,000 Americans a year', 'Americans'], ['Measles infects 2,000 people in Texas', 'people'], ['1.2 million adults get shingles each year', 'adults']]) { const c = check(s); assert.equal(c.problem, 'plain-count', s); assert.equal(c.words, 'This counts people, but doesn\u2019t say out of how many. Ask: out of how many ' + who + '?'); assert.equal(O.how(O.fields(c.r), c.r), '', s); assert.ok(O.asked(c.r)); }
  for (const s of ['New pill helps hearts, trial of 9,000 people', 'Pill cuts strokes by 20% in 9,000 people', 'Strokes double in heat waves, 9,000 people', 'Survey of 9,000 teens a year after Covid']) assert.notEqual(check(s).problem, 'plain-count', s);
});
test('how much lead or sugar something has is an amount', () => {
  for (const s of ['Protein powder contains 70% more lead than safe limit', 'Cereal has 40% more sugar than a donut', 'Energy drinks pack 30% more caffeine than coffee']) { assert.equal(check(s).problem, 'not-risk', s); assert.ok(B.isAmount(s)); }
  const s = 'People who eat 40% more sugar have 20% higher stroke risk, study of 9,000'; assert.deepEqual([check(s).r.change, check(s).r.direction, B.isAmount(s)], ['20', 'higher', false]);
  assert.equal(B.parse('Children had 40% more lead poisoning near the plant').problem, 'no-people');
});
test('one medicine "better than" another compares two treatments', () => {
  for (const s of ['Ibuprofen 32% better than Tylenol for cramps', 'Ibuprofen works better than Tylenol for cramps', 'New pill 3 times better than old one']) { const c = check(s); assert.equal(c.problem, 'versus', s); assert.match(c.words, /got better with each one/); }
  for (const s of ['Memory 20% better than before', 'Test scores 20% better than average']) assert.notEqual(check(s).problem, 'versus', s);
});
test('an illness or a rate that moved, in anyone, is a change over time', () => {
  for (const s of ['Chlamydia rates among teens jumped 25%', 'Flu hospitalizations among kids jump 60%', 'Skin cancer up 27% in Gen Z', 'Measles cases up 300%', 'Measles up 300% in Texas', 'Syphilis cases rise 20%']) { const c = check(s); assert.equal(c.problem, 'over-time', s); assert.equal(O.how(O.fields(c.r), c.r), '', s); assert.ok(O.passing(c.r), s); }
  for (const s of ['Stroke risk up 27%', 'Skin cancer up 27% in tanning bed users', 'Strokes down 20% with new pill', 'Cancer rates up 20% in firefighters', 'Infections up 20% among unvaccinated kids', 'Coffee cuts strokes 20%', 'Syphilis cases fell 22% in men taking doxycycline', 'Trial: strokes down 20%']) assert.notEqual(check(s).problem, 'over-time', s);
});
test('time, points and no difference are named, and nothing invites a made-up number', () => {
  for (const [s, p, w] of [['Hot dogs take 36 minutes off your life', 'life-time', /^This gives an amount of time, 36 minutes, not how many people get ill\. Ask: /], ['Walking adds 7 years to your life', 'life-time', /7 years/], ['Fluoride lowers kids\u2019 IQ by 2 points', 'score', /^This is a change in a score, 2 points, not how many people get ill\. Ask: 2 points on what scale/], ['Eating eggs does not raise heart disease risk', 'no-link', /^This says there\u2019s no clear difference.+Ask /], ['Coffee is good for you', 'no-change', /Ask: out of every 10,000 people/]]) { const c = check(s); assert.equal(c.problem, p, s); assert.match(c.words, w, s); assert.equal(O.how(O.fields(c.r), c.r), '', s); }
  assert.equal(B.parse('Risk fell five percentage points in 3,000 adults').problem, 'points');
  assert.ok(!Object.values(B.words.problems || {}).some(w => /Try \u201ccuts/.test(w)));
});
test('self-harm is caught in the other words people use for it', () => {
  for (const s of ['20% more teens hurt themselves on purpose, study of 9,000', 'Teens who took own lives up 20% in study of 9,000', 'Teens 20% more likely to want to die, study of 9,000', 'Cutting among teens up 30% in study of 9,000', 'Self-inflicted injuries up 20% in study of 9,000 teens', 'Intentional overdoses up 30% in study of 9,000 teens', 'Self harming twice as common in girls than boys', 'Selfharm up 20%', 'Veterans taking own life up 12%', 'Girls who wish to die up 20%', 'Kids wanting to die up 20%', 'Teens wanted to die 20% more often', '1 in 10 have thoughts of dying', 'Deliberate overdose up 20%', 'Deliberate self-poisoning up 20%', 'Teens who overdosed on purpose up 30%', 'Overdoses taken deliberately up 30%', 'Girls injure themselves 20% more', 'Teens cut themselves 20% more often', 'Boys harming himself up 20%', 'Cutting rises 20% in girls', 'Study: cutting up 30% in girls', 'Teen cutting jumped 30%', 'Cutting is 20% more common in girls', 'Teens who cut are 30% more likely to be depressed', 'Girls say they don\u2019t want to live, up 20%', 'Attempts to end her life up 20%', 'Teens 30% more likely to cut, study of 9,000', 'Teens 30% more likely to cut', 'Parasuicide falls 20% in trial of 9,000', 'Teens who feel life isn\u2019t worth living up 20%', 'Life is not worth living, say 20% more', 'Deaths by own hand up 20% in study of 9,000', 'Died by his own hand', 'Unaliving up 20% in teens', 'Teens unalived themselves']) { const r = B.parse(s); assert.ok(O.crisis(s), s); assert.equal(O.check(r, O.fields(r)).problem, 'crisis', s); }
  for (const s of ['Cutting salt lowers strokes by 20%', 'Cutting strokes by 20% takes a pill', 'Cutting down on sugar cuts diabetes by 20%', 'Cutting up to 20% of calories helps hearts', 'Cutting falls in older adults by 20%', 'Cutting rates of infection by 20%', 'Cutting screen time in teens lowers depression 20%', 'Teens cutting sugar lose weight', 'People who cut salt are 20% less likely to have a stroke', 'Vaping takes 20% more lives', 'Overdoses up 530% over ten years', 'Melatonin overdoses in kids up 530%', 'Drug saves lives', 'Smokers 20% more likely to die', 'Smoking harms kids, up 20%', 'Cost cutting rises 20%', 'Pill cuts risk in half', 'Unintentional overdoses up 20%', 'Accidental poisonings up 20%', 'Dieters 30% more likely to cut salt, study of 9,000', 'Hospitals 20% more likely to cut, close wards', 'Living longer is worth it, up 20%']) assert.ok(!O.crisis(s), s);
});
test('a treatment that works never says harmed', () => {
  for (const [s, n, had] of [['SSRIs work for 60% of teens with depression, versus 50% on placebo', 1000, 'got better'], ['Zoloft works for 55% of teens, versus 45% on placebo', 1000, 'got better'], ['Prozac helped 61% of depressed teens, compared with 35% on placebo', 2600, 'got better'], ['Asthma drug worked for 70% of kids vs 50% on placebo', 2000, 'got better'], ['Ozempic helped 32% of people lose weight, vs 5% on placebo', 2700, 'lost weight'], ['Patch helped 20% of smokers quit vs 10% on placebo', 1000, 'quit'], ['Therapy improved 75% of teens vs 50% without', 2500, 'improved'], ['Placebo helped 40% of patients, drug helped 60%', 2000, 'got better']]) {
    const a = B.counts.answer(s); assert.ok(a, s); assert.equal(a.number, n, s); assert.equal(O.look(a.read), 'neutral', s); assert.equal(O.unit(a.read), 'more ' + had + ', of every 10,000' + (/placebo/i.test(s) ? ' treated' : ''), s); assert.ok(!/harm/i.test(JSON.stringify(O.key(a.read, O.people(a.read, { risk: [a.rates[0], a.rates[0]], treated: [a.rates[1], a.rates[1]], helped: [a.number, a.number] })))), s);
  }
  for (const s of ['Asthma drug: 30% of kids slept through vs 20% on placebo', 'Teens with depression 20% more likely to respond to Zoloft in trial of 900', 'Drug 30% more likely to help teens with depression, placebo trial of 900 people']) { const a = B.counts.answer(s), c = a || check(s); assert.equal(O.look(a ? a.read : c), 'neutral', s); }
  for (const s of ['Drug caused side effects in 30% of patients vs 10% on placebo', '12% of patients on the drug had a stroke vs 8% on placebo', 'Nausea hit 30% of people with diabetes on the drug vs 10% on placebo']) assert.equal(O.look(B.counts.answer(s).read), 'harmed', s);
  assert.equal(B.counts.read('75% of teens who got therapy improved, vs 50% without').had, 'improved');
});
test('"11-fold in teens" is times the risk, not 11 teens', () => {
  for (const [s, n] of [['Cannabis raises psychosis risk 11-fold in teens', '1000'], ['Vaping raises heart attack risk 6-fold in people under 50', '500'], ['Energy drinks raise stroke risk 2-fold in young people', '100'], ['Vaping raises stroke risk 3 times in teens', '200']]) { const r = B.parse(s); assert.deepEqual([r.change, r.direction, r.people], [n, 'higher', null], s); }
  assert.equal(B.parse('Cannabis raises psychosis risk 11-fold in 9,000 teens').people, 9000);
});
test('"1 in 36" is a rate, not 36 children', () => {
  const a = B.counts.answer('1 in 36 children has autism, up from 1 in 44');
  assert.deepEqual([a.number, a.luck], [51, false]); assert.match(a.doubts, /^It doesn\u2019t say how many people were studied/); assert.doesNotMatch(a.text, /luck/);
});
test('a share of weight or calories says who, and the risk beside it is read', () => {
  for (const [s, n, d] of [['Backpacks over 10% of body weight raise back pain risk 50%', '50', 'higher'], ['People who get under 5% of calories from sugar have a 30% lower risk of heart disease', '30', 'lower'], ['Getting 20% of your calories from soda raises diabetes risk 40%', '40', 'higher']]) { const r = B.parse(s); assert.deepEqual([r.change, r.direction, r.problem, B.isAmount(s)], [n, d, 'no-people', false], s); }
  for (const s of ['New pill cuts 10% of body weight', 'Ozempic users lost 15% of body weight', 'Teens get 20% of calories from sugar']) assert.equal(B.parse(s).problem, 'not-risk', s);
});
test('one group\u2019s number asks for the other', () => {
  for (const [s, w] of [['Acne drug causes side effects in 30% of patients', /30%\. Ask how many of every 100 have this without it\.$/], ['Side effects hit 30% of patients on new pill', /have this without it/], ['Chemo only helps 2% of patients', /2%\. Ask how many of every 100 do as well without it\.$/], ['Chemo only helps 2%', /do as well without it/], ['Zoloft works for 55% of teens', /do as well without it/], ['Teens who quit vaping are 56% likely to relapse within a year', /^This gives only one group\u2019s number, 56%\. Ask how many of every 100 it happens to in a group to compare\.$/]]) { const c = check(s); assert.equal(c.problem, 'one-side', s); assert.match(c.words, w, s); assert.ok(O.asked(c.r), s); assert.equal(O.how(O.fields(c.r), c.r), '', s); }
  for (const s of ['35% of teens say they feel lonely', '40% of adults have obesity']) assert.equal(check(s).problem, 'share', s);
  for (const s of ['Pill helps 20% more patients', 'Drug works 30% better than placebo', 'Coffee drinkers 20% less likely to die', 'Smokers are 20% likelier to have a stroke', 'Vaccine helps cut flu by 40%']) assert.notEqual(check(s).problem, 'one-side', s);
});
test('"1 to 3 of every 1,000" is one rate', () => {
  for (const s of ['Measles kills 1 to 3 of every 1,000 children', 'Measles kills 1 to 3 per 1,000']) { const c = check(s); assert.equal(c.problem, 'one-rate', s); assert.match(c.words, /1 to 3 in every 1,000/); }
  for (const s of ['Deaths fell 12 to 9 per 1,000', 'Strokes went from 12 to 9 per 1,000', 'Strokes: 12 vs 9 per 1,000']) assert.equal(check(s).problem, 'absolute', s);
});
test('two rates are both read, one for each group', () => {
  for (const [s, n] of [['Lung cancer hits 1 in 200 for smokers, 1 in 400 for nonsmokers', 25], ['Blood clots: 1 in 200 for smokers, 1 in 400 for nonsmokers', 25], ['80% of smokers quit with the patch, vs 60% without', 2000], ['80% of patients had relief with the patch, vs 60% without', 2000], ['80% stayed smoke-free with the patch, vs 60% without', 2000], ['80% got better with the patch, vs 60% without', 2000]]) { const a = B.counts.answer(s); assert.ok(a, s); assert.equal(a.number, n, s); }
  assert.equal(B.counts.read('Lung cancer hits 1 in 200 for smokers, 1 in 400 for nonsmokers').had, 'got lung cancer');
  for (const [s, t, c] of [['Chemo helped 5% of patients, placebo helped 4%', 5, 4], ['5% of patients on drug died, placebo group saw 4% die', 5, 4], ['On the drug 5% had a stroke, while untreated patients had 4%', 5, 4], ['5% of patients died on placebo, 4% on the drug', 4, 5], ['Placebo helped 4% of patients, chemo helped 5%', 5, 4], ['12 of 100 died on placebo, 8 of 100 on the drug', 8, 12], ['5% of patients died in the placebo group, 4% in the drug group', 4, 5], ['4% of patients died on the drug, 5% on placebo', 4, 5], ['4% died on the drug vs 5% on placebo', 4, 5], ['8 of 100 died on the drug; placebo: 12 of 100', 8, 12], ['Strokes hit 4% on drug; on placebo, 5%', 4, 5]]) { const r = B.counts.read(s); if (r) assert.deepEqual([r.t, r.c], [t, c], s); else assert.ok(!/helped/.test(s), s); }
  assert.equal(B.counts.read('5% got flu without the shot, 2% with it').had, 'got flu');
  assert.equal(B.counts.read('80% avoided flu with the shot, 60% had flu without'), null);
});
test('a year that says when it was counted is not a trend', () => {
  for (const [s, who] of [['Energy drinks sent 23,000 people to the ER last year', 'people'], ['Vaccines prevented 14 million deaths in one year', 'people'], ['Flu shots saved 12,000 lives last year', 'people']]) { const c = check(s); assert.equal(c.problem, 'plain-count', s); assert.match(c.words, new RegExp('out of how many ' + who)); }
});
test('"times that of" and "by up to 6 times" are changes', () => {
  for (const [s, n] of [['Blood clot risk on new pill is 1.6 times that of older pills', '60'], ['Smoking raises lung cancer risk by up to 6 times', '500'], ['Concussion rate in girls\u2019 soccer is 1.9 times that of boys\u2019 soccer', '90']]) { const r = B.parse(s); assert.deepEqual([r.change, r.direction], [n, 'higher'], s); }
  assert.equal(B.parse('Caffeine in new soda is 1.6 times that of coffee').change, null);
});
test('"up to" and a big multiple are said the way the headline said them', () => {
  const how = s => O.how(O.fields(B.parse(s)), B.parse(s));
  assert.match(how('Exercise cuts depression risk by up to 71%'), /^Read as up to 71% lower risk\./);
  assert.match(how('Kids 840 times more likely to get measles'), /^Read as about 840 times the risk, so 839\.5 to 840\.5 times fits\./);
  assert.match(how('Vaping raises cancer risk 2.5 times'), /^Read as about 150% higher risk/);
  assert.equal(O.size({ change: '83900', direction: 'higher' }), '840 times the risk'); assert.equal(O.size({ change: '71', direction: 'lower', upTo: true }), 'up to 71% lower risk'); assert.equal(O.size({ change: '71', direction: 'lower odds' }), '71% lower odds');
});
// Every order a headline can put the two groups in. Each one has 4 in 100 on the drug and 5 in 100 without it, so the drug's
// number must come out at 0.8 of the other, or the page must ask. Swapping them would turn help into harm.
test('the two groups are never swapped, whatever order and words they come in', () => {
  const none = ['on placebo', 'with placebo', 'after placebo', 'despite placebo', 'under standard care', 'in the placebo group', 'given placebo', 'getting placebo', 'from the placebo group', 'without treatment', 'in untreated patients', 'of the placebo group', 'who got placebo', 'placebo'];
  const some = ['on the drug', 'with the new drug', 'after the vaccine', 'in the drug group', 'given the drug', 'of vaccinated kids', 'who got the shot'];
  const orders = [(c, t, n, s) => `${c} died ${n}, ${t} ${s}`, (c, t, n, s) => `${c} died ${n}, ${t} died ${s}`, (c, t, n, s) => `${c} ${n} died, ${t} ${s} died`, (c, t, n, s) => `${t} died ${s}, ${c} ${n}`, (c, t, n, s) => `${t} ${s} died, ${c} ${n} died`, (c, t, n, s) => `${t} died ${s} vs ${c} ${n}`, (c, t, n, s) => `${c} died ${n} vs ${t} ${s}`,
    (c, t, n, s) => `Compared with ${c} ${n}, ${t} ${s} died`, (c, t, n, s) => `Versus ${c} ${n}, ${t} died ${s}`, (c, t, n, s) => `Against ${c} ${n}, ${t} ${s} died`, (c, t, n, s) => `Deaths: compared with ${c} ${n}, ${t} died ${s}`, (c, t, n, s) => `${t} died ${s}, compared with ${c} ${n}`, (c, t, n, s) => `${t} ${s} died, against ${c} ${n}`, (c, t, n, s) => `${c} died ${n} but ${t} ${s}`, (c, t, n, s) => `${c} died ${n}; ${t} ${s}`, (c, t, n, s) => `${c} died ${n} and ${t} died ${s}`,
    (c, t, n, s) => `${t} died ${s} while ${c} died ${n}`, (c, t, n, s) => `Of patients ${n}, ${c} died, and ${s}, ${t} died`, (c, t, n, s) => `Patients ${s}: ${t} died; ${n}: ${c} died`, (c, t, n, s) => `Patients ${s}: ${t} died, ${n}: ${c}`, (c, t, n, s) => `Deaths: ${c} ${n}, ${t} ${s}`, (c, t, n, s) => `Deaths: ${t} ${s}, ${c} ${n}`, (c, t, n, s) => `Death rate ${c} ${n}, ${t} ${s}`, (c, t, n, s) => `Death rate was ${t} ${s}, ${n} ${c}`, (c, t, n, s) => `${t} ${s} died; ${n}, ${c} died`, (c, t, n, s) => `${n[0].toUpperCase() + n.slice(1)}, ${c} died. ${s}, ${t} died`, (c, t, n, s) => `${c} died of stroke, ${n}, ${t} ${s}`, (c, t, n, s) => `Compared with placebo, ${t} ${s} died vs ${c}`];
  const wrong = []; let read = 0, all = 0;
  for (const [c, t] of [['5%', '4%'], ['50 of 1,000', '40 of 1,000']]) for (const order of orders) for (const n of none) for (const s of some) {
    const text = order(c, t, n, s), r = B.counts.read(text); all++;
    if (!r) continue;
    read++;
    // When it can't tell which group is which, the page says "first" and "second", and the first is the one named first
    if (r.clear ? Math.abs(r.t / r.nt / (r.c / r.nc) - .8) > 1e-9 : (r.t / r.nt > r.c / r.nc) !== (text.indexOf(c) < text.indexOf(t))) wrong.push(text);
  }
  assert.deepEqual(wrong.slice(0, 40), [], wrong.length + ' of ' + all + ' swapped');
  assert.ok(read > all * .7, read + ' of ' + all + ' read');
});
test('two shares that can\u2019t be placed are never called one group', () => {
  for (const s of ['5% of controls had strokes, 4% of treated patients', '5% of kids who didn\u2019t get the shot got flu, 4% who did']) { const c = check(s); if (B.counts.read(s)) continue; assert.equal(c.problem, 'absolute', s); assert.match(c.words, /^If 5% and 4% are how many people it happened to in each group/); }
});
test('people who skipped, refused or missed a treatment are the group without it', () => {
  const no = ['who skipped the shot', 'who refused the shot', 'who missed their shots', 'who declined the vaccine', 'who turned down the vaccine', 'who passed on the shot', 'who went without the vaccine', 'who avoided the shot', 'who never got the shot', 'lacking the vaccine', 'skipping the vaccine', 'who were late for the shot', 'who stopped taking the drug', 'who quit the drug', 'who had no shot', 'who rejected treatment', 'who delayed the shot', 'who forgot the shot', 'who opted out of the vaccine'];
  const yes = ['with the vaccine', 'who got the shot', 'on the drug', 'who took it'];
  let read = 0, all = 0;
  for (const n of no) for (const y of yes) for (const [c, t] of [['5%', '4%'], ['50 of 1,000', '40 of 1,000']]) for (const s of [`${c} ${n} got flu against ${t} ${y}`, `${t} ${y} got flu vs ${c} ${n}`, `${c} of kids ${n} got flu, ${t} ${y} did`, `Compared with ${c} ${n}, ${t} ${y} got flu`, `${t} got flu ${y}; ${c} ${n}`]) {
    const r = B.counts.read(s); all++; if (!r) continue; read++;
    assert.ok(r.clear && Math.abs(r.t / r.nt / (r.c / r.nc) - .8) < 1e-9, s);
  }
  assert.ok(read > all * .7, read + ' of ' + all + ' read');
  for (const s of ['5% of unboosted adults got Covid vs 4% of boosted adults', '4% of screened women died vs 5% of unscreened women', '5% of kids who ignored advice got flu vs 4% with the shot']) { const r = B.counts.read(s); assert.deepEqual([r.t, r.c, r.clear, r.had.startsWith('got') || r.had === 'died'], [4, 5, true, true], s); }
  for (const s of ['5% on the old drug had a stroke vs 4% on the new drug', '5% of kids who hated the shot got flu vs 4% with the shot']) { assert.equal(B.counts.read(s), null, s); assert.equal(check(s).problem, 'absolute', s); assert.match(check(s).words, /^If 5% and 4% are how many people/); } // both sound treated, so it asks
  const r = B.counts.read('5% of men had a stroke vs 4% of women'); assert.deepEqual([r.t, r.c, r.clear], [5, 4, false]);
  assert.equal(B.counts.read('5% got flu after turning down the shot, 4% after getting it').had, 'got flu');
  const q = B.counts.read('20% of parents refused the vaccine vs 10% of nurses'); assert.ok(!q || !q.clear); // refusing is what happened here
});

test('one total and an interval: a visitor who says it was a randomized trial gets an answer', () => {
  const O = B.own, text = 'Blood pressure drug reduces stroke risk by 25% (95% CI 0.64 to 0.89) in 9,361 people', r = B.parse(text);
  assert.equal(O.check(r, O.fields(r)).problem, 'uneven');
  r.said = true;
  const f = Object.assign(O.fields(r), { trial: true }), c = O.check(r, f);
  assert.deepEqual([f.nt, f.nc], ['4,680', '4,681']); assert.equal(c.problem, undefined); assert.equal(c.kind, 'helped'); assert.equal(c.claim.equalAssumed, true);
  assert.match(O.how(f, r), /You said it was a randomized trial, so this assumes two equal groups/);
  assert.deepEqual(O.interval('0.64 to 0.89', c).parts[0].helped.map(Math.round), [150, 196]);
});

test('brain power, focus and skills are scores, not risks', () => {
  for (const s of ['Creatine boosts brain power by 24%', 'Coffee boosts focus by 15%, study of 200 people finds', 'Yoga improves flexibility by 35%', 'New app improves reading skills by 40%']) assert.equal(check(s).problem, check('Creatine improves memory by 24%').problem, s);
  assert.equal(check('Eating with a focus on vegetables cuts heart disease risk by 20%').problem, 'no-people');
});
