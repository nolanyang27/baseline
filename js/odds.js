/*
 * Recovering the missing number from an odds ratio.
 *
 * With p the comparison group's risk and q the treated group's, an odds ratio's
 * interval has the width
 *
 *   s^2 = 1/(nc p (1 - p)) + 1/(nt q (1 - q)),   q = ratio p / (1 - p + ratio p)
 *
 * where s = ln(high / low) / 3.92. An outcome in 10% of people and one in 90%
 * give intervals of the same width, so this is a U-shaped curve in p and a
 * printed width meets it twice. In equal groups the two answers are p and 1 - q.
 * The gap between the groups is then q - p for both, so the number helped comes
 * out the same whichever is true. Only the risk needs one more fact: did more or
 * fewer than half of everyone in the study have the outcome?
 *
 * Papers make this interval in two ways. The usual one (logistic regression) has
 * the width above. The one printed beside Fisher's exact test is wider: in large
 * studies its s is s + K s^2, and in small ones it has to be worked out from the
 * chance of every table with the same totals. A reader can't tell which was used,
 * so both are solved and the span is kept, along with the rounding of all
 * three printed numbers. If only the total is known, the groups may be uneven by
 * as much as chance usually makes them.
 *
 * Di Pietrantonj, 2006, describes working back from an odds ratio.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};

  const K = 0.5 / 1.96;
  const END = 1e-9; // as near to no one, or everyone, as it looks
  const SMALL = 40; // with a group of counts below this, the exact interval is worked out in full

  const treatedRisk = (ratio, p) => ratio * p / (1 - p + ratio * p);
  // s squared for a risk, and the other way round for the exact kind
  const spread = (nc, nt, ratio, p) => { const q = treatedRisk(ratio, p); return 1 / (nc * p * (1 - p)) + 1 / (nt * q * (1 - q)); };
  const fromExact = w => Math.pow((Math.sqrt(1 + 4 * K * Math.sqrt(w)) - 1) / (2 * K), 2);

  // The risk where the curve is lowest. It falls before it and climbs after it.
  function lowestPoint(nc, nt, ratio) {
    let a = END, b = 1 - END;
    for (let i = 0; i < 100; i++) {
      const x = a + (b - a) / 3, y = b - (b - a) / 3;
      if (spread(nc, nt, ratio, x) < spread(nc, nt, ratio, y)) b = y; else a = x;
    }
    return (a + b) / 2;
  }

  // Where the curve meets a width, on the low side or the high side.
  function meets(nc, nt, ratio, w, turn, side) {
    if (w <= spread(nc, nt, ratio, turn)) return turn;
    let near = turn, far = side < 0 ? END : 1 - END;
    for (let i = 0; i < 60; i++) {
      const m = (near + far) / 2;
      if (spread(nc, nt, ratio, m) > w) far = m; else near = m;
    }
    return far;
  }

  // ln of the gamma function (Stirling's series, after stepping up to a large x)
  function logGamma(x) {
    let shift = 0;
    for (; x < 10; x++) shift -= Math.log(x);
    return shift + (x - 0.5) * Math.log(x) - x + 0.5 * Math.log(2 * Math.PI) + 1 / (12 * x) - 1 / (360 * x ** 3) + 1 / (1260 * x ** 5);
  }

  /*
   * s squared for the exact interval. With all four totals fixed, the chance of x
   * treated people having the outcome goes as exp(b x) over four factorials, b
   * being the log odds ratio. Each end of the interval is the b that leaves 2.5%
   * beyond the real x. Counts needn't be whole here, so it can be solved for p.
   */
  function exactSpread(nc, nt, ratio, p) {
    const q = treatedRisk(ratio, p), t = nt * q, c = nc * p, logs = [], steps = [];
    const reach = Math.ceil(10 + 10 / Math.sqrt(spread(nc, nt, ratio, p))); // ten standard deviations
    for (let j = -reach; j <= reach; j++) {
      const cells = [t + j, nt - t - j, c - j, nc - c + j];
      if (cells.some(v => v <= -1 + 1e-9)) continue;
      logs.push(-cells.reduce((sum, v) => sum + logGamma(v + 1), 0));
      steps.push(j);
    }
    const end = up => {
      const middle = Math.log(ratio);
      let a = middle - 15, b = middle + 15;
      for (let i = 0; i < 40; i++) {
        const m = (a + b) / 2, all = logs.map((v, n) => v + steps[n] * m), top = Math.max(...all);
        let part = 0, whole = 0;
        for (let n = 0; n < all.length; n++) {
          const e = Math.exp(all[n] - top);
          whole += e;
          if (up ? steps[n] >= 0 : steps[n] <= 0) part += e;
        }
        if ((part / whole < 0.025) === up) a = m; else b = m;
      }
      return (a + b) / 2;
    };
    return Math.pow((end(false) - end(true)) / 3.92, 2);
  }

  const smallest = (nc, nt, ratio, p) => { const q = treatedRisk(ratio, p); return Math.min(nc * p, nc * (1 - p), nt * q, nt * (1 - q)); };

  // Where the exact interval has width w. In small studies its curve has a kink at
  // every whole count, so it's closed in on by halves, from a first guess at s + K s^2.
  function meetsExact(nc, nt, ratio, w, turn, side) {
    const guess = meets(nc, nt, ratio, fromExact(w), turn, side);
    if (smallest(nc, nt, ratio, guess) >= SMALL) return guess;
    const wide = p => exactSpread(nc, nt, ratio, p) > w, edge = side < 0 ? END : 1 - END;
    if (wide(turn)) return turn;
    // near is where the interval is narrow enough, far is where it's too wide
    let near = turn, far = edge;
    for (let step = 1.15; step < 1e6; step *= step) {
      const p = side < 0 ? guess / step : 1 - (1 - guess) / step;
      if (wide(p)) { far = p; break; }
      near = p;
    }
    if (near === turn) for (let step = 1.15; step < 1e6; step *= step) {
      const p = side < 0 ? guess * step : 1 - (1 - guess) * step;
      if (side * (p - turn) <= 0) break;
      if (!wide(p)) { near = p; break; }
      far = p;
    }
    for (let i = 0; i < 40 && Math.abs(near - far) > 1e-5 * Math.min(far, 1 - far); i++) {
      const m = (near + far) / 2;
      if (wide(m)) far = m; else near = m;
    }
    return far;
  }

  /*
   * recoverOdds(groups, interval, { assumed, formula })
   *   groups    { nc, nt }
   *   assumed   true when only the total is known and equal groups are a guess
   *   formula   leave out for both, 'usual' for the logistic one alone
   * Returns risks and treateds (one or two ranges, in step), change per 10,000
   * treated, and the same flags as recover(). risk and treated are the full span.
   */
  function recoverOdds(groups, k, options) {
    const problem = B.intervalProblem(k);
    if (problem) return { problem };
    const o = options || {}, u = B.halfStep(k), all = groups.nc + groups.nt;
    const off = o.assumed ? 0.5 / Math.sqrt(all) : 0, share = groups.nc / all;
    const sides = [[Infinity, 0, Infinity, 0], [Infinity, 0, Infinity, 0]];
    const change = [Infinity, -Infinity], [low, high] = B.widthRange(k);
    let found = false;
    for (const part of off ? [share - off, share, share + off] : [share]) {
      const nc = part * all, nt = all - nc;
      for (const ratio of [k.ratio - u, k.ratio, k.ratio + u]) {
        if (!(ratio > 0)) continue;
        const turn = lowestPoint(nc, nt, ratio), least = spread(nc, nt, ratio, turn);
        const leastExact = smallest(nc, nt, ratio, turn) < SMALL ? exactSpread(nc, nt, ratio, turn) : Math.pow(Math.sqrt(least) + K * least, 2);
        for (const exact of o.formula === 'usual' ? [false] : [false, true]) {
          if (high < (exact ? leastExact : least)) continue; // no risk at all gives an interval this narrow
          found = true;
          const peak = 1 / (1 + Math.sqrt(ratio)); // where the gap between the groups is widest
          sides.forEach((r, i) => {
            const ends = [low, high].map(w => (exact ? meetsExact : meets)(nc, nt, ratio, w, turn, i ? 1 : -1));
            if (exact) for (const p of ends.slice()) for (const way of [-1, 1]) ends.push(p + way * 0.001 * Math.min(p, 1 - p)); // the curve is kinked, so a hair either way
            if (peak > Math.min(...ends) && peak < Math.max(...ends)) ends.push(peak);
            for (const p of ends) {
              const q = treatedRisk(ratio, p), d = (q - p) * 10000;
              r[0] = Math.min(r[0], p); r[1] = Math.max(r[1], p);
              r[2] = Math.min(r[2], q); r[3] = Math.max(r[3], q);
              change[0] = Math.min(change[0], d); change[1] = Math.max(change[1], d);
            }
          });
        }
      }
    }
    if (!found) return { impossible: true, risks: [], treateds: [], change: [0, 0], reasons: [] };
    const [a, b] = sides, apart = a[1] < b[0];
    const risks = apart ? [[a[0], a[1]], [b[0], b[1]]] : [[a[0], b[1]]];
    const treateds = apart ? [[a[2], a[3]], [b[2], b[3]]] : [[Math.min(a[2], b[2]), Math.max(a[3], b[3])]];
    const crosses = k.low < 1 && k.high > 1;
    const out = {
      impossible: false, risks, treateds, change,
      risk: [risks[0][0], risks[risks.length - 1][1]], treated: [treateds[0][0], treateds[treateds.length - 1][1]],
      crosses, touches: !crosses && (Math.abs(k.low - 1) < 1e-9 || Math.abs(k.high - 1) < 1e-9), reasons: []
    };
    if (k.adjusted) out.reasons.push('adjusted');
    // No flag for few people with the outcome: small counts get the full exact interval, not an approximation
    if (!B.middleAgrees(k)) out.reasons.push('lopsided');
    return out;
  }

  /*
   * A clue for js/count.js: for each c, the values of t whose own interval has the
   * printed width, by either formula. 1/t + 1/(nt - t) is symmetric about nt/2, so
   * that's one stretch on each side of the middle. Small counts are tried one by
   * one with the exact interval, but only where the headline's change allows.
   */
  function oddsWidthRun(claim, w0, w1, changes) {
    const { nc, nt } = claim, e0 = fromExact(w0), e1 = fromExact(w1);
    const widthAt = (c, t) => 1 / c + 1 / (nc - c) + 1 / t + 1 / (nt - t);
    const stretches = (c, low, high) => {
      const own = 1 / c + 1 / (nc - c), a = low - own, b = high - own;
      if (b <= 0 || nt * nt / 4 < nt / b) return [];
      const far = Math.sqrt(nt * nt / 4 - nt / b), near = a > 0 && nt * nt / 4 > nt / a ? Math.sqrt(nt * nt / 4 - nt / a) : 0, out = [];
      for (const [from, to] of near ? [[nt / 2 - far, nt / 2 - near], [nt / 2 + near, nt / 2 + far]] : [[nt / 2 - far, nt / 2 + far]]) {
        let x = Math.max(1, Math.ceil(from) - 1), y = Math.min(nt - 1, Math.floor(to) + 1);
        const fits = t => { const w = widthAt(c, t); return w >= low && w <= high; };
        while (x <= y && !fits(x)) x++; // rounding at the ends
        while (y >= x && !fits(y)) y--;
        if (x <= y) out.push([x, y]);
      }
      return out;
    };
    return c => {
      if (c >= nc) return [];
      const [change] = changes(c);
      if (!change) return [];
      const small = Math.min(c, nc - c, change[0], nt - change[1]) < SMALL;
      const runs = stretches(c, w0, w1);
      if (!small) runs.push(...stretches(c, e0, e1));
      else for (let t = Math.max(1, change[0]); t <= change[1]; t++) {
        const w = widthAt(c, t);
        if (w > w1 || w < e0 * 0.4) continue; // the exact interval is always the wider one, but never by this much
        const e = Math.min(c, nc - c, t, nt - t) < SMALL ? exactSpread(nc, nt, t * (nc - c) / (c * (nt - t)), c / nc) : Math.pow(Math.sqrt(w) + K * w, 2);
        if (e >= w0 && e <= w1) runs.push([t, t]);
      }
      // Sorted and joined, so no result is counted twice
      runs.sort((p, q) => p[0] - q[0]);
      const out = [];
      for (const r of runs) {
        const last = out[out.length - 1];
        if (last && r[0] <= last[1] + 1) last[1] = Math.max(last[1], r[1]); else out.push(r.slice());
      }
      return out;
    };
  }

  /*
   * The one way in, for every kind of ratio. options:
   *   measure   'odds' for an odds ratio, 'risk' for a risk ratio, left out if it could be risk or hazard
   *   cluster   true when whole clinics, schools or villages were put in groups
   *   assumed   true when equal groups are a guess
   * Returns { problem } when the numbers can't settle it, or the ranges.
   */
  function workBack(groups, k, options) {
    const o = options || {};
    if (o.cluster) return { problem: 'cluster' }; // people in one village are alike, which widens the interval by an unknown amount
    if (o.measure === 'odds') {
      const r = recoverOdds(groups, k, { assumed: o.assumed });
      return r.problem ? r : r.impossible ? { problem: 'impossible' } : Object.assign(r, { odds: true });
    }
    const r = B.recover(groups, k);
    if (r.problem) return r;
    // A hazard ratio of 2 still works when 70% had the outcome, so for those the groups only need to be big enough
    if (r.impossible && (o.measure === 'risk' || 1 / groups.nc + 1 / groups.nt > B.widthRange(k)[1])) return { problem: 'impossible' };
    if (!r.crosses && r.reasons.includes('few-events') && r.reasons.includes('lopsided')) return { problem: 'wrong-method' };
    // recover.js takes ratio x risk as it comes, which can pass everyone in the group. The gap is widest when it just gets there.
    const u = B.halfStep(k), most = k.ratio + u > 1 ? (1 - 1 / (k.ratio + u)) * 10000 : 0;
    r.change = r.change.map(v => Math.min(v, most));
    return Object.assign(r, { risks: [r.risk], treateds: [r.treated] }, o.measure === 'risk' ? null : overTime(r, k, groups));
  }

  /*
   * A risk ratio compares how many had the outcome by the end. A hazard ratio
   * compares how fast it was happening, so if p had it in one group, the other
   * group's share is 1 - (1 - p)^ratio. For a rare outcome that's the same thing.
   * For a common one it isn't: if everyone has the outcome in the end, a hazard
   * ratio of 0.6 leaves no difference at all. A percentage alone doesn't say which
   * kind it is, so the range covers both.
   *   Ratio above 1: fewer treated people had it than ratio x p, so the same width
   *     means a higher p. That p is solved for, at both ends of the width.
   *   Ratio below 1: the p that solves it is already between the two formulas in
   *     recover.js. Only the change needs widening, once the outcome is common.
   * When under 2% had it, the two kinds differ by less than the rounding does.
   */
  const RARE = 0.02, COMMON = 0.2;
  function overTime(r, k, groups) {
    const u = B.halfStep(k), up = k.ratio > 1, risk = r.risk.slice(), change = r.change.slice(), treated = r.treated.slice();
    if (risk[1] <= (up ? RARE : COMMON)) return null;
    const ratios = [k.ratio - u, k.ratio, k.ratio + u], widen = (range, v) => { range[0] = Math.min(range[0], v); range[1] = Math.max(range[1], v); };
    const at = (p, ratio) => {
      const q = 1 - Math.pow(1 - p, ratio);
      widen(treated, q); widen(change, (q - p) * 10000);
    };
    if (up) for (const w of B.widthRange(k)) for (const ratio of ratios) { const p = hazardRisk(groups, ratio, w); widen(risk, p); at(p, ratio); }
    for (const ratio of ratios) {
      for (const p of risk) at(p, ratio);
      const peak = ratio === 1 ? 0 : 1 - Math.pow(ratio, -1 / (ratio - 1)); // where the two groups are furthest apart
      if (peak > risk[0] && peak < risk[1]) at(peak, ratio);
    }
    return { risk, change, treated, risks: [risk], treateds: [treated] };
  }
  // The p where 1 / (nc p) + 1 / (nt q) is the width. It only falls as p grows, so halving finds it.
  function hazardRisk({ nc, nt }, ratio, w) {
    const width = p => 1 / (nc * p) + 1 / (nt * (1 - Math.pow(1 - p, ratio)));
    if (width(1) >= w) return 1;
    let low = 0, high = 1;
    for (let i = 0; i < 60; i++) { const p = (low + high) / 2; if (width(p) > w) low = p; else high = p; }
    return high;
  }

  /*
   * The answer the page shows: one or two possible risks, and one range for the
   * number helped. Each also takes in the whole-number results still standing on
   * its side, which matter only when the headline's own figure was loose.
   */
  function answerParts(claim, k, found, left) {
    const helped = B.answerSpan(found, left).helped;
    if (found.risks.length === 1) { const s = B.answerSpan(found, left); return { helped, parts: [{ risk: s.risk, treated: s.treated, helped }] }; }
    const cut = Math.floor((found.risks[0][1] + found.risks[1][0]) / 2 * claim.nc);
    return {
      helped,
      parts: found.risks.map((risk, i) => {
        const clue = { kind: 'side', low: i ? cut + 1 : 0, high: i ? claim.nc : cut };
        const mine = B.count(Object.assign({}, claim, { significance: 'any' }), [k, clue]), join = (a, b) => b ? [Math.min(a[0], b[0]), Math.max(a[1], b[1])] : a;
        return { risk: join(risk, mine.risk), treated: join(found.treateds[i], mine.treated), helped, clue };
      })
    };
  }

  Object.assign(B, { workBack, answerParts, oddsWidthRun, recoverOdds, oddsSpread: spread, exactSpread, treatedRisk });
})(typeof window !== 'undefined' ? window : globalThis);
