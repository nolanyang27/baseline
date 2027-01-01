'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
for (const f of ['parse', 'count', 'recover', 'odds', 'agree', 'printed', 'words', 'own-read']) require(path.join(__dirname, '../js', f + '.js'));
const B = globalThis.Baseline, O = B.own;
const typed = (s, more) => Object.assign(O.fields(B.parse(s)), more);
const ready = (s, more) => { const r = O.check(B.parse(s), typed(s, more)); assert.equal(r.problem, undefined, s + ': ' + r.problem); return r; };
const DRUG = 'Drug cuts deaths by 9% in trial of 20,127 patients';

test('a headline fills the boxes, and equal groups are assumed when it gives one total', () => {
  assert.deepEqual(O.fields(B.parse(DRUG)), { change: '9', direction: 'lower', nc: '10,064', nt: '10,063', trial: true, rough: false });
  const r = ready(DRUG);
  assert.equal(r.claim.equalAssumed, true);
  assert.equal(r.kind, 'helped');
  assert.equal(B.count(r.claim).total, 502909);
});

test('edited boxes win over the headline, and the groups are no longer assumed', () => {
  const r = ready(DRUG, { nc: '10,067', nt: '10060' });
  assert.deepEqual([r.claim.nc, r.claim.nt, r.claim.equalAssumed], [10067, 10060, false]);
});

test('only a randomized trial helps or harms anyone', () => {
  assert.equal(ready(DRUG, { trial: false }).kind, 'neutral');
  assert.equal(ready('Hormone pills raise breast cancer risk 26%, trial of 16,608 women').kind, 'harmed');
  assert.equal(ready('Therapy raises survival by 20% in trial of 900 patients').kind, 'neutral');
});

test('every refusal names a sentence and the box to fix', () => {
  const no = (s, more) => { const r = O.check(B.parse(s), typed(s, more)); return [r.problem, r.box]; };
  assert.deepEqual(no('Pill cuts risk by 50%'), ['no-people', 'nt']);
  assert.deepEqual(no('Pill cuts risk by 50%', { nt: '500' }), ['one-group', 'nc']);
  assert.deepEqual(no(DRUG, { change: 'lots' }), ['not-a-number', 'change']);
  assert.deepEqual(no(DRUG, { change: '120' }), ['over-100', undefined]);
  assert.deepEqual(no(DRUG, { nc: '1', nt: '1' }), ['too-few', undefined]);
  assert.deepEqual(no('', {}), ['empty', undefined]);
  assert.deepEqual(no('Coffee is good for you', {}), ['no-change', undefined]);
  assert.deepEqual(no('Deaths fell 9% (95% CI 3% to 15%) and strokes 20% (95% CI 8% to 30%) in 20,127 patients'), ['study', undefined]);
  assert.equal(O.check(B.parse('Death rate fell from 4% to 2%, 900 people'), typed('Death rate fell from 4% to 2%, 900 people')).problem, 'absolute');
});

test('what the headline leaves out is said in words, and only the boxes that fix it open', () => {
  const how = (s, more) => O.how(typed(s, more));
  assert.equal(how(DRUG), 'Read as 9% lower risk, 10,063 people treated and 10,064 not, in a randomized trial.');
  assert.equal(how('Pill cuts risk by 50%'), 'Read as 50% lower risk. It doesn\u2019t say how many people were in the study.');
  assert.equal(how('Pill cuts risk by 50%', { nt: '500' }), 'Read as 50% lower risk, 500 people in one group. It doesn\u2019t say how many were in the other.');
  assert.equal(how('Pill cuts risk by 50%', { nc: '500' }), 'Read as 50% lower risk, 500 people in one group. It doesn\u2019t say how many were in the other.');
  assert.equal(how('Coffee is good for you'), '');
  // a rough figure says how far it reaches
  assert.equal(how('New pill halves risk of stroke in trial of 20,000 people'), 'Read as about 50% lower risk, so 45 to 55% fits, 10,000 people treated and 10,000 not, in a randomized trial.');
  assert.equal(how('Coffee linked to about 3% lower risk of dying, 90,000 people'), 'Read as about 3% lower risk, so 0 to 8% fits, in two groups of 45,000 people. It doesn\u2019t say it was a randomized trial.');
  const opens = (s, more) => { const r = O.check(B.parse(s), typed(s, more)); return r.opens; };
  assert.deepEqual(opens('Pill cuts risk by 50%'), ['nt', 'nc']);
  assert.deepEqual(opens('Pill cuts risk by 50%', { nt: '500' }), ['nt', 'nc']);
  assert.deepEqual(opens(DRUG, { change: 'lots' }), ['change', 'direction']);
  assert.deepEqual(opens('Drug cuts deaths by 20% and stroke by 35%, 900 people'), ['change', 'direction']);
  assert.deepEqual(opens('Coffee is good for you'), []);
});

