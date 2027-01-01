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
  const NONE = '(?:placebos?(?!-?\\s?control)|controls?|comparison|dummy|sham|untreated|unvaccinated|unexposed|usual care|standard (?:care|treatment)|non-?(?:users?|smokers?|drinkers?|vapers?)|without)';
  const CONTROL = new RegExp('\\b' + NONE + '\\b|\\b(?:not|never|did not|nothing)\\b|n[\'\u2019]t\\b', 'i');
  const LABEL = new RegExp('(?:\\b(?:on|with|in|for|taking|given)\\s+)?(?:the\\s+|an?\\s+)?\\b' + NONE + '(?:\\s+(?:group|arm|pills?))?\\s*[,:]?\\s*$', 'i');
  // "Placebo helped 40% of patients, drug helped 60%"
  const LED = new RegExp('\\b' + NONE + '\\s+(?:pills?\\s+)?(?:helped|worked)(?:\\s+(?:for|in|only|just|about|nearly))*\\s*$', 'i');
  const AGAINST = /\b(?:vs|versus|v|compared (?:with|to)|against|than)\b/i;
  /*
   * Which number is the comparison group's? A name belongs to the number on its own side of the strongest break
   * between them: "5% died on placebo, 4% on the drug", "4% on the drug, on placebo 5%". Words that name the
   * treated group have to agree. false when they don't, and the page asks.
   */
  const BREAKS = [[/;|[.](?=\s)/, 3], [/\b(?:and|but|while|whereas|vs|versus|v|compared|against|than)\b/i, 2], [/,|:/, 1]], BARE = /^(?:not|nothing|without)$/i;
  const strength = s => (BREAKS.find(([p]) => p.test(s)) || [0, 0])[1];
  const EVERY_CONTROL = new RegExp(CONTROL.source, 'gi'), GIVEN = /\b(?:drugs?|vaccines?|shots?|jabs?|boosters?|pills?|treatment|treated|vaccinated|boosted|screened|immuni[sz]ed|medicines?|medications?|therapy|aspirin|statins?)\b/gi;
  const WITHOUT = /(?:\b(?:without|no|not|never|nothing|usual|standard|dummy|sugar|placebo|sham)|n['\u2019]t)\s+(?:[a-z]+\s+){0,2}$/i;
  const OPENS = /(?:^|[,;:.]\s*)(?:compared (?:with|to)|versus|vs\.?|against)\s+(?:about |nearly |around |just )?$/i, OPENS_NAMED = new RegExp('(?:^|[,;:.]\\s*)(?:compared (?:with|to)|versus|vs\\.?|against|unlike)\\s+(?:the\\s+|an?\\s+)?' + NONE + '(?:\\s+(?:group|arm|pills?))?\\s*[,:]\\s*$', 'i');
  function owner(between, at, length) { // 1 for the number before it, 2 for the one after, 0 when it could be either
    const left = strength(between.slice(0, at)), right = strength(between.slice(at + length).replace(/:\s*$/, ''));
    return left > right ? 2 : right > left || !left ? 1 : 0;
  }
  // "Who skipped the shot", "refusing treatment": the group without it. "20% of parents refused the vaccine" is what happened
  const IT = '(?:\\s+(?:taking|getting|having|receiving))?\\s+(?:(?:the|their|his|her|its|a|an|any|all)\\s+)?(?:(?!(?:got|had|died|and|or|for|in|at|on|with|from|after|to|of|by|while|when|than|but|vs|versus)\\b)[a-z-]+\\s+){0,2}?(?:drugs?|vaccines?|vaccination|shots?|jabs?|boosters?|doses?|pills?|treatments?|medicines?|medications?|meds|therapy|chemo(?:therapy)?|surgery|screening|aspirin|statins?|antibiotics?|inhalers?|insulin|tablets?|it|them|one)\\b';
  const REFUSE = '(?:skipp?(?:ed|ing)?|refus(?:ed?|ing)|miss(?:ed|ing)?|declin(?:ed?|ing)|reject(?:ed|ing)?|avoid(?:ed|ing)?|forgo(?:ing)?|forwent|lack(?:ed|ing)?|delay(?:ed|ing)?|postpon(?:ed?|ing)|quit(?:ting)?|stopp?(?:ed|ing)?|dropp?(?:ed|ing)?|ditch(?:ed|ing)?|discontinu(?:ed?|ing)|came off|went off|turn(?:ed|ing)? down|pass(?:ed|ing)? (?:on|up)|opt(?:ed|ing)? out of|(?:go|going|went) without|(?:(?:are|were|was) )?(?:late|overdue) for|forg[eo]t(?:ting)?|(?:had|got|have) no)';
  const REFUSED = new RegExp('\\b(?:who|that|whose|after|when|if|by)\\s+(?:(?:had|have|has)\\s+)?' + REFUSE + IT + '|\\b(?!(?:during|being)\\b)(?:lacking|[a-z]+ing(?: (?:down|on|up|without|out of))?)(?<=\\b(?:lacking|skipping|refusing|missing|declining|rejecting|avoiding|forgoing|delaying|postponing|quitting|stopping|dropping|ditching|discontinuing|turning down|passing on|passing up|forgetting|opting out of|going without))' + IT + '|\\b(?:un|non-?)(?:boosted|screened|immuni[sz]ed|jabbed|medicated|vaccinated|treated)\\b', 'gi');
  const REFUSAL = new RegExp('\\b' + REFUSE + IT, 'gi');
  const plainly = s => s.replace(REFUSED, m => 'untreated'.padEnd(m.length).slice(0, Math.max(9, m.length))).replace(REFUSAL, m => ' '.repeat(m.length));
  function sides(...parts) {
    const [before, between, after] = parts.map(plainly);
    const owners = (pattern, skip) => [...between.matchAll(pattern)].filter(m => !skip(m)).map(m => owner(between, m.index, m[0].length));
    const control = owners(EVERY_CONTROL, m => BARE.test(m[0]) && !between.slice(m.index + m[0].length).trim()), given = owners(GIVEN, m => WITHOUT.test(between.slice(0, m.index)));
    if (OPENS_NAMED.test(before)) control.push(2);
    else if (OPENS.test(before) || LABEL.test(before) || LED.test(before) || /\bwithout\b[^:;.]*:\s*$/i.test(before)) control.push(1);
    if (CONTROL.test(after)) control.push(2);
    const last = /[^,;:.]*[,:]?\s*$/.exec(before)[0], tail = /^[^,;:.]*/.exec(after)[0];
    for (const [s, n] of [[last, 1], [tail, 2]]) if ([...s.matchAll(GIVEN)].some(m => !WITHOUT.test(s.slice(0, m.index)) && (n === 2 || /[,:]\s*$/.test(s)))) given.push(n);
    const [c, g] = [control, given].map(list => new Set(list.filter(Boolean)));
    if (c.size > 1 || control.length && !c.size && g.size !== 1) return false;
    if (!control.length && g.size > 1) return false; // both sound treated
    const mine = c.size ? [...c][0] : g.size ? 3 - [...g][0] : 0;
    if (mine && g.size === 1 && g.has(mine)) return false;
    // What's said between them, up to where the second number's own words start
    const spot = mine === 2 && [...between.matchAll(EVERY_CONTROL)].find(m => owner(between, m.index, m[0].length) !== 1), cut = spot && LABEL.exec(between.slice(0, spot.index + spot[0].length));
    return { first: mine === 1, second: mine === 2, zone: cut ? between.slice(0, cut.index) : spot ? between.slice(0, spot.index) : between, rest: after };
  }
  const YEAR = /\b(?:in|since|by|during)\s+((?:19|20)\d\d)\b/i, AGO = /\b(?:years?|decades?|generation) (?:ago|earlier|before)\b|\blast (?:year|decade)\b/i;
  // "Never got sick", "had no strokes", "avoided flu": the count is of people it didn't happen to
  const SPARED = /(?:\b(?:never|not|cannot)|n['\u2019]t)\s+(?:even\s+)?(?:get|got|have|had|die|died|develop|developed|suffer\w*|catch|caught|become|became|feel|felt|need|needed|relapse\w*)\b|\b(?:had|have|got|with) no\b|\b(?:avoid|escap)\w*|\b(?!smoke-)\w+-free\b|\bfree (?:of|from)\b/i;
  // "Works for 60% of teens", "helped 32% of people lose weight": more of these is good news
  const HELPED = /\b(?:work|help|benefit|improv)(?:e?s|e?d)?\s+(?:(?:for|in|only|just|about|around|nearly|almost|over|up to|more than|as high as)\s+)*\d/i;
  const DID = [[/\blose weight\b/i, 'lost weight'], [/\bquit\b/i, 'quit'], [/\bstop smoking\b/i, 'stopped smoking'], [/\bstop vaping\b/i, 'stopped vaping'], [/\bsleep better\b/i, 'slept better']];
  const helped = s => HELPED.test(s) ? (DID.find(([p]) => p.test(s)) || [0, /\bimprov/i.test(s) ? 'improved' : 'got better'])[1] : null;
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
  const NEXT = new RegExp('^\\s*(?:$|[^\\sa-z]|(?:of|on|in|among|for|with|without|who|to|at|since|after|by|from|and|but|while|vs|versus|v|against|compared|more|than|taking|given|using|did|had|have|has|got|get|were|was|are|felt|feel|slept|quit|die|vape|smoke|drink|use|say|[a-z]+ed|' + NONE + '|' + B.PEOPLE + ')\\b)', 'i');
  const NAMED = new RegExp('\\b(?:' + NONE + '|(?:on|with|in|among|for|taking|without|after|who|given)\\s+[a-z]+|' + B.PEOPLE.replace('|cases|', '|') + ')\\b', 'i');
  const LEAD = new RegExp('(?:^|[^\\sa-z]\\s*|\\b(?:hit|reached|in|to|from|at|was|were|is|are|of|just|only|about|around|nearly|almost|compared with|vs|versus|against|than|and|but|while|drugs?|pills?|vaccines?|treatment|survival|' + NONE + '|' + B.PEOPLE + ')\\.?\\s+)$', 'i');

  /*
   * "Teen vaping fell from 20% to 8%": what comes before the verb is what moved. A habit, or the use of
   * something a person takes or wears, is a share of people. Spending, news coverage and bed use aren't.
   */
  const VERB = /(?:,?\s*\b(?:is|was|are|were|has|have|had|now|still|just|only|about|around|nearly|almost|sharply|steadily|slowly|slightly|up|down|at|to|from|hit|reached|went|rose|ris(?:es?|en|ing)|f[ae]ll(?:s|en|ing)?|dropp?(?:s|ed|ing)?|climb(?:s|ed|ing)?|jump(?:s|ed|ing)?|surg(?:es?|ed|ing)|soar(?:s|ed|ing)?|plung(?:es?|ed|ing)|gr[eo]wn?|increased|decreased|declined|doubled|tripled|halved))+\s*$/i;
  const THOSE = new RegExp('\\s+(?:in|among|by)\\s+(?:the\\s+|all\\s+)?(?:[a-z-]+\\s+){0,2}?' + WHO + '$|\\s+(?:in|across)\\s+(?:the\\s+)?(?:us|u\\.s\\.|usa|uk|united states|united kingdom|america|britain|england|scotland|wales|ireland|canada|australia|new zealand|europe|france|germany|spain|italy|sweden|norway|denmark|finland|japan|china|india|california|texas|florida|new york)$', 'i');
  const USED = '(?:(?:e-?|electronic )?cigarettes?|(?:nicotine )?pouch(?:es)?|nicotine|tobacco|vapes?|cannabis|marijuana|weed|alcohol|(?:illegal |hard )?drugs?|opioids?|cocaine|heroin|steroids?|insulin|statins?|aspirin|ibuprofen|painkillers?|antidepressants?|antibiotics?|medicines?|medications?|supplements?|vitamins?|melatonin|ozempic|wegovy|inhalers?|pills?|condoms?|contracepti(?:ves?|on)|birth control|helmets?|seat ?belts?|sunscreen|masks?|hearing aids?|sleeping pills?|social media|(?:smart)?phones?|tanning beds?|energy drinks?)';
  const COVER = '(?:vaccin\\w+|immuni[sz]ation|boosters?|shots?|jabs?|insurance|screening)';
  const ALONE = '(?:^|[^\\w\\s\'\u2019-]\\s*)(?:(?!(?:of|on|for|from|about|to|against|by|in|with|and|or|near|after|over)\\b)[\\w\'\u2019.-]+\\s+){0,4}?';
  const MOVED = [[new RegExp(ALONE + 'vaping(?:\\s+use)?$', 'i'), 'vaped'], [new RegExp(ALONE + '(?:smoking)$', 'i'), 'smoked'], [new RegExp(ALONE + '(?:drinking)$', 'i'), 'drank'], [new RegExp(ALONE + '(?:obesity)$', 'i'), 'had obesity'],
    [new RegExp(ALONE + '(?:' + USED + '\\s+(?:use|usage|uptake)|use of\\s+(?:[a-z-]+\\s+){0,2}?' + USED + ')$', 'i'), 'used it'], [new RegExp(ALONE + '(?:' + COVER + '\\s+(?:coverage|uptake|rates?))$', 'i'), 'were covered']];
  const NOT_WHO = /\b(?:spending|costs?|prices?|sales|budgets?|funding|revenue|profits?|coverage|news|media|press|ads?|advertising|searches|mentions|stories|articles|posts|headlines|research|awareness|concerns?|fears?|worr(?:y|ies)|support|demand|occupancy|use|usage|uptake|consumption|levels?|beds?|water|vaping|smoking|drinking)(?:\s+(?:of|on|in|about|for|by|from|around|over)\s+.*)?$/i;
  const PLAIN = new RegExp('^(?:.*[^\\w\\s\'\\u2019-])?\\s*(?:(?:teen(?:age|ager)?s?|youth|adults?|student|high school|college|us|u\\.s\\.|uk|american|british|women|men|kids?|child(?:hood|ren)?)(?:[\'\u2019]s?)?\\s+)*(?:vaping(?:\\s+use)?|smoking|drinking|' + USED + '\\s+(?:use|usage|uptake)|use of\\s+' + USED + ')$', 'i');
  // What they did, such as "vaped". '' when what moved isn't people, null when this can't tell
  function moved(lead) {
    if (!VERB.test(lead)) return null;
    const s = lead.replace(VERB, '').replace(THOSE, ''), last = s.replace(/\s+(?:rates?|numbers?)$/i, ''), hit = MOVED.find(([p]) => p.test(s) || p.test(last));
    if (!hit) return NOT_WHO.test(last) ? '' : null;
    const kind = /\b(severe|extreme|morbid) obesity$/i.exec(last);
    if (kind) return 'had ' + kind[0].toLowerCase();
    // "Binge drinking" isn't all drinking, and "quitting smoking" isn't smoking
    if (/^(?:vaped|smoked|drank|used it)$/.test(hit[1]) && !PLAIN.test(last)) return 'did this';
    return hit[1] === 'used it' && /(?<!cannabi)s$/i.test(last) ? 'used them' : hit[1];
  }
  function ofPeople(s, list) {
    const after = list.map(f => s.slice(f.end));
    if (B.isAmount(s) || list.some(f => /\b(?:protect|prevent|stop|spar|block)\w*\s+(?:[a-z]+\s+){0,2}$/i.test(s.slice(0, f.start))) || after.some(a => /^\s+of\s/i.test(a) && !OF_PEOPLE.test(a))) return false;
    // "20% died less", "patients with 20% blockage"
    if (after.some(a => LESS.test(a) || !NEXT.test(a)) || list.some(f => /(?<!\bcompared )\b(?:with|having|has|had|have)\s+$/i.test(s.slice(0, f.start)))) return false;
    const habit = /\bfrom\s+$/i.test(s.slice(0, list[0].start)) || /\bfrom\s+$/i.test(s.slice(list[0].end, list[1].start)) ? moved(s.slice(0, list[0].start)) : null;
    if (habit != null && !after.some(a => OF_PEOPLE.test(a))) return !!habit;
    if (after.some(a => OF_PEOPLE.test(a)) || /(?<!\bheart )\b(?:rates?|prevalence|risks?)\b/i.test(s) || what(s)) return true;
    // An illness or a cure is enough only when a group is named too: not "Strokes: 20% vs 5%". "From 12% to 8%" names two times
    // and the word before each one isn't a verb Baseline doesn't know: not "strokes nudged 20%"
    if (!list.every(f => LEAD.test(s.slice(0, f.start)) || O.bad((/(?:side )?\S+\s*$/i.exec(s.slice(0, f.start)) || [''])[0]))) return false;
    return (NAMED.test(s) || /\b(?:from|to)\s+$/i.test(s.slice(0, list[0].start))) && (!!O.happened(s) || B.isGood(s) || BETTER.test(s) || O.bad(s.replace(/\b(?:pain|symptoms?|tumou?rs?|stress)\b(?! (?:attacks?|relief))/gi, ' ')));
  }

  /*
   * "Drug cut deaths by 33%, from 12% to 8%": a treatment or a habit did it, so it's without and with.
   * "Deaths fell from 12% to 8%" is time passing.
   */
  const DOES = '(?:cuts?|lower(?:s|ed)|reduc(?:es|ed)|rais(?:es|ed)|increas(?:es|ed)|doubl(?:es|ed)|tripl(?:es|ed)|halv(?:es|ed)|slash(?:es|ed)|prevent(?:s|ed)|boost(?:s|ed)|drops?)';
  const TAKEN = '(?:drugs?|pills?|vaccines?|jabs?|shots?|medicines?|medications?|treatments?|therapy|surgery|screening|supplements?|vitamins?(?: [a-z])?|diets?|exercise|aspirin|ibuprofen|statins?|ozempic|wegovy|hormones?|antibiotics?|coffee|alcohol|wine|soda|energy drinks|salt|sugar|red meat|bacon|fasting|painkillers?|tablets?|implants?|patch(?:es)?|creams?|sprays?|inhalers?|steroids?|opioids?|antidepressants?|blood thinners?|contraceptives?|[a-z]{2,}[kp]ing)';
  const CAUSE = new RegExp('\\b' + TAKEN + '\\s+' + DOES + '\\s+(?!from\\b)|\\b(?:on|with|after|taking|using|by)\\s+(?:the |an? |this |these |daily )?(?:[a-z-]+\\s+){0,2}' + TAKEN + '\\b|\\bin an? (?:[\\w-]+ ){0,4}?trial\\b|\\b(?:could|may|might|can) (?:help )?(?:cut|lower|reduce|raise|increase|halve|double)\\b', 'i');

  // The two counts: t of nt in the group the headline is about, c of nc in the other. null when it isn't plain.
  function read(text) {
    const s = B.tidy(String(text || '')), found = [];
    if (s.length > 400) return null;
    const halves = inTrial(s);
    if (halves) return halves;
    for (const m of s.matchAll(COUNT)) {
      const n = number(m[1] || m[4]), of = number(m[3] || m[5]);
      if (!(of >= 2 && n <= of) || m[2] === 'in' && of >= 1900 && of < 2100 || m[4] && of < 50) continue;
      found.push({ n, of, start: m.index, end: m.index + m[0].length });
    }
    const percent = !found.length, pair = percent ? shares(s) : found;
    if (pair.length !== 2 || percent && !ofPeople(s, pair)) return null;
    const [a, b] = pair, before = s.slice(0, a.start), between = s.slice(a.end, b.start), after = s.slice(b.end).split(/[.;]/)[0];
    if (/[.;]\s+[A-Z]/.test(between)) return null;
    // "1 in 5 now, up from 1 in 9", "rose to 20% from 11%"
    const was = /\b(?:up|down)\s+from\s+(?:about |nearly |around |just )?$/i.test(between) || /\bto\s+$/i.test(before) && /^,?\s*from\s+$/i.test(between);
    const steps = !percent && !/\b(?:between|from)\b/i.test(before) && /^(?:\s+[a-z]+)?\s+(?:down |up )?to\s+$/i.test(between) && a.of === b.of && a.of >= 50;
    const rises = steps || /\bfrom\s+(?:about |nearly |around )?$/i.test(before) && /\bto\s+(?:about |nearly |around )?$/i.test(between);
    const split = sides(before, between, after);
    if (!split) return null;
    const { first, second, zone } = split, mine = what(zone), theirs = what(split.rest);
    if (SPARED.test(zone) || SPARED.test(split.rest) || mine && theirs && same(mine) !== same(theirs) || AGAINST.test(after)) return null;
    // "1 in 5 teens vape, compared with 1 in 10 in 2015": one group, at two times
    const [y1, y2] = [zone, after].map(z => Number((YEAR.exec(z) || [])[1]) || 0), treated = (rises || was) && !(y1 || y2) && !AGO.test(s) && CAUSE.test(s), then = !treated && first === second && (rises || was || !!(y1 || y2) || AGO.test(after));
    const flip = then ? rises || !!y2 && !!y1 && y2 > y1 : rises || first && !second, clear = rises || was || then || first !== second;
    if (!rises && !was && !AGAINST.test(between) && !OPENS.test(before) && !OPENS_NAMED.test(before) && !(clear && (mine || theirs || helped(s) || !percent && a.n === 1 && b.n === 1) && /\b(?:and|but|while|whereas)\b|[,;]/i.test(between))) return null;
    const [t, c] = flip ? [b, a] : [a, b];
    return { t: t.n, nt: t.of, c: c.n, nc: c.of, clear, then, round: !percent && !/\bin\b/i.test(s.slice(a.start, a.end)) && t.of >= 100, treated, percent, lead: s.slice(0, a.start), tail: s.slice(b.end), rest: percent && /\bin\s+$/i.test(before) ? '' : s.slice(0, a.start) + s.slice(a.end, b.start) + s.slice(b.end), lone: !percent && (a.n === 1 || b.n === 1) && [a, b].every(f => /\bin\b/i.test(s.slice(f.start, f.end))), had: mine || theirs || helped(s) || O.happened(s) || (rises || was) && moved(before) || null };
  }

  /*
   * "8 cases vs 162 in trial of 43,448": two counts of sick people and one total. Chance splits a trial, so
   * equal halves are fair, and the page says so. In any other study one group could be far bigger.
   */
  const TOTAL = new RegExp('\\b(?:trial|study)\\s+(?:of|in|with|among)\\s+(?:about |nearly |over )?(\\d[\\d,]*\\d)(?![\\d.,]*\\d|\\s?%)(?:\\s+(?:' + B.PEOPLE + ')\\b)?', 'gi');
  const AFTER_COUNT = new RegExp('^\\s*(?:$|[,.;:)]|(?:cases|events|deaths|died|had|got|on|in|with|among|vs|versus|against|compared|and|while|' + NONE + '|' + B.PEOPLE + ')\\b)', 'i');
  function inTrial(s) {
    const totals = [...s.matchAll(TOTAL)];
    if (totals.length !== 1 || !B.isTrial(s) || SPARED.test(s) || /\b(?:three|four|3|4)\s+(?:groups|arms)\b/i.test(s)) return null;
    const people = number(totals[0][1]), blank = m => ' '.repeat(m.length);
    const rest = s.replace(totals[0][0], blank), plain = rest.replace(/(?<![\w.,])\d[\d.,]*\s?(?:%|per\s?cent\b)/gi, blank).replace(/\b(?:in|since|by|during)\s+(?:19|20)\d\d\b/gi, blank);
    const list = [...plain.matchAll(/(?<![\w.,/-])\d[\d,]*(?![\w/-]|[.,]\d)/g)].map(m => ({ n: number(m[0].replace(/,$/, '')), start: m.index, end: m.index + m[0].replace(/,$/, '').length }));
    if (list.length !== 2 || list[0].n + list[1].n >= people / 2 || !list.every(f => AFTER_COUNT.test(rest.slice(f.end) + ' ') || O.bad(rest.slice(f.end).trim().split(/\s+/).slice(0, 2).join(' ')))) return null;
    const [a, b] = list, between = rest.slice(a.end, b.start), after = rest.slice(b.end), split = sides(rest.slice(0, a.start), between, after);
    if (!split) return null;
    const { first, second, zone } = split;
    if (!AGAINST.test(between) && !(first !== second && /\b(?:and|but|while)\b|[,;]/i.test(between)) || AGAINST.test(after)) return null;
    const r = B.parse(rest.slice(0, a.start).replace(/[,;:]?\s*$/, '') + ' ' + after), says = r.change && r.direction;
    if (first === second && !says) return null;
    const [t, c] = (first === second ? (a.n > b.n) === (says === 'lower') : first) ? [b.n, a.n] : [a.n, b.n];
    // The headline's own change has to come from these counts, or they may count something else
    if (says && (!c || (t > c ? 'higher' : 'lower') !== says || Math.abs(Math.abs(t / c - 1) * 100 - r.change) > 3)) return null;
    if (!says && !(what(s) || O.bad(rest))) return null;
    const nc = Math.round(people / 2), had = [what(zone), what(after)].find(w => w && !/^had (?:one|it|them)\b/.test(w)) || O.happened(rest.slice(0, a.start)) || O.happened(s);
    return { t, nt: people - nc, c, nc, clear: true, then: false, treated: false, percent: false, people, lead: '', tail: '', rest: '', had };
  }

  // "got flu", "died, "had a stroke": what happened to the people counted
  const STOP = '(?!(?:vs|versus|v|compared|against|than|on|in|with|and|while|but|who|after|of|from|to|had|got|did|within|at|by|when|if|without|before|despite|using|taking|untreated)\\b)';
  function what(s) {
    const free = /\b(?:stayed|were|was|remained|went|became) smoke-free\b/i.exec(s);
    if (free) return free[0].toLowerCase();
    for (const m of s.replace(/\b(?:got|had|received) (?:[a-z]+ )?(?:therapy|treatment|surgery|counseling|care)\b/gi, ' ').matchAll(new RegExp('\\b(?:died|quit|improved|recovered|survived|relapsed|fainted|(?:got|had|developed|caught|suffered|became|felt)(?=\\s+' + STOP + '[a-z]))(?:\\s+' + STOP + '[a-z-]+){0,3}', 'gi'))) {
      if (!/\b(?:drugs?|pills?|placebo|vaccines?|jabs?|shots?|treatment|it|them)$/i.test(m[0])) return /^died/i.test(m[0]) ? 'died' : m[0].toLowerCase();
    }
    const now = new RegExp('\\b(has|have|gets?)\\s+(' + STOP + '[a-z-]+(?:\\s+' + STOP + '[a-z-]+){0,1})', 'i').exec(s); // "now has anxiety"
    return now && O.bad(now[2]) ? (/^h/i.test(now[1]) ? 'had ' : 'got ') + now[2].toLowerCase() : null;
  }

  const CHANCE = 3.841459; // chi-squared for p = 0.05, as in count.js
  const one = v => v.toFixed(1).replace(/\.0$/, '').replace(/\B(?=(\d{3})+(?!\d))(?<!\.\d*)/g, ',');

  function answer(text) {
    const both = read(text);
    if (!both) return null;
    const { t, nt, c, nc, clear, then, treated } = both, rt = t / nt, rc = c / nc, gap = Math.abs(rt - rc) * 10000, n = Math.round(gap);
    const direction = rt > rc ? 'higher' : 'lower', trial = clear && !then && B.isTrial(text), { sized, luck, maybe } = chance(both, text);
    const says = maybe ? 'If that\u2019s ' + (nt === nc ? W.whole(nt) : W.whole(nt) + ' and ' + W.whole(nc)) + ' people in each group, this gap could be luck alone.' : 'This gap could be luck alone.';
    const nice = !!helped(text) || B.isGood(text) || BETTER.test(both.had || text) || O.good(text) || direction === 'higher' && O.welcome(text);
    const names = Object.assign({}, B.groupNames[trial ? 'own' : 'other'], treated ? { comparison: 'without it', treated: 'with it' } : clear ? {} : { comparison: 'in the second group', treated: 'in the first group' });
    // "1 in 5 women versus 1 in 6 men" names its groups
    const who = !treated && !clear ? [...text.matchAll(/(\d+) (?:in|out of) (\d+) (women|men|girls|boys)\b/gi)] : [];
    if (who.length === 2 && who[0][3].toLowerCase() !== who[1][3].toLowerCase()) {
      const at = (m, v) => Math.abs(m[1] / m[2] - v) < 1e-9, swap = at(who[0], rc) && at(who[1], rt);
      Object.assign(names, { comparison: 'in ' + who[swap ? 0 : 1][3].toLowerCase(), treated: 'in ' + who[swap ? 1 : 0][3].toLowerCase() });
    }
    if (nice || luck) names.neutral = true; // what could be luck didn't help or harm anyone for sure
    names.had = both.had || names.had;
    const claim = { direction, sign: rt > rc ? 1 : -1, measure: 'risk', nc, nt, people: nc + nt, change: rc ? Math.abs(rt / rc - 1) * 100 : null };
    const result = { claim, names, text, kind: !trial || nice || luck ? 'neutral' : direction === 'higher' ? 'harmed' : 'helped' };

    // Both rates as whole numbers, unless taking one from the other would then give a different answer
    let [x, y] = [rc, rt].map(v => Math.round(v * 10000));
    if (Math.abs(x - y) !== n) [x, y] = [rc, rt].map(v => one(v * 10000)); else [x, y] = [x, y].map(W.whole);
    const sexes = n && /^in (?:women|men|girls|boys)$/.test(names.comparison), words = (sexes ? 'Of every 10,000 ' + names.comparison.slice(3) + ', ' + x + ' ' + names.had + ', and of every 10,000 ' + names.treated.slice(3) + ', ' + y + ' did. That\u2019s ' + W.whole(n) + (direction === 'higher' ? ' more.' : ' fewer.') : 'Of every 10,000 people, ') + (sexes ? luck ? ' ' + says.replace('This gap', 'A gap this size') : '' : !n ? 'about ' + x + ' ' + names.had + (then ? ' both times.' : ' in both groups.')
      : (then ? x + ' ' + names.had + ' before and ' + y + ' after' : x + ' ' + names.comparison + ' ' + names.had + ' and ' + y + ' ' + names.treated + ' did') + '. That\u2019s ' + W.whole(n) + (direction === 'higher' ? ' more.' : ' fewer.') + (luck ? ' ' + says.replace('This gap', 'A gap this size') : ''));
    const wrong = clash(text, claim, both), size = sized ? '' : !both.percent && !both.lone && nt >= 100 ? 'If these are rounded rates, ask how many people were studied.' : 'It doesn\u2019t say how many people were studied, so ask that too.';
    return { both, read: result, number: n, luck: luck && n > 0, luckSays: says, said: both.people ? W.whole(t) + ' and ' + W.whole(c) + ' of ' + W.whole(both.people) + ' people' : [[t, nt], [c, nc]].map(([v, of]) => both.percent ? v + '%' : W.whole(v) + ' of ' + W.whole(of)).join(' and '), rates: [rc, rt], text: words, clash: wrong,
      doubts: [wrong, both.people ? halved(both) : size, then ? 'Other things may have changed over that time too.' : trial ? '' : 'It doesn\u2019t say this was a randomized trial, so this may be a link, not a cause.'].filter(Boolean).join(' ') };
  }

  function halved({ t, c, people }) {
    const ends = [1, 2].map(k => Math.round(Math.abs(t / (people * k / 3) - c / (people * (3 - k) / 3)) * 10000)).sort((x, y) => x - y);
    return 'This assumes two equal groups, because the headline gives only the total. If one group was twice the other, it could be ' + ends.map(W.whole).join(' to ') + '.';
  }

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
  function chance({ t, nt, c, nc, percent, round, lone }, text) {
    if (lone) return { sized: false, luck: false }; // "1 in 36" is a rate
    if (percent) {
      const f = O.fields(B.parse(text)), [a, b] = [f.nt, f.nc].map(v => O.plain(v || ''));
      return a > 0 && b > 0 ? { sized: true, luck: lucky(Math.round(t * a / 100), a, Math.round(c * b / 100), b) } : { sized: false, luck: false };
    }
    if (nt < 20 || nc < 20 || nt === nc && /^10+$/.test(nt)) {
      // "30 of 100" may be a count or a rate. If it's a count, it can be tested
      const maybe = round && lucky(t, nt, c, nc);
      return { sized: false, luck: !!maybe, maybe };
    }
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
