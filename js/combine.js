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
 *
 * The weights above come from the intervals alone. Most published reviews use
 * Mantel and Haenszel's method instead, which adds up the counts in each trial. A
 * summary that leaves out the starting risk leaves those counts out too. With
 * options.method 'mantel', Baseline rebuilds them: the worked-out starting risk times
 * the group size, moved to whole people where whole people give back exactly the
 * ratio and interval that were printed. Everything is also worked out at both ends
 * of every trial's starting risk, and that range goes with the answer.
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
   * Mantel and Haenszel's combined ratio (1959) from tables { a, n1, c, n2 }: a of n1
   * treated people had the outcome, and c of n2 in the comparison group. The standard
   * error is Greenland and Robins's (1985) for risk ratios, and Robins, Breslow and
   * Greenland's (1986) for odds ratios.
   */
  function mantel(tables, odds) {
    let R = 0, S = 0, P = 0, PS = 0, QS = 0;
    for (const { a, n1, c, n2 } of tables) {
      const n = n1 + n2;
      if (odds) {
        const r = a * (n2 - c) / n, t = (n1 - a) * c / n, p = (a + n2 - c) / n;
        R += r; S += t; P += p * r; PS += p * t + (1 - p) * r; QS += (1 - p) * t;
      } else {
        R += a * n2 / n; S += c * n1 / n; P += (n1 * n2 * (a + c) - a * c * n) / (n * n);
      }
    }
    const v = odds ? P / (2 * R * R) + PS / (2 * R * S) + QS / (2 * S * S) : P / (R * S);
    return { y: Math.log(R / S), v };
  }

  // pool() with Mantel and Haenszel's answer as the common one, and the spread measured
  // from it. The random answer then weighs trials by their intervals, as review software does.
  function poolCounts(rows, tables, odds) {
    const base = pool(rows), m = mantel(tables, odds), f = rows.length - 1, s = Math.sqrt(m.v);
    const w = rows.map(r => 1 / r.v), all = w.reduce((x, y) => x + y, 0), q = rows.reduce((x, r, i) => x + w[i] * (r.y - m.y) ** 2, 0);
    const tau2 = Math.max(0, (q - f) / (all - w.reduce((x, y) => x + y * y, 0) / all));
    const w2 = rows.map(r => 1 / (r.v + tau2)), sum2 = w2.reduce((x, y) => x + y, 0), y = rows.reduce((x, r, i) => x + w2[i] * r.y, 0) / sum2, e = Math.sqrt(1 / sum2);
    const share = tables.map(({ a, n1, c, n2 }) => (odds ? n1 - a : n1) * c / (n1 + n2)), total = share.reduce((x, v) => x + v, 0);
    return Object.assign(base, {
      common: { ratio: Math.exp(m.y), low: Math.exp(m.y - Z * s), high: Math.exp(m.y + Z * s) },
      random: { ratio: Math.exp(y), low: Math.exp(y - Z * e), high: Math.exp(y + Z * e) },
      q, tau2, i2: q > f ? (q - f) / q * 100 : 0, chance: spreadChance(q, f), weights: w2.map(x => x / sum2), commonWeights: share.map(x => x / total)
    });
  }

  const table = (t, p) => ({ a: t.nt * treated(t.measure, t.interval.ratio, p), n1: t.nt, c: t.nc * p, n2: t.nc });

  /*
   * The one best guess at a trial's counts. First the risk that the usual formula gives
   * for the printed width. Then, near it and inside the worked-out range, the whole
   * numbers that give back every printed digit. If several do, the one in the middle.
   */
  function rebuild(t) {
    const [lo, hi] = t.start, r = t.interval.ratio, odds = t.measure === 'odds';
    const wide = p => { const q = treated(t.measure, r, p); return odds ? 1 / (t.nc * p * (1 - p)) + 1 / (t.nt * q * (1 - q)) : 1 / (t.nc * p) - 1 / t.nc + 1 / (t.nt * q) - 1 / t.nt; };
    let best = lo;
    for (let i = 0; i <= 400; i++) { const p = lo + (hi - lo) * i / 400; if (Math.abs(wide(p) - t.v) < Math.abs(wide(best) - t.v)) best = p; }
    t.whole = false;
    if (t.measure === 'hazard') return table(t, best);
    const u = B.halfStep(t.interval) * 1.0001, fits = [], g = t.interval;
    const same = (x, y) => Math.abs(x - y) <= u;
    for (let c = Math.max(1, Math.floor(lo * t.nc)); c <= Math.min(t.nc - 1, Math.ceil(hi * t.nc)); c++) {
      const mid = Math.round(t.nt * treated(t.measure, r, c / t.nc)), reach = Math.ceil(u / r * mid) + 1;
      for (let a = Math.max(1, mid - reach); a <= Math.min(t.nt - 1, mid + reach); a++) {
        const x = odds ? a * (t.nc - c) / ((t.nt - a) * c) : a * t.nc / (c * t.nt);
        if (!same(x, g.ratio)) continue;
        const e = Z * Math.sqrt(odds ? 1 / a + 1 / (t.nt - a) + 1 / c + 1 / (t.nc - c) : 1 / a - 1 / t.nt + 1 / c - 1 / t.nc);
        if (same(x * Math.exp(-e), g.low) && same(x * Math.exp(e), g.high)) fits.push({ a, n1: t.nt, c, n2: t.nc });
      }
    }
    if (!fits.length) return table(t, best);
    t.whole = fits.length;
    return fits[Math.floor((fits.length - 1) / 2)];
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
   * combine(trials, { model, method }) returns
   *   method     'mantel' if that was asked for and every starting risk is known, otherwise 'inverse'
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
    out.method = 'inverse';
    if (options && options.method === 'mantel' && scale !== 'hazard' && trials.every(t => t.start)) {
      out.method = 'mantel';
      const odds = scale === 'odds', own = t => converted && t.measure !== 'risk';
      trials.forEach(t => { t.table = rebuild(t); });
      const row = (t, p) => own(t) ? rowAt(t, p) : { y: t.y, v: t.v };
      out.pooled = poolCounts(trials.map(t => row(t, t.table.c / t.table.n2)), trials.map(t => t.table), odds);
      // Every trial at the low end, the best guess and the high end of its starting risk, in every mix
      let mixes = [[]];
      for (const t of trials) mixes = mixes.flatMap(m => [t.start[0], t.table.c / t.table.n2, t.start[1]].map(p => m.concat(p)));
      const all = mixes.map(m => poolCounts(trials.map((t, i) => row(t, m[i])), trials.map((t, i) => table(t, m[i])), odds)[model]);
      const shift = converted ? [1, 1] : [out.ratio[0] / pool(trials)[model].ratio, out.ratio[1] / pool(trials)[model].ratio];
      all.push(out.pooled[model]);
      out.ratio = [Math.min(...all.map(x => x.ratio)) * shift[0], Math.max(...all.map(x => x.ratio)) * shift[1]];
      out.ends = [Math.min(...all.map(x => x.low)) * shift[0], Math.max(...all.map(x => x.high)) * shift[1]];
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

  Object.assign(B, { combine, pool, mantel, spreadChance, treatedShare: treated });
})(typeof window !== 'undefined' ? window : globalThis);
