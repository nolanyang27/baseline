/*
 * Recovering the number a headline leaves out.
 *
 * A 95% confidence interval for a ratio gets its width almost entirely from how
 * many people had the outcome. So the width gives that number back.
 *
 *   width = (ln(high / low) / 3.92)^2
 *   plain risk ratio:       width = 1/c + 1/t - 1/nc - 1/nt
 *   hazard or rate ratio:   width = 1/c + 1/t
 *
 * With t = ratio * c * nt / nc, the only unknown left is c. A reader can't tell
 * which formula a study used, so both are solved and the full span is kept.
 * The printed figures are rounded, so both ends of that rounding are carried
 * through too.
 *
 * Sources: Cochrane Handbook, technical supplement to chapter 10 (first
 * formula); Tierney and others, 2007 (second). Di Pietrantonj, 2006, describes
 * a similar idea for odds ratios.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};

  const Z = 3.92; // twice 1.96

  const decimalsOf = v => (String(v).split('.')[1] || '').length;

  // Half of the last printed decimal, with two decimals as the least.
  function halfStep(k) {
    const d = k.decimals != null ? k.decimals
      : Math.max(decimalsOf(k.ratio), decimalsOf(k.low), decimalsOf(k.high));
    return 0.5 * Math.pow(10, -Math.max(2, d));
  }

  const widthOf = (low, high) => Math.pow(Math.log(high / low) / Z, 2);

  // The narrowest and widest interval that would print as this one.
  function widthRange(k) {
    const u = halfStep(k);
    return [
      k.high - u > k.low + u ? widthOf(k.low + u, k.high - u) : 0,
      k.low - u > 0 ? widthOf(k.low - u, k.high + u) : Infinity
    ];
  }

  // Why an interval can't be used, or null.
  function intervalProblem(k) {
    if (!(k.low > 0) || !(k.high > k.low)) return 'not-an-interval';
    if (k.ratio < k.low || k.ratio > k.high) return 'ratio-outside';
    if (k.low - halfStep(k) <= 0) return 'too-coarse';
    return null;
  }

  // The middle of an interval, on a ratio scale, should round to the ratio.
  function middleAgrees(k) {
    const u = halfStep(k);
    return Math.sqrt((k.low - u) * (k.high - u)) <= k.ratio + u &&
           Math.sqrt((k.low + u) * (k.high + u)) >= k.ratio - u;
  }

  /*
   * recover(groups, interval)
   *   groups    { nc, nt }
   *   interval  { ratio, low, high, decimals?, adjusted? }
   *   formula   leave out for both; 'plain' uses only the risk-ratio one
   * Returns the lowest and highest comparison risk, what that means per 10,000
   * treated, and the reasons to be less certain. impossible means the groups are
   * too small: even with everyone having the outcome, no formula gives the interval.
   */
  function recover(groups, k, formula) {
    const problem = intervalProblem(k);
    if (problem) return { problem };
    const { nc, nt } = groups;
    const u = halfStep(k);
    const plain = 1 / nc + 1 / nt;
    const out = { risk: [Infinity, 0], treated: [Infinity, 0], change: [Infinity, -Infinity], impossible: true };
    const widen = (range, v) => {
      if (v < range[0]) range[0] = v;
      if (v > range[1]) range[1] = v;
    };
    for (const w of widthRange(k)) {
      for (const extra of formula === 'plain' ? [plain] : [0, plain]) {
        for (const r of [k.ratio - u, k.ratio, k.ratio + u]) {
          const needed = (1 + nc / (r * nt)) / (w + extra) / nc, risk = Math.min(1, needed);
          if (needed <= 1 && needed * r <= 1) out.impossible = false; // some way of making it fits in these groups
          widen(out.risk, risk);
          widen(out.treated, Math.min(1, risk * r));
          widen(out.change, risk * (r - 1) * 10000); // extra (+) or fewer (-) per 10,000
        }
      }
    }
    out.crosses = k.low < 1 && k.high > 1;
    out.touches = !out.crosses && (Math.abs(k.low - 1) < 1e-9 || Math.abs(k.high - 1) < 1e-9);
    out.reasons = [];
    if (k.adjusted) out.reasons.push('adjusted');
    const fewest = out.risk[0] * (nc + k.ratio * nt); // people with the outcome, both groups
    if (fewest < 100) out.reasons.push('few-events');
    if (!middleAgrees(k)) out.reasons.push('lopsided');
    return out;
  }

  /*
   * The answer the page gives: the full span of the rule above and of the
   * whole-number results still standing. The rule is what the trials test. The
   * results only widen it when the headline's own figure was loose ("about half").
   */
  function answerSpan(recovered, left) {
    const helped = recovered.change.map(Math.abs).sort((a, b) => a - b);
    const join = (a, b) => [Math.min(a[0], b[0]), Math.max(a[1], b[1])];
    if (!left || !left.total) return { helped, risk: recovered.risk, treated: recovered.treated };
    return {
      helped: join(helped, [left.least.helped, left.most.helped]),
      risk: join(recovered.risk, left.risk),
      treated: join(recovered.treated, left.treated)
    };
  }

  /*
   * Reads "0.64 to 0.89", "0.64-0.89" or "11% to 36%" (a cut or a rise).
   * The ratio comes from the headline.
   */
  function readInterval(text, claim) {
    const s = B.tidy(text).replace(/95\s*(%|per\s?cent)\s*(confidence|credible)?\s*(interval)?\s*(\(?CI\)?)?\s*[:=,]?/i, ' ')
      .replace(/\bp\s*(?:-?value)?\s*[<=>\u2264].*$/i, ' ')
      .replace(/(\d),(\d{1,2})(?![\d.])/g, '$1.$2'); // "0,64" as much of Europe writes it
    const all = s.match(/\d*\.?\d+/g) || [];
    // Two numbers, or the ratio and then two. Anything else could be misread.
    if (all.length !== 2 && !(all.length === 3 && Math.abs(Number(all[0]) - (1 + claim.sign * claim.change / 100)) < 0.0051)) return null;
    const m = /(-?\d*\.?\d+)\s*(%?)\s*(?:to|-|,|and|;)\s*(-?\d*\.?\d+)\s*(%?)/i.exec(all.length === 3 ? s.slice(s.indexOf(all[0]) + all[0].length) : s);
    if (!m) return null;
    let low = Number(m[1]), high = Number(m[3]);
    const ratio = Math.round((1 + claim.sign * claim.change / 100) * 1e6) / 1e6;
    let decimals = Math.max(decimalsOf(m[1]), decimalsOf(m[3]), 2);
    const percent = m[2] || m[4] || Math.max(Math.abs(low), Math.abs(high)) >= 10 && ratio < 5;
    if (percent) {
      decimals = Math.max(decimalsOf(m[1]), decimalsOf(m[3])) + 2;
      const ends = [1 + claim.sign * low / 100, 1 + claim.sign * high / 100].sort((a, b) => a - b);
      low = ends[0]; high = ends[1];
    }
    const k = { kind: 'interval', ratio, low, high, decimals };
    // "1.1 to 1.7" could be anything from 1.05 to 1.75. One end alone may just have lost its last zero.
    if (!percent && decimalsOf(m[1]) < 2 && decimalsOf(m[3]) < 2) k.rough = true;
    return k;
  }

  Object.assign(B, { recover, answerSpan, readInterval, widthRange, middleAgrees, intervalProblem, halfStep });
})(typeof window !== 'undefined' ? window : globalThis);
