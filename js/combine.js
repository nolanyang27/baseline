/*
 * Two to five trials of one question, put together.
 *
 * Each trial brings a ratio, its 95% interval and its group sizes. On a log scale
 * an interval gives the trial's weight, 1 / s^2 with s = ln(high / low) / 3.92, so
 * a big, steady trial counts for more than a small one. Two standard answers come
 * out of that:
 *
 *   common   sum(w y) / sum(w), as if every trial measured one true effect
 *   random   the same with w = 1 / (s^2 + tau^2), which also leaves room for the
 *            trials to truly differ (DerSimonian and Laird, 1986)
 *
 * How far the trials sit from the common answer is Q = sum(w (y - common)^2). I^2 is
 * the share of that spread that chance wouldn't explain (Higgins and others, 2003).
 *
 * A combined ratio still isn't people. For that Baseline works out the starting
 * risk of each trial from its own interval (js/recover.js, js/odds.js), and carries
 * that range through. It also lets trials that print different kinds of ratio meet
 * on one scale: with the starting risk known, an odds or hazard ratio can be turned
 * into a risk ratio.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};
  const Z = 1.959964;

  // The share with the outcome in the treated group, when it's p in the other one
  const treated = (measure, ratio, p) => measure === 'odds' ? ratio * p / (1 - p + ratio * p)
    : measure === 'hazard' ? 1 - Math.pow(1 - p, ratio) : Math.min(1, ratio * p);

  // The chance of a spread of q or more when the trials truly agree (chi-squared, f degrees of freedom)
  function spreadChance(q, f) {
    if (!(q > 0)) return 1;
    const x = q / 2;
    let term, sum;
    if (f % 2) {
      // erfc(sqrt(x)), by its continued fraction or its series
      const z = Math.sqrt(x);
      if (z < 2) { let t = z, s = z; for (let n = 1; n < 60; n++) { t *= -x / n; s += t / (2 * n + 1); } sum = 1 - 2 / Math.sqrt(Math.PI) * s; }
      else { let c = 0; for (let n = 60; n > 0; n--) c = n / 2 / (z + c); sum = Math.exp(-x) / Math.sqrt(Math.PI) / (z + c); }
      term = 2 * Math.sqrt(x / Math.PI) * Math.exp(-x);
      for (let k = 3; k <= f; k += 2) { sum += term; term *= x / (k / 2); }
    } else {
      term = sum = Math.exp(-x);
      for (let k = 4; k <= f; k += 2) { term *= x / (k / 2 - 1); sum += term; }
    }
    return Math.min(1, Math.max(0, sum));
  }

  // rows: [{ y, v }], the log of a ratio and the square of its standard error
  function pool(rows) {
    const mean = w => rows.reduce((s, r, i) => s + w[i] * r.y, 0) / w.reduce((s, x) => s + x, 0);
    const end = (y, w) => { const s = Math.sqrt(1 / w.reduce((a, x) => a + x, 0)); return { ratio: Math.exp(y), low: Math.exp(y - Z * s), high: Math.exp(y + Z * s) }; };
    const w = rows.map(r => 1 / r.v), all = w.reduce((s, x) => s + x, 0), y = mean(w), f = rows.length - 1;
    const q = rows.reduce((s, r, i) => s + w[i] * (r.y - y) ** 2, 0);
    const tau2 = Math.max(0, (q - f) / (all - w.reduce((s, x) => s + x * x, 0) / all));
    const w2 = rows.map(r => 1 / (r.v + tau2)), sum2 = w2.reduce((s, x) => s + x, 0);
    return {
      common: end(y, w), random: end(mean(w2), w2), q, tau2, i2: q > f ? (q - f) / q * 100 : 0, chance: spreadChance(q, f),
      weights: w2.map(x => x / sum2), commonWeights: w.map(x => x / all)
    };
  }

  /*
   * One trial: { name, measure: 'risk' | 'hazard' | 'odds', interval, nc, nt, common }
   * interval is what readRow gives. common answers "did more than half of them have
   * the outcome?" and only matters when an odds ratio leaves two possible risks.
   */
  function readTrial(s) {
    const k = s.interval, problem = B.intervalProblem(k);
    const y = Math.log(k.ratio), v = (Math.log(k.high / k.low) / (2 * Z)) ** 2;
    const out = { name: s.name, measure: s.measure, interval: k, nc: s.nc, nt: s.nt, y, v, problem: problem || null, start: null, startProblem: null, asks: false };
    if (problem) return out;
    if (!B.middleAgrees(k)) out.lopsided = true;
    if (!(s.nc > 0) || !(s.nt > 0)) { out.startProblem = 'no-sizes'; return out; }
    const found = B.workBack({ nc: s.nc, nt: s.nt }, k, { measure: s.measure === 'hazard' ? null : s.measure, cluster: s.cluster });
    if (found.problem) { out.startProblem = found.problem; return out; }
    let risks = found.risks;
    if (risks.length === 2) {
      if (s.common == null) out.asks = true;
      else risks = [risks[s.common ? 1 : 0]];
    }
    out.start = [Math.max(risks[0][0], 1e-6), Math.min(risks[risks.length - 1][1], 1 - 1e-6)];
    out.reasons = found.reasons;
    return out;
  }

  const rowAt = (t, p) => { // a trial as a risk ratio, if p had the outcome in its comparison group
    const q = treated(t.measure, t.interval.ratio, p);
    return { y: Math.log(q / p), v: Math.max(1e-9, 1 / (t.nc * p) - 1 / t.nc + 1 / (t.nt * q) - 1 / t.nt) };
  };

  const span = list => [Math.min(...list), Math.max(...list)];

  /*
   * combine(trials, { model }) returns
   *   trials     each one as read, with its starting risk range and weight
   *   scale      the kind of ratio the combined answer is in
   *   converted  true when different kinds had to be turned into risk ratios
   *   pooled     pool() on that scale, and answer, the one asked for: random unless options.model is 'common'
   *   ratio      [low, high] the combined ratio can take from what was worked out and rounded
   *   start      [low, high] share of people with the outcome without the treatment, over all the trials
   *   change     [low, high] per 10,000 people, minus for fewer: rounding and formulas only
   *   chance     [low, high] per 10,000 with the combined 95% interval as well
   *   average    what a plain average of the ratios would say
   *   cautions   what the page has to warn about
   */
  function combine(input, options) {
    const model = options && options.model === 'common' ? 'common' : 'random', trials = input.map(readTrial);
    if (trials.length < 2) return { problem: 'one', trials };
    if (trials.length > 5) return { problem: 'many', trials };
    if (trials.some(t => t.problem)) return { problem: 'trial', trials };
    const kinds = [...new Set(trials.map(t => t.measure))], converted = kinds.length > 1, scale = converted ? 'risk' : kinds[0];
    const out = { trials, model, scale, converted, cautions: [], average: Math.exp(trials.reduce((s, t) => s + t.y, 0) / trials.length) };
    out.plain = trials.reduce((s, t) => s + t.interval.ratio, 0) / trials.length;
    if (converted) {
      if (trials.some(t => t.measure !== 'risk' && !t.start)) return Object.assign(out, { problem: 'mixed' });
      // Every trial at either end of its starting risk, in every mix
      const ways = trials.map(t => t.measure === 'risk' ? [{ y: t.y, v: t.v }] : t.start.map(p => rowAt(t, p)));
      let mixes = [[]];
      for (const w of ways) mixes = mixes.flatMap(m => w.map(r => m.concat(r)));
      const all = mixes.map(pool);
      out.pooled = pool(trials.map(t => t.measure === 'risk' ? { y: t.y, v: t.v } : rowAt(t, Math.sqrt(t.start[0] * t.start[1]))));
      out.ratio = span(all.map(a => a[model].ratio)); out.ends = [Math.min(...all.map(a => a[model].low)), Math.max(...all.map(a => a[model].high))];
    } else {
      out.pooled = pool(trials);
      const moved = way => pool(trials.map(t => ({ y: Math.log(t.interval.ratio + way * B.halfStep(t.interval)), v: t.v })))[model];
      const a = moved(-1), b = moved(1);
      out.ratio = [a.ratio, b.ratio]; out.ends = [a.low, b.high];
    }
    out.answer = out.pooled[model];
    const weights = model === 'common' ? out.pooled.commonWeights : out.pooled.weights;
    trials.forEach((t, i) => { t.weight = weights[i]; });

    const known = trials.filter(t => t.start);
    if (known.length) {
      const people = known.reduce((s, t) => s + t.nc, 0);
      out.start = [0, 1].map(i => known.reduce((s, t) => s + t.nc * t.start[i], 0) / people);
      const at = (ratios) => { const v = []; for (let i = 0; i <= 40; i++) { const p = out.start[0] + (out.start[1] - out.start[0]) * i / 40; for (const r of ratios) v.push((treated(scale, r, p) - p) * 10000); } return span(v); };
      out.change = at(out.ratio); out.chance = at(out.ends);
    }

    const c = out.cautions, hit = out.pooled;
    const apart = trials.some(a => trials.some(b => a.interval.low > b.interval.high));
    const ways = new Set(trials.map(t => t.interval.high < 1 ? 'down' : t.interval.low > 1 ? 'up' : 'unclear'));
    out.opposite = ways.has('down') && ways.has('up');
    out.agree = out.opposite || hit.i2 >= 75 ? 'no' : apart || hit.i2 >= 40 || hit.chance < 0.1 ? 'partly' : 'yes';
    out.crosses = out.answer.low < 1 && out.answer.high > 1;
    if (trials.length === 2) c.push('two');
    if (known.length < trials.length) c.push('unknown-start');
    if (known.length > 1 && Math.max(...known.map(t => t.start[0])) > 3 * Math.min(...known.map(t => t.start[1]))) c.push('starts-differ');
    if (Math.max(...weights) > 0.7) c.push('one-leads');
    if (trials.some(t => t.asks)) c.push('two-risks');
    if (trials.some(t => t.lopsided)) c.push('lopsided');
    return out;
  }

  Object.assign(B, { combine, pool, spreadChance, treatedShare: treated });
})(typeof window !== 'undefined' ? window : globalThis);
