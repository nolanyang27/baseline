/*
 * A study's printed numbers, typed in as they appear: a ratio, its 95% interval
 * and, if there is one, a p-value.
 *
 * First, do they fit together (js/agree.js)? Only then are they worked back to
 * people (js/recover.js). Nothing is read out of a paragraph: an earlier version
 * did that and got too much wrong, so the visitor types each number instead.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};

  const NUMBER = /^(?:\d+(?:\.\d+)?|\.\d+)$/;
  const tidy = s => String(s == null ? '' : s).trim().replace(/\u00b7/g, '.').replace(/^(\d+),(\d{1,2})$/, '$1.$2');
  const decimalsOf = s => Math.max(1, (s.split('.')[1] || '').length); // "1" is 1.0, not anything from 0.5 to 1.5

  /*
   * readRow({ name, ratio, low, high, p }) takes what was typed and returns
   *   { empty: true }                          nothing in it
   *   { problem, field }                       what to fix, and where
   *   { name, change, direction, interval, p } ready to work out
   */
  function readRow(typed) {
    const t = { ratio: tidy(typed.ratio), low: tidy(typed.low), high: tidy(typed.high) }, name = String(typed.name || '').trim().slice(0, 80);
    const pText = tidy(typed.p).replace(/^p\s*(?:-?\s*value)?\s*/i, '').replace(/\s+/g, '');
    if (!t.ratio && !t.low && !t.high && !pText) return { empty: true };
    for (const field of ['ratio', 'low', 'high']) {
      if (!t[field]) return { problem: 'missing', field };
      if (/%/.test(t[field])) return { problem: 'percent', field };
      if (!NUMBER.test(t[field]) || !(Number(t[field]) > 0) || Number(t[field]) > 1000) return { problem: 'not-a-ratio', field };
    }
    const ratio = Number(t.ratio), low = Number(t.low), high = Number(t.high);
    if (!(low < high)) return { problem: 'backwards', field: 'low' };
    let p = null;
    if (pText) {
      const m = /^([<=>\u2264])?(\d*\.\d+|1)$/.exec(pText);
      if (!m || !(Number(m[2]) > 0) || Number(m[2]) > 1) return { problem: 'not-a-p', field: 'p' };
      p = { sign: m[1] === '\u2264' ? '<' : m[1] || '=', p: m[2].startsWith('.') ? '0' + m[2] : m[2] };
    }
    const each = { ratio: decimalsOf(t.ratio), low: decimalsOf(t.low), high: decimalsOf(t.high) };
    return {
      name, p, direction: ratio <= 1 ? 'lower' : 'higher',
      change: (Math.abs(ratio - 1) * 100).toFixed(Math.max(0, each.ratio - 2)),
      interval: { kind: 'interval', ratio, low, high, decimals: Math.min(each.ratio, each.low, each.high), each }
    };
  }

  /*
   * One answer per result, all in the same unit: people per 10,000 treated.
   * groups is { nc, nt }, or null when they aren't known.
   *   state   'misprint'  the numbers don't fit together, so nothing is worked out
   *           'waiting'   they fit, but the group sizes aren't known
   *           'none'      they fit, and the interval includes no change
   *           'extra', 'fewer' or 'unusable'
   *   agree   whether the printed numbers fit together (js/agree.js)
   */
  function workOut(results, groups) {
    return results.map(r => {
      const agree = B.agree(Object.assign({ p: r.p }, r.interval));
      if (!agree.ok) return Object.assign({}, r, { state: 'misprint', agree });
      if (!groups) return Object.assign({}, r, { state: 'waiting', agree });
      const found = B.recover(groups, r.interval);
      const refused = r.interval.each.low < 2 && r.interval.each.high < 2 ? 'too-coarse'
        : found.problem || (found.impossible ? 'impossible' : null) || (found.reasons.includes('few-events') && found.reasons.includes('lopsided') ? 'wrong-method' : null);
      if (refused) return Object.assign({}, r, { state: 'unusable', problem: refused, agree });
      const ends = found.change.map(Math.abs).sort((a, b) => a - b);
      return Object.assign({}, r, {
        state: found.crosses ? 'none' : r.direction === 'higher' ? 'extra' : 'fewer',
        exact: ends, low: Math.floor(ends[0]), high: Math.ceil(ends[1]), risk: found.risk, treated: found.treated,
        borderline: found.touches, reasons: found.reasons, agree
      });
    });
  }

  Object.assign(B, { readRow, workOut });
})(typeof window !== 'undefined' ? window : globalThis);
