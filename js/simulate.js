/*
 * Made-up trials, thousands a second. You set the world: how common the outcome
 * really is, what the treatment really does, and how many people are in each
 * group. Each trial then flips a coin for every person and prints its ratio and
 * 95% interval the way a study would, rounded to two decimals. Baseline gets those,
 * the group sizes and the kind of ratio.
 *
 * It nearly always gets the risk back, because each interval is made with a formula
 * it knows. So this shows that the algebra runs backwards. It is not a score: the
 * real trials in results/ are the test.
 *
 * Two other things show up when thousands run at once. Chance moves the ratio a lot
 * and the interval's width very little, which is why the width gives the risk away.
 * And the trials that come out clear exaggerate what the treatment does.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};

  // A small seeded generator (mulberry32), so a run can be repeated exactly
  function randomFrom(seed) {
    let s = seed >>> 0;
    return () => {
      s = s + 0x6D2B79F5 | 0;
      let t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // log(k!) less Stirling's first terms
  const SMALL = [0.08106146679532726, 0.04134069595540929, 0.02767792568499834, 0.02079067210376509, 0.01664469118982119, 0.01387612882307075, 0.01189670994589177, 0.01041126526197209, 0.00925546218271273, 0.00833056343336287];
  const stirling = k => k < 10 ? SMALL[k] : (1 / 12 - (1 / 360 - 1 / 1260 / (k + 1) / (k + 1)) / (k + 1) / (k + 1)) / (k + 1);

  /*
   * How many of n people had it, when each has chance p. Exact, not a bell curve.
   * Small cases add up the chances one by one. Big ones use Hormann's rejection
   * method (BTRS, 1993), which takes about the same time for 100 people or 500,000.
   */
  function binomial(n, p, random) {
    if (p > 0.5) { const other = binomial(n, 1 - p, random); return () => n - other(); }
    if (n * p < 10) {
      const none = Math.pow(1 - p, n), odds = p / (1 - p);
      return () => {
        let k = 0, chance = none, u = random();
        while (u > chance && k < n) { u -= chance; chance *= (n - k) / (k + 1) * odds; k++; }
        return k;
      };
    }
    const sd = Math.sqrt(n * p * (1 - p)), b = 1.15 + 2.53 * sd, a = -0.0873 + 0.0248 * b + 0.01 * p, c = n * p + 0.5;
    const edge = 0.92 - 4.2 / b, alpha = (2.83 + 5.1 / b) * sd, odds = p / (1 - p), m = Math.floor((n + 1) * p);
    return () => {
      for (;;) {
        const u = random() - 0.5;
        let v = random();
        const us = 0.5 - Math.abs(u), k = Math.floor((2 * a / us + b) * u + c);
        if (us >= 0.07 && v <= edge) return k;
        if (k < 0 || k > n) continue;
        v = Math.log(v * alpha / (a / (us * us) + b));
        const top = (m + 0.5) * Math.log((m + 1) / (odds * (n - m + 1))) + (n + 1) * Math.log((n - m + 1) / (n - k + 1)) +
          (k + 0.5) * Math.log(odds * (n - k + 1) / (k + 1)) + stirling(m) + stirling(n - m) - stirling(k) - stirling(n - k);
        if (v <= top) return k;
      }
    };
  }

  const two = v => Math.round(v * 100) / 100;
  // Low, middle and high: nine in ten trials fall between the first and the last
  function spread(list) {
    if (!list.length) return null;
    const s = Float64Array.from(list).sort(), at = f => s[Math.round(f * (s.length - 1))];
    return [at(0.05), at(0.5), at(0.95)];
  }

  /*
   * simulate({ nc, nt, risk, ratio, measure, seed }) makes an empty set of trials.
   *   measure   'risk' (the usual) or 'odds'
   *   run(more) adds that many trials and gives the set back, so a page can do it in slices
   * Each trial i has
   *   c[i], t[i]                  how many had the outcome, comparison and treated
   *   ratio[i], low[i], high[i]   what it prints
   *   from[i], to[i]              the risk Baseline works out (the range nearest the truth, if there are two)
   *   helped[i]                   fewer (+) or more (-) per 10,000 treated, from its own counts
   *   state[i]                    REFUSED, UNCLEAR (its interval includes no change), INSIDE or OUTSIDE
   */
  const REFUSED = 0, UNCLEAR = 1, INSIDE = 2, OUTSIDE = 3;
  function simulate(world) {
    const { nc, nt, risk, ratio } = world, odds = world.measure === 'odds', groups = { nc, nt };
    const q = odds ? B.treatedRisk(ratio, risk) : Math.min(1, risk * ratio), random = randomFrom(world.seed || 1);
    const drawC = binomial(nc, risk, random), drawT = binomial(nt, q, random);
    const set = { n: 0, world, treatedRisk: q, c: new Uint32Array(0), t: new Uint32Array(0), state: new Uint8Array(0), both: new Uint8Array(0) };
    const LISTS = ['ratio', 'low', 'high', 'from', 'to', 'helped'];
    for (const name of LISTS) set[name] = new Float64Array(0);

    function grow(size) {
      if (size <= set.c.length) return;
      for (const name of ['c', 't', 'state', 'both', ...LISTS]) {
        const bigger = new set[name].constructor(Math.max(size, 2 * set.c.length));
        bigger.set(set[name]);
        set['next-' + name] = bigger;
      }
      for (const name of ['c', 't', 'state', 'both', ...LISTS]) { set[name] = set['next-' + name]; delete set['next-' + name]; }
    }

    set.run = more => {
      grow(set.n + more);
      for (const end = set.n + more; set.n < end; set.n++) one(set.n);
      return set;
    };

    function one(i) {
      const c = set.c[i] = drawC(), t = set.t[i] = drawT();
      set.helped[i] = (c / nc - t / nt) * 10000;
      if (!c || !t || c === nc || t === nt) { set.ratio[i] = set.low[i] = set.high[i] = NaN; return; }
      const r = odds ? t * (nc - c) / (c * (nt - t)) : t / nt / (c / nc);
      const s = Math.sqrt(odds ? 1 / c + 1 / (nc - c) + 1 / t + 1 / (nt - t) : 1 / c - 1 / nc + 1 / t - 1 / nt);
      const k = { ratio: two(r), low: two(r * Math.exp(-1.96 * s)), high: two(r * Math.exp(1.96 * s)), decimals: 2 };
      set.ratio[i] = k.ratio; set.low[i] = k.low; set.high[i] = k.high;
      if (!(k.low > 0)) return;
      const found = B.workBack(groups, k, { measure: odds ? 'odds' : 'risk' });
      if (found.problem) return;
      const own = c / nc, off = x => Math.max(x[0] - own, own - x[1], 0), best = found.risks.length > 1 && off(found.risks[1]) < off(found.risks[0]) ? found.risks[1] : found.risks[0];
      set.from[i] = best[0]; set.to[i] = best[1];
      set.both[i] = found.risks.length > 1 ? 1 : 0;
      set.state[i] = found.crosses ? UNCLEAR : off(best) <= 1e-9 ? INSIDE : OUTSIDE;
    }

    set.summary = () => {
      const count = [0, 0, 0, 0], ratios = [], risks = [], helped = [];
      let all = 0, clear = 0, both = 0;
      for (let i = 0; i < set.n; i++) {
        const s = set.state[i];
        count[s]++;
        all += set.helped[i]; helped.push(set.helped[i]);
        if (s < INSIDE) continue;
        clear += set.helped[i]; both += set.both[i];
        ratios.push(set.ratio[i]); risks.push((set.from[i] + set.to[i]) / 2);
      }
      const answered = count[INSIDE] + count[OUTSIDE];
      return {
        n: set.n, answered, inside: count[INSIDE], outside: count[OUTSIDE], unclear: count[UNCLEAR], refused: count[REFUSED], two: both,
        ratio: spread(ratios), risk: spread(risks), helped: spread(helped),
        meanAll: all / set.n, meanClear: answered ? clear / answered : null // what all trials say, and what only the clear ones say
      };
    };
    return set;
  }

  Object.assign(B, { simulate, binomial, randomFrom, TRIAL: { REFUSED, UNCLEAR, INSIDE, OUTSIDE } });
})(typeof window !== 'undefined' ? window : globalThis);
