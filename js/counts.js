/*
 * "223 of 8,803 on the drug died vs 262 of 8,801 on placebo". A headline that gives both counts leaves
 * nothing to work out, so its own numbers are shown, on the same scale as every other answer.
 * B.counts.read finds the two counts. B.counts.answer says what they come to.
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
  const AGAINST = /\b(?:vs|versus|v|compared (?:with|to)|against|than|whereas|while)\b/i;

  // The two counts: t of nt in the group the headline is about, c of nc in the other. null when it isn't plain.
  function read(text) {
    const s = B.tidy(String(text || '')), found = [];
    if (s.length > 400) return null;
    for (const m of s.matchAll(COUNT)) {
      const n = number(m[1] || m[4]), of = number(m[3] || m[5]);
      if (!(of >= 2 && n <= of) || m[2] === 'in' && of >= 1900 && of < 2100 || m[4] && of < 50) continue;
      found.push({ n, of, start: m.index, end: m.index + m[0].length });
    }
    if (found.length !== 2) return null;
    const [a, b] = found, before = s.slice(0, a.start), between = s.slice(a.end, b.start), after = s.slice(b.end).split(/[.;]/)[0];
    if (/[.;]\s+[A-Z]/.test(between)) return null;
    const rises = /\bfrom\s+(?:about |nearly |around )?$/i.test(before) && /\bto\s+(?:about |nearly |around )?$/i.test(between);
    const late = LABEL.exec(between), zone = late ? between.slice(0, late.index) : between;
    const first = LABEL.test(before) || CONTROL.test(zone), second = !!late || CONTROL.test(after), clear = rises || first !== second;
    if (!rises && !AGAINST.test(between) && !(clear && /\b(?:and|but)\b|[,;]/i.test(between))) return null;
    const [t, c] = rises || first && !second ? [b, a] : [a, b];
    return { t: t.n, nt: t.of, c: c.n, nc: c.of, clear, had: what(zone) || what(after) || O.happened(s) };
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
    const { t, nt, c, nc, clear } = both, rt = t / nt, rc = c / nc, gap = Math.abs(rt - rc) * 10000, n = Math.round(gap);
    const direction = rt > rc ? 'higher' : 'lower', trial = clear && B.isTrial(text), nice = B.isGood(text) || O.good(text);
    const names = Object.assign({}, B.groupNames[trial ? 'own' : 'other'], clear ? {} : { comparison: 'in the second group', treated: 'in the first group' }, nice ? { neutral: true } : {});
    names.had = both.had || names.had;
    const claim = { direction, sign: rt > rc ? 1 : -1, measure: 'risk', nc, nt, people: nc + nt, change: rc ? Math.abs(rt / rc - 1) * 100 : null };
    const doubt = chance(both), luck = /luck/.test(doubt);
    if (luck) names.neutral = true; // what could be luck didn't help or harm anyone for sure
    const result = { claim, names, text, kind: !trial || nice || luck ? 'neutral' : direction === 'higher' ? 'harmed' : 'helped' };

    // Both rates as whole numbers, unless taking one from the other would then give a different answer
    let [x, y] = [rc, rt].map(v => Math.round(v * 10000));
    if (Math.abs(x - y) !== n) [x, y] = [rc, rt].map(v => one(v * 10000)); else [x, y] = [x, y].map(W.whole);
    const words = n ? 'Of every 10,000 people, ' + x + ' ' + names.comparison + ' ' + names.had + ' and ' + y + ' ' + names.treated + ' did. That\u2019s ' + W.whole(n) + (direction === 'higher' ? ' more.' : ' fewer.')
      : 'Of every 10,000 people, about ' + x + ' ' + names.had + ' in both groups.';
    return { both, read: result, number: n, rates: [rc, rt], text: words, clash: clash(text, claim, both), chance: doubt };
  }

  // Does the headline's own percentage agree with the counts beside it?
  function clash(text, claim, { t, nt, c, nc }) {
    const r = B.parse(B.tidy(text).replace(COUNT, ' '));
    if (!r.change || !c || claim.change == null) return '';
    const odds = r.measure === 'odds' && t < nt && c < nc, ratio = odds ? t / (nt - t) / (c / (nc - c)) : t / nt / (c / nc);
    const change = Math.abs(ratio - 1) * 100, slack = r.within || (r.loose ? 5 : .5 / Math.pow(10, (r.change.split('.')[1] || '').length)) + .01;
    if ((ratio > 1 ? 'higher' : 'lower') === r.direction && Math.abs(change - Number(r.change)) <= slack) return '';
    return 'The headline says ' + r.change + '% ' + r.direction + ', but its own counts give ' + (Math.round(change) ? Math.round(change) + '% ' + (ratio > 1 ? 'higher' : 'lower') : 'no real change') + '. The study may have adjusted it for other differences, so ask.';
  }

  // "1 in 5" and "12 of 100" are rates. They don't say how many people were counted.
  function chance({ t, nt, c, nc }) {
    if (nt < 20 || nc < 20 || nt === nc && /^10+$/.test(nt)) return 'It doesn\u2019t say how many people were studied, so ask that too.';
    const all = nt + nc, sick = t + c, top = all * Math.pow(t * (nc - c) - c * (nt - t), 2), under = nt * nc * sick * (all - sick);
    return under && top / under >= CHANCE ? '' : 'A gap this size could be luck alone. It doesn\u2019t pass the usual test for chance.';
  }

  B.counts = { read, answer };
})(typeof window !== 'undefined' ? window : globalThis);
