'use strict';
// "Paste a study": what a reader found becomes lit numbers, boxes to correct and one answer.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
for (const f of ['parse', 'count', 'recover', 'odds', 'agree', 'printed', 'words', 'own-read', 'study-read', 'trials']) require(path.join(__dirname, '../js', f + '.js'));
const B = globalThis.Baseline, S = B.study;
const SPRINT = { outcome: 'Stroke', type: 'hazard', ratio: '0.75', low: '0.64', high: '0.89', p: '<0.001', nt: '4,678', nc: '4,683', et: '', ec: '', trial: true };
const solve = more => S.solve(Object.assign({}, SPRINT, more));
const TEXT = 'In all, 4678 people got the drug and 4683 did not (hazard ratio, 0.75; 95% CI, 0.64\u20130.89). Stroke fell 25.5% in 1,234 others.';
const at = s => [TEXT.indexOf(s), TEXT.indexOf(s) + s.length];

test('the text is cut at every number, and what the reader found is marked where it stands', () => {
  const parts = S.cut(TEXT, { nt: at('4678'), ratio: at('0.75'), low: at('0.64') });
  assert.equal(parts.map(p => p.text).join(''), TEXT);
  assert.deepEqual(parts.filter(p => p.field).map(p => [p.field, p.text]), [['nt', '4678'], ['ratio', '0.75'], ['low', '0.64']]);
  const numbers = parts.filter(p => p.number).map(p => p.text);
  assert.deepEqual(numbers, ['4678', '4683', '0.75', '95', '0.64', '0.89', '25.5', '1,234']);
  for (const p of parts) assert.equal(TEXT.slice(p.start, p.end), p.text);
});

test('a span that covers more than the number, overlaps another or falls outside the text breaks nothing', () => {
  const whole = spans => { const parts = S.cut(TEXT, spans); assert.equal(parts.map(p => p.text).join(''), TEXT); return parts.filter(p => p.field).map(p => p.field); };
  assert.deepEqual(whole({ p: at('ratio, 0.75') }), ['p']);
  assert.deepEqual(whole({ low: at('0.64\u20130.89'), high: at('0.89') }), ['low']);
  assert.deepEqual(whole({ nt: [5000, 5004], nc: [-4, 2], ec: [9, 9], et: null }), []);
  assert.deepEqual(S.cut('', {}), []);
});

test('a box is filled only when the reader is sure, and the rest are asked for by name', () => {
  const r = { outcome: 'stroke', type: 'hazard', ratio: '0.75', low: '0.64', high: '0.89', level: 95, p: '<0.001', nt: 4678, nc: 4683, et: null, ec: null, ask: ['nc'], spans: { nc: at('4683'), nt: at('4678') } };
  const b = S.boxes(r, true);
  assert.deepEqual([b.values.nt, b.values.nc, b.values.ratio, b.values.trial, b.values.type], ['4,678', '', '0.75', true, 'hazard']);
  assert.deepEqual(b.ask, ['nc']);
  assert.deepEqual(Object.keys(b.spans), ['nt']);
  assert.match(S.asks(b.ask), /comparison group/);
  const none = S.boxes(Object.assign({}, r, { ratio: null, ask: [] }), null);
  assert.deepEqual(none.ask, ['ratio', 'trial']);
  assert.equal(none.values.trial, false);
  const level = S.boxes(Object.assign({}, r, { level: 99, ask: ['level'] }), true);
  assert.deepEqual([level.values.low, level.values.high, level.ask], ['', '', ['low', 'high']]);
  assert.match(S.asks(level.ask, 99), /99%/);
  // results the reader kept apart, because the 95% formula can't work them back
  assert.equal(S.leftOut([{ reason: 'level', level: 90, ratio: '0.72', low: '0.60', high: '0.86' }]), 'Left out: 0.72, which has a 90% interval.');
  assert.equal(S.leftOut([{ reason: 'level', level: 90, ratio: '0.72' }, { reason: 'level', level: 99, ratio: '0.84' }, { reason: 'level', level: 99, ratio: '0.83' }]),
    'Left out: 0.72, which has a 90% interval, and 0.84 and 0.83, which have 99% intervals.');
  assert.equal(S.leftOut(undefined), '');
});

test('SPRINT gives the same answer here as from the headline and its interval', () => {
  const r = solve(), k = B.parse('Drug cuts risk by 25% in randomized trial of 9,361 people');
  assert.equal(r.problem, undefined);
  assert.deepEqual(r.got.helped.map(Math.round), B.workOut([B.readRow(SPRINT)], { nc: 4683, nt: 4678 }, {})[0].exact.map(Math.round));
  assert.equal(r.read.kind, 'helped');
  assert.deepEqual([r.got.left.total, B.count(r.read.claim).total], [225, 109504]);
  assert.equal(k.change, r.read.claim.change + '');
  assert.match(B.own.sentence(r.read, r.got), /^In a study of 9,361 people, about .+ in the comparison group had a stroke, and about .+ did\. So 150 to 196 of every 10,000 treated were helped\. Counting chance, it could be anywhere from 68 to 280\.$/);
});