test('a refusal isn\u2019t joined by a line about what was read', () => {
  const how = (s, more) => O.how(typed(s, more), B.parse(s));
  for (const s of ['Processed meat raises bowel cancer risk 18% per 50g a day, 500,000 people', 'Pill cuts risk from 4% to 2% in 20,000 people', 'Weekly shot cuts body weight by 15% in trial of 1,961 adults', '35% of teens say they sleep less than eight hours. 5,000 teens']) assert.equal(how(s), '', s);
  assert.match(how('Drug cuts deaths by 20% and stroke by 35%, 900 people'), /^This gives two percentages, 20% and 35%/); // this one can be fixed in the boxes
  assert.match(how('Weekly shot cuts body weight by 15% in trial of 1,961 adults', { change: '15' }), /^Read as 15% lower risk/);
});

test('the last word when no one answers: one headline, two very different numbers', () => {
  const last = s => { const r = ready(s); return O.last(r, B.count(r.claim)); };
  assert.equal(last(DRUG), 'No answer? Then \u201c9% lower\u201d is half a fact. It fits 71 people helped in every 10,000, and it fits 949.');
  assert.match(last('Hormone pills raise breast cancer risk 26%, trial of 16,608 women'), /\u201c26% higher\u201d is half a fact\. It fits [\d,]+ harmed in every 10,000, and it fits [\d,]+\./);
  assert.match(last('Breathing setting cuts odds of lung trouble by 58%, trial of 145 treated patients and 147 controls'), /\u201c58% lower odds\u201d/);
});

test('a refusal always comes with words', () => {
  for (const s of ['', 'Coffee is good', 'Pill cuts risk by 50%', 'Death rate fell from 4% to 2%, 900 people', 'Cut by 20%, 5% and 30%, 900 people', 'cut risk 9% (95% CI 3% to 15%), 900 people']) {
    const reading = B.parse(s), r = O.check(reading, O.fields(reading));
    if (r.problem) assert.ok(r.words.length > 20, s);
  }
});

test('each stop of the slider is a real result, from the lowest to the highest', () => {
  const r = ready(DRUG), all = B.count(r.claim), stops = O.stops(B.points(r.claim), all, 301);
  assert.equal(stops.length, 301);
  assert.deepEqual([stops[0].c, stops[0].t], [all.least.c, all.least.t]);
  assert.deepEqual([stops[300].c, stops[300].t], [all.most.c, all.most.t]);
  for (let i = 1; i < stops.length; i++) assert.ok(stops[i].helped >= stops[i - 1].helped, 'never goes back at ' + i);
  for (const s of stops) {
    assert.ok(Math.abs(B.per10k(s.c, r.claim.nc, s.t, r.claim.nt) - s.helped) < 1e-9);
    assert.equal(Math.round(100 * (1 - s.t / r.claim.nt / (s.c / r.claim.nc))), 9);
  }
});

test('a headline with few results still gets a full slider', () => {
  const r = ready('Breathing setting cuts odds of lung trouble by 58%, trial of 292 patients'), all = B.count(r.claim), stops = O.stops(B.points(r.claim), all, 301);
  assert.equal(stops.length, 301);
  assert.ok(stops.every(s => s.c >= 0));
});

test('the city gets whole windows that never pass 10,000', () => {
  const helped = ready(DRUG), harmed = ready('Hormone pills raise breast cancer risk 26%, trial of 16,608 women');
  assert.deepEqual(O.people(helped, { c: 1613, t: 1463 }), { still: 1454, changed: 149, maybe: 0, kind: 'helped' });
  const more = O.people(harmed, { c: 124, t: 166 });
  assert.equal(more.still, Math.round(124 / 8304 * 10000));
  assert.equal(more.kind, 'harmed');
  const wide = O.people(helped, { treated: [0.9, 1], risk: [1, 1], helped: [900, 4000] });
  assert.ok(wide.still + wide.changed + wide.maybe <= 10000);
  assert.equal(wide.maybe, 3100);
});

