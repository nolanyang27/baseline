/*
 * Reading a headline: how big the change is, which way it points, and how many
 * people. Plain rules, so the same words always give the same reading.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};

  const LOWER = /\b(cut|cuts|cutting|reduc\w*|lower\w*|less|fewer|decreas\w*|drop\w*|fall|falls|fell|prevent\w*|protect\w*|slash\w*|halv\w*|effective|efficacy|down|shrink\w*|curb\w*|declin\w*|trim\w*|smaller|avoid\w*)\b/gi;
  const HIGHER = /\b(rais\w*|increas\w*|higher|more|greater|(?<!-)up(?!-)|jump\w*|doubl\w*|tripl\w*|boost\w*|elevat\w*|climb\w*|surg\w*|spik\w*|grow\w*|rise|rises|risen|rose|extra|worse)\b/gi;
  const LOOSE = /\b(about|around|nearly|almost|roughly|approximately|approx\.?|some|over|more than|at least|close to|as much as)\s+(a\s+|an\s+)?$/i;
  const PEOPLE = 'people|persons?|adults|women|woman|men|man|patients?|participants?|volunteers?|subjects|students|children|kids|babies|infants|teens|teenagers|adolescents|nurses|workers|americans|britons|individuals|users|smokers|cases|girls|boys|mothers|veterans|residents|seniors|drivers|runners|doctors|health\\s?workers';

  const SMALL = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const WORDS = Object.keys(SMALL).join('|');

  const NUMBER = '\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?|\\.\\d+';
  const toNumber = s => Number(s.replace(/,/g, ''));

  // A people count such as 20,000 or 20k or 0.5 million
  const scaled = (digits, unit) => {
    const u = (unit || '').toLowerCase();
    const by = u === 'k' || u === 'thousand' ? 1000 : u === 'm' || u === 'million' ? 1000000 : 1;
    return Math.round(toNumber(digits) * by);
  };

  function tidy(text) {
    return String(text)
      .replace(/[\u2010-\u2015\u2212]/g, '-')
      .replace(/(\d)\u00b7(\d)/g, '$1.$2')
      .replace(/[\u00a0\u2009\u202f]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }

  // "0.750" and ".75" as people would print them, without losing decimals
  const percentFromRatio = text => {
    const decimals = (text.split('.')[1] || '').length;
    const change = Math.abs(Number(text) - 1) * 100;
    return change.toFixed(Math.max(0, decimals - 2));
  };

  // The direction word closest to a place in the text
  function directionNear(text, at, length) {
    let best = null, off = Infinity;
    const look = (pattern, name) => {
      pattern.lastIndex = 0;
      let m;
      while ((m = pattern.exec(text))) {
        const end = m.index + m[0].length;
        const d = m.index >= at + length ? m.index - (at + length) : at >= end ? at - end : 0;
        if (d < off) { off = d; best = name; }
      }
    };
    look(LOWER, 'lower');
    look(HIGHER, 'higher');
    return off <= 60 ? best : null;
  }

  // A change in a measurement ("blood pressure fell 10%") isn't a change in how many people had something.
  const MEASURE = '(?:blood pressure|weight|body fat|cholesterol|blood sugar|glucose|scores?|levels?|symptoms?|pain|heart rate|time|speed|size|tumou?rs?|volume|memory|mood|performance|sleep|spending|costs?|prices?|sales)';
  const MOVES = '(?:improv|f[ae]ll|drop|r[io]se|increas|decreas|declin|shr[aiu]nk|went (?:up|down)|c[ul]t|low|reduc|rais|jump|climb)\\w*';
  const AMOUNT = '(?:by\\s+)?(?:about |around |nearly |almost |up to |as high as )?(?:' + NUMBER + ')\\s?(?:%|per\\s?cent)';
  const MEASURED = new RegExp('\\b' + MEASURE + '\\s+(?:(?:was|were|had|has|have)\\s+)?' + MOVES + '\\s+' + AMOUNT + '|\\b' + MOVES + '\\s+(?:[a-z]+\\s+){0,2}?' + MEASURE + '(?:\\s+(?:levels?|scores?|size))?\\s+' + AMOUNT, 'i');
  // "each extra hour", "every additional 10 grams"
  const PER_STEP = /\b(?:each|every|per)\s+(?:additional|extra|added|further|\d+(?:\.\d+)?[- ]?(?:g|mg|grams?|minutes?|hours?|points?|years?|cups?|calories|kcal|units?|steps|servings?|drinks?|kg|pounds?|degrees?)\b|(?:hour|cup|serving|drink|gram|unit|degree) (?:of|a|per)\b)/i;
  // "35% of teens say", a share of one group with nobody to compare
  const SHARE = new RegExp('(?:%|per\\s?cent)\\s+of\\s+(?:[a-z-]+\\s+){0,3}(?:' + PEOPLE + ')\\s+(?:said|say|report|reported|think|believe|want|had|have|use|used|are|were)\\b', 'i');

  // Did people get their group by chance? The page only says "helped" if so.
  function isTrial(text) {
    if (/\b(?:not|never|wasn['\u2019]?t|isn['\u2019]?t)\s+(?:a\s+|an\s+)?randomi[sz]|\bnon-?\s?randomi[sz]|\bwithout randomi[sz]|\bno randomi[sz]/i.test(text)) return false;
    if (/target trial|emulat|mendelian/i.test(text)) return false;
    // Said outright, so a mention of older observational studies doesn't matter
    if (/\brandomly (?:assigned|allocated)|\b(?:this|a|our) (?:[a-z-]+,? ){0,4}randomi[sz]ed,? (?:[a-z-]+,? ){0,4}trial|\bunderwent randomi[sz]ation|\bwe randomi[sz]ed|\bwere randomi[sz]ed/i.test(text)) return true;
    if (/observational|cohort|case-control|retrospective/i.test(text)) return false;
    return /\b(?:randomi[sz]ed|randomly|trial|placebo)\b/i.test(text) && !/\b(?:not|no)\s+(?:[a-z]+\s+){0,2}trial/i.test(text);
  }

  // Several studies put together. Their interval mixes in how much the studies differ.
  const isPooled = text => /meta-?\s?analy|systematic review|pooled (?:analysis|data|results?|estimates?)|\b(?:\d+|two|three|four|five|six|seven|eight|nine|ten) (?:[a-z-]+ ){0,3}(?:trials|studies)\b/i.test(text);

  function findChange(text) {
    let m;
    // A printed ratio
    m = /\b(?:relative risk|risk ratio|rate ratio|hazards? ratio|RR|HR)\b[^\d.]{0,14}(\d*\.\d+|\d+)(?![\d.]*\s?(?:%|per\s?cent))/i.exec(text);
    if (m && Number(m[1]) > 0) {
      const r = Number(m[1]);
      return { change: percentFromRatio(m[1]), direction: r < 1 ? 'lower' : 'higher', loose: false, at: m.index, length: m[0].length, ratio: true };
    }
    // Percentages, skipping the one in "95% confidence interval"
    const percents = [];
    const pattern = new RegExp('(' + NUMBER + '|\\b(?:' + WORDS + ')(?:-(?:' + WORDS + '))?)\\s?(?:%|per\\s?cent\\b)', 'gi');
    while ((m = pattern.exec(text))) {
      const after = text.slice(m.index + m[0].length);
      if (/^\s*(confidence|credible|CI\b|C\.I\.|interval)/i.test(after)) continue;
      const raw = m[1].toLowerCase();
      const value = /[a-z]/.test(raw) ? String(raw.split('-').reduce((n, w) => n + SMALL[w], 0)) : raw.replace(/,/g, '');
      const near = directionNear(text, m.index, m[0].length);
      if (near) percents.push({ change: value, direction: near, loose: LOOSE.test(text.slice(0, m.index)), at: m.index, length: m[0].length });
    }
    if (percents.length) return percents[0];

    // "3 times the risk", "2.5-fold"
    m = new RegExp('(\\d+(?:\\.\\d+)?|\\b(?:' + WORDS + '))[- ]?(?:times|fold)\\b', 'i').exec(text);
    if (m) {
      const raw = m[1].toLowerCase(), times = SMALL[raw] || Number(raw);
      const decimals = (String(times).split('.')[1] || '').length;
      if (times > 1) return { change: String(Math.round((times - 1) * 1000) / 10), direction: 'higher', loose: false, within: 50 / Math.pow(10, decimals), at: m.index, length: m[0].length };
    }
    // Words
    const phrases = [
      [/\b(doubl\w*|twice)\b/i, '100', 'higher'],
      [/\btripl\w*\b/i, '200', 'higher'],
      [/\bhalv\w*\b/i, '50', 'lower'],
      [/\btwo[- ]thirds\b/i, '67'], [/\bthree[- ]quarters\b/i, '75'],
      [/\b(?:a|one)[- ]third\b/i, '33'], [/\b(?:a|one)[- ]quarter\b/i, '25'],
      [/\b(?:a|one)[- ]fifth\b/i, '20'], [/\b(?:a|one)[- ]sixth\b/i, '17'], [/\b(?:a|one)[- ]tenth\b/i, '10'],
      [/\bhalf\b/i, '50']
    ];
    for (const [pattern2, change, fixed] of phrases) {
      m = pattern2.exec(text);
      if (!m) continue;
      const direction = fixed || directionNear(text, m.index, m[0].length);
      if (direction) return { change, direction, loose: true, at: m.index, length: m[0].length };
    }
    return null;
  }

  function findGroups(text) {
    const n = '(' + NUMBER + ')\\s?(k|thousand|million)?\\b';
    let m = new RegExp(n + '\\s*(?:vs?\\.?|versus|against|compared (?:with|to))\\s*' + n + '(?!\\s*%)', 'i').exec(text);
    if (m) {
      const a = scaled(m[1], m[2]), b = scaled(m[3], m[4]);
      if (a >= 2 && b >= 2 && Number.isInteger(toNumber(m[1])) && !/%/.test(m[0])) return { nt: a, nc: b, guess: true };
    }
    // Each number with the words that follow it, up to the next number
    const parts = [];
    const each = new RegExp(n + '([^\\d%]*)', 'gi');
    while ((m = each.exec(text))) {
      if (text[m.index + m[0].length] === '%' && !m[3].trim()) continue;
      if (/^\s?(?:mg|mcg|\u00b5g|g|kg|ml|iu|units?|mm|doses?|times|(?:hour|day|week|month|year)s?)\b/i.test(m[3])) continue; // a dose or a time, not people
      if (/^\s?per\s?cent/i.test(m[3]) || /[a-z]-$/i.test(text.slice(0, m.index))) continue; // "7 percent", "Covid-19"
      parts.push({ people: scaled(m[1], m[2]), words: m[3].toLowerCase() });
    }
    const other = /\b(placebo|control|comparison|dummy|didn'?t|did not|untreated|unvaccinated|standard|usual care|without)\b/;
    const got = /\b(got|took|receiv\w*|given|assigned|allocated|randomi[sz]ed|treated|treatment|drug|pill|vaccine|vaccinated|on the)\b/;
    const nc = parts.find(p => other.test(p.words)), nt = parts.find(p => p !== nc && got.test(p.words) && !other.test(p.words));
    return nc && nt && nc.people >= 2 && nt.people >= 2 ? { nc: nc.people, nt: nt.people } : null;
  }

  function findPeople(text) {
    const n = '(' + NUMBER + ')\\s?(k|m|thousand|million)?';
    const tries = [
      new RegExp('\\bn\\s*=\\s*' + n + '\\b', 'i'),
      new RegExp('(?:^|[^\\d.,-])' + n + '[- ](?:[a-z\'-]+ ){0,3}(?:' + PEOPLE + ')\\b', 'i'),
      new RegExp('\\b(?:study|trial|survey|analysis|review) of (?:about |some |nearly |more than |over |around )?' + n + '\\b(?!-year)', 'i'),
      new RegExp('(?:^|[^\\d.,-])()(half a million)()', 'i')
    ];
    for (const t of tries) {
      const m = t.exec(text);
      if (!m) continue;
      if (/half a million/i.test(m[2] || '')) return 500000;
      const people = scaled(m[1], m[2]);
      if (/^\d+-year/i.test(text.slice(m.index).replace(/^\D+/, ''))) continue;
      return people;
    }
    // Otherwise any large number with a comma or a k, but not a year
    const m = /(?:^|[^\d.,])(\d{1,3}(?:,\d{3})+)\b/.exec(text) || new RegExp('\\b(\\d+(?:\\.\\d+)?)(k|\\s?thousand|\\s?million)\\b', 'i').exec(text);
    return m ? scaled(m[1], (m[2] || '').trim()) : null;
  }

  function findSignificance(text) {
    // "Drug fails to cut deaths", "did not lower", "no clear benefit"
    if (/\b(?:fail(?:s|ed|ing)? to|(?:did|does|do|was|were|is|could)(?:\s+not|n['\u2019]t))\s+(?:[a-z]+ly\s+)?(?:cut|lower|reduc|rais|increas|prevent|chang|protect|help|affect|make|better|different)/i.test(text) ||
        /\bno\s+(?:clear\s+|real\s+|significant\s+|meaningful\s+)?(?:benefit|effect|difference|link|improvement|reduction|increase)\b/i.test(text)) return { value: 'no' };
    if (/\b(not|no|without|isn't|wasn't)\s+(a\s+)?(statistically\s+)?significan/i.test(text) || /\bnon-?significant/i.test(text)) return { value: 'no' };
    const m = /\bp\s*(?:-?value)?\s*(?:of\s*)?([=<>])\s*(\d*\.\d+)/i.exec(text);
    if (m) {
      const p = m[2].startsWith('.') ? '0' + m[2] : m[2];
      if (m[1] === '=') return { value: { p } };
      if (m[1] === '>') return { value: Number(p) >= 0.05 ? 'no' : 'any' };
      return { value: Number(p) === 0.05 ? 'yes' : { below: p } };
    }
    return { value: 'yes', assumed: !/statistically significant|significantly/i.test(text) };
  }

  /*
   * parse(text) returns
   *   change ("50"), direction, people, nc, nt, significance
   *   loose, within, adjusted, upTo   how exactly to read the figure
   *   assumed                         what was filled in rather than read
   *   problem                         null, or why it can't be counted
   */
  function parse(input) {
    const whole = tidy(input);
    const upTo = /\bup to\b/i.test(whole);
    const text = whole.replace(/\bup to\b/gi, 'as high as');
    const out = {
      text: whole, change: null, direction: null, people: null, nc: null, nt: null,
      significance: 'yes', loose: false, within: null, adjusted: false, upTo,
      assumed: {}, problem: null, points: null
    };
    if (!whole) { out.problem = 'empty'; return out; }

    const sig = findSignificance(text);
    out.significance = sig.value;
    out.assumed.significance = !!sig.assumed;
    out.adjusted = /\badjust/i.test(text) || /\bhazards? ratio\b|\bHR\b/i.test(text.replace(/HR(?=[a-z])/g, ''));

    const groups = findGroups(text);
    if (groups) {
      out.nc = groups.nc; out.nt = groups.nt; out.people = groups.nc + groups.nt;
    } else {
      out.people = findPeople(text);
      out.assumed.groups = true;
    }

    const points = new RegExp('(' + NUMBER + ')\\s?(?:percentage|percent|%)[- ]points?', 'i').exec(text);
    if (points) { out.problem = 'points'; out.points = Number(points[1]); return out; }
    if (/\bodds\b/i.test(text)) { out.problem = 'odds'; return out; }
    if (PER_STEP.test(text)) { out.problem = 'per-step'; return out; }
    if (MEASURED.test(text)) { out.problem = 'not-risk'; return out; }
    if (SHARE.test(text) && !/\b(?:risk|likely|chance)\b/i.test(text)) { out.problem = 'share'; return out; }
    const pair = /\bfrom\s+(\d+(?:\.\d+)?)\s?(?:%|per\s?cent)?\s+(?:down\s+|up\s+)?to\s+(\d+(?:\.\d+)?)\s?(?:%|per\s?cent)/i.exec(text) ||
                 /(\d+(?:\.\d+)?)\s?(?:%|per\s?cent)\s*(?:vs?\.?|versus|against|compared (?:with|to))\s*(\d+(?:\.\d+)?)\s?(?:%|per\s?cent)/i.exec(text);
    if (pair) { out.problem = 'absolute'; out.pair = [Number(pair[1]), Number(pair[2])]; return out; }

    const change = findChange(text);
    if (!change) { out.problem = 'no-change'; return out; }
    out.change = change.change;
    out.direction = change.direction;
    out.loose = change.loose;
    out.within = change.within || null;
    out.at = change.at; out.length = change.length;

    if (Number(out.change) > 100 && out.direction === 'lower') out.problem = 'over-100';
    else if (Number(out.change) <= 0) out.problem = 'no-change';
    else if (out.people == null) out.problem = 'no-people';
    else if (out.people < 4) out.problem = 'too-few';
    else if (out.people > 1000000) out.problem = 'too-many';
    return out;
  }

  B.parse = parse;
  B.isTrial = isTrial;
  B.isPooled = isPooled;
  B.tidy = tidy;
})(typeof window !== 'undefined' ? window : globalThis);