test('every trial Baseline lists gets the same answer typed as a study', () => {
  let n = 0;
  for (const t of B.trials) {
    if (t.type === 'odds' || !t.low) continue;
    const r = S.solve({ outcome: 'death', type: t.type, ratio: t.ratio.toFixed(2), low: t.low.toFixed(2), high: t.high.toFixed(2), p: '', nt: String(t.nt), nc: String(t.nc), et: '', ec: '', trial: true });
    const row = B.workOut([B.readRow({ name: 'x', ratio: t.ratio.toFixed(2), low: t.low.toFixed(2), high: t.high.toFixed(2), p: '' })], { nc: t.nc, nt: t.nt }, {})[0];
    if (r.problem) { assert.ok(['misprint', 'unusable'].includes(row.state), t.id); continue; }
    if (row.state === 'none') { assert.ok(r.got.none, t.id); continue; }
    n++;
    for (const i of [0, 1]) assert.ok(Math.abs(r.got.helped[i] - row.exact[i]) < 1, t.id + ' ' + r.got.helped + ' ' + row.exact);
  }
  assert.ok(n > 10, 'only ' + n);
});

test('numbers that can’t all be right stop here, with the one that stands out', () => {
  const r = solve({ high: '0.98' });
  assert.equal(r.problem, 'misprint');
  assert.match(r.words, /high end of the interval is the odd one out/);
  assert.equal(r.box, 'high');
});

test('what’s missing or wrong names its box', () => {
  const no = more => { const r = solve(more); assert.ok(r.words.length > 20); return [r.problem, r.box]; };
  assert.deepEqual(no({ ratio: '' }), ['missing', 'ratio']);
  assert.deepEqual(no({ nc: '' }), ['size', 'nc']);
  assert.deepEqual(no({ nt: 'many' }), ['size', 'nt']);
  assert.deepEqual(no({ nt: '900,000', nc: '900,000' }), ['too-many', 'nt']);
  assert.deepEqual(no({ low: '0.95' }), ['backwards', 'low']);
});

test('an interval that includes no change helps no one', () => {
  const r = solve({ ratio: '0.95', low: '0.80', high: '1.13', p: '' });
  assert.equal(r.got.none, true);
  const same = solve({ ratio: '1.00', low: '0.85', high: '1.18', p: '' });
  assert.equal(same.got.none, true);
});

test('an odds ratio may leave two answers, as it does from a headline', () => {
  const r = solve({ type: 'odds', ratio: '0.42', low: '0.18', high: '0.99', p: '0.047', nt: '145', nc: '147' });
  assert.equal(r.got.parts.length, 2);
  assert.equal(r.read.claim.measure, 'odds');
});

test('helped and harmed are said only of a randomized trial with a bad outcome', () => {
  assert.equal(solve({ trial: false }).read.kind, 'neutral');
  assert.equal(solve({ outcome: 'Survival at one year' }).read.kind, 'neutral');
  assert.equal(solve({ outcome: '' }).read.kind, 'neutral');
  assert.equal(solve({ ratio: '1.29', low: '1.02', high: '1.63', p: '' }).read.kind, 'harmed');
});

test('a ratio with one decimal stands for everything that rounds to it', () => {
  const r = solve({ ratio: '0.8', low: '0.68', high: '0.94', p: '' });
  assert.equal(r.problem, undefined);
  assert.deepEqual([r.read.claim.lo / r.read.claim.scale, r.read.claim.hi / r.read.claim.scale], [0.15, 0.25]);
});

test('counts the study prints are set beside the answer, inside or not', () => {
  const r = solve({ et: '243', ec: '319' });
  assert.equal(r.printed, 'The study\u2019s own counts, 243 of 4,678 and 319 of 4,683, give 162 of every 10,000. That\u2019s inside this range.');
  assert.match(solve({ et: '100', ec: '319' }).printed, /outside this range/);
  assert.equal(solve().printed, '');
  assert.equal(solve({ et: '9000', ec: '319' }).printed, '');
});

test('an outcome Baseline has plain words for uses them, and any other keeps its name', () => {
  const say = outcome => { const r = solve({ outcome }); return B.own.sentence(r.read, r.got); };
  assert.match(say('Death from any cause'), /comparison group died, and/);
  assert.match(say('Major heart or blood vessel problem'), /had the outcome \(major heart or blood vessel problem\), and/);
});