test('the interval of a real trial leaves the published number inside', () => {
  const r = ready(DRUG), got = O.interval('0.85 to 0.97', r);
  assert.equal(got.problem, undefined);
  assert.equal(got.parts.length, 1);
  const real = B.per10k(1613, 10067, 1463, 10060);
  assert.ok(got.helped[0] <= real && real <= got.helped[1], got.helped.join());
  assert.ok(got.left.total > 0 && got.left.total < 502909);
});

test('an odds ratio can leave two risks, and picking one narrows the sky', () => {
  const r = ready('Breathing setting cuts odds of lung trouble by 58%, trial of 292 patients', { nc: '147', nt: '145' }), got = O.interval('0.18 to 0.99', r);
  assert.equal(got.problem, undefined);
  assert.equal(got.parts.length, 2);
  for (const part of got.parts) assert.equal(part.clue.kind, 'side');
});

test('intervals Baseline can’t use are refused in words, with the count as the way on when it helps', () => {
  const r = ready(DRUG);
  const words = (s, claim = r) => { const got = O.interval(s, claim); assert.ok(got.problem && got.words.length > 20, s + ' ' + got.problem); return got; };
  assert.equal(words('about one').problem, 'not-an-interval');
  assert.equal(words('0.8 to 1.0').problem, 'too-coarse');
  assert.equal(words('0.8 to 1.0').ask, true);
  assert.equal(words('0.20 to 0.30').problem, 'ratio-outside');
  const villages = ready('Nets cut malaria risk by 30% in cluster randomized trial of 9,000 people');
  assert.equal(words('0.60 to 0.82', villages).problem, 'cluster');
  const pooled = ready('Drug cuts deaths by 9%, meta-analysis of 20,127 patients');
  assert.equal(words('0.85 to 0.97', pooled).problem, 'pooled');
});

test('an interval that includes no change says so and never says helped', () => {
  const got = O.interval('0.80 to 1.04', ready(DRUG));
  assert.equal(got.none, true);
  assert.ok(got.parts.length >= 1);
});

test('a count answers the question, typed any way', () => {
  const r = ready(DRUG);
  for (const [n, of] of [['1,613', '10,064'], ['1613 of 10064', ''], ['1613 out of 10,064', '5']]) {
    const got = O.answer(n, of, r);
    assert.equal(got.problem, undefined, n);
    assert.equal(got.left.risk[0], 1613 / 10064);
  }
  const part = O.answer('16%', '10,064', r);
  assert.ok(part.left.total > 1 && part.left.risk[0] >= 0.155 && part.left.risk[1] < 0.165);
  for (const [n, of] of [['', '10,064'], ['lots', '10,064'], ['20,000', '10,064'], ['3', '10,064'], ['140%', '10,064'], ['-4', '100']]) assert.ok(O.answer(n, of, r).words.length > 20, n);
});

test('the sentence a headline could have said names what happened when it’s known', () => {
  const r = ready(DRUG);
  assert.equal(O.sentence(r, { parts: [{ risk: [0.14, 0.22], treated: [0.12, 0.2] }], helped: [107, 209] }),
    'In a study of 20,127 people, about 14 to 22 in every 100 in the comparison group died, and about 12 to 20 in every 100 in the treated group did. So 107 to 209 of every 10,000 treated were helped.');
  assert.equal(O.sentence(r, { parts: [{ risk: [0.16, 0.16], treated: [0.15, 0.15] }], helped: [1, 1] }, true).includes('comparison group died, and 15 in every 100'), true);
  assert.equal(O.sentence(r, { parts: [{ risk: [0.16, 0.24], treated: [0, 0] }, { risk: [0.8, 0.88], treated: [0, 0] }], helped: [900, 1500] }),
    'In a study of 20,127 people, either 16 to 24 or 80 to 88 in every 100 in the comparison group died. Whichever it was, 900 to 1,500 of every 10,000 treated were helped.');
});

