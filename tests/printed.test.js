'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['parse', 'count', 'recover', 'odds', 'agree', 'printed', 'trials', 'examples']) require('../js/' + f + '.js');
const B = globalThis.Baseline;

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

/* Typed numbers */
const typed = (ratio, low, high, p, name) => B.readRow({ name, ratio, low, high, p });

test('typed numbers are read as they were printed', () => {
  const r = typed('0.75', '.64', '0.89', 'P < 0.001', ' Stroke ');
  assert.deepEqual([r.name, r.change, r.direction, r.p], ['Stroke', '25', 'lower', { sign: '<', p: '0.001' }]);
  assert.deepEqual(r.interval.each, { ratio: 2, low: 2, high: 2 });
  assert.equal(typed('0\u00b775', '0,64', '0.89').interval.low, 0.64); // Lancet dots and decimal commas
  assert.equal(typed('1.035', '1.01', '1.06').change, '3.5');
  assert.deepEqual(typed('', '', '', ''), { empty: true });
});

test('what can\u2019t be a ratio, an interval or a p-value is sent back, with the field', () => {
  const cases = [
    [['0.75', '', '0.89'], 'missing', 'low'], [['25%', '11%', '36%'], 'percent', 'ratio'], [['abc', '0.6', '0.9'], 'not-a-ratio', 'ratio'],
    [['0', '0.6', '0.9'], 'not-a-ratio', 'ratio'], [['-0.5', '0.6', '0.9'], 'not-a-ratio', 'ratio'], [['0.75', '0.89', '0.64'], 'backwards', 'low'],
    [['0.75', '0.64', '0.89', 'tiny'], 'not-a-p', 'p'], [['0.75', '0.64', '0.89', '3'], 'not-a-p', 'p'], [['', '', '', '0.04'], 'missing', 'ratio'],
    [['1e3', '1', '2'], 'not-a-ratio', 'ratio']
  ];
  for (const [t, problem, field] of cases) assert.deepEqual(typed(...t), { problem, field }, t.join(' '));
});

test('a number that doesn\u2019t fit is never worked out', () => {
  const [r] = B.workOut([typed('0.75', '0.64', '0.98', '<0.001')], { nc: 4683, nt: 4678 });
  assert.equal(r.state, 'misprint');
  assert.deepEqual(r.agree.odd, ['high']);
  assert.equal(r.low, undefined);
  assert.equal(B.workOut([typed('1.00', '1.27', '2.51', '')], null)[0].state, 'misprint'); // outside its own interval
});

test('fit is checked without group sizes, but people wait for them', () => {
  assert.equal(B.workOut([typed('0.75', '0.64', '0.89', '<0.001')], null)[0].state, 'waiting');
  const [r] = B.workOut([typed('0.75', '0.64', '0.89', '<0.001')], { nc: 4683, nt: 4678 });
  assert.deepEqual([r.state, r.low, r.high], ['fewer', 150, 196]);
});

test('numbers printed to one decimal raise no false alarm, and aren\u2019t worked out', () => {
  const [r] = B.workOut([typed('1.35', '1.1', '1.7', '')], { nc: 58000, nt: 58000 });
  assert.deepEqual([r.agree.ok, r.state, r.problem], [true, 'unusable', 'too-coarse']);
  assert.equal(B.readInterval('1.1 to 1.7', { sign: 1, change: 35 }).rough, true);
  assert.equal(B.readInterval('0.64 to 0.89', { sign: -1, change: 25 }).rough, undefined);
});

test('an interval that includes no change says so', () => {
  assert.equal(B.workOut([typed('0.83', '0.47', '1.47', '')], { nc: 8102, nt: 8506 })[0].state, 'none');
});

test('every ready-made example reads, and only the changed one doesn\u2019t fit', () => {
  for (const e of B.printedExamples) {
    const n = s => Number(s.replace(/,/g, ''));
    const states = B.workOut(e.rows.map(([name, ...rest]) => typed(...rest, name)), { nc: n(e.nc), nt: n(e.nt) }).map(r => r.state);
    assert.equal(states.includes('misprint'), /wrong/.test(e.label), e.label);
    assert.ok(!states.includes('unusable'), e.label);
  }
});

test('typed in by hand, the open trials give the same answers as the recovery rule', () => {
  for (const t of B.trials) {
    const d = Math.max(2, ...['ratio', 'low', 'high'].map(k => (String(t[k]).split('.')[1] || '').length));
    const [r] = B.workOut([typed(t.ratio.toFixed(d), t.low.toFixed(d), t.high.toFixed(d), '')], { nc: t.nc, nt: t.nt });
    if (r.state === 'misprint') continue;
    const k = { ratio: t.ratio, low: t.low, high: t.high, decimals: d };
    assert.deepEqual(r.risk || null, r.state === 'unusable' ? null : B.workBack(t, k).risk, t.id);
    if (r.risk) assert.ok(r.risk[0] <= B.recover(t, k).risk[0] && r.risk[1] >= B.recover(t, k).risk[1], t.id); // never narrower than the first version
  }
});

test('a ratio outside its own interval never fits, however it is rounded', () => {
  for (const ratio of ['1', '1.0', '1.00', '0.5']) {
    const r = B.readRow({ name: '', ratio, low: '0.64', high: '0.89', p: '<0.001' });
    assert.equal(B.workOut([r], { nc: 4683, nt: 4678 })[0].state, 'misprint', ratio);
  }
});

test('groups too small for the interval get no answer', () => {
  const r = B.readRow({ name: '', ratio: '0.75', low: '0.64', high: '0.89', p: '' });
  const out = B.workOut([r], { nc: 3, nt: 3 })[0];
  assert.deepEqual([out.state, out.problem], ['unusable', 'impossible']);
});

test('a typed odds ratio is worked back as odds', () => {
  const row = B.readRow({ name: 'Lung trouble', ratio: '0.42', low: '0.18', high: '0.99', p: '0.047' });
  const [r] = B.workOut([row], { nc: 147, nt: 145 }, { measure: 'odds' }), truth = (18 / 147 - 8 / 145) * 10000;
  assert.equal(r.state, 'fewer');
  assert.ok(r.low <= truth && r.high >= truth, JSON.stringify(r));
});

test('every trial links to its own paper\u2019s page, not to a copy somewhere else', () => {
  const pageData = require('node:fs').readFileSync(require('node:path').join(__dirname, '../js/page-data.js'), 'utf8').split('"stories"')[0];
  const urls = [...B.trials.map(t => t.url), B.hormoneTrial.url, ...pageData.match(/"url": "[^"]+"/g).map(u => u.slice(8, -1))];
  const known = ['https://core.ac.uk/download/15032504.pdf', 'https://www.ctsu.ox.ac.uk/publications/476138']; // no PubMed page confirmed with these counts
  for (const url of urls) assert.match(known.includes(url) ? 'https://doi.org/' : url, /^https:\/\/(?:pubmed\.ncbi|pmc\.ncbi|doi\.org|www\.ncbi)/, url);
});
