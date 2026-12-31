/*
 * The one run on the sets kept aside. Each set's fingerprint was written down
 * before this code was frozen, and the run stops if a file has changed.
 *
 *   node tests/final.js --rehearse                         the open trials, as a dry run
 *   node tests/final.js --once --trials A --extra B --headlines C --key D    the real run, one time only
 *
 * What the rule gets: the ratio, the interval and the total number of people.
 * The published counts are used only to mark it. Every result is listed.
 * A hit means it gave a range and the true risk is inside. A refusal is a miss
 * and stays in the count, but is listed by itself too.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
for (const f of ['parse', 'count', 'recover', 'agree', 'trials', 'words']) require('../js/' + f + '.js');
const { recoverV1 } = require('./recover-v1.js');
const B = globalThis.Baseline;

const FINGERPRINTS = {
  trials: '6fe42ba18d0881b9acdd18193ba834c4ebc0fc7b561eded755b252b9d83390b3',
  extra: 'fbc324011e53af8ed3159c9f509b77642b5a4a8315a11f42d7cd3571b12a393a',
  headlines: '9069f88831ab6ad28c6031c738b9b4e199d141a9ff31c757dedc99da40ff96af',
  key: 'bcc3c94ae28f6479c8708ea74a9744277ca3690e43945c5b2e13236fdfab7562' // the answers to the headlines, written after the freeze. Its fingerprint goes here first.
};
const GUESS = 0.106; // the best single guess on the open trials, fixed beforehand

const args = process.argv.slice(2);
const option = name => args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : null;
const rehearse = args.includes('--rehearse');
const outDir = path.join(__dirname, '..', 'results');

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const percent = v => (100 * v).toFixed(v < 0.01 ? 2 : 1) + '%';
const middle = list => {
  const s = [...list].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function load(name) {
  const file = option(name);
  if (!file) return null;
  const bytes = fs.readFileSync(file);
  if (!rehearse && hash(bytes) !== FINGERPRINTS[name]) throw new Error('The ' + name + ' file isn\u2019t the one that was locked. Nothing was run.');
  const data = JSON.parse(bytes);
  return (Array.isArray(data) ? data : data.trials).map(plain);
}

// The two sets were typed in separately, so their fields have different names.
function plain(t) {
  if (!t.comparison || !t.treatment) return t;
  return {
    id: t.id, name: t.title, url: t.url, measure: t.measure, adjusted: t.adjusted === true,
    nc: t.comparison.n, c: t.comparison.events, nt: t.treatment.n, t: t.treatment.events,
    ratio: t.ratio, low: t.ci_low, high: t.ci_high, printed: (t.ratio_as_printed || []).join(' ')
  };
}

function mark(t) {
  for (const k of ['nc', 'c', 'nt', 't', 'ratio', 'low', 'high']) {
    if (typeof t[k] !== 'number') throw new Error((t.id || '?') + ' has no ' + k);
  }
  const n = t.nc + t.nt, equal = { nc: Math.ceil(n / 2), nt: Math.floor(n / 2) };
  const truth = t.c / t.nc;
  const adjusted = !!t.adjusted || /\badjusted\b/i.test(t.printed || '');
  // Decimals as printed, so "0.850" counts as three
  const decimals = Math.max(2, ...[t.ratio, t.low, t.high, ...((t.printed || '').match(/\d*\.\d+/g) || [])].map(v => (String(v).split('.')[1] || '').length));
  const k = { ratio: t.ratio, low: t.low, high: t.high, decimals, adjusted };
  if (/^OR$|odds/i.test(t.measure || t.ratio_type || '')) return refused(t, truth, 'odds ratio');
  const r = B.recover(equal, k), real = B.recover({ nc: t.nc, nt: t.nt }, k), v1 = recoverV1(equal, k);
  const holds = range => !!range && truth >= range[0] && truth <= range[1];
  return {
    id: t.id, name: t.name, url: t.study_url || t.url, truth, range: r.risk || null, problem: r.problem || null,
    inside: holds(r.risk), insideReal: holds(real.risk), insideV1: holds(v1), reasons: r.reasons || [],
    error: r.risk ? Math.abs((r.risk[0] + r.risk[1]) / 2 - truth) : null, guess: Math.abs(GUESS - truth)
  };
}

// Baseline doesn't work with odds ratios. A refusal never counts as inside.
const refused = (t, truth, problem) => ({
  id: t.id, name: t.name, url: t.study_url || t.url, truth, range: null, problem,
  inside: false, insideReal: false, insideV1: false, reasons: [], error: null, guess: Math.abs(GUESS - truth)
});

function report(title, note, rows) {
  const count = f => rows.filter(f).length, n = rows.length, ranged = rows.filter(r => r.range);
  const sure = rows.filter(r => r.range && !r.reasons.length);
  const lines = ['## ' + title, '', note, '',
    '| Trial | Worked out | Published | Result | First design | Note |', '|---|---|---|---|---|---|'];
  for (const r of rows) {
    lines.push('| ' + [
      r.url ? '[' + r.name + '](' + r.url + ')' : r.name,
      r.range ? percent(r.range[0]) + ' to ' + percent(r.range[1]) : 'refused: ' + r.problem,
      percent(r.truth), r.inside ? 'inside' : r.range ? '**outside**' : '**refused**', r.insideV1 ? 'inside' : 'outside',
      r.reasons.length ? 'less certain: ' + r.reasons.join(', ') : ''
    ].join(' | ') + ' |');
  }
  const facts = {
    n, inside: count(r => r.inside), v1: count(r => r.insideV1), real: count(r => r.insideReal),
    spread: ranged.length ? middle(ranged.map(r => r.range[1] / r.range[0])) : NaN,
    error: ranged.length ? middle(ranged.map(r => r.error)) : NaN, guess: middle(rows.map(r => r.guess)),
    sure: sure.length, sureInside: sure.filter(r => r.inside).length
  };
  const refusals = rows.filter(r => !r.range), missed = rows.filter(r => r.range && !r.inside), names = list => list.length ? ' (' + list.map(r => r.id).join(', ') + ')' : '';
  lines.push('', '- Inside the range: **' + facts.inside + ' of ' + n + '**. First design: ' + facts.v1 + ' of ' + n + '. With each trial\u2019s real group sizes: ' + facts.real + ' of ' + n + '.',
    '- Not inside: ' + missed.length + ' outside its range' + names(missed) + ', ' + refusals.length + ' refused' + names(refusals) + '. Both count as misses.',
    '- The high end is typically ' + facts.spread.toFixed(2) + ' times the low end.',
    '- The middle of the range is typically off by ' + (100 * facts.error).toFixed(1) + ' points. One fixed guess of 10.6% is typically off by ' + (100 * facts.guess).toFixed(1) + '.',
    '- Without a \u201cless certain\u201d flag: ' + facts.sureInside + ' of ' + facts.sure + ' inside.', '');
  return { lines, facts };
}

/*
 * Real headlines. The app gets the claim and the number of people exactly as
 * collected. The key says what a careful reader would take from them.
 *   Read right:  size, direction and people match the key. If the page gave no
 *                number of people, or it isn't a comparison of risk between two
 *                groups, the app has to say it can't count.
 *   Holds the truth: where both real rates are known, one of the fitting results
 *                has both, after rounding.
 */