test('the key to the city says who each window is', () => {
  const r = ready(DRUG), text = (read, p) => O.key(read, p).map(row => row.part + ': ' + row.text);
  assert.deepEqual(text(r, { still: 1454, changed: 149, maybe: 0, kind: 'helped' }), ['changed: 149 helped', 'still: 1,454 died even so']);
  assert.deepEqual(text(r, { still: 1632, changed: 108, maybe: 100, kind: 'helped' }), ['changed: 108 helped', 'maybe: Up to 100 more helped', 'still: 1,632 died even so']);
  assert.deepEqual(text(r, { still: null, changed: 0, maybe: 0, kind: 'helped' }), ['changed: Under 1 helped']);
  const other = ready(DRUG, { trial: false });
  assert.deepEqual(text(other, { still: 1454, changed: 149, maybe: 0, kind: 'neutral' }), ['changed: 149 fewer', 'still: 1,454 died either way']);
});

test('the answer always says how far chance reaches', () => {
  const r = ready(DRUG), got = O.interval('0.85 to 0.97', r);
  assert.match(O.doubts(r, got), /^This range doesn.t count luck\. By the study.s own interval, the true number could be anywhere from 41 to 330 helped\./);
});

test('the people who had it anyway are given as a range, because the windows can only show its middle', () => {
  const r = ready(DRUG), got = O.interval('0.85 to 0.97', r), part = got.parts[0], p = O.people(r, { treated: part.treated, risk: part.risk, helped: got.helped });
  const still = O.key(r, p, part).find(row => row.part === 'still').text, [, a, b] = /^About ([\d,]+) to ([\d,]+) died/.exec(still);
  assert.ok(O.plain(a) <= 1454 && 1454 <= O.plain(b), still); // the trial's own count
});

test('two ends that round to one number are shown as that number everywhere', () => {
  const r = ready(DRUG);
  assert.deepEqual(O.ends([1208.6, 1209.4]), [1209]);
  assert.deepEqual(O.ends([94.2, 95.6]), [94, 96]);
  const p = O.people(r, { treated: [0.1, 0.1], risk: [0.2, 0.2], helped: [1208.6, 1209.4] });
  assert.deepEqual([p.changed, p.maybe], [1209, 0]);
  assert.match(O.sentence(r, { parts: [{ treated: [0.1, 0.1], risk: [0.2, 0.2] }], helped: [1208.6, 1209.4] }), /So 1,209 of every 10,000 treated were helped\.$/);
});

test('what chance allows is wider than the answer for the vaccine too', () => {
  const r = ready('Vaccine 95% effective in trial of 36,523 people'), got = O.interval('90.3% to 97.6%', r), [, low, high] = /from (\d+) to (\d+) helped/.exec(O.doubts(r, got));
  assert.ok(Number(low) < got.helped[0] && Number(high) > got.helped[1], low + ' to ' + high + ' against ' + got.helped);
});

test('an interval that points the other way from the headline says so, however roughly it’s printed', () => {
  const up = ready('Hormone pills raise breast cancer risk 26%, trial of 16,608 women'), down = ready(DRUG);
  for (const s of ['0.5 to 0.6', '0.52 to 0.61']) { const g = O.interval(s, up); assert.equal(g.problem, 'other-way'); assert.match(g.words, /lower risk.+headline says higher/); }
  const g = O.interval('1.05 to 1.31', down); assert.equal(g.problem, 'other-way'); assert.match(g.words, /higher risk.+headline says lower/);
  assert.equal(O.interval('1.5 to 1.9', up).problem, 'ratio-outside'); // rough, but 1.26 can't be in it
  assert.equal(O.interval('1.0 to 1.6', up).problem, 'too-coarse');
});

