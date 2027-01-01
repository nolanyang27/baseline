'use strict';
/*
 * One run of the second version on twenty new trials, chosen by a rule fixed in
 * advance. The file's fingerprint is below, and the run stops if it has changed.
 *
 *   node tests/second.js --rehearse results/trials-20.json    trials already seen, not a fair test
 *   node tests/second.js --once FILE                          the real run, one time only
 *
 * What Baseline gets: the ratio, its kind, the interval, the total number of
 * people, and whether people or whole clinics were put in groups. Nothing else.
 * The goals are in results/rules/goals-2.md, written before the file was opened.
 */
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
for (const f of ['parse', 'count', 'recover', 'odds']) require('../js/' + f + '.js');
const B = globalThis.Baseline;

const FINGERPRINT = '490f6b1af661ec6cb36fe6944c3ff00335f1964d01db83793a410966767f1c6a';
const SAVED = path.join(__dirname, '..', 'results', 'second.md');

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const percent = v => (100 * v).toFixed(v < 0.01 ? 2 : 1) + '%';
const people = v => (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0);
const span = (r, show) => show(r[0]) + ' to ' + show(r[1]);
const within = (r, v) => v >= r[0] && v <= r[1];
const middle = list => {
  const s = [...list].sort((a, b) => a - b), m = s.length >> 1;
  return !s.length ? NaN : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function mark(t) {
  const nc = t.comparison.n, c = t.comparison.events, nt = t.treatment.n, e = t.treatment.events, all = nc + nt;
  for (const v of [nc, c, nt, e, t.ratio, t.ci_low, t.ci_high]) if (typeof v !== 'number') throw new Error(t.id + ' has a number missing');
  const odds = /^OR$|odds/i.test(t.measure), cluster = /cluster/i.test(t.design || '');
  // Decimals as printed, so "0.850" counts as three
  const decimals = Math.max(2, ...[t.ratio, t.ci_low, t.ci_high, ...((t.ratio_as_printed || []).join(' ').match(/\d*\.\d+/g) || [])].map(v => (String(v).split('.')[1] || '').length));
  const k = { ratio: t.ratio, low: t.ci_low, high: t.ci_high, decimals, adjusted: t.adjusted === true };
  const equal = { nc: Math.ceil(all / 2), nt: Math.floor(all / 2) }, kind = { measure: odds ? 'odds' : /^RR$|risk/i.test(t.measure) ? 'risk' : null, cluster };
  const r = B.workBack(equal, k, { ...kind, assumed: true }), real = B.workBack({ nc, nt }, k, kind);
  const first = odds ? { problem: 'odds ratio' } : B.recover(equal, k); // the first version, which turns odds ratios down
  const risk = c / nc, change = (e / nt - c / nc) * 10000;
  const holds = x => !!x.risks && x.risks.some(range => within(range, risk));
  return {
    id: t.id, name: t.title, url: t.url, kind: t.measure, risk, change, r, reasons: r.reasons || [],
    inside: holds(r), real: holds(real), helped: !!r.risks && within(r.change, change),
    first: !!first.risk && within(first.risk, risk), two: !!r.risks && r.risks.length === 2
  };
}

function report(rows, rehearsal, rules) {
  const n = rows.length, count = f => rows.filter(f).length, answered = rows.filter(r => r.r.risks), sure = answered.filter(r => !r.reasons.length);
  const inside = count(r => r.inside), helped = count(r => r.helped), sureInside = sure.filter(r => r.inside && r.helped).length;
  const tight = middle(answered.flatMap(r => r.r.risks.map(x => x[1] / x[0]))), names = f => rows.filter(f).map(r => r.id).join(', ') || 'none';
  const goal = (words, value, met) => '| ' + words + ' | ' + value + ' | ' + (met ? 'Met' : '**Missed**') + ' |';
  return [
    rehearsal ? '# After the fix, on trials already seen. Not a fair test' : '# The second version\u2019s one run', '',
    ...rules.map(([file, sum]) => 'SHA-256 of `js/' + file + '`: `' + sum + '`  '), '',
    '| Goal | Result | |', '|---|---|---|',
    goal('1. The true risk is inside for at least 16 of 20', inside + ' of ' + n, inside >= Math.ceil(0.8 * n)),
    goal('2. The true number helped or harmed is inside for at least 14 of 20', helped + ' of ' + n, helped >= Math.ceil(0.7 * n)),
    goal('3. The high end is typically no more than 1.5 times the low end', tight.toFixed(2) + ' times', tight <= 1.5),
    goal('4. Every result without a \u201cless certain\u201d flag has both inside', sureInside + ' of ' + sure.length, sureInside === sure.length), '',
    '- The first version on the same trials: ' + count(r => r.first) + ' of ' + n + '. It turns down all ' + count(r => /^OR$/i.test(r.kind)) + ' odds ratios.',
    '- With each trial\u2019s real group sizes: ' + count(r => r.real) + ' of ' + n + '.',
    '- Answered with two ranges, either of which could hold the risk: ' + count(r => r.two) + ' (' + names(r => r.two) + '). Counting those as misses, ' + count(r => r.inside && !r.two) + ' of ' + n + ' are inside.',
    '- Risk outside its range: ' + names(r => r.r.risks && !r.inside) + '. Number helped outside: ' + names(r => r.r.risks && !r.helped) + '.',
    '- Turned down, each counted as a miss: ' + names(r => !r.r.risks) + '.', '',
    '| Trial | Ratio | Risk worked out | Published | | Helped or harmed per 10,000 | Published | | Note |', '|---|---|---|---|---|---|---|---|---|',
    ...rows.map(r => '| ' + [
      '[' + r.name + '](' + r.url + ')', r.kind, r.r.risks ? r.r.risks.map(x => span(x, percent)).join(' or ') : 'turned down: ' + r.r.problem, percent(r.risk),
      r.inside ? 'inside' : r.r.risks ? '**outside**' : '**turned down**', r.r.risks ? span(r.r.change, people) : '', people(r.change),
      r.helped ? 'inside' : r.r.risks ? '**outside**' : '', r.reasons.length ? 'less certain: ' + r.reasons.join(', ') : ''
    ].join(' | ') + ' |'), ''
  ].join('\n');
}

function main() {
  const [mode, file] = process.argv.slice(2), rehearsal = mode === '--rehearse';
  if (!file || !rehearsal && mode !== '--once') throw new Error('Use --rehearse FILE for a dry run, or --once FILE for the real one.');
  if (!rehearsal && fs.existsSync(SAVED)) throw new Error('results/second.md exists, so the real run has already happened.');
  const bytes = fs.readFileSync(file);
  if (!rehearsal && hash(bytes) !== FINGERPRINT) throw new Error('This isn\u2019t the file that was locked. Nothing was run.');
  const rows = JSON.parse(bytes).trials.map(mark);
  const rules = ['recover.js', 'odds.js'].map(f => [f, hash(fs.readFileSync(path.join(__dirname, '..', 'js', f)))]);
  const text = report(rows, rehearsal, rules);
  console.log(text);
  if (rehearsal) return;
  fs.writeFileSync(SAVED, text);
  const row = r => ({ name: r.name, kind: r.kind, truth: r.risk, ranges: r.r.risks || null, inside: r.inside, helped: r.helped, change: r.r.change || null, published: r.change, first: r.first, unsure: r.reasons.length > 0, problem: r.r.problem || null });
  fs.writeFileSync(path.join(__dirname, '..', 'results', 'second.json'), JSON.stringify({ trials: rows.map(row) }, null, 1) + '\n');
}

try { main(); } catch (e) { console.error(e.message); process.exitCode = 1; }
