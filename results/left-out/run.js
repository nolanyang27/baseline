'use strict';
/*
 * The number the summary left out: 16 trial summaries from June 2026 that print a ratio and a
 * 95% interval, but not how common the outcome was in the comparison group.
 *
 *   node results/left-out/run.js answers             writes answers.md, before any paper is opened
 *   node results/left-out/run.js score counts.csv    marks those answers against the papers' counts
 *
 * inputs.json holds only what each summary prints. counts.csv has the columns
 *   pmid,c,nc,t,nt,note    c of nc had the outcome in the comparison group, t of nt in the other
 * and c is empty when the paper gives no usable count, or wasn't read or used, which the note then starts with.
 * The rules are in README.md.
 */
const fs = require('node:fs'), path = require('node:path'), here = f => path.join(__dirname, f);
for (const f of ['parse', 'count', 'recover', 'odds']) require('../../js/' + f + '.js');
const B = globalThis.Baseline, trials = JSON.parse(fs.readFileSync(here('inputs.json'), 'utf8'));
const within = (r, v) => v >= r[0] && v <= r[1];
const percent = v => (100 * v).toFixed(1) + '%', people = v => (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(0);
const span = (r, show) => show(r[0]) + ' to ' + show(r[1]);
const middle = l => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

const sizes = t => t.total ? { nc: Math.ceil(t.total / 2), nt: Math.floor(t.total / 2) } : { nc: t.nc, nt: t.nt };
function work(t) {
  const k = { ratio: +t.ratio, low: +t.low, high: +t.high, decimals: t.ratio.split('.')[1].length, adjusted: !!t.adjusted };
  return B.workBack(sizes(t), k, { measure: { odds: 'odds', risk: 'risk' }[t.kind] || null, assumed: !!t.total });
}

// The standard formula for the kind of ratio the study names, with every printed digit's rounding carried through
function roots(width, w) {
  const out = [], N = 20000;
  let before = width(.01 / N) - w, at = .01 / N;
  for (let i = 1; i < N; i++) {
    const p = i / N, now = width(p) - w;
    if (before * now <= 0) {
      let a = at, b = p;
      for (let j = 0; j < 60; j++) { const m = (a + b) / 2; if ((width(m) - w) * before > 0) a = m; else b = m; }
      out.push((a + b) / 2);
    }
    before = now; at = p;
  }
  return out;
}
function standard(t) {
  const { nc, nt } = sizes(t), u = .5 * 10 ** -t.ratio.split('.')[1].length, found = [];
  for (const dr of [-u, 0, u]) for (const dl of [-u, 0, u]) for (const dh of [-u, 0, u]) {
    const R = +t.ratio + dr, w = (Math.log((+t.high + dh) / (+t.low + dl)) / 3.92) ** 2, q = p => R * p / (1 - p + R * p);
    if (t.kind === 'odds') found.push(roots(p => 1 / (nc * p * (1 - p)) + 1 / (nt * q(p) * (1 - q(p))), w));
    else found.push([(1 / nc + 1 / (R * nt)) / (w + (t.kind === 'risk' ? 1 / nc + 1 / nt : 0))]);
  }
  const most = Math.max(...found.map(f => f.length));
  return Array.from({ length: most }, (_, i) => { const v = found.filter(f => f.length === most).map(f => f[i]); return [Math.min(...v), Math.max(...v)]; });
}

const rows = trials.map(t => ({ t, r: work(t), simple: standard(t) }));
const answer = r => r.risks ? r.risks.map(x => span(x, percent)).join(' or ') : 'turned down: ' + r.problem;
const change = r => !r.risks ? '' : r.crosses ? 'no clear difference' : span(r.change, people);
const name = t => '[' + t.treatment + ' against ' + t.comparison + '](' + t.url + ')';
const wide = list => middle(list.flatMap(l => l.map(x => x[1] / x[0]))).toFixed(2);

function answers() {
  return ['# Baseline\u2019s answers, written before any of the 16 papers was opened', '',
    'Made by `node results/left-out/run.js answers`. The rules and goals are in [README.md](README.md).', '',
    '| Place | Trial | Outcome | Printed ratio | People | How many had the outcome in the comparison group | More or fewer with the treatment, per 10,000 | The standard formula |',
    '|---|---|---|---|---|---|---|---|',
    ...rows.map(({ t, r, simple }) => '| ' + [t.place, name(t), t.outcome, t.kind + ' ' + t.ratio + ', ' + t.low + ' to ' + t.high,
      t.total ? t.total + ', split evenly' : t.nc + ' and ' + t.nt, '**' + answer(r) + '**', change(r), simple.map(x => span(x, percent)).join(' or ') || 'no answer'].join(' | ') + ' |'), '',
    'The high end is typically ' + wide(rows.filter(x => x.r.risks).map(x => x.r.risks)) + ' times the low end. For the standard formula it\u2019s ' + wide(rows.map(x => x.simple)) + ' times.', ''].join('\n');
}

function score(file) {
  const [head, ...lines] = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/);
  if (!head.startsWith('pmid,c,nc,t,nt')) throw new Error('counts.csv needs the columns pmid,c,nc,t,nt,note');
  const found = new Map(lines.map(l => { const [pmid, c, nc, t, nt, ...note] = l.split(','); return [pmid, { c, nc, t, nt, note: note.join(',').replace(/^"|"$/g, '') }]; }));
  const marked = rows.map(x => {
    const n = found.get(x.t.pmid);
    if (!n) throw new Error('No row for ' + x.t.pmid);
    const has = n.c !== '' && +n.nc > 0, risk = has ? n.c / n.nc : null, both = has && n.t !== '' && +n.nt > 0, real = both ? (n.t / n.nt - risk) * 10000 : null;
    return Object.assign({}, x, { n, has, risk, real, two: !!x.r.risks && x.r.risks.length > 1, clear: !!x.r.risks && !x.r.crosses,
      inside: has && !!x.r.risks && x.r.risks.some(s => within(s, risk)), simpleIn: has && x.simple.some(s => within(s, risk)),
      helped: both && !!x.r.risks && !x.r.crosses && within(x.r.change, real) });
  });
  const known = marked.filter(x => x.has), count = (l, f) => l.filter(f).length, n = known.length, diff = known.filter(x => x.clear && x.real != null);
  const need = Math.ceil(n * .75), needDiff = Math.ceil(diff.length * .7), inside = count(known, x => x.inside), helped = count(diff, x => x.helped);
  const sure = known.filter(x => x.r.risks && !x.r.reasons.length), names = l => l.map(x => x.t.place).join(', ') || 'none';
  const of = l => count(l, x => x.inside) + ' of ' + l.length;
  const factor = middle(rows.filter(x => x.r.risks).flatMap(x => x.r.risks.map(s => s[1] / s[0])));
  const best = Math.max(...known.map(a => count(known, b => b.risk >= a.risk && b.risk <= a.risk * factor)));
  const goal = (words, value, met) => '| ' + words + ' | ' + value + ' | ' + (n < 10 ? 'Too few to say' : met ? 'Met' : '**Missed**') + ' |', why = x => /^not read/i.test(x.n.note) ? 'not read' : /^count not used/i.test(x.n.note) ? 'count not used' : 'no usable count', not = s => names(marked.filter(x => !x.has && why(x) === s));
  return ['# What the 16 papers counted, against Baseline\u2019s answers', '',
    'Made by `node results/left-out/run.js score results/left-out/counts.csv`. The rules and goals are in [README.md](README.md), and the answers were published first, in [answers.md](answers.md). No person has reviewed the marks.', '',
    n + ' of the 16 papers could be checked. No usable count: ' + not('no usable count') + '. Count not used, because of its license: ' + not('count not used') + '. Not read, because the publisher reserves text and data mining: ' + not('not read') + '.', '', '| Goal | Result | |', '|---|---|---|',
    goal('1. The counted share is inside for at least three in four papers with a count (' + need + ' of ' + n + ')', inside + ' of ' + n, inside >= need),
    goal('2. The counted difference is inside for at least seven in ten, where the interval shows a clear difference (' + needDiff + ' of ' + diff.length + ')', helped + ' of ' + diff.length, helped >= needDiff), '',
    '- Counting two-range answers as misses: ' + count(known, x => x.inside && !x.two) + ' of ' + n + '.',
    '- Without places 79 and 139, which give the share away to a reader who does some algebra: ' + of(known.filter(x => !x.t.algebra)) + '.',
    '- Without place 124, whose odds ratio covers repeated answers from the same people: ' + of(known.filter(x => x.t.place !== 124)) + '.',
    '- The ones that print a median time for the same outcome: ' + of(known.filter(x => x.t.median)) + '. The rest: ' + of(known.filter(x => !x.t.median)) + '.',
    '- Without a \u201cless certain\u201d flag: ' + of(sure) + '.',
    '- The standard formula for each kind of ratio: ' + count(known, x => x.simpleIn) + ' of ' + n + '.',
    '- The best single range, as wide as Baseline\u2019s typical one and picked with hindsight, for every trial: ' + best + ' of ' + n + '.',
    '- Outside: ' + names(known.filter(x => x.r.risks && !x.inside)) + '. Turned down: ' + names(known.filter(x => !x.r.risks)) + '.', '',
    '| Place | Trial | Baseline\u2019s answer | The paper\u2019s count | | More or fewer per 10,000 | The paper\u2019s | | Standard formula | Where the count is |', '|---|---|---|---|---|---|---|---|---|---|',
    ...marked.map(x => '| ' + [x.t.place, name(x.t), answer(x.r), x.has ? x.n.c + ' of ' + x.n.nc + ', ' + percent(x.risk) : why(x), !x.has ? '' : x.inside ? 'inside' : x.r.risks ? '**outside**' : '**turned down**',
      change(x.r), x.real == null ? '' : people(x.real), !x.clear || x.real == null ? '' : x.helped ? 'inside' : '**outside**', !x.has ? '' : x.simpleIn ? 'inside' : 'outside', x.n.note].join(' | ') + ' |'), ''].join('\n');
}

const [what, file] = process.argv.slice(2);
if (what === 'answers') { fs.writeFileSync(here('answers.md'), answers()); console.log(answers()); }
else if (what === 'score' && file) { const s = score(file); fs.writeFileSync(here('score.md'), s); console.log(s); }
else console.log('node results/left-out/run.js answers, or score FILE');