test('what happened to people is said in the headline’s own terms, when it’s plain which outcome is meant', () => {
  const had = { 'Coffee drinkers 20% less likely to die, study of 12,000 people finds': 'died', 'Drug cuts deaths by 9% in trial of 20,127 patients': 'died', 'Hormone pills raise breast cancer risk 26%, trial of 16,608 women': 'got breast cancer',
    'New drug cuts heart attacks by 20% in 9,000 people': 'had a heart attack', 'Risk of stroke falls 30% with new pill, 9,000 people': 'had a stroke', 'Statins cut deaths by 20% in 9,000 heart attack survivors': 'died', 'Walking lowers dementia risk by 25%, 9,000 adults': 'got dementia', 'New shot lowers chance of asthma attacks by 40%, study of 3,200 kids': 'had an asthma attack', 'Air filter cuts asthma attack risk by 20%, 900 kids': 'had an asthma attack', 'Stroke risk falls 20%': 'had a stroke', 'Coffee linked to 20% lower risk of dying early, study of 120,000 adults': 'died', 'Fewer deaths with new pill, 20% lower, 900 people': 'died', 'Drug cuts risk of stroke: 20% lower in 900 people': 'had a stroke' };
  for (const [s, words] of Object.entries(had)) assert.equal(O.happened(s), words, s);
  for (const s of ['Depression raises risk of falling by 30%, 9,000 adults', 'Diabetes drug cuts risk by 20% in 9,000 people', 'Pill cuts heart attacks and strokes by 20%, 9,000 people', 'New pill cuts risk by 50%', 'Pill cuts risk of dying from heart disease by 20%', 'Flu vaccine cuts hospital stays by 40%',
    'Cuts risk of cancer spreading by 22%, 4,000 patients', 'Lowers risk of stroke recurrence by 20%, 9,000 people', 'Cuts risk of depression relapse by 30% in trial of 424', 'Cuts risk of asthma deaths by 20%, 9,000 people'])
    assert.equal(O.happened(s), null, s);
  for (const [s, words] of [['Diet cuts cancer deaths by 20% in 9,000 people', 'died of cancer'], ['Exercise cuts risk of death or stroke by 20%', 'died or had a stroke'], ['Reduces risk of heart failure hospitalization by 26%, trial of 4,744', 'were admitted to the hospital for heart failure']]) assert.equal(O.happened(s), words, s);
  const coffee = ready('Coffee drinkers 20% less likely to die, study of 12,000 people finds');
  assert.equal(coffee.names.had, 'died');
  const p = O.people(coffee, { c: 600, t: 480 }); assert.match(O.key(coffee, p).map(r => r.text).join(), /died either way/);
  assert.equal(O.unit(coffee), 'fewer died, of every 10,000');
  assert.equal(O.unit(ready('Hormone pills raise breast cancer risk 26%, trial of 16,608 women')), 'more got breast cancer, of every 10,000 treated');
  assert.equal(O.unit(ready(DRUG)), 'people helped, of every 10,000 treated');
});

test('no one is called treated unless it was a trial', () => {
  assert.equal(O.how(typed('Coffee drinkers 20% less likely to die, study of 12,000 people finds')), 'Read as 20% lower risk, in two groups of 6,000 people. It doesn\u2019t say it was a randomized trial.');
  assert.equal(O.how(typed('Coffee drinkers 20% less likely to die, study of 12,000 people finds', { nt: '7,000', nc: '5,000' })), 'Read as 20% lower risk, in groups of 7,000 and 5,000 people. It doesn\u2019t say it was a randomized trial.');
});

/* ---------- what a first-time visitor tripped on ---------- */