function readHeadline(h, key) {
  const text = h.claim + '. ' + h.people, r = B.parse(text), W = B.words;
  const same = (list, v) => (list || []).some(x => Math.abs(Number(x) - Number(v)) < 1e-9);
  const canCount = key.two_group_risk && key.people && key.people.length;
  const right = canCount ? !r.problem && same(key.change, r.change) && r.direction === key.direction && same(key.people, r.people) : !!r.problem;
  let says, truth = null;
  if (r.problem) says = W.problem(r);
  else {
    const claim = B.makeClaim({ change: r.change, direction: r.direction, people: r.people, nc: r.nc, nt: r.nt, loose: r.adjusted || r.loose, within: r.within, significance: r.significance });
    const n = B.count(claim);
    says = 'Read as ' + W.changeText(claim) + ', ' + W.whole(claim.nc) + ' and ' + W.whole(claim.nt) + ' people' + (r.assumed.groups ? ' (equal groups assumed)' : '') + '. ' +
      (n.total ? W.say.fits(n.total) + ' ' + W.say.band({ helped: [n.least.helped, n.most.helped] }, claim, B.groupNames.other) + '.' : W.problems['no-fit']);
    if (key.rates && canCount) {
      const part = (s, of) => { // every count that rounds to the printed rate
        const half = 0.5 * Math.pow(10, -(String(s).split('.')[1] || '').length), per = key.rates.per;
        return [Math.max(0, Math.ceil((Number(s) - half) / per * of)), Math.floor((Number(s) + half) / per * of)];
      };
      const [a, b] = part(key.rates.comparison, claim.nc), [x, y] = part(key.rates.treated, claim.nt);
      truth = B.count(claim, [{ kind: 'comparison', low: a, high: b }, { kind: 'treated', low: x, high: y }]).total > 0;
    }
  }
  return { id: h.id, text, right, says, truth };
}

function headlineReport(rows) {
  const known = rows.filter(r => r.truth !== null), right = rows.filter(r => r.right).length, holds = known.filter(r => r.truth).length;
  const cell = s => String(s).replace(/\|/g, '/');
  return {
    facts: { n: rows.length, right, known: known.length, holds },
    lines: ['## Real headlines', '', 'Collected by a fixed rule before the code was written. What the app says about each one is printed in full.', '',
      '| Headline and people, as given | What Baseline says | Read right | Holds the truth |', '|---|---|---|---|',
      ...rows.map(r => '| ' + [cell(r.text), cell(r.says), r.right ? 'yes' : '**no**', r.truth === null ? 'not known' : r.truth ? 'yes' : '**no**'].join(' | ') + ' |'), '']
  };
}

