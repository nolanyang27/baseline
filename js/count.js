/*
 * Counting.
 *
 * A study result is two whole numbers: c people with the outcome out of nc in
 * the comparison group, and t out of nt in the treated group. A claim such as
 * "cuts risk by 50%, 20,000 people" fits many such pairs. This file finds all
 * of them, exactly.
 *
 * The idea that makes it fast: for one value of c, each clue allows one or two
 * unbroken runs of t. So a clue is a function that returns runs, several clues
 * together are the overlap of their runs, and leaving a clue out is the same
 * count without it. Nothing is listed until something has to be drawn.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};

  const CRITICAL = 3.841458820694124; // chi-square, 1 degree of freedom, p = 0.05
  const MIN_PEOPLE = 4;
  const MAX_PEOPLE = 1000000;
  const EACH_LIMIT = 600000; // above this many results, the picture uses a grid

  /* ---------- exact whole-number helpers ---------- */

  // floor(a * b * c / d) for whole numbers, exact even past 2^53.
  function floorOf(a, b, c, d) {
    const top = a * b * c;
    if (Number.isSafeInteger(top)) {
      const q = Math.floor(top / d);
      const rest = top - q * d; // guards the last bit of the division
      return rest < 0 ? q - 1 : rest >= d ? q + 1 : q;
    }
    const n = BigInt(a) * BigInt(b) * BigInt(c), m = BigInt(d);
    const q = n / m;
    return Number(n < 0n && q * m !== n ? q - 1n : q);
  }
  const ceilOf = (a, b, c, d) => -floorOf(-a, b, c, d);

  /* ---------- the significance test ---------- */

  // Two-sided two-proportion z-test with pooled variance, as a chi-square value.
  function chiSquare(c, nc, t, nt) {
    const had = c + t, all = nc + nt;
    if (had === 0 || had === all) return 0;
    const d = c * nt - t * nc;
    return (d / nc) * (d / nt) * all / (had * (all - had));
  }

  // erfc by series for small x and by continued fraction for large x.
  function erfc(x) {
    if (x < 0) return 2 - erfc(-x);
    if (x < 2.5) {
      let term = x, sum = x;
      for (let n = 1; n < 200; n++) {
        term *= -x * x / n;
        const add = term / (2 * n + 1);
        sum += add;
        if (Math.abs(add) < 1e-17) break;
      }
      return 1 - 2 / Math.sqrt(Math.PI) * sum;
    }
    let f = 0;
    for (let k = 80; k > 0; k--) f = k / 2 / (x + f);
    return Math.exp(-x * x) / Math.sqrt(Math.PI) / (x + f);
  }
  const pFromChi = chi => erfc(Math.sqrt(chi / 2));
  function chiFromP(p) {
    if (p >= 1) return 0;
    if (p <= 0) return Infinity;
    let lo = 0, hi = 1400;
    for (let i = 0; i < 100; i++) {
      const mid = (lo + hi) / 2;
      if (pFromChi(mid) > p) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  /* ---------- claims ---------- */

  /*
   * makeClaim({ change: 50, direction: 'lower', people: 20000 })
   *   change      percent, as printed (50, 12.5) or as text ("12.50")
   *   direction   'lower' or 'higher'
 *   measure     'odds' when the percentage compares odds. Otherwise it compares risk
   *   people      total, or give nc and nt
   *   loose       true for "about", "half", "adjusted": 5 points either way
   *   within      points either way, when the wording sets its own
   *   significance 'yes' (default), 'no', 'any', { p: '0.03' } or { below: '0.001' }
   */
  function makeClaim(o) {
    const text = String(o.change);
    const decimals = (text.split('.')[1] || '').length;
    const change = Number(text);
    // Percent bounds as whole numbers over `scale`, so rounding is exact.
    const scale = 1000 * Math.pow(10, decimals); // 50% -> 500 of 1000
    const middle = Math.round(change * scale / 100);
    const points = o.within || (o.loose ? 5 : 0);
    const half = points ? Math.round(points * scale / 100) : 5;
    let nc = o.nc, nt = o.nt;
    if (nc == null || nt == null) {
      nt = Math.floor(o.people / 2);
      nc = o.people - nt;
    }
    return {
      change, decimals, scale,
      lo: middle - half, hi: middle + half, // lo included, hi not
      direction: o.direction || 'lower',
      measure: o.measure === 'odds' ? 'odds' : 'risk',
      sign: o.direction === 'higher' ? 1 : -1,
      loose: !!o.loose,
      people: nc + nt, nc, nt,
      equalAssumed: o.nc == null,
      significance: o.significance || 'yes'
    };
  }

  /* ---------- clues: each returns runs of t for one value of c ---------- */

  const NONE = [];

  // The change rounds to the headline, and points the right way.
  function changeRun(claim) {
    const { nc, nt, scale, lo, hi, sign } = claim;
    if (claim.measure === 'odds') return oddsChangeRun(claim);
    if (sign < 0) {
      return c => {
        let a = floorOf(scale - hi, c, nt, scale * nc) + 1; // cut below hi
        let b = floorOf(scale - lo, c, nt, scale * nc);     // cut at least lo
        if (a < 0) a = 0;
        if (b * nc >= c * nt) b = ceilOf(c, nt, 1, nc) - 1;  // must be lower
        return a <= b ? [[a, b]] : NONE;
      };
    }
    return c => {
      let a = ceilOf(scale + lo, c, nt, scale * nc);
      let b = ceilOf(scale + hi, c, nt, scale * nc) - 1;
      if (a * nc <= c * nt) a = floorOf(c, nt, 1, nc) + 1;   // must be higher
      if (b > nt) b = nt;
      return a <= b ? [[a, b]] : NONE;
    };
  }

  /*
   * The same for odds: t/(nt - t) over c/(nc - c) is the odds ratio, and it climbs
   * with t. "The ratio is at most a/scale" is t <= a c nt / (scale (nc - c) + a c).
   */
  function oddsChangeRun(claim) {
    const { nc, nt, scale, lo, hi, sign } = claim;
    return c => {
      if (c >= nc) return NONE; // everyone had it, so there are no odds to compare
      const under = a => a * c + scale * (nc - c);
      let a, b;
      if (sign < 0) {
        a = hi > scale ? 0 : floorOf(scale - hi, c, nt, under(scale - hi)) + 1;
        b = lo > scale ? -1 : floorOf(scale - lo, c, nt, under(scale - lo));
        if (b * nc >= c * nt) b = ceilOf(c, nt, 1, nc) - 1;
      } else {
        a = ceilOf(scale + lo, c, nt, under(scale + lo));
        b = ceilOf(scale + hi, c, nt, under(scale + hi)) - 1;
        if (a * nc <= c * nt) a = floorOf(c, nt, 1, nc) + 1;
      }
      if (b > nt - 1) b = nt - 1;
      return a <= b ? [[a, b]] : NONE;
    };
  }

  // The change one result really gives: -0.25 for 25% lower
  const changeOf = (claim, c, t) => claim.measure === 'odds'
    ? t * (claim.nc - c) / (c * (claim.nt - t)) - 1 : (t * claim.nc) / (claim.nt * c) - 1;

  // chi-square is lowest where the two risks match and climbs on both sides.
  // On the claim's own side, find the t values whose chi-square is in [low, high).
  // `strictLow` leaves out the lower end itself.
  function chiRun(claim, low, high, strictLow) {
    const { nc, nt, sign } = claim;
    return c => {
      const level = c * nt / nc;
      const enough = (t, cut, strict) => {
        const x = chiSquare(c, nc, t, nt);
        return strict ? x > cut : x >= cut;
      };
      if (sign < 0) {
        const top = Math.ceil(level) - 1;
        if (top < 0) return NONE;
        const last = (cut, strict) => { // largest t with chi-square past the cut
          let a = -1, b = top;
          while (a < b) {
            const m = Math.ceil((a + b) / 2);
            if (enough(m, cut, strict)) a = m; else b = m - 1;
          }
          return a;
        };
        const b = last(low, strictLow);
        const a = high === Infinity ? 0 : last(high, false) + 1;
        return a <= b ? [[a, b]] : NONE;
      }
      const start = Math.floor(level) + 1;
      if (start > nt) return NONE;
      const first = (cut, strict) => {
        let a = start, b = nt + 1;
        while (a < b) {
          const m = Math.floor((a + b) / 2);
          if (enough(m, cut, strict)) b = m; else a = m + 1;
        }
        return a;
      };
      const a = first(low, strictLow);
      const b = high === Infinity ? nt : first(high, false) - 1;
      return a <= b ? [[a, b]] : NONE;
    };
  }

  function significanceRun(claim) {
    const s = claim.significance;
    if (s === 'any') return null;
    if (s === 'no') return chiRun(claim, 0, CRITICAL + 1e-12, false);
    if (s && s.below != null) return chiRun(claim, chiFromP(Number(s.below)), Infinity, true);
    if (s && s.p != null) {
      const text = String(s.p);
      const half = 0.5 * Math.pow(10, -(text.split('.')[1] || '').length);
      const p = Number(text);
      // p rounds to the printed value: p - half <= true p < p + half
      return chiRun(claim, chiFromP(p + half), p - half <= 0 ? Infinity : chiFromP(p - half), true);
    }
    return chiRun(claim, CRITICAL, Infinity, true);
  }

  // A result's own 95% interval has the printed width, by either usual formula.
  function widthRun(claim, w0, w1) {
    const { nc, nt } = claim;
    const plain = 1 / nc + 1 / nt;
    const one = (c, minus) => {
      const width = t => 1 / c + 1 / t - minus;
      const low = w0 - 1 / c + minus, high = w1 - 1 / c + minus; // bounds on 1/t
      if (high <= 0) return null;
      let a = Math.max(1, Math.ceil(1 / high)), b = low <= 0 ? nt : Math.min(nt, Math.floor(1 / low));
      while (a > 1 && width(a - 1) <= w1) a--;
      while (a <= nt && width(a) > w1) a++;
      while (b < nt && width(b + 1) >= w0) b++;
      while (b >= 1 && width(b) < w0) b--;
      return a <= b ? [a, b] : null;
    };
    return c => {
      const p = one(c, 0), q = one(c, plain);
      if (!p) return q ? [q] : NONE;
      if (!q) return [p];
      const [x, y] = p[0] <= q[0] ? [p, q] : [q, p];
      return y[0] <= x[1] + 1 ? [[x[0], Math.max(x[1], y[1])]] : [x, y];
    };
  }

  const comparisonCountRun = (claim, a, b) => c => c >= a && c <= b ? [[0, claim.nt]] : NONE;
  const treatedCountRun = (claim, a, b) => () => [[a, Math.min(b, claim.nt)]];
  const totalRun = (claim, a, b) => c => {
    const x = Math.max(0, a - c), y = Math.min(claim.nt, b - c);
    return x <= y ? [[x, y]] : NONE;
  };

  function overlap(a, b) {
    if (a.length === 1 && b.length === 1) { // by far the most common case
      const x = Math.max(a[0][0], b[0][0]), y = Math.min(a[0][1], b[0][1]);
      return x <= y ? [[x, y]] : NONE;
    }
    const out = [];
    for (const p of a) for (const q of b) {
      const x = Math.max(p[0], q[0]), y = Math.min(p[1], q[1]);
      if (x <= y) out.push([x, y]);
    }
    return out;
  }

  // Turn a claim and its extra clues into an ordered list of named runs.
  function rulesFor(claim, clues) {
    const rules = [{ kind: 'change', run: changeRun(claim) }];
    const sig = significanceRun(claim);
    if (sig) rules.push({ kind: 'significance', run: sig });
    for (const k of clues || []) {
      if (k.kind === 'interval') {
        const w = B.widthRange(k);
        rules.push({ kind: k.kind, run: claim.measure === 'odds' ? B.oddsWidthRun(claim, w[0], w[1], changeRun(claim)) : widthRun(claim, w[0], w[1]) });
      } else if (k.kind === 'comparison' || k.kind === 'side') {
        rules.push({ kind: k.kind, run: comparisonCountRun(claim, k.low, k.high) });
      } else if (k.kind === 'treated') {
        rules.push({ kind: k.kind, run: treatedCountRun(claim, k.low, k.high) });
      } else if (k.kind === 'total') {
        rules.push({ kind: k.kind, run: totalRun(claim, k.low, k.high) });
      }
    }
    return rules;
  }

  function eachRun(claim, rules, visit) {
    const { nc, nt } = claim;
    for (let c = 1; c <= nc; c++) {
      let runs = rules.length ? rules[0].run(c) : [[0, nt]];
      for (let i = 1; i < rules.length && runs.length; i++) runs = overlap(runs, rules[i].run(c));
      for (let i = 0; i < runs.length; i++) visit(c, runs[i][0], runs[i][1]);
    }
  }

  // People helped (or harmed) of every 10,000 treated.
  const per10k = (c, nc, t, nt) => Math.abs(c * nt - t * nc) / (nc * nt) * 10000;

  /*
   * How many results fit, and the two ends.
   * Returns { total, least, most, gaps, values, risk, treated }. least and most
   * are { c, t, helped, treatedPer }; risk and treated are the lowest and
   * highest share of each group who had the outcome.
   */
  function summarize(claim, rules) {
    const { nc, nt } = claim;
    const seen = new Uint8Array(10002);
    let total = 0, least = null, most = null, low = Infinity, high = -1;
    let cLow = Infinity, cHigh = 0, tLow = Infinity, tHigh = 0;
    const look = (c, t) => {
      const h = per10k(c, nc, t, nt);
      if (h < low) { low = h; least = { c, t }; }
      if (h > high) { high = h; most = { c, t }; }
      return h;
    };
    eachRun(claim, rules, (c, a, b) => {
      total += b - a + 1;
      if (c < cLow) cLow = c;
      if (c > cHigh) cHigh = c;
      if (a < tLow) tLow = a;
      if (b > tHigh) tHigh = b;
      const x = look(c, a), y = look(c, b);
      const from = Math.round(Math.min(x, y)), to = Math.round(Math.max(x, y));
      if ((to - from) <= (b - a)) seen.fill(1, from, to + 1); // steps of one or less
      else for (let t = a; t <= b; t++) seen[Math.round(per10k(c, nc, t, nt))] = 1;
    });
    if (!total) return { total: 0, least: null, most: null, gaps: false, values: 0 };
    const finish = e => ({
      c: e.c, t: e.t,
      helped: per10k(e.c, nc, e.t, nt),
      treatedPer: 10000 / per10k(e.c, nc, e.t, nt)
    });
    let values = 0;
    const from = Math.round(low), to = Math.round(high);
    for (let i = from; i <= to; i++) values += seen[i];
    return {
      total, values, gaps: values !== to - from + 1,
      least: finish(least), most: finish(most),
      risk: [cLow / nc, cHigh / nc], treated: [tLow / nt, tHigh / nt]
    };
  }

  const count = (claim, clues) => summarize(claim, rulesFor(claim, clues));

  // The count left after each clue in turn, starting from every possible table.
  function funnel(claim, clues) {
    const rules = rulesFor(claim, clues);
    const steps = [{ kind: 'all', left: claim.nc * claim.nt + claim.nc + claim.nt + 1 }];
    for (let i = 1; i <= rules.length; i++) {
      let left = 0;
      eachRun(claim, rules.slice(0, i), (c, a, b) => { left += b - a + 1; });
      steps.push({ kind: rules[i - 1].kind, left });
    }
    return steps;
  }

  /*
   * When nothing fits, find which clue is to blame: leave each one out and see
   * whether the rest agree.
   */
  function clash(claim, clues) {
    const rules = rulesFor(claim, clues);
    const any = list => {
      let n = 0;
      eachRun(claim, list, (c, a, b) => { n += b - a + 1; });
      return n;
    };
    if (any(rules)) return [];
    return rules.filter((r, i) => any(rules.filter((_, j) => j !== i))).map(r => r.kind);
  }

  /*
   * Every result, once, for the picture.
   *   x     log2 of people helped per 10,000 treated
   *   y     where its exact change sits in the rounding range, 0 to 1
   *   risk  c / nc
   */
  function points(claim) {
    const rules = rulesFor(claim);
    const { nc, nt, scale, lo, hi, sign } = claim;
    let n = 0;
    eachRun(claim, rules, (c, a, b) => { n += b - a + 1; });
    if (n > EACH_LIMIT) return null;
    const p = {
      n, nc, nt,
      x: new Float32Array(n), y: new Float32Array(n), risk: new Float32Array(n),
      c: new Uint32Array(n), t: new Uint32Array(n)
    };
    let i = 0;
    eachRun(claim, rules, (c, a, b) => {
      for (let t = a; t <= b; t++, i++) {
        p.x[i] = Math.log2(per10k(c, nc, t, nt));
        p.y[i] = (sign * changeOf(claim, c, t) * scale - lo) / (hi - lo);
        p.risk[i] = c / nc;
        p.c[i] = c;
        p.t[i] = t;
      }
    });
    return p;
  }

  /*
   * For claims with too many results to draw: real results spread evenly along
   * and across the field. Every one drawn is exact, only the number is smaller.
   */
  function sample(claim, limit) {
    // Thicken the net until the next step would pass the limit
    let best = null;
    for (let k = 1; k <= 8; k *= 1.5) {
      const p = net(claim, 2400 * k, 60 * k);
      if (p.n > limit) break;
      best = p;
    }
    return best || net(claim, 1200, 30);
  }

  function net(claim, columns, across) {
    const rules = rulesFor(claim), c = [], t = [], { nc, nt, scale, lo, hi, sign } = claim;
    let at = 1;
    const growth = Math.log(nc) / columns;
    while (at <= nc) {
      let runs = rules[0].run(at);
      for (let i = 1; i < rules.length; i++) runs = overlap(runs, rules[i].run(at));
      for (const [a, b] of runs) {
        const steps = Math.min(b - a, Math.floor(across) - 1);
        for (let k = 0; k <= steps; k++) { c.push(at); t.push(steps ? a + Math.round(k * (b - a) / steps) : a); }
      }
      at = Math.max(at + 1, Math.round(at * (1 + growth)));
    }
    // The net can step over the two ends, and those are the numbers the page prints
    const { least, most } = count(claim);
    for (const r of [least, most]) if (r && !c.some((v, i) => v === r.c && t[i] === r.t)) { c.push(r.c); t.push(r.t); }
    const n = c.length, p = {
      n, nc, nt, sampled: true,
      x: new Float32Array(n), y: new Float32Array(n), risk: new Float32Array(n),
      c: Uint32Array.from(c), t: Uint32Array.from(t)
    };
    for (let i = 0; i < n; i++) {
      p.x[i] = Math.log2(per10k(c[i], nc, t[i], nt));
      p.y[i] = (sign * changeOf(claim, c[i], t[i]) * scale - lo) / (hi - lo);
      p.risk[i] = c[i] / nc;
    }
    return p;
  }

  // One byte per point: 0 if it still fits, or the number (from 1) of the
  // first extra clue that rules it out.
  function ruledOut(claim, clues, pts) {
    const p = pts || points(claim);
    const out = new Uint8Array(p.n);
    const rules = rulesFor(claim, clues).slice(rulesFor(claim).length);
    let c = -1, runs = [];
    for (let i = 0; i < p.n; i++) {
      if (p.c[i] !== c) { c = p.c[i]; runs = rules.map(r => r.run(c)); }
      const t = p.t[i];
      for (let k = 0; k < runs.length; k++) {
        if (!runs[k].some(r => t >= r[0] && t <= r[1])) { out[i] = k + 1; break; }
      }
    }
    return out;
  }

  // Results per cell, for claims with too many results to draw one by one.
  function grid(claim, view, columns, rows, clues) {
    const { nc, nt, scale, lo, hi, sign } = claim;
    const cells = new Uint32Array(columns * rows);
    const risk = new Float32Array(columns * rows);
    let total = 0;
    eachRun(claim, rulesFor(claim, clues), (c, a, b) => {
      for (let t = a; t <= b; t++) {
        const col = Math.floor((Math.log2(per10k(c, nc, t, nt)) - view.from) / (view.to - view.from) * columns);
        const row = Math.floor((sign * changeOf(claim, c, t) * scale - lo) / (hi - lo) * rows);
        if (col < 0 || col >= columns || row < 0 || row >= rows) continue;
        const k = row * columns + col;
        cells[k]++;
        risk[k] += c / nc;
        total++;
      }
    });
    let largest = 0;
    for (let k = 0; k < cells.length; k++) if (cells[k]) {
      risk[k] /= cells[k];
      if (cells[k] > largest) largest = cells[k];
    }
    return { cells, risk, columns, rows, largest, total };
  }

  // The fitting result whose people helped per 10,000 is closest to a value.
  function nearest(claim, value, clues) {
    const { nc, nt } = claim;
    let best = null, off = Infinity;
    eachRun(claim, rulesFor(claim, clues), (c, a, b) => {
      const target = c * nt / nc + claim.sign * value * nt / 10000;
      for (const t of [Math.floor(target), Math.ceil(target)]) {
        const k = Math.min(b, Math.max(a, t));
        const d = Math.abs(per10k(c, nc, k, nt) - value);
        if (d < off) { off = d; best = { c, t: k }; }
      }
    });
    return best && Object.assign(best, { helped: per10k(best.c, nc, best.t, nt) });
  }

  /*
   * What each question you could ask would settle, with one example answer each.
   * Returns [{ ask, answer, least, most }], people helped per 10,000. The count
   * leaves the smallest range, so that's the one the page asks for.
   */
  function questions(claim) {
    const { nc } = claim, all = summarize(claim, rulesFor(claim));
    if (!all.total) return [];
    const row = (ask, answer, r) => ({ ask, answer, least: r.least.helped, most: r.most.helped });
    const rows = [row('sizes', null, all)];
    for (const below of ['0.001', '0.01']) {
      const r = count(Object.assign({}, claim, { significance: { below } }));
      if (r.total) { rows.push(row('p', below, r)); break; }
    }
    // One answer for both of the others, so they can be compared: about 1 in 100, or the closest that fits
    const middle = Math.sqrt(all.least.helped * all.most.helped), aim = Math.max(1, Math.round(nc / 100));
    const c = count(claim, [{ kind: 'comparison', low: aim, high: aim }]).total ? aim : nearest(claim, middle).c;
    const p = Math.round(100 * c / nc);
    const share = count(claim, [{ kind: 'comparison', low: Math.max(1, Math.ceil((p - 0.5) / 100 * nc)), high: Math.ceil((p + 0.5) / 100 * nc) - 1 }]);
    if (share.total) rows.push(row('percent', p, share));
    rows.push(row('count', c, count(claim, [{ kind: 'comparison', low: c, high: c }])));
    return rows;
  }

  // Results in each doubling of "treated for each one helped": 1 to 2, 2 to 4...
  function doublings(claim, clues) {
    const { nc, nt } = claim;
    const rows = [];
    eachRun(claim, rulesFor(claim, clues), (c, a, b) => {
      for (let t = a; t <= b; t++) {
        const k = Math.floor(Math.log2(10000 / per10k(c, nc, t, nt)) + 1e-12);
        rows[k] = (rows[k] || 0) + 1;
      }
    });
    return Array.from(rows, (n, k) => ({ from: Math.pow(2, k), to: Math.pow(2, k + 1), results: n || 0 }))
      .filter(r => r.results);
  }

  Object.assign(B, {
    CRITICAL, MIN_PEOPLE, MAX_PEOPLE, EACH_LIMIT,
    chiSquare, pFromChi, chiFromP, per10k,
    makeClaim, count, funnel, clash, points, sample, ruledOut, grid, nearest, questions, doublings
  });
})(typeof window !== 'undefined' ? window : globalThis);