test('two percentages are both named and offered, instead of "no clear change"', () => {
  const s = 'Statin cuts heart attacks by 30% and strokes by 20% in 12,000 patients', r = B.parse(s);
  assert.deepEqual(r.figures.map(f => [f.change, f.direction, f.about]), [['30', 'lower', 'Statin cuts heart attacks by 30%'], ['20', 'lower', 'strokes by 20%']]);
  assert.match(O.how(typed(s), r), /^This gives two percentages, 30% and 20%\. It gives 12,000 people in all, so this assumes two equal groups\./);
  assert.match(O.check(r, O.fields(r)).words, /two percentages, 30% and 20%\. Pick one/);
  assert.deepEqual(B.parse('Pill cuts strokes by 20% but raises bleeding by 30%, 9,000 people').figures.map(f => f.direction), ['lower', 'higher']);
  // once one is picked it reads like any other headline
  assert.match(O.how(Object.assign(O.fields(r), { change: '20', direction: 'lower' }), r), /^Read as 20% lower risk/);
  // a spread is one figure with two ends, so the visitor picks an end
  for (const s of ['Coffee lowers risk by 20% to 30% in 9,000 people', 'Coffee lowers risk by 20-30%', 'Coffee lowers risk by between 20% and 30%']) {
    assert.deepEqual(B.parse(s).figures.map(f => f.change + ' ' + f.direction), ['20 lower', '30 lower'], s);
    assert.match(B.words.problem(B.parse(s)), /^This gives a range, 20 to 30%\. Pick one end/, s);
  }
  assert.equal(B.parse('Deaths fell in 20-30% of towns').figures, undefined);
});
test('a headline with no figure never sounds like a study that found nothing', () => {
  const t = 'New pill helps hearts, trial of 9,000 people', s = O.how(typed(t), B.parse(t));
  assert.doesNotMatch(s, /no clear change/);
  assert.match(s, /^No size for the change yet/);
});
test('the visitor is told how big the group difference is in numbers that differ', () => {
  const r = ready('Hormone pills raise breast cancer risk 26%, trial of 16,608 women');
  const s = O.sentence(r, { parts: [{ risk: [0.0022, 0.0029], treated: [0.0028, 0.0034] }], helped: [5, 6] });
  assert.match(s, /about 22 to 29 in every 10,000 .* about 28 to 34 in every 10,000/);
  // they already differ here, so the smaller base stays
  assert.match(O.sentence(r, { parts: [{ risk: [0.14, 0.22], treated: [0.12, 0.2] }], helped: [107, 209] }), /14 to 22 in every 100 .* 12 to 20 in every 100/);
});
test('more harm is red in the city and the key, also when it wasn\u2019t a randomized trial', () => {
  const look = s => O.look(ready(s)), bacon = ready('Daily bacon raises bowel cancer risk by 18%, study of 90,000 adults');
  assert.equal(bacon.kind, 'neutral');
  assert.equal(O.look(bacon), 'harmed');
  const p = O.people(bacon, { c: 600, t: 708 });
  assert.equal(p.kind, 'harmed');
  assert.deepEqual(O.key(bacon, p).map(r => r.text), ['24 more', '133 got bowel cancer either way']); // the words still claim no cause
  assert.equal(look('Hormone pills raise breast cancer risk 26%, trial of 16,608 women'), 'harmed');
  assert.equal(look(DRUG), 'helped');
  assert.equal(look('Coffee lowers risk of death by 20%, study of 90,000 adults'), 'neutral');
  assert.equal(look('Therapy raises survival by 20% in trial of 900 patients'), 'neutral'); // more of a good thing
});
test('a frightening top end says what it would take to be true', () => {
  const top = s => { const r = ready(s); return O.topEnd(r, B.count(r.claim)); };
  const s = top('Birth control shot raises brain tumor risk by 50%, study of 20,000 women'), n = Number(/about (\d+) in every 100/.exec(s)[1]);
  assert.match(s, /^The top end is arithmetic, not what\u2019s likely\. It would mean about \d+ in every 100 people in the comparison group got a brain tumor\.$/);
  assert.equal(O.happened('New pill doubles risk of blood clots, 9,000 women'), 'had a blood clot');
  const c = ready('Birth control shot raises brain tumor risk by 50%, study of 20,000 women').claim, most = B.count(c).most;
  assert.equal(n, Math.round(most.c / c.nc * 100));
  assert.match(top('Pill cuts risk of stroke by 50% in trial of 20,000 people'), /nearly everyone in the comparison group had a stroke\.$/);
  assert.equal(top(DRUG), ''); // 949 at most
});

