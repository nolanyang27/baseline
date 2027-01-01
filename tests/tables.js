'use strict';
/*
 * Made-up tables for checking the odds rule, with the two intervals papers print.
 * woolf: the logistic-regression one. exact: the one usually printed beside
 * Fisher's test, from the noncentral hypergeometric distribution.
 */
const lf = [0, 0];
const logFactorial = n => { for (let i = lf.length; i <= n; i++) lf.push(lf[i - 1] + Math.log(i)); return lf[n]; };
const choose = (n, k) => logFactorial(n) - logFactorial(k) - logFactorial(n - k);

function woolf({ c, nc, t, nt }) {
  if (!Math.min(c, t, nc - c, nt - t)) return null;
  const ratio = t * (nc - c) / (c * (nt - t)), s = Math.sqrt(1 / c + 1 / (nc - c) + 1 / t + 1 / (nt - t));
  return { ratio, low: ratio * Math.exp(-1.96 * s), high: ratio * Math.exp(1.96 * s) };
}

function exact(table) {
  const { c, nc, t, nt } = table, w = woolf(table);
  if (!w) return null;
  const k = c + t, from = Math.max(0, k - nc), to = Math.min(k, nt), logs = [];
  for (let x = from; x <= to; x++) logs.push(choose(nt, x) + choose(nc, k - x));
  // The chance of t or more (up), or t or fewer, when the log odds ratio is b
  const tail = (b, up) => {
    const all = logs.map((v, i) => v + (from + i) * b), top = Math.max(...all);
    let part = 0, whole = 0;
    all.forEach((v, i) => { const e = Math.exp(v - top); whole += e; if (up ? from + i >= t : from + i <= t) part += e; });
    return part / whole;
  };
  const solve = up => {
    let a = -12, b = 12;
    for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if ((tail(m, up) < 0.025) === up) a = m; else b = m; }
    return Math.exp((a + b) / 2);
  };
  return { ratio: w.ratio, low: solve(true), high: solve(false) };
}

const print = (k, d = 2) => k && { ratio: Number(k.ratio.toFixed(d)), low: Number(k.low.toFixed(d)), high: Number(k.high.toFixed(d)), decimals: d };

module.exports = { woolf, exact, print };
