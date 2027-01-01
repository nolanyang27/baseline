# Using the engine

Plain scripts with no page code in them. Each adds functions to `window.Baseline` (or `globalThis.Baseline` in Node). Load them in this order:

`parse.js`, `count.js`, `recover.js`, `odds.js`, `agree.js`, `printed.js`, and `simulate.js` if you want made-up trials.

## From a headline to what it could mean

```js
const B = window.Baseline;
const read = B.parse('New pill cuts risk by 50% in a study of 20,000 people');
// { change: '50', direction: 'lower', people: 20000, nc, nt, measure: null or 'odds', problem: null, ... }
const claim = B.makeClaim({ change: '50', direction: 'lower', people: 20000 });
const all = B.count(claim);
// all.total 500039, all.least.helped 12, all.most.helped 5049 (per 10,000 treated), all.risk [low, high]
const dots = B.points(claim) || B.sample(claim, 600000);
// { n, c: Int32Array, t: Int32Array, nc, nt }, one pair of counts for each result. sample() when there are too many.
```

If `read.problem` is set, don't count. `B.words.problem(read)` gives the sentence to show.

## From an interval to the missing risk

```js
const k = { kind: 'interval', ratio: 0.75, low: 0.64, high: 0.89, decimals: 2 };
const found = B.workBack({ nc: 4681, nt: 4680 }, k, { measure: null, cluster: false, assumed: true });
// found.problem      a refusal, or undefined
// found.risks        one range, or two for some odds ratios, as shares from 0 to 1
// found.change       [low, high] per 10,000 treated, minus for fewer
// found.crosses      the interval includes no change, so never say "helped"
// found.reasons      why it's less certain
const left = B.count(Object.assign({}, claim, { significance: 'any' }), [k]);
const answer = B.answerParts(claim, k, found, left);   // what the page shows: answer.parts[i].risk, answer.helped
const gone = B.ruledOut(claim, [k], dots);             // one byte for each dot: 0 stays, above 0 goes
```

`measure` is `'odds'` for an odds ratio, `'risk'` for a known risk ratio, and `null` when it could be a risk or a hazard ratio.

## Printed numbers

`B.readRow({ name, ratio, low, high, p })` reads what was typed, and `B.workOut(rows, { nc, nt }, { measure })` checks that the numbers fit together before it works anything out.

## What not to change

`recover.js` and `odds.js` are what the locked trials tested. Their fingerprints are in [results/rules/goals-2.md](../results/rules/goals-2.md).