/* ---------- a headline that carries its study's numbers ---------- */
const ASTHMA = 'School asthma program lowered emergency visits by 32% in a trial of 2,400 students (risk ratio 0.68, 95% CI 0.52 to 0.89)';
test('one result with its interval is read as a headline, and the interval is typed in', () => {
  const r = ready(ASTHMA);
  assert.deepEqual([r.claim.change, r.claim.direction, r.claim.nt, r.claim.nc, r.kind, r.names.had], [32, 'lower', 1200, 1200, 'helped', 'had an emergency visit']);
  for (const [s, clue] of [
    [ASTHMA, '0.52 to 0.89'],
    ['The drug cut deaths by 9% (95% CI 3% to 15%) in a trial of 20,127 patients', '3% to 15%'],
    ['The drug lowered stroke risk (hazard ratio, 0\u00b775; 95% CI, 0\u00b764\u20130\u00b789) in a trial of 9,361 people', '0.64 to 0.89'],
    ['Pill raised odds of clots by 45%, OR 1.45 (95% CI: 1.10-1.91; P=0.01), trial of 8,000 women', '1.10 to 1.91'],
    ['Pill cut strokes by 25% in a trial of 9,000 people, 95% confidence interval 0.64 to 0.89', '0.64 to 0.89']
  ]) {
    assert.equal(O.carried(B.parse(s)), clue, s);
    const got = O.interval(clue, ready(s));
    assert.equal(got.problem, undefined, s);
  }
  assert.equal(O.carried(B.parse(DRUG)), '');
});
test('anything with more than one result, or numbers that disagree, is still a study', () => {
  for (const s of [
    'Strokes fell (HR 0.75, 95% CI 0.64 to 0.89) and deaths fell (HR 0.80, 95% CI 0.70 to 0.92) in 9,000 people',
    'Strokes fell (HR 0.75, 95% CI 0.64 to 0.89), deaths did not (HR 0.98) in 9,000 people',
    'Pill cut strokes by 40% in 9,000 people (HR 0.75, 95% CI 0.64 to 0.89)', // 40% and 0.75 aren't the same result
    'Pill cut strokes by 25% in 9,000 people (HR 0.75, 90% CI 0.64 to 0.89)', // Baseline works from 95% intervals
    'Pill cut strokes by 25% in 9,000 people (HR 0.75, 95% CI not given)',
    ASTHMA + ' ' + 'More about the study. '.repeat(30)
  ]) {
    const r = O.check(B.parse(s), typed(s));
    assert.equal(r.problem, 'study', s);
    assert.equal(O.carried(B.parse(s)), '', s);
  }
});
test('hospital stays and emergency visits are named, other visits aren\u2019t guessed', () => {
  assert.equal(O.happened('Jab cuts hospital admissions by 30%, 9,000 people'), 'were admitted to the hospital');
  assert.equal(O.happened('Jab cuts hospitalizations by 30%, 9,000 people'), 'were admitted to the hospital');
  assert.equal(O.happened('App cuts emergency room visits by 30%, 9,000 people'), 'had an emergency visit');
  assert.equal(O.happened('App cuts visits by 30%, 9,000 people'), null);
  assert.equal(O.happened('App cuts hospital admission costs by 30%, 9,000 people'), null);
});

test('a headline with its own exact ratio and interval gets the same answer as the story', () => {
  const s = 'Intensive blood pressure treatment cut heart problems by 25% in a trial of 9,361 people, hazard ratio 0.75 (95% CI 0.64 to 0.89)', r = ready(s);
  assert.equal(O.fields(B.parse(s)).rough, false);
  assert.deepEqual(O.ends(O.interval(O.carried(B.parse(s)), r).helped), [150, 196]);
  // without the interval, a hazard ratio may not match plain counts, so it still gets room, and the page says so
  const loose = ready('Treatment cut heart problems, hazard ratio 0.75, trial of 9,361 people'), got = O.interval('0.64 to 0.89', loose);
  assert.equal(loose.rough, true);
  assert.match(O.doubts(loose, got), /The range is wider because the headline\u2019s figure is treated as rough\./);
  assert.doesNotMatch(O.doubts(r, O.interval('0.64 to 0.89', r)), /wider/);
});
test('the sentence people copy says how far chance reaches', () => {
  const r = ready(DRUG), got = O.interval('0.85 to 0.97', r), s = O.sentence(r, got);
  assert.match(s, /So 107 to 209 of every 10,000 treated were helped\. Counting chance, it could be anywhere from 41 to 330\.$/);
  assert.doesNotMatch(O.doubts(r, got, true), /luck/); // said once on the screen
  const count = O.answer('1,613 of 10,067', '', r);
  assert.match(O.sentence(r, count), /were helped\. Chance could move that either way\.$/);
});

test('a pasted text is cut at every number, and nothing is lost', () => {
  const s = 'Ratio 0\u00b775 (95% CI, .64 to 0.89) in 9,361 people, and 1.07.', parts = O.cut(s);
  assert.equal(parts.map(p => p.text).join(''), s);
  assert.deepEqual(parts.filter(p => p.number).map(p => p.text), ['0\u00b775', '95', '.64', '0.89', '9,361', '1.07']);
  assert.deepEqual(O.cut(''), []);
});
