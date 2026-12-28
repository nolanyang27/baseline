/*
 * Do these numbers agree?
 *
 * A result is often printed as four numbers: a ratio, the two ends of its 95%
 * interval, and a p-value. On a log scale only two things sit behind all four,
 * the middle m and its standard error s:
 *
 *   ln(ratio) = m      ln(low) = m - 1.96 s      ln(high) = m + 1.96 s
 *   |m| / s = z, and z gives p
 *
 * Each printed number is rounded, so each one allows a strip of (m, s) pairs.
 * If the strips share no point, the numbers can't all be right under the usual
 * formula. Leaving each number out in turn then shows which one is odd, and the
 * other three say what it should have been.
 *
 * A clash can be a misprint, or a study that made its interval another way. The
 * page says both. The p-value check is the one in Altman and Bland, BMJ 2011.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};
  const Z = 1.96;
  const BIG = 50; // far outside any printed ratio, on a log scale

  // The part of a polygon where a*m + b*s <= c
  function clip(shape, a, b, c) {
    const out = [];
    for (let i = 0; i < shape.length; i++) {
      const p = shape[i], q = shape[(i + 1) % shape.length];
      const dp = a * p[0] + b * p[1] - c, dq = a * q[0] + b * q[1] - c;
      if (dp <= 0) out.push(p);
      if (dp < 0 && dq > 0 || dp > 0 && dq < 0) {
        const k = dp / (dp - dq);
        out.push([p[0] + k * (q[0] - p[0]), p[1] + k * (q[1] - p[1])]);
      }
    }
    return out;
  }

  // z at a two-sided p-value
  const zAt = p => p >= 1 ? 0 : Math.sqrt(B.chiFromP(Math.max(p, 1e-300)));

  // The z-values a printed p allows. Studies test in slightly different ways,
  // so z may be off by up to a tenth of itself.
  function zRange(p) {
    const digits = (String(p.p).split('.')[1] || '').length, u = 0.5 * Math.pow(10, -digits), v = Number(p.p);
    const loose = [0.9, 1.1];
    if (p.sign === '<') return [zAt(v) * loose[0], Infinity];
    if (p.sign === '>') return [0, zAt(v) * loose[1]];
    return [zAt(v + u) * loose[0], v - u > 0 ? zAt(v - u) * loose[1] : Infinity];
  }

  // The strips, as lists of [a, b, c] meaning a*m + b*s <= c
  function strips(k, side) {
    const z = k.p ? zRange(k.p) : null;
    const band = (name, slope) => {
      // Each number is as rough as its own printed decimals: 1.1 allows more than 1.10
      const value = k[name], u = k.each ? 0.5 * Math.pow(10, -k.each[name]) : B.halfStep(k);
      return [
      [1, slope, Math.log(value + u)],
      [-1, -slope, -Math.log(Math.max(value - u, 1e-9))]
      ];
    };
    const list = { ratio: band('ratio', 0), low: band('low', -Z), high: band('high', Z) };
    if (z) {
      list.p = [[-side, z[0], 0]];
      if (z[1] < Infinity) list.p.push([side, -z[1], 0]);
    }
    return list;
  }

  function region(k, leave) {
    const shapes = [];
    for (const side of [1, -1]) {
      let shape = [[-BIG, 0], [BIG, 0], [BIG, BIG], [-BIG, BIG]];
      shape = clip(shape, -side, 0, 0);
      const all = strips(k, side);
      for (const name of Object.keys(all)) {
        if (name === leave) continue;
        for (const s of all[name]) if (shape.length) shape = clip(shape, s[0], s[1], s[2]);
      }
      if (shape.length) shapes.push(shape);
    }
    return shapes;
  }

  // What the left-out number would have to be, as [low, high]
  function implied(shapes, name) {
    const at = {
      ratio: (m, s) => Math.exp(m), low: (m, s) => Math.exp(m - Z * s), high: (m, s) => Math.exp(m + Z * s)
    }[name];
    if (!at) return null;
    let lo = Infinity, hi = -Infinity;
    for (const shape of shapes) for (const [m, s] of shape) { const v = at(m, s); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    return [lo, hi];
  }

  /*
   * agree({ ratio, low, high, decimals, each: { ratio, low, high }, p: { sign, p } })
   *   each    decimals printed for each number, when they differ
   *   ok      true when one middle and one width explain every number
   *   odd     the numbers whose removal makes the rest agree
   *   should  for each odd one, the range the others allow
   * With no p-value there are only three numbers, and any two of them fit the
   * third's removal, so odd stays empty: something is off, but not which.
   */
  function agree(k) {
    if (!(k.low > 0) || !(k.high > k.low) || !(k.ratio > 0)) return { ok: false, odd: [], should: {} };
    if (region(k).length) return { ok: true, odd: [], should: {} };
    const odd = [], should = {};
    if (k.p) {
      for (const name of ['ratio', 'low', 'high', 'p']) {
        const left = region(k, name);
        if (!left.length) continue;
        odd.push(name);
        const range = implied(left, name);
        if (range) should[name] = range;
      }
    }
    return { ok: false, odd, should };
  }

  Object.assign(B, { agree });
})(typeof window !== 'undefined' ? window : globalThis);
