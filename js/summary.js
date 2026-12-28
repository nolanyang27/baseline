/*
 * Reading a pasted study summary: every ratio printed with a 95% interval.
 *
 * Works on the ways papers print them, such as
 *   hazard ratio, 0.75; 95% confidence interval [CI], 0.64 to 0.89; P<0.001
 *   Stroke, 1.41 (1.07-1.85)
 *   23% lower risk (95% CI, 11% to 36%)
 * Plain rules again. What can't be used is listed with the reason, never guessed.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};

  const N = '\\d*\\.\\d+|\\d+';
  const INTERVAL = new RegExp(
    '(?:\\b(\\d{2}(?:\\.\\d+)?)\\s?(?:%|per\\s?cent)?[- ]?(?:Bayesian )?(?:confidence intervals?|credible intervals?|CrI|CIs?|C\\.I\\.)' +
    '(?:\\s*[\\[(]\\s*C[Ir]*I?\\s*[\\])])?\\s*[,:;=]?\\s*(?:of|from|was|is)?\\s*)?' +
    '([\\[(]?)\\s*([-+]?(?:' + N + '))\\s?(%?)\\s*(to|-|,|through)\\s*([-+]?(?:' + N + '))\\s?(%?)', 'gi');
  const DIFFERENCE = /\b(difference|reduction in points|points?|minus|change of|beta|SMD|mean)\b/i;
  const RATIO_WORDS = /[\s,;:(\[]*\b(?:adjusted|unadjusted|multivariable|pooled|estimated|relative|the|an?|with|and|was|were|is|of|for|had|by|at|to)?\s*\b(?:hazards? ratios?|risk ratios?|rate ratios?|relative risks?|odds ratios?|a?HR|a?RR|a?OR|IRR)\b.*$/i;

  const decimalsOf = s => (String(s).split('.')[1] || '').length;

  // Where the words about this result start: after the last full stop, semicolon or result
  function clauseStart(text, from, to) {
    const part = text.slice(from, to);
    let start = 0;
    const cut = /[.;:](?=\s+\D)|\)\s*,|\)\s+and\b|\bP\s?[<=>]\s?\d*\.?\d+[,;)]*/gi;
    let m;
    while ((m = cut.exec(part))) if (m[0] === '.' || /[a-z]{4,}/i.test(part.slice(m.index + m[0].length).replace(RATIO_WORDS, ''))) start = m.index + m[0].length;
    return from + start;
  }

  function nameOf(text) {
    // "hazard ratio for death was", or else the words in front of the ratio
    const after = /\b(?:ratios?|risks?|HR|RR|OR|IRR)\s+(?:for|of)\s+([^(;:]{3,60}?)\s*(?:\b(?:was|were|is)\b.*|[,(=:].*)?$/i.exec(text);
    let s = (after ? after[1] : text.replace(RATIO_WORDS, '').split(/\s*\((?=[^)]*$)/)[0]).replace(/^[\s,;:.)\]-]+/, '').replace(/^(?:and|for|with|but|while|whereas|as follows)\b[\s,:]*/i, '')
      .replace(/[\s,;:(\[=-]+$/, '').replace(/\s+(?:was|were|is|of|by|had|at|with|an?)$/i, '').trim();
    const words = s.split(' ');
    if (words.length > 14) s = '\u2026' + words.slice(-14).join(' ');
    return s ? s[0].toUpperCase() + s.slice(1) : '';
  }

  // The figure an interval belongs to: the closest number before it
  function estimateBefore(text, from, to) {
    const part = text.slice(from, to);
    const pattern = new RegExp('(\\bP\\s?(?:-?value)?\\s?[<=>]\\s?)?([-+]?)(?:(' + N + ')(?!\\d|,\\d))\\s?(%|per\\s?cent)?', 'gi');
    let m, best = null;
    while ((m = pattern.exec(part))) {
      if (m[1]) continue;
      const before = part[m.index - 1];
      if (before && /[\d,.]/.test(before)) continue;
      if (!m[4] && !m[3].includes('.')) continue; // a count or a year
      best = { value: m[3], negative: m[2] === '-', percent: !!m[4], at: from + m.index, end: from + m.index + m[0].length };
    }
    return best;
  }

  function pAfter(text, at, until) {
    const m = /^[^.;]{0,24}?[\s,;(\[]*\bP(?:\s?-?value)?(?:\s+for\s+[a-z ]{1,24})?\s?([<=>])\s?(\d*\.\d+)/i.exec(text.slice(at, Math.min(until, at + 60)));
    return m ? { sign: m[1], p: m[2].startsWith('.') ? '0' + m[2] : m[2] } : null;
  }

  /*
   * readSummary(text) returns
   *   text, people, nc, nt
   *   results   [{ name, change, direction, interval, p, adjusted, at }]
   *   skipped   [{ name, why }]   why: 'odds', 'level', 'difference', 'no-figure'
   */
  function readSummary(input) {
    const text = B.tidy(input).replace(/\b(\d{1,3})((?: \d{3})+)\b(?=\s+[a-z])/gi, (_, a, b) => a + b.replace(/ /g, ','));
    const out = { text, people: null, nc: null, nt: null, results: [], skipped: [] };
    const found = [];
    let m;
    INTERVAL.lastIndex = 0;
    while ((m = INTERVAL.exec(text))) {
      const labelled = !!m[1], low = m[3], high = m[6];
      const decimal = low.includes('.') && high.includes('.');
      // Without "95% CI" in front, only the short table form counts: 1.41 (1.07-1.85)
      if (!labelled && !(m[2] && decimal && m[5] !== ',' && /[\d%]\s?$/.test(text.slice(0, m.index)))) {
        INTERVAL.lastIndex = m.index + m[0].search(/\d/) + 1; // look again from inside it
        while (/[\d.]/.test(text[INTERVAL.lastIndex] || '')) INTERVAL.lastIndex++;
        continue;
      }
      found.push({ at: m.index, end: m.index + m[0].length, level: m[1] ? Number(m[1]) : 95, low, high, percent: !!(m[4] || m[7]) });
    }
    let from = 0;
    found.forEach((k, i) => {
      const next = i + 1 < found.length ? found[i + 1].at : text.length;
      const e = estimateBefore(text, Math.max(from, k.at - 160), k.at);
      const clause = clauseStart(text, from, e ? e.at : k.at), words = text.slice(clause, e ? e.at : k.at);
      const name = nameOf(words) || 'Result ' + (i + 1), near = text.slice(Math.max(from, k.at - 90), k.at);
      const skip = why => out.skipped.push({ name, why });
      from = k.end;
      if (k.level !== 95) { skip('level'); return; }
      if (!e) { skip('no-figure'); return; }
      if (/\b(odds ratios?|a?OR)\b/.test(near) || /\bodds\b/i.test(near)) { skip('odds'); return; }
      const lowNumber = Number(k.low), highNumber = Number(k.high);
      const labelled = /\b(hazards? ratios?|risk ratios?|rate ratios?|relative risks?|a?HR|a?RR|IRR)\b/i.test(near);
      const percent = e.percent || (k.percent && !labelled);
      if (!labelled && !percent && (DIFFERENCE.test(near) || e.negative || lowNumber < 0)) { skip('difference'); return; }
      if (percent && /\b(percentage|points?|difference|absolute)\b/i.test(text.slice(Math.max(clause, e.at - 60), k.at))) { skip('difference'); return; }

      let ratio, low, high, decimals, direction, change;
      if (percent) {
        const read = B.parse(text.slice(clause, k.at) + ' in 1,000 people');
        direction = read.direction || (/effective|efficacy/i.test(text) ? 'lower' : null);
        if (!direction) { skip('no-figure'); return; }
        change = e.value;
        const sign = direction === 'lower' ? -1 : 1;
        decimals = Math.max(decimalsOf(e.value), decimalsOf(k.low), decimalsOf(k.high)) + 2;
        const ends = [1 + sign * lowNumber / 100, 1 + sign * highNumber / 100].sort((a, b) => a - b);
        ratio = 1 + sign * Number(change) / 100; low = ends[0]; high = ends[1];
      } else {
        ratio = Number(e.value); low = lowNumber; high = highNumber;
        decimals = Math.max(2, decimalsOf(e.value), decimalsOf(k.low), decimalsOf(k.high));
        direction = ratio < 1 ? 'lower' : 'higher';
        change = (Math.abs(ratio - 1) * 100).toFixed(Math.max(0, decimalsOf(e.value) - 2));
      }
      if (!(ratio > 0) || !(low > 0) || !(high > low)) { skip('no-figure'); return; }
      const near2 = text.slice(Math.max(clause, e.at - 60), k.at);
      out.results.push({
        name, change, direction, percent, p: pAfter(text, k.end, next), adjusted: /\badjusted\b/i.test(near2) && !/\bunadjusted\b/i.test(near2), at: k.at,
        interval: { kind: 'interval', ratio: Math.round(ratio * 1e6) / 1e6, low: Math.round(low * 1e6) / 1e6, high: Math.round(high * 1e6) / 1e6, decimals }
      });
    });
    const read = B.parse(text);
    // The largest number of people named is the whole study, not a part of it
    const people = [...text.matchAll(/\b(\d{1,3}(?:,\d{3})+|\d{2,7})\s+(?:[a-z'-]+\s+){0,4}(?:people|persons|adults|women|men|patients|participants|volunteers|children|individuals|subjects|veterans|nurses|workers)\b/gi)]
      .map(x => Number(x[1].replace(/,/g, '')));
    out.people = Math.max(0, read.people || 0, ...people) || null;
    if (read.nc && read.nt && read.nc + read.nt >= 0.8 * out.people) { out.nc = read.nc; out.nt = read.nt; out.people = read.nc + read.nt; }
    return out;
  }

  /*
   * One row per result, all in the same unit: people per 10,000 treated.
   *   state   'extra', 'fewer', 'none' (the interval includes no change) or 'unusable'
   *   agree   whether the printed numbers fit together (js/agree.js)
   */
  function sameScale(summary, groups) {
    return summary.results.map(r => {
      const found = B.recover(groups, Object.assign({}, r.interval, { adjusted: r.adjusted }));
      const agree = B.agree(Object.assign({ p: r.p }, r.interval));
      if (found.problem) return Object.assign({}, r, { state: 'unusable', problem: found.problem, agree });
      const ends = found.change.map(Math.abs).sort((a, b) => a - b);
      return Object.assign({}, r, {
        state: found.crosses ? 'none' : r.direction === 'higher' ? 'extra' : 'fewer',
        exact: ends, low: Math.floor(ends[0]), high: Math.ceil(ends[1]), risk: found.risk, treated: found.treated,
        borderline: found.touches, reasons: found.reasons, agree
      });
    });
  }

  Object.assign(B, { readSummary, sameScale });
})(typeof window !== 'undefined' ? window : globalThis);
