/*
 * "223 of 8,803 on the drug died vs 262 of 8,801 on placebo". A headline that gives both counts leaves
 * nothing to work out, so its own numbers are shown, on the same scale as every other answer.
 * Two percentages, one for each group, say the same thing. B.counts.read finds the two numbers. B.counts.answer says what they come to.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {}, O = B.own, W = B.words;

  const SMALL = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, twenty: 20 };
  const N = '(\\d{1,3}(?:,\\d{3})+|\\d+|' + Object.keys(SMALL).join('|') + ')';
  const COUNT = new RegExp('(?<![\\w.,/-])' + N + '\\s*\\b(of|out of|in)\\s+(?:every |about |the )?' + N + '(?![\\w/]|\\s?%|[.,]\\d)|(?<![\\w.,/-])(\\d[\\d,]*)\\s?/\\s?(\\d[\\d,]*)(?![\\w/]|\\s?%|[.,]\\d)', 'gi');
  const number = s => SMALL[s.toLowerCase()] || Number(s.replace(/,/g, ''));
  const NONE = '(?:placebos?|controls?|comparison|dummy|sham|untreated|unvaccinated|unexposed|usual care|standard (?:care|treatment)|non-?(?:users?|smokers?|drinkers?|vapers?)|without)';
  const CONTROL = new RegExp('\\b' + NONE + '\\b|\\b(?:not|never|did not|nothing)\\b|n[\'\u2019]t\\b', 'i');
  const LABEL = new RegExp('(?:\\b(?:on|with|in|for|taking|given)\\s+)?(?:the\\s+|an?\\s+)?\\b' + NONE + '(?:\\s+(?:group|arm|pills?))?\\s*[,:]?\\s*$', 'i');
  const AGAINST = /\b(?:vs|versus|v|compared (?:with|to)|against|than)\b/i;
  const YEAR = /\b(?:in|since|by|during)\s+((?:19|20)\d\d)\b/i, AGO = /\b(?:years?|decades?|generation) (?:ago|earlier|before)\b|\blast (?:year|decade)\b/i;
  // "Never got sick", "had no strokes", "avoided flu": the count is of people it didn't happen to
  const SPARED = /(?:\b(?:never|not|cannot)|n['\u2019]t)\s+(?:even\s+)?(?:get|got|have|had|die|died|develop|developed|suffer\w*|catch|caught|become|became|feel|felt|need|needed|relapse\w*)\b|\b(?:had|have|got|with) no\b|\b(?:avoid|escap)\w*|\b\w+-free\b|\bfree (?:of|from)\b/i;
  const same = s => s.replace(/^\w+\s+/, '').replace(/^(?:an?|the)\s+/, '').replace(/s$/, '').replace(/e$/, '') || s;

  // "12 percent of teens", but not "by 12%", "cuts deaths 12%", "12% lower" or "95% CI"
  const SHARE = /(?<![\w.,/-])(\d+(?:\.\d+)?)\s?(?:%|per\s?cent\b)(?!\s*(?:confidence|credible|CI\b|interval|effective|efficacy|(?:[a-z]+\s+){0,2}(?:lower|less|fewer|smaller|higher|more|greater|extra|reduction|decrease|increase|rise|drop|cut|fall|decline|jump)\b))/gi;
  function shares(s) {
    const list = [...s.matchAll(SHARE)].filter(m => Number(m[1]) <= 100).map(m => ({ n: Number(m[1]), of: 100, start: m.index, end: m.index + m[0].length }));
    // "From 12% to 8%": the verb before it doesn't make either one a change
    const pair = list.length === 2 && /\bfrom\s+(?:about |nearly |around )?$/i.test(s.slice(0, list[0].start)) && /^\s*to\s+$/i.test(s.slice(list[0].end, list[1].start));
    return pair ? list : list.filter(f => !B.isChange(s, f.start, f.end - f.start));
  }

  // "15% of their weight" isn't people, and two bare percentages need a word that says what happened to whom
  const WHO = '(?:non-?)?(?:' + B.PEOPLE.replace('|cases|', '|') + '|those|them|everyone|groups?|arm|drinkers|vapers|takers|eaters|exercisers|graders|parents|couples|families|customers)';
  const OF_PEOPLE = new RegExp('^\\s+of\\s+(?:(?!(?:in|on|with|who)\\b)[a-z\'\u2019-]+\\s+){0,4}' + WHO + '\\b', 'i');
  const BETTER = /\b(?:relief|reliev\w*|shr[aiu]nk\w*|improv\w*|heal(?:s|ed|ing)?|better|eased|felt well|slept (?:well|better)|pain-free|lost weight)\b/i;
  const LESS = /^[^.;,]*\b(?:less|more|fewer)(?: often)?\s*(?:$|[,.;]|(?:vs|versus|compared|against|on|with|in)\b)/i;
  const NEXT = new RegExp('^\\s*(?:$|[^\\sa-z]|(?:of|on|in|among|for|with|without|who|to|at|after|by|from|and|but|while|vs|versus|v|against|compared|more|than|taking|given|using|did|had|have|has|got|get|were|was|are|felt|feel|slept|quit|die|vape|smoke|drink|use|say|[a-z]+ed|' + NONE + '|' + B.PEOPLE + ')\\b)', 'i');
  const NAMED = new RegExp('\\b(?:' + NONE + '|(?:on|with|in|among|for|taking|without|after|who|given)\\s+[a-z]+|' + B.PEOPLE.replace('|cases|', '|') + ')\\b', 'i');
  const LEAD = new RegExp('(?:^|[^\\sa-z]\\s*|\\b(?:hit|reached|in|to|from|at|was|were|is|are|of|just|only|about|around|nearly|almost|compared with|vs|versus|against|than|and|but|while|drugs?|pills?|vaccines?|treatment|survival|' + NONE + '|' + B.PEOPLE + ')\\.?\\s+)$', 'i');
  function ofPeople(s, list) {
    const after = list.map(f => s.slice(f.end));
    if (B.isAmount(s) || list.some(f => /\b(?:protect|prevent|stop|spar|block)\w*\s+(?:[a-z]+\s+){0,2}$/i.test(s.slice(0, f.start))) || after.some(a => /^\s+of\s/i.test(a) && !OF_PEOPLE.test(a))) return false;
    // "20% died less", "patients with 20% blockage"
    if (after.some(a => LESS.test(a) || !NEXT.test(a)) || list.some(f => /(?<!\bcompared )\b(?:with|having|has|had|have)\s+$/i.test(s.slice(0, f.start)))) return false;
    if (after.some(a => OF_PEOPLE.test(a)) || /(?<!\bheart )\b(?:rates?|prevalence|risks?)\b/i.test(s) || what(s)) return true;
    // An illness or a cure is enough only when a group is named too: not "Strokes: 20% vs 5%". "From 12% to 8%" names two times
    // and the word before each one isn't a verb Baseline doesn't know: not "strokes nudged 20%"
    if (!list.every(f => LEAD.test(s.slice(0, f.start)) || O.bad((/(?:side )?\S+\s*$/i.exec(s.slice(0, f.start)) || [''])[0]))) return false;
    return (NAMED.test(s) || /\bfrom\s+$/i.test(s.slice(0, list[0].start))) && (!!O.happened(s) || B.isGood(s) || BETTER.test(s) || O.bad(s.replace(/\b(?:pain|symptoms?|tumou?rs?|stress)\b(?! (?:attacks?|relief))/gi, ' ')));
  }

  /*
   * "Drug cut deaths by 33%, from 12% to 8%": a treatment or a habit did it, so it's without and with.
   * "Deaths fell from 12% to 8%" is time passing.
   */
  const DOES = '(?:cuts?|lower(?:s|ed)|reduc(?:es|ed)|rais(?:es|ed)|increas(?:es|ed)|doubl(?:es|ed)|tripl(?:es|ed)|halv(?:es|ed)|slash(?:es|ed)|prevent(?:s|ed)|boost(?:s|ed)|drops?)';
  const TAKEN = '(?:drugs?|pills?|vaccines?|jabs?|shots?|medicines?|medications?|treatments?|therapy|surgery|screening|supplements?|vitamins?(?: [a-z])?|diets?|exercise|aspirin|ibuprofen|statins?|ozempic|wegovy|hormones?|antibiotics?|coffee|alcohol|wine|soda|energy drinks|salt|sugar|red meat|bacon|fasting|[a-z]{2,}[kp]ing)';
  const CAUSE = new RegExp('\\b' + TAKEN + '\\s+' + DOES + '\\s+(?!from\\b)|\\b(?:on|with|after|taking|using|by)\\s+(?:the |an? |this |new )?(?:[a-z-]+\\s+){0,2}' + TAKEN + '\\b', 'i');

  // The two counts: t of nt in the group the headline is about, c of nc in the other. null when it isn't plain.
  function read(text) {
    const s = B.tidy(String(text || '')), found = [];
    if (s.length > 400) return null;
    for (const m of s.matchAll(COUNT)) {
      const n = number(m[1] || m[4]), of = number(m[3] || m[5]);
      if (!(of >= 2 && n <= of) || m[2] === 'in' && of >= 1900 && of < 2100 || m[4] && of < 50) continue;
      found.push({ n, of, start: m.index, end: m.index + m[0].length });
    }
    const percent = !found.length, pair = percent ? shares(s) : found;
    if (pair.length !== 2 || percent && !ofPeople(s, pair)) return null;
    const [a, b] = pair, before = s.slice(0, a.start), between = s.slice(a.end, b.start), after = s.slice(b.end).split(/[.;]/)[0];
    if (/[.;]\s+[A-Z]/.test(between)) return null;
    const rises = /\bfrom\s+(?:about |nearly |around )?$/i.test(before) && /\bto\s+(?:about |nearly |around )?$/i.test(between);
    const late = LABEL.exec(between), zone = late ? between.slice(0, late.index) : between, mine = what(zone), theirs = what(after);
    if (SPARED.test(zone) || SPARED.test(after) || mine && theirs && same(mine) !== same(theirs) || AGAINST.test(after)) return null;
    const first = LABEL.test(before) || /\bwithout\b[^:;.]*:\s*$/i.test(before) || CONTROL.test(zone), second = !!late || CONTROL.test(after);
    // "1 in 5 teens vape, compared with 1 in 10 in 2015": one group, at two times
    const [y1, y2] = [zone, after].map(z => Number((YEAR.exec(z) || [])[1]) || 0), treated = rises && !(y1 || y2) && !AGO.test(s) && CAUSE.test(s), then = !treated && first === second && (rises || !!(y1 || y2) || AGO.test(after));
    const flip = then ? rises || !!y2 && !!y1 && y2 > y1 : rises || first && !second, clear = rises || then || first !== second;
    if (!rises && !AGAINST.test(between) && !(clear && (mine || theirs) && /\b(?:and|but|while|whereas)\b|[,;]/i.test(between))) return null;
    const [t, c] = flip ? [b, a] : [a, b];
    return { t: t.n, nt: t.of, c: c.n, nc: c.of, clear, then, treated, percent, lead: s.slice(0, a.start), tail: s.slice(b.end), rest: percent && /\bin\s+$/i.test(before) ? '' : s.slice(0, a.start) + s.slice(a.end, b.start) + s.slice(b.end), had: mine || theirs || O.happened(s) };
  }

  // "got flu", "died", "had a stroke": what happened to the people counted
  const STOP = '(?!(?:vs|versus|v|compared|against|than|on|in|with|and|while|but|who|after|of|from|to|had|got|did|within|at|by|when|if)\\b)';
  function what(s) {
    for (const m of s.matchAll(new RegExp('\\b(?:died|quit|recovered|survived|relapsed|fainted|(?:got|had|developed|caught|suffered|became|felt)(?=\\s+' + STOP + '[a-z]))(?:\\s+' + STOP + '[a-z-]+){0,3}', 'gi'))) {
      if (!/\b(?:drugs?|pills?|placebo|vaccines?|jabs?|shots?|treatment|it|them)$/i.test(m[0])) return /^died/i.test(m[0]) ? 'died' : m[0].toLowerCase();
    }
    return null;
  }

  const CHANCE = 3.841459; // chi-squared for p = 0.05, as in count.js
  const one = v => v.toFixed(1).replace(/\.0$/, '').replace(/\B(?=(\d{3})+(?!\d))(?<!\.\d*)/g, ',');

  function answer(text) {
    const both = read(text);
    if (!both) return null;
    const { t, nt, c, nc, clear, then, treated } = both, rt = t / nt, rc = c / nc, gap = Math.abs(rt - rc) * 10000, n = Math.round(gap);
    const direction = rt > rc ? 'higher' : 'lower', trial = clear && !then && B.isTrial(text), { sized, luck } = chance(both, text);
    const nice = B.isGood(text) || BETTER.test(both.had || text) || O.good(text) || direction === 'higher' && O.welcome(text);
    const names = Object.assign({}, B.groupNames[trial ? 'own' : 'other'], treated ? { comparison: 'without it', treated: 'with it' } : clear ? {} : { comparison: 'in the second group', treated: 'in the first group' });
    if (nice || luck) names.neutral = true; // what could be luck didn't help or harm anyone for sure
    names.had = both.had || names.had;
    const claim = { direction, sign: rt > rc ? 1 : -1, measure: 'risk', nc, nt, people: nc + nt, change: rc ? Math.abs(rt / rc - 1) * 100 : null };
    const result = { claim, names, text, kind: !trial || nice || luck ? 'neutral' : direction === 'higher' ? 'harmed' : 'helped' };

    // Both rates as whole numbers, unless taking one from the other would then give a different answer
    let [x, y] = [rc, rt].map(v => Math.round(v * 10000));
    if (Math.abs(x - y) !== n) [x, y] = [rc, rt].map(v => one(v * 10000)); else [x, y] = [x, y].map(W.whole);
    const words = 'Of every 10,000 people, ' + (!n ? 'about ' + x + ' ' + names.had + (then ? ' both times.' : ' in both groups.')
      : (then ? x + ' ' + names.had + ' before and ' + y + ' after' : x + ' ' + names.comparison + ' ' + names.had + ' and ' + y + ' ' + names.treated + ' did') + '. That\u2019s ' + W.whole(n) + (direction === 'higher' ? ' more.' : ' fewer.') + (luck ? ' ' + LUCK : ''));
    const wrong = clash(text, claim, both), size = sized ? '' : !both.percent && nt >= 100 ? 'If these are rounded rates, ask how many people were studied.' : 'It doesn\u2019t say how many people were studied, so ask that too.';
    return { both, read: result, number: n, luck: luck && n > 0, said: [[t, nt], [c, nc]].map(([v, of]) => both.percent ? v + '%' : W.whole(v) + ' of ' + W.whole(of)).join(' and '), rates: [rc, rt], text: words, clash: wrong,
      doubts: [wrong, size, then ? 'Other things may have changed over that time too.' : trial ? '' : 'It doesn\u2019t say this was a randomized trial, so this may be a link, not a cause.'].filter(Boolean).join(' ') };
  }
  const LUCK = 'A gap this size could be luck alone.';

  // Does the headline's own percentage agree with the counts beside it?
  function clash(text, claim, { t, nt, c, nc, rest, lead, tail }) {
    // "Strokes fell 20%" after a count of dropouts, or "cuts strokes by 20%, but ..." before one, is about something else
    if (O.bad(tail) && B.parse(tail).change && !B.parse(lead).change) return '';
    const r = B.parse(rest), other = /[,;]\s*(?:but|and|although|though|while|yet)?\s*$|\b(?:but|and|although|though|while|yet)\s*$/i.test(lead);
    if (other && r.direction !== claim.direction) return '';
    if (!r.change || !c || claim.change == null) return '';
    const odds = r.measure === 'odds' && t < nt && c < nc, ratio = odds ? t / (nt - t) / (c / (nc - c)) : t / nt / (c / nc);
    const change = Math.abs(ratio - 1) * 100, slack = r.within || (r.loose ? 5 : .5 / Math.pow(10, (r.change.split('.')[1] || '').length)) + .01;
    if ((ratio > 1 ? 'higher' : 'lower') === r.direction && Math.abs(change - Number(r.change)) <= slack) return '';
    return 'The headline says ' + r.change + '% ' + r.direction + ', but its own counts give ' + (Math.round(change) ? Math.round(change) + '% ' + (ratio > 1 ? 'higher' : 'lower') : 'no real change') + '. The study may have adjusted it for other differences, so ask.';
  }

  /*
   * Could the gap be luck? sized is false for "1 in 5" and "12 of 100", which are rates and don't say how
   * many people were counted. The usual test is chi-squared. With only a few cases it's too generous, so
   * then it's Fisher's exact test.
   */
  function chance({ t, nt, c, nc, percent }, text) {
    if (percent) {
      const f = O.fields(B.parse(text)), [a, b] = [f.nt, f.nc].map(v => O.plain(v || ''));
      return a > 0 && b > 0 ? { sized: true, luck: lucky(Math.round(t * a / 100), a, Math.round(c * b / 100), b) } : { sized: false, luck: false };
    }
    if (nt < 20 || nc < 20 || nt === nc && /^10+$/.test(nt)) return { sized: false, luck: false };
    return { sized: true, luck: lucky(t, nt, c, nc) };
  }
  function lucky(t, nt, c, nc) {
    const all = nt + nc, sick = t + c, under = nt * nc * sick * (all - sick);
    if (!under) return true;
    if (Math.min(t, c, nt - t, nc - c, Math.min(nt, nc) * Math.min(sick, all - sick) / all) < 5) return fisher(t, nt, c, nc) >= .05;
    return all * Math.pow(t * (nc - c) - c * (nt - t), 2) / under < CHANCE;
  }
  // The share of all ways to deal the same cases into these two groups that are as unlikely as this one, or more
  function fisher(t, nt, c, nc) {
    const sick = t + c, from = Math.max(0, sick - nc), to = Math.min(nt, sick), list = [1];
    for (let a = from; a < to; a++) list.push(list[list.length - 1] * (nt - a) * (sick - a) / ((a + 1) * (nc - sick + a + 1)));
    const sum = list.reduce((x, y) => x + y, 0), mine = list[t - from] * (1 + 1e-9);
    return list.filter(v => v <= mine).reduce((x, y) => x + y, 0) / sum;
  }

  B.counts = { read, answer };
})(typeof window !== 'undefined' ? window : globalThis);
