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
    '([\\[(]?)\\s*([-+]?(?:' + N + '))\\s?(%?)\\s*(to|-|,|through)\\s*([-+]?(?:' + N + '))\\s?(%|per\\s?cent)?', 'gi');
  // The last of these named before a figure, in its own sentence, says what the figure is
  const KINDS = [
    ['odds', /\b(?:[Oo]dds|a?ORs?)\b/g],
    ['ratio', /\b(?:[Hh]azards? [Rr]atios?|[Rr]isk [Rr]atios?|[Rr]ate [Rr]atios?|[Rr]elative [Rr]isks?|a?HRs?|a?RRs?|IRRs?)\b/g],
    ['difference', /\b(?:[Dd]ifferences?|[Mm]eans?|[Aa]verage|[Mm]edian|[Ss]ensitivity|[Ss]pecificity|[Pp]revalence|[Aa]ccuracy|AUC|SMD|RD|ARR|[Cc]orrelation|[Pp]oints?)\b/g]
  ];
  function kindAt(sentence) {
    let kind = null, last = -1;
    for (const [name, pattern] of KINDS) for (const m of sentence.matchAll(pattern)) if (m.index > last) { last = m.index; kind = name; }
    return kind;
  }
  // The sentence a place is in: from the last full stop that ends one
  function sentenceStart(text, at) {
    let start = 0;
    for (const m of text.slice(0, at).matchAll(/(?<!\b(?:vs|[A-Z]))[.?!]\)?\s+(?=[A-Z\d])/g)) start = m.index + m[0].length;
    return start;
  }

  const RATIO_WORDS = /[\s,;:(\[]*\b(?:adjusted|unadjusted|multivariable|pooled|estimated|relative|the|an?|with|and|was|were|is|of|for|had|by|at|to)?\s*\b(?:hazards? ratios?|risk ratios?|rate ratios?|relative risks?|odds ratios?|a?HR|a?RR|IRR)\b.*$/i;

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
    const after = /\b(?:ratios?|risks?|HR|RR|IRR)\s+(?:for|of)\s+([^(;:]{3,60}?)\s*(?:\b(?:was|were|is)\b.*|[,(=:].*)?$/i.exec(text);
    let s = (after ? after[1] : text.replace(RATIO_WORDS, '').split(/\s*\((?=[^)]*$)/)[0]).replace(/^[\s,;:.)\]-]+/, '').replace(/^(?:and|or|for|with|but|while|whereas|as follows)\b[\s,:]*/i, '')
      .replace(/[\s,;:(\[=-]+$/, '').replace(/\s+(?:was|were|is|of|by|had|at|with|an?)$/i, '').trim();
    const words = s.split(' ');
    if (words.length > 14) s = '\u2026' + words.slice(-14).join(' ');
    return s ? s[0].toUpperCase() + s.slice(1) : '';
  }

  const capital = s => s[0].toUpperCase() + s.slice(1);

  // Trim a name to what was measured
  function shorter(name) {
    let s = name.replace(/^(?:\([^)]*\)|\d+ cases|respectively)[,;]?\s*/i, '').replace(/^(?:that|those)?\s?of\s+(?=[a-z]{4})/i, '').replace(/^(?:During|After|Over|At|By|Overall)\b[^,]*,\s*/, '').replace(/^\d[\d.%]*\s+(?:and|vs\.?)\s+\d[\d.%]*\s+for\s+/i, '')
      .replace(/^(?:In|Among|Of) (?:the |a )?(?:total of )?[\d,]+ [a-z]+(?: [a-z]+)?(?:,\s*|$)/, '')
      .replace(/^(?:the\s+)?(?:rate|risk|incidence|rates|chance)\s+of\s+/i, '')
      .replace(/(?:\s+(?:was|were|fell|dropped|rose|decreased|increased|declined|reduced|lowered|raised|lower|higher|had|with))+$/i, '');
    s = s.replace(/\s+(?:occurred|developed|happened)\s+in\s+.*$/i, '')
      .replace(/\s+(?:was|were)\s+(?:(?:significantly|slightly|much|also)\s+)?(?:more|less)\s+(?:common|frequent|likely)\b.*$/i, '')
      .replace(/^[a-z' -]{2,40}?\s(?:lowered|reduced|cut|prevented|raised|increased)\s+(?:the\s+)?(?:(?:risk|rate|incidence)\s+of\s+)?(?=[a-z]{4})/i, '')
      .replace(/^.*\b(?:effect|benefit|difference)\s+(?:on|for|in)\s+/i, '')
      .replace(/^corresponding\b.*\d\s+for\s+/i, '')
      .replace(/^(?:a|an)\s+/i, '').replace(/\s+by$/i, '');
    if (s.startsWith('\u2026') || s.split(' ').length > 9) s = subjectOf(name.replace(/^\u2026/, ''));
    // A leftover piece of a sentence isn't a name
    if (/^(?:had|with|and|or|not|result|results|a|the|to|in|as|after|among|than|which|those|of|outcome|findings)\b\s*(?:\S+\s*){0,2}$/i.test(s) && !/^the primary/i.test(s) || /\d\D+\d/.test(s)) return s === name ? '' : subjectOf(s);
    return s ? capital(s) : '';
  }
  // The outcome a long sentence is about: "the primary outcome had occurred in 914 patients ..."
  function subjectOf(sentence) {
    const named = /\b((?:primary|main|secondary|composite)\s+(?:composite\s+|efficacy\s+|safety\s+)?(?:outcome|end\s?point)|death from any cause)\b/i.exec(sentence);
    if (named) return capital(named[1]);
    sentence = sentence.replace(/^(?:During|After|Over|At|By|Overall|In|Among)\b[^,]{3,90},\s*/, '');
    const first = /^(?:[A-Z]{4,}:\s*)?(?:the\s+)?(?:(?:rate|risk|incidence)\s+of\s+)?([a-z][a-z' -]{2,40}?)\s+(?:was|were|had|occurred|developed|fell|dropped|rose|happened|did)\b/i.exec(sentence);
    return first && !/^(?:it|this|there|we|they|who|patients?|people|values|results?|the|rates?|incidence|effects?|hazard ratios?|findings|(?:the )?(?:corresponding|relative) .*)$/i.test(first[1]) ? capital(first[1]) : '';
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
      if (!m[4] && /^\s?(?:mg|mcg|g|kg|ml|mm|mmol|cm|l|per|years?|months?|weeks?|days?|hours?|points?|cases|times)\b/i.test(part.slice(m.index + m[0].length))) continue; // "1.0 mg per liter"
      best = { value: m[3], negative: m[2] === '-', percent: !!m[4], at: from + m.index, end: from + m.index + m[0].length };
    }
    return best;
  }

  // The p-value for this result. Ones for noninferiority, a trend or a comparison of subgroups test something else.
  const OTHER_TEST = /^\s*(?:for|of)\s+(?:the\s+)?(?:non-?\s?inferiority|interaction|heterogeneity|trend)/i;
  function pAfter(text, at, until) {
    const stop = /[.?!]\)?\s+(?=[A-Z])/.exec(text.slice(at, until));
    const part = text.slice(at, Math.min(until, at + 140, stop ? at + stop.index : until));
    for (const m of part.matchAll(/\bP(?:\s?-?value)?(\s+(?:for|of)\s+[a-z -]{1,30}?)?\s*(?:was|of)?\s*([<=>])\s?(\d*\.\d+)/gi)) {
      if (/[a-z]{4,}/i.test(part.slice(0, m.index).replace(/\bP\b[^;,]*(?:[;,]|$)/g, '').replace(/confidence|interval/gi, ''))) return null; // words in between: another result's
      if (OTHER_TEST.test(m[1] || '') || OTHER_TEST.test(part.slice(m.index + m[0].length))) continue;
      return { sign: m[2], p: m[3].startsWith('.') ? '0' + m[3] : m[3] };
    }
    return null;
  }

  // "6.5% vs 8.0%": both groups' risks, printed for this result. Then nothing is missing.
  // Only the last two percentages before the ratio count, and only since the result before it.
  function printedPair(words, ratio) {
    const same = Math.abs(1 - ratio) * 100; // "2.7% against 5.6%, a difference of 51%"
    const all = [...words.matchAll(/(\d+(?:\.\d+)?)\s?(?:%|per\s?cent)/gi)].filter(m => Math.abs(Number(m[1]) - same) > 0.51).slice(-2);
    if (all.length < 2) return null;
    const [a, b] = all, between = words.slice(a.index + a[0].length, b.index), after = words.slice(b.index + b[0].length);
    if (between.length > 160 || !/\b(?:vs|versus|against|compared|and|than)\b/i.test(between)) return null;
    const rate = /^\W*(?:CI\b|confidence|credible|lower|higher|less|more|fewer|reduc|increas|per\b|a year|annual)/i;
    if (rate.test(between) || rate.test(after)) return null;
    const x = Number(a[1]), y = Number(b[1]);
    if (!(x > 0 && y > 0)) return null;
    return Math.min(Math.abs(Math.log(x / y / ratio)), Math.abs(Math.log(y / x / ratio))) < 0.15 ? [a[1], b[1]] : null;
  }

  /*
   * How many people were compared. Returns { people, nc, nt, seen }.
   * Only counts tied to being put in groups are used. If the text names several
   * that don't add up to each other, people is null and seen lists them, so the
   * page asks. Whatever comes back, the visitor confirms it before any answer.
   */
  const COUNT = '(\\d{1,3}(?:,\\d{3})+|\\d{2,7})(?![\\d%]|[.,]\\d|-|\\s?(?:%|per\\s?cent|mg|mcg|g\\b|kg|ml|mm|years?|months?|weeks?|days?|hours?|minutes?))';
  const ASSIGNED = /\b(?:randomi[sz]ed|randomly|random|assigned|allocated|allocation)\b/i;
  const CONTROL = /\b(?:placebo|control|usual care|standard|no treatment|comparison|conventional|delayed)\b/i;
  const toCount = s => Number(s.replace(/,/g, ''));
  const near = (a, b) => Math.abs(a - b) <= 0.02 * Math.max(a, b);

  function headCount(text) {
    const sentences = [];
    let start = 0;
    for (const m of text.matchAll(/(?<!\b(?:vs|[A-Z]))[.?!]\)?\s+(?=[A-Z\d])/g)) { sentences.push(text.slice(start, m.index + 1)); start = m.index + m[0].length; }
    sentences.push(text.slice(start));
    const numbers = (s, least) => [...s.matchAll(new RegExp('(?<![\\d.,$\\u00a3\\u20ac-]|[A-Za-z]-|\\bP\\s?[<=>]\\s?)' + COUNT, 'g'))]
      .map(m => ({ n: toCount(m[1]), at: m.index, end: m.index + m[0].length }))
      .filter(x => x.n >= least && !(x.n >= 1900 && x.n <= 2035 && !s.slice(x.at, x.end).includes(',') && /\b(?:in|from|to|and|between|since|until|through|by|of|[A-Z][a-z]+|\d{1,2},?)\s*$/.test(s.slice(0, x.at)) && !/^\s+(?:[a-z-]+\s+){0,3}(?:people|adults|women|men|patients|participants|children)/i.test(s.slice(x.end))));
    // Two groups, in one sentence about being put in groups: "2104 to the drug and 4321 to usual care"
    let pair = null; // one that adds up to a number in the text wins
    const totals = new Set();
    for (const s of sentences) {
      if (!ASSIGNED.test(s) && !/\bgroups?\b|\breceiv/i.test(s)) continue;
      const all = numbers(s, 20), assigned = ASSIGNED.test(s);
      if (assigned) for (const x of all) if (x.n >= 40 && !/^\s*(?:sites|centers|centres|hospitals|countries|clinics|villages|schools|of\b|events|deaths|\()/i.test(s.slice(x.end))) totals.add(x.n);
      for (let i = 1; i < all.length; i++) {
        const a = all[i - 1], b = all[i];
        // "the drug (n=2474) or placebo (2522)" names each group in front of its number
        const inside = x => /\(\s*(?:n\s*=\s*)?$/i.test(s.slice(0, x.at)), behind = inside(a) && inside(b);
        const wa = behind ? s.slice(i > 1 ? all[i - 2].end : 0, a.at) : s.slice(a.end, b.at);
        const wb = behind ? s.slice(a.end, b.at) : s.slice(b.end, all[i + 1] ? all[i + 1].at : b.end + 90);
        if (/^\s*of\b/i.test(s.slice(a.end, b.at)) || a.n > 4 * b.n || b.n > 4 * a.n || near(a.n, 2 * b.n) || /\bone of\b|\bof (?:these|whom|them)\b/i.test(wa) || b.at - a.end > 170) continue;
        const ca = CONTROL.test(wa), cb = CONTROL.test(wb), sum = a.n + b.n;
        const total = all.some(x => x !== a && x !== b && near(x.n, sum)) || new RegExp('(?<![\\d,])' + sum + '(?![\\d,])').test(text.replace(/(\d),(?=\d{3})/g, '$1'));
        if (!total && (!assigned || ca === cb) || !assigned && !behind) continue;
        const found = { nc: ca && !cb ? a.n : b.n, nt: ca && !cb ? b.n : a.n, sum, clear: ca !== cb, total };
        if (!pair || found.total && !pair.total) pair = found;
      }
    }
    const people = [...text.matchAll(new RegExp('(?<![\\d.,-]|[A-Za-z]-)' + COUNT + '(?=\\s+(?:[a-z\'-]+,?\\s+){0,4}(?:people|persons|adults|women|men|patients|participants|volunteers|children|infants|individuals|subjects|veterans|nurses|workers|adolescents)\\b)', 'gi'))].map(m => toCount(m[1])).filter(n => n >= 4);
    if (!people.length) for (const m of text.matchAll(new RegExp('\\bn\\s*=\\s*' + COUNT, 'gi'))) people.push(toCount(m[1]));
    const out = { people: null, nc: null, nt: null, seen: [] };
    if (pair) {
      const larger = [...totals, ...people].filter(n => n > 1.02 * pair.sum);
      if (!larger.length || [...totals, ...people].some(n => near(n, pair.sum))) {
        out.people = pair.sum;
        if (pair.clear) { out.nc = pair.nc; out.nt = pair.nt; }
        return out;
      }
    }
    // One number, or a total that the others are parts of
    const from = totals.size ? [...totals] : people, unique = [...new Set(from)].sort((a, b) => b - a);
    const parts = unique.filter(n => n < 0.02 * unique[0] ? false : true);
    const most = parts[0], rest = parts.slice(1);
    if (most && (!rest.length || rest.every(n => n < 0.4 * most) || rest.every(n => n <= 0.6 * most) && (rest.length === 1 ? rest[0] < 0.4 * most || near(2 * rest[0], most) : rest.some((a, i) => rest.some((b, k) => k > i && near(a + b, most)))))) out.people = most;
    else out.seen = parts.slice(0, 4);
    // "in a 2:1 ratio to the drug or placebo"
    const share = /\b([1-4])\s?:\s?([1-4])(?!\s?:?\s?\d)\b/.exec(text);
    if (out.people && share && ASSIGNED.test(text) && share[1] !== share[2]) {
      const a = Number(share[1]), b = Number(share[2]);
      out.nt = Math.round(out.people * a / (a + b)); out.nc = out.people - out.nt;
    }
    const plainText = text.replace(/\([^)]*\)/g, '');
    if (/(?:assigned|randomi[sz]ed)[^.]*?\bto (?:receive )?[^.,]{3,80}, [^.,]{3,80},? or (?!less|more|both)/i.test(plainText) || /\b1\s?:\s?1\s?:\s?1\b|\b(?:three|four|five) (?:[a-z]+ )?(?:groups|arms)\b/i.test(text)) { out.seen = out.people ? [out.people] : out.seen; out.people = null; }
    return out;
  }

  /*
   * readSummary(text) returns
   *   text, people, nc, nt, seen (head counts it couldn't choose between)
   *   results   [{ name, change, direction, interval, p, adjusted, at }]
   *   skipped   [{ name, why }]   why: 'odds', 'level', 'difference', 'unnamed', 'outside', 'no-figure'
   */
  function readSummary(input) {
    const text = B.tidy(input).replace(/\b(\d{1,3})((?: \d{3})+)\b(?=\s+[a-z])/gi, (_, a, b) => a + b.replace(/ /g, ','));
    const out = { text, people: null, nc: null, nt: null, seen: [], results: [], skipped: [] };
    const found = [];
    let m;
    INTERVAL.lastIndex = 0;
    while ((m = INTERVAL.exec(text))) {
      const labelled = !!m[1], low = m[3], high = m[6];
      const decimal = low.includes('.') && high.includes('.');
      // Without "95% CI" in front, only the short table form counts: 1.41 (1.07-1.85)
      const before = text.slice(Math.max(0, m.index - 12), m.index);
      const table = m[2] && decimal && m[5] !== ',' && /[\d%]\s?$/.test(before); // 1.41 (1.07-1.85)
      const bare = !m[2] && decimal && /^(?:-|to)$/i.test(m[5]) && /\d\.\d+[,;]\s?$/.test(before); // 0.73, 0.60-0.89
      const cut = m[2] && /%\s?$/.test(before) && m[5] === '-' && Number(low) < Number(high) && !/^\s*(?:years?|months?|days?|of)\b/i.test(text.slice(m.index + m[0].length)); // 60% (30-77)
      if (!labelled && !table && !bare && !cut) {
        INTERVAL.lastIndex = m.index + m[0].search(/\d/) + 1; // look again from inside it
        while (/[\d.]/.test(text[INTERVAL.lastIndex] || '')) INTERVAL.lastIndex++;
        continue;
      }
      found.push({ at: m.index, end: m.index + m[0].length, level: m[1] ? Number(m[1]) : 95, low, high, labelled, percent: !!(m[4] || m[7]) || !labelled && !!cut });
    }
    // "Values are hazard ratios (95% CI)" names every figure at once
    const allRatios = /\b(?:values|numbers|figures|data|results|estimates)\s+(?:shown\s+|given\s+)?are\s+(?:adjusted\s+)?(?:hazard|risk|rate) ratios\b/i.test(text);
    let from = 0;
    found.forEach((k, i) => {
      const next = i + 1 < found.length ? found[i + 1].at : text.length;
      const e = estimateBefore(text, Math.max(from, k.at - 160), k.at);
      const clause = clauseStart(text, from, e ? e.at : k.at), words = text.slice(clause, e ? e.at : k.at);
      // "1.48 (1.00 to 2.26) for ibuprofen" has its name behind it
      const behind = /^[\s\])]*(for|with|among)\s+([^,;:.()\d]{2,60}?)(?=\s*(?:[,;:.()\d]|\b(?:and|in|among)\b|$))/i.exec(text.slice(k.end));
      let front = shorter(nameOf(words));
      if (/\b(?:HRs?|RRs?|ratios?|CIs?)\b/.test(front)) front = '';
      if (behind && /^(?:In|Among|Of|After|During|Compared|Relative|Versus|At|Over|With)\b/.test(front)) front = '';
      const from0 = sentenceStart(text, k.at), sentence = text.slice(from0, k.at), kind = kindAt(sentence) || (allRatios ? 'ratio' : null);
      const since = from;
      const name = front || (behind ? capital(behind[2]) : '') || (since <= from0 ? subjectOf(sentence) : '') || 'Result ' + (i + 1);
      const skip = why => out.skipped.push({ name, why });
      from = k.end + (behind ? behind[0].length : 0);
      if (Math.abs(k.level - 95) > 0.5) { skip('level'); return; }
      if (!e) { skip(kind === 'difference' ? 'difference' : 'no-figure'); return; }
      if (kind === 'odds') { skip('odds'); return; }
      const lowNumber = Number(k.low), highNumber = Number(k.high);
      const percent = e.percent || (k.percent && kind !== 'ratio');
      if (kind === 'difference' || e.negative || percent && /\b(?:percentage|points?|absolute)\b/i.test(sentence)) { skip('difference'); return; }
      if (!percent && kind !== 'ratio') {
        // Journals often name the ratio once, then print "0.73, 0.60-0.89" for the rest. Follow the last name
        // given, but only if the figure sits in the middle of its interval, as a ratio's does.
        const last = kindAt(text.slice(0, k.at));
        if (last === 'odds') { skip('odds'); return; }
        const u = { ratio: Number(e.value), low: lowNumber, high: highNumber, each: { ratio: decimalsOf(e.value), low: decimalsOf(k.low), high: decimalsOf(k.high) } };
        if (last !== 'ratio' || !B.agree(u).ok) { skip('unnamed'); return; }
      }

      let ratio, low, high, decimals, each, direction, change;
      if (percent) {
        let read = B.parse(text.slice(clause, k.at) + ' in 1,000 people');
        // "fell by 58% (48 to 66) with exercise and 31% (17 to 43) with the drug": the verb comes once
        if (!read.direction && out.results.length && out.results[out.results.length - 1].from === from0 && (!/[a-z]{4,}/i.test(words) || /\bby\s*$/i.test(words))) read = { direction: out.results[out.results.length - 1].direction };
        if (['not-risk', 'share', 'per-step'].includes(read.problem)) { skip('difference'); return; }
        direction = read.direction || (/effective|efficacy/i.test(sentence) ? 'lower' : null);
        if (!direction) { skip('unnamed'); return; }
        change = e.value;
        const sign = direction === 'lower' ? -1 : 1;
        const ends = [1 + sign * lowNumber / 100, 1 + sign * highNumber / 100].sort((a, b) => a - b), flipped = ends[0] !== 1 + sign * lowNumber / 100;
        each = { ratio: decimalsOf(e.value) + 2, low: decimalsOf(flipped ? k.high : k.low) + 2, high: decimalsOf(flipped ? k.low : k.high) + 2 };
        ratio = 1 + sign * Number(change) / 100; low = ends[0]; high = ends[1];
      } else {
        ratio = Number(e.value); low = lowNumber; high = highNumber;
        each = { ratio: decimalsOf(e.value), low: decimalsOf(k.low), high: decimalsOf(k.high) };
        direction = ratio < 1 ? 'lower' : 'higher';
        change = (Math.abs(ratio - 1) * 100).toFixed(Math.max(0, decimalsOf(e.value) - 2));
      }
      decimals = Math.min(each.ratio, each.low, each.high);
      if (!(ratio > 0) || !(low > 0) || !(high > low)) { skip('no-figure'); return; }
      if (ratio < low * 0.98 || ratio > high * 1.02) { skip('outside'); return; }
      const near2 = text.slice(Math.max(clause, e.at - 60), k.at);
      // A smaller group named in the same sentence is the one this result is about
      const part = /\b(?:subgroup of|among(?: the)?|in the|of the)\s+(\d{1,3}(?:,\d{3})+|\d{2,6})\s+(?:[a-z'-]+\s+){0,3}(?:people|persons|adults|women|men|patients|participants|children)\b(?!\s*\(\d)/i.exec(sentence);
      out.results.push({
        name, front, behind: behind ? [behind[1].toLowerCase(), behind[2]] : null, from: from0, change, direction, percent, printed: printedPair(text.slice(Math.max(from0, since), e.at), ratio), p: pAfter(text, k.end, next), part: part ? Number(part[1].replace(/,/g, '')) : null, adjusted: /\badjusted\b/i.test(near2) && !/\bunadjusted\b/i.test(near2), at: k.at,
        interval: { kind: 'interval', ratio: Math.round(ratio * 1e6) / 1e6, low: Math.round(low * 1e6) / 1e6, high: Math.round(high * 1e6) / 1e6, decimals, each }
      });
    });
    Object.assign(out, headCount(text));
    out.trial = B.isTrial(text);
    out.pooled = B.isPooled(text);
    // "58% (48 to 66) with exercise and 31% (17 to 43) with the drug": one outcome, two groups
    out.results.forEach((r, i) => {
      const before = out.results[i - 1];
      if (!before || before.from !== r.from || r.front || !r.behind || !before.behind || r.behind[0] !== before.behind[0] || !before.front) return;
      r.name = before.front + ', ' + r.behind[1];
      if (before.name === before.front) before.name = before.front + ', ' + before.behind[1];
      r.front = before.front;
    });
    for (const r of out.results) {
      delete r.front; delete r.behind; delete r.from;
      r.people = r.part && (!out.people || r.part < 0.9 * out.people) && r.part !== out.nc && r.part !== out.nt ? r.part : null;
      delete r.part;
    }
    return out;
  }

  /*
   * One row per result, all in the same unit: people per 10,000 treated.
   *   state   'extra', 'fewer', 'none' (the interval includes no change), 'unusable',
   *           'misprint' (its numbers don't fit together, so nothing is worked out from them)
   *           'printed' (both risks are in the text, so nothing is missing)
   *           or 'waiting' (groups is null: the head count isn't confirmed yet)
   *   agree   whether the printed numbers fit together (js/agree.js)
   */
  function sameScale(summary, groups) {
    return summary.results.map(r => {
      const own = !groups ? null : r.people ? { nc: Math.ceil(r.people / 2), nt: Math.floor(r.people / 2) } : groups;
      const agree = B.agree(Object.assign({ p: r.p }, r.interval));
      if (r.printed) return Object.assign({}, r, { state: 'printed', groups: own, agree });
      if (!agree.ok) return Object.assign({}, r, { state: 'misprint', groups: own, agree });
      if (!groups) return Object.assign({}, r, { state: 'waiting', agree });
      const found = B.recover(own, Object.assign({}, r.interval, { adjusted: r.adjusted }));
      const refused = (summary.pooled ? 'pooled' : null) || found.problem || (!r.percent && r.interval.each.low < 2 && r.interval.each.high < 2 ? 'too-coarse' : null) || (found.reasons.includes('few-events') && found.reasons.includes('lopsided') ? 'wrong-method' : null);
      if (refused) return Object.assign({}, r, { state: 'unusable', problem: refused, groups: own, agree });
      const ends = found.change.map(Math.abs).sort((a, b) => a - b);
      return Object.assign({}, r, {
        state: found.crosses ? 'none' : r.direction === 'higher' ? 'extra' : 'fewer',
        groups: own, exact: ends, low: Math.floor(ends[0]), high: Math.ceil(ends[1]), risk: found.risk, treated: found.treated,
        borderline: found.touches, reasons: found.reasons, agree
      });
    });
  }

  Object.assign(B, { readSummary, sameScale, headCount });
})(typeof window !== 'undefined' ? window : globalThis);
