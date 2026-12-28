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
   * Returns the lowest and highest comparison risk, what that means per 10,000
   * treated, and the reasons to be less certain.
   */
  function recover(groups, k) {
    const problem = intervalProblem(k);
    if (problem) return { problem };
    const { nc, nt } = groups;
    const u = halfStep(k);
    const plain = 1 / nc + 1 / nt;
    const out = { risk: [Infinity, 0], treated: [Infinity, 0], change: [Infinity, -Infinity] };
    const widen = (range, v) => {
      if (v < range[0]) range[0] = v;
      if (v > range[1]) range[1] = v;
    };
    for (const w of widthRange(k)) {
      for (const extra of [0, plain]) {
        for (const r of [k.ratio - u, k.ratio, k.ratio + u]) {
          const risk = Math.min(1, (1 + nc / (r * nt)) / (w + extra) / nc);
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

  Object.assign(B, { recover, widthRange, middleAgrees, intervalProblem, halfStep });
})(typeof window !== 'undefined' ? window : globalThis);