function goals(sealed, extra, headlines) {
  const rows = [], add = (goal, value, met) => rows.push('| ' + goal + ' | ' + value + ' | ' + (met ? 'Met' : '**Missed**') + ' |');
  if (sealed) {
    const f = sealed.facts;
    add('1. The true risk is inside for at least 15 of 18', f.inside + ' of ' + f.n, f.inside >= Math.ceil(15 / 18 * f.n));
    add('2. At least 4 more than the first design', f.inside - f.v1 + ' more', f.inside - f.v1 >= 4);
    add('3. High end typically no more than 1.5 times the low end', f.spread.toFixed(2) + ' times', f.spread <= 1.5);
    add('4. Closer than a fixed guess of 10.6%', (100 * f.error).toFixed(1) + ' points against ' + (100 * f.guess).toFixed(1), f.error < f.guess);
    add('5. Every result without a flag is inside', f.sureInside + ' of ' + f.sure, f.sureInside === f.sure);
  }
  if (headlines) {
    const f = headlines.facts;
    add('6. Reads at least 15 of 20 headlines right', f.right + ' of ' + f.n, f.right >= 0.75 * f.n);
    rows.push('| 7. None marked \u201cconfident and wrong\u201d | Marked by hand from the list below | |');
    add('8. The truth is in its range wherever it\u2019s known', f.holds + ' of ' + f.known, f.holds === f.known);
  }
  if (extra) add('9. The extra set: inside for at least 16 of 20', extra.facts.inside + ' of ' + extra.facts.n, extra.facts.inside >= Math.ceil(0.8 * extra.facts.n));
  return ['## Goals, written before the run', '', '| Goal | Result | |', '|---|---|---|', ...rows, ''];
}

function main() {
  const saved = path.join(outDir, 'final.md');
  if (!rehearse) {
    if (!args.includes('--once')) throw new Error('Add --rehearse for a dry run, or --once for the real one.');
    if (fs.existsSync(saved)) throw new Error('results/final.md exists, so the real run has already happened.');
  }
  const trials = load('trials') || (rehearse ? B.trials : null), extra = load('extra'), headlines = load('headlines'), key = load('key');
  if (!headlines !== !key) throw new Error('The headlines and their key go together.');
  if (!trials) throw new Error('Name the file with --trials.');
  const sealedRows = trials.map(mark), extraRows = extra && extra.map(mark);
  const sealed = report(rehearse ? 'Dry run' : 'Eighteen sealed trials', rehearse ? 'Not a result.' :
    'Picked by a fixed rule and locked before the code was written. Sealed, not blind: whoever collected them knew the method.', sealedRows);
  const more = extraRows && report('Extra trials', 'Chosen by a rule fixed in advance. Reported by themselves and never added to the eighteen.', extraRows);
  const read = headlines && headlineReport(headlines.map(h => {
    const k = key.find(x => x.id === h.id);
    if (!k) throw new Error('No key for ' + h.id);
    return readHeadline(h, k);
  }));
  const rule = hash(fs.readFileSync(path.join(__dirname, '..', 'js', 'recover.js')));
  const text = ['# Results of the one final run', '', 'SHA-256 of `js/recover.js`: `' + rule + '`', '',
    ...goals(sealed, more, read), ...sealed.lines, ...(more ? more.lines : []), ...(read ? read.lines : [])].join('\n');
  console.log(text);
  if (rehearse) return;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(saved, text);
  const tile = r => ({ id: r.id, name: r.name, first_design: r.insideV1 ? 'hit' : 'miss', final_design: r.inside ? 'hit' : 'miss', less_certain: r.reasons.length > 0 });
  const row = r => ({ name: r.name, truth: r.truth, range: r.range, inside: r.inside, first: r.insideV1, unsure: r.reasons.length > 0 });
  fs.writeFileSync(path.join(__dirname, '..', 'js', 'results.js'), '// Written by tests/final.js after its one run.\nwindow.Baseline = window.Baseline || {};\nwindow.Baseline.results = ' +
    JSON.stringify({ trials: sealedRows.map(row), extra: (extraRows || []).map(row) }, null, 1) + ';\n');
  const tiles = rows => fs.writeFileSync(path.join(outDir, 'trial-tiles-' + rows.length + '.json'), JSON.stringify({ fake: false, trials: rows.map(tile) }, null, 1) + '\n');
  tiles(sealedRows);
  if (extraRows) tiles(extraRows);
}

try { main(); } catch (e) { console.error(e.message); process.exitCode = 1; }
