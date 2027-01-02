/*
 * Every sentence and number format on the page, in one place.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};

  const whole = n => Math.round(n).toLocaleString('en-US');
  const outer = (low, high) => people(low < 1 ? low : Math.floor(low + 1e-9)) + ' to ' + whole(Math.ceil(high - 1e-9)); // never narrower than worked out
  const up = n => Math.ceil(n - 1e-9).toLocaleString('en-US'); // "treated for each one" rounds up
  // Two digits are enough for a rough range
  function near(n) {
    if (n < 1) return 'under 1';
    const by = Math.pow(10, Math.max(0, Math.floor(Math.log10(n)) - 1));
    return whole(Math.round(n / by) * by);
  }
  const people = n => n < 0.95 ? 'Under 1' : whole(n);

  // "6 to 8 in every 100", with a base that keeps small risks readable.
  const baseFor = low => low >= 0.02 ? 100 : low >= 0.002 ? 1000 : low >= 0.0002 ? 10000 : 1000000;
  // One base for two groups, big enough that groups that differ don't round to the same numbers
  function baseForTwo(a, b) {
    let base = baseFor(Math.min(...[a[0], b[0], 1].filter(v => v > 0)));
    const same = end => a[end] !== b[end] && Math.round(a[end] * base) === Math.round(b[end] * base);
    while (base < 100000 && (same(0) || same(1))) base *= 10;
    return base;
  }
  function outOf(low, high, base = baseFor(low)) {
    const a = Math.round(low * base), b = Math.round(high * base);
    return { a, b, base, range: a === b ? whole(a) : whole(a) + ' to ' + whole(b) };
  }
  const share = (low, high, base) => {
    const r = outOf(low, high, base);
    return r.range + ' in every ' + whole(r.base);
  };

  // Group names: "with standard treatment" follows "had a major heart problem";
  // "in the comparison group" follows "people".
  const inGroup = name => /^in /.test(name);

  // "About 6 to 8 in every 100 people had a major heart problem with standard treatment."
  function risk(low, high, names) {
    const s = 'About ' + share(low, high) + ' people ', name = names.comparison;
    return inGroup(name) ? s + name + ' ' + names.had + '.' : s + names.had + ' ' + name + '.';
  }

  // An odds ratio can leave two: "Either 6 to 8 or 89 to 91 in every 100 people had the outcome."
  const risks = (parts, names) => parts.length === 1 ? risk(parts[0].risk[0], parts[0].risk[1], names)
    : 'Either ' + eitherShare(parts.map(p => p.risk)) + ' people ' + (inGroup(names.comparison) ? names.comparison + ' ' + names.had : names.had + ' ' + names.comparison) + '.';
  function eitherShare(list) {
    const base = baseFor(list[0][0]);
    return list.map(r => outOf(r[0], r[1], base).range).join(' or ') + ' in every ' + whole(base);
  }

  // "24 of 10,000 got sick without the treatment, 12 of 10,000 with the treatment"
  function counts(r, claim, names) {
    const one = (n, of, name) => whole(n) + ' of ' + whole(of) + ' ' + name;
    const had = inGroup(names.comparison) ? '' : names.had + ' ';
    return one(r.c, claim.nc, had + names.comparison) + ', ' + one(r.t, claim.nt, names.treated);
  }

  // Only a randomized trial can say the treatment did it, so other studies get plainer words.
  const treatedPer = (r, claim, names) => up(r.treatedPer) + (names.trial
    ? ' treated ' + (claim.direction === 'higher' ? 'for each extra one' : names.neutral ? 'for each one fewer' : 'for each one helped')
    : ' people for each one ' + (claim.direction === 'higher' ? 'more' : 'fewer'));

  // "50% lower" with how it was read
  function changeText(claim) {
    const points = (claim.hi - claim.lo) / 2 / claim.scale * 100;
    const wide = points > 0.5 ? ', give or take ' + (+points.toFixed(2)) + ' points' : '';
    return claim.change + '% ' + claim.direction + (claim.measure === 'odds' ? ' odds' : '') + wide;
  }

  const notClear = 'The story says there was no clear difference, so these are only the results that could be chance.';

  const problems = {
    'empty': 'Type or paste a headline that gives a percentage and a number of people.',
    'crisis': 'Baseline doesn\u2019t put a number on this one. If you or someone you know is struggling, talk to someone you trust. In the US, you can call or text 988 at any time.',
    'no-change': 'I can\u2019t find how much the risk changes here. Ask: out of every 10,000 people, how many does this happen to, with it and without it?',
    'no-link': 'This says there\u2019s no clear difference, so there\u2019s nothing to count. Ask how many people were in the study, and whether other studies agree.',
    'no-people': 'The story doesn\u2019t say how many people. Type the size of each group, or use the usual rate for that illness.',
    'over-time': 'This looks like a change over time, not a comparison of two groups. Ask how many of every 10,000 it was before, and how many it is now.',
    'zero': 'This headline says there was no difference, so there\u2019s nothing to count. Ask how many people were studied, because a small study can miss a real difference.',
    'blamed': 'This is an estimate of a share of cases. It doesn\u2019t say how many people get ill. Ask how it was worked out, and how many of every 10,000 people get it with and without this.',
    'uneven': 'This gives one total. In a study like this, one group can be far bigger than the other, and the answer depends on it. Type the size of each group.',
    'maybe-trial': 'If it was a randomized trial, the groups are usually about equal.',
    'which-sizes': 'This gives more than one number of people. Type the size of each group in the two boxes, so nothing gets misread.',
    'one-group': 'One more number: how many people were in the other group? If you don\u2019t know, use the same size for both.',
    'two-figures': 'This gives more than one change. Type the one you want to check in the box marked \u201cChange,\u00a0%\u201d. Or ask how many of every 10,000 people each one happens to, with it and without it.',
    'direction': 'It isn\u2019t clear if the risk went up or down. Type the change in the box marked \u201cChange,\u00a0%\u201d and pick the direction beside it. Or ask how many of every 10,000 people this happens to, with it and without it.',
    'good': 'This is about something good, such as quitting or living longer. The usual rates here are for illnesses, so there\u2019s none to use. If the story gives the size of each group, type both.',
    'no-difference': 'No clear difference. The interval in this headline includes no change at all, so there\u2019s nothing to count.',
    'denied': 'This says the change didn\u2019t happen, so there\u2019s nothing to count. If the story gives one that did, type it in the box marked \u201cChange,\u00a0%\u201d.',
    'rejected': 'This headline doubts or rejects the claim, so there\u2019s no change here to count.',
    'vaccine-autism': 'Baseline gives no number for this one. A 2014 review put together studies of more than 1.2 million children and found no link between vaccines and autism (Taylor and others, in the journal Vaccine).',
    'level': 'This says where the rate ended up, not how much it changed. If the story gives the change, type it in the box marked \u201cChange,\u00a0%\u201d.',
    'cluster': 'Whole groups, such as clinics or schools, were put in each arm here. That widens the interval by an amount the story doesn\u2019t give, so Baseline can\u2019t work back from it. Ask for the count instead.',
    'per-step': 'This figure is for each step up, such as each extra hour. Baseline compares one group with another, so look for a figure that does too.',
    'not-risk': 'This looks like a change in an amount, such as weight, time or a score. Baseline works with how many people something happened to.',
    'share': 'This gives a share of one group, with no other group to compare it with. So there\u2019s nothing hidden here to count.',
    'too-few': 'A study needs at least 4 people here.',
    'too-many': 'Baseline counts studies of up to 1,000,000 people.',
    'over-100': 'A risk can\u2019t fall by more than 100%. Check the figure in the story.',
    'no-fit': 'No pair of counts gives this change with this many people. The study may have adjusted its result, or split its groups differently.',
    'not-a-number': 'Type one number for the change, such as 50 or 7.5.',
    'not-an-interval': 'That needs a low end and a high end, such as 0.64 to 0.89.',
    'below-1': 'An interval below 1 means lower risk, and the headline says higher. It may belong to a different result.',
    'above-1': 'An interval above 1 means higher risk, and the headline says lower. It may belong to a different result.',
    'ratio-outside': 'The headline\u2019s figure falls outside this interval. It may belong to a different result, or one of them may be a misprint.',
    'pooled': 'This puts several studies together, and its interval also carries how much they differ. Baseline works back from one study at a time.',
    'too-coarse': 'This interval is printed too roughly to work back from. Ask for the count instead.',
    'wrong-method': 'Baseline can\u2019t work back from this interval. Too few people had the outcome, and the interval was made with a different method. Ask for the count instead.',
    'impossible': 'These groups are too small for an interval this narrow. Check the group sizes and the interval.',
    'none-left': 'No result fits both the headline and this clue. It may belong to a different result, or the study may have adjusted its figure.'
  };

  // "two percentages, 30% and 20%"
  const figures = list => list.length === 2 && list[0].change === list[1].change ? list[0].change + '% twice' : (['', '', 'two', 'three', 'four', 'five'][list.length] || 'several') + ' percentages, ' + list.map(f => f.change + '%').join(', ').replace(/, (?=[^,]*$)/, ' and ');
  // One number of people, with words beside it that say it may be one group
  const everyone = n => 'Is ' + whole(n) + ' everyone in the study, or one group? Type the size of each group. If it\u2019s everyone, put half in each.';
  const sure = 'Are these the group sizes? If not, fix them. Then press \u201cSee what could fit\u201d.';
  const clash = 'Type the real size of each group if you can find it, or press \u201cSee what could fit\u201d to go on.';
  const EVENTS = /^(?:infections|strokes|heart attacks|cancers)$/;
  function problem(reading) {
    if (reading.problem === 'points') {
      return 'This headline gives the number of people itself: about ' + reading.points + ' in every 100, or ' + whole(Math.round(reading.points * 100)) + ' in every 10,000. Ask over how long.';
    }
    if (reading.problem === 'difference') {
      return 'This headline already gives the difference: ' + reading.difference + '. Ask two things: how many it happened to without the change, and over how long.';
    }
    if (reading.problem === 'absolute') {
      if (reading.per) return 'Nothing is missing. This story gives both rates: ' + reading.pair.join(' and ') + ' per ' + reading.per + '. ' + (/years/.test(reading.per) ? 'Each rate already counts time: one person followed for one year is one person-year.' : 'Ask how long the study ran.');
      if (reading.bare) return 'If ' + reading.pair[0] + '% and ' + reading.pair[1] + '% are how many people it happened to in each group, this story gives both numbers. If they\u2019re changes, ask how many people it happened to in each group.';
      return 'Nothing is missing. This story gives both numbers: ' + reading.pair[0] + '% and ' + reading.pair[1] + '%. Ask how long the study ran.';
    }
    if (reading.problem === 'real') return 'It isn\u2019t clear what this ' + reading.real + '% is a share of. Ask how many of every 10,000 people it happened to, with and without this. If it\u2019s a share of the risk, type it in the box marked \u201cChange,\u00a0%\u201d.';
    if (reading.problem === 'one-side') {
      return reading.side === 'group' ? 'This gives only one group\u2019s number, ' + reading.share + '%. Ask how many of every 100 it happens to in a group to compare.'
        : 'This gives the number for only one group, ' + reading.share + '%. Ask how many of every 100 ' + (reading.side === 'helped' ? 'do as well' : 'have this') + ' without it.';
    }
    if (reading.problem === 'plain-count' && EVENTS.test(reading.who)) return 'This counts ' + reading.who + ', and one person can have more than one. Ask: out of how many people, and over how long?';
    if (reading.problem === 'language') return 'Baseline only reads English. Ask: out of every 10,000 people, how many does this happen to, with it and without it?';
    if (reading.problem === 'plain-count') return 'This counts people, but doesn\u2019t say out of how many. Ask: out of how many ' + reading.who + '?';
    if (reading.problem === 'life-time') return 'This gives an amount of time, ' + reading.amount + ', not how many people get ill. Ask: is that an average, and how was it worked out?';
    if (reading.problem === 'score') return 'This is a change in a score, ' + reading.amount + ', not how many people get ill. Ask: ' + reading.amount + ' on what scale, and would anyone notice?';
    if (reading.problem === 'versus') {
      const stops = /\b(?:vaccin\w*|shots?|jabs?|boosters?|prevent\w*|protect\w*)\b/i.test(reading.text);
      return 'This compares how well two things work, and that isn\u2019t a risk. Ask how many of every ' + (stops ? '10,000 people got ill' : '100 people got better') + ' with each one.';
    }
    if (reading.problem === 'animals') return 'This was tested in ' + reading.animal + ', not people. So it can\u2019t say how many people it would help or harm.';
    if (reading.problem === 'one-rate') return 'This headline already gives the number: ' + reading.rate + '. Ask over what ages, or over how many years.';
    if (reading.problem === 'two-changes') return reading.pair[0] + '% and ' + reading.pair[1] + '% look like two changes, not two rates. Ask how many people it happened to in each group.';
    if (reading.problem === 'two-figures' && reading.span && reading.figures) return 'This gives a range, ' + reading.span.join(' to ') + (reading.percent ? '%' : ' times') + '. Pick one end to check. Either way, ask how many of every 10,000 people it happens to without this.';
    if (reading.problem === 'two-figures' && reading.figures) return 'This gives ' + figures(reading.figures) + '. Pick one to check. Either way, ask how many of every 10,000 people it happens to without this.';
    return problems[reading.problem] || problems['no-change'];
  }

  const reasons = {
    'adjusted': 'the figure may be adjusted for age or other differences',
    'few-events': 'about 100 people or fewer may have had the outcome',
    'lopsided': 'the interval was made with a different method',
    'no-pair': 'no pair of counts fits both the headline and the interval exactly'
  };
  const lessCertain = list => 'Less certain, because ' + list.map(r => reasons[r]).join(', and ') + '.';

  /* ---------- do the printed numbers agree? ---------- */

  const MAYBE = ' It could be a misprint, or the study used a different test.';
  const PRINTED = { ratio: 'ratio', low: 'low end of the interval', high: 'high end of the interval', p: 'p-value' };
  function agreeNote(r) {
    const a = r.agree;
    if (a.ok) return (r.p ? 'The ratio, interval and p-value' : 'The ratio and interval') + ' fit together.';
    if (a.odd.length !== 1 || r.percent) return 'These numbers don\u2019t fit the usual formula.' + MAYBE;
    const name = a.odd[0], range = a.should[name];
    if (!range) return 'The p-value is the odd one out. The ratio and interval fit each other.' + MAYBE;
    const d = r.interval.each ? Math.max(r.interval.each[name], 2) : r.interval.decimals, low = range[0].toFixed(d), high = range[1].toFixed(d);
    return 'The ' + PRINTED[name] + ' is the odd one out. ' + r.interval[name].toFixed(r.interval.each ? r.interval.each[name] : d) + ' is printed, and ' +
      (low === high ? low : low + ' to ' + high) + ' would fit the others.' + MAYBE;
  }

  const printed = {
    title: (n, wrong) => wrong ? (n === 1 ? 'These numbers don\u2019t fit together' : 'The numbers don\u2019t fit in ' + whole(wrong) + ' of ' + whole(n) + ' results')
      : n === 1 ? 'These numbers fit together' : 'The numbers fit in all ' + whole(n) + ' results',
    lead: 'People for every 10,000 treated, worked out from each ratio and interval. Pick one to open it.',
    fix: 'Baseline stops here, because a wrong number would give a wrong answer. Check the study. If it\u2019s a misprint, fix it above and try again.',
    noSizes: 'Type how many people were in each group to see what these mean in people.',
    notTrial: 'Baseline works out people only for randomized trials with two groups. Other studies often compare groups that differed from the start. If this was one, tick the box above.',
    study: 'This looks like part of a study, not a headline. Type its numbers in the boxes below, so nothing gets misread.',
    result: r => r.state === 'waiting' ? 'Fits' : r.state === 'none' ? 'No clear difference' : r.state === 'misprint' ? 'Doesn\u2019t fit'
      : r.state === 'unusable' ? 'Can\u2019t be worked out'
      : (r.low < 1 ? 'Under 1' : whole(r.low)) + ' to ' + whole(r.high) + (r.state === 'extra' ? ' more' : ' fewer') + (r.borderline ? ', borderline' : ''),
    headline: (r, odds) => Number(r.change) === 0 ? 'The same' : r.change + '% ' + (odds ? r.direction + ' odds' : r.direction === 'higher' ? 'more' : 'less'),
    problems: {
      'missing': 'Each result needs a ratio and both ends of its 95% interval.',
      'percent': 'Type the ratio, not a percentage. \u201c25% lower\u201d is 0.75.',
      'not-a-ratio': 'That isn\u2019t a ratio. Type a number such as 0.75 or 1.29.',
      'backwards': 'The interval runs from the smaller number to the bigger one.',
      'not-a-p': 'Type the p-value as it\u2019s printed, such as 0.03 or <0.001, or leave it empty.',
      'size': 'Type each group size as a whole number of people.'
    }
  };

  /* ---------- a visitor's own study, dropped onto the scale ---------- */

  // A name in the middle of a sentence: "Stroke" to "stroke", but not HIV, Covid or Crohn\u2019s
  const soft = s => /^[A-Z][a-z]/.test(s) && !/^(?:Alzheimer|Parkinson|Crohn|Covid|Hodgkin|Ebola|Zika|Lyme|Down)/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
  const NUMBERS = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
  const way = r => r.direction === 'extra' ? 'more' : 'fewer';
  const amount = r => (r.low < 1 ? 'under 1' : whole(r.low)) + ' to ' + whole(r.high) + ' ' + way(r) + ' in every 10,000';
  const mine = {
    button: (n, all) => n < all ? 'Drop ' + NUMBERS[n] + ' of them on the scale' : 'Drop them on the scale',
    title: n => 'One study, ' + NUMBERS[n] + ' headlines',
    line: n => whole(n) + ' people. The bigger the percentage, the bigger it\u2019s drawn.',
    note: 'Worked out from the numbers you typed.',
    question: 'Which one sounds biggest?',
    falling: 'Now each grain is one of 10,000 people treated.',
    // Names on the drawing stay under about 25 letters
    short: s => s.length <= 24 ? s : s.slice(0, 23).replace(/[\s,;:-]+\S*$/, '') + '\u2026',
    one: r => r.full + ', ' + r.headline + ' ' + (r.more ? 'more' : 'fewer') + ': ' + (r.direction === 'unclear' ? 'no clear difference.' : 'about ' + amount(r) + '.'),
    all(rows) {
      const clear = rows.filter(r => r.direction !== 'unclear');
      const loud = clear.reduce((a, b) => b.percent > a.percent ? b : a), most = clear.reduce((a, b) => b.exact[0] + b.exact[1] > a.exact[0] + a.exact[1] ? b : a);
      if (clear.length === 1) return 'Only one clear difference: ' + soft(loud.full) + ', about ' + amount(loud) + '.';
      if (loud === most) return 'Biggest percentage and most people: ' + soft(loud.full) + ', about ' + amount(loud) + '.';
      if (loud.exact[1] >= most.exact[0]) return loud.headline + ' sounds biggest, but ' + soft(most.full) + ' at ' + most.headline + ' is about as many people.';
      return loud.headline + ' sounds biggest. ' + most.full + ' at ' + most.headline + ' is more people: about ' + amount(most) + '.';
    },
    last: 'The outcomes may not be equally serious, so more people doesn\u2019t always mean it matters more.'
  };

  /* ---------- the steps on the first screen ---------- */

  const say = {
    guessQuestion: 'Of every 10,000 people treated, how many did it help?',
    fits: total => 'One headline. ' + whole(total) + ' results it could be.',
    guess(value, r, claim) {
      const low = Math.round(r.least.helped), high = Math.round(r.most.helped);
      const span = whole(low) + ' to ' + whole(high);
      if (value < low) return 'Your guess, ' + whole(value) + ', is lower than anything the headline allows. It could be ' + span + '.';
      if (value > high) return 'Your guess, ' + whole(value) + ', is higher than anything the headline allows. It could be ' + span + '.';
      return r.gaps ? 'Your guess, ' + whole(value) + ', is inside the range. The headline allows ' + span + '.'
        : 'Your guess, ' + whole(value) + ', fits the headline. So does everything from ' + span + '.';
    },
    endLabel: (claim, names) => names.trial ? (claim.direction === 'higher' ? 'more with the outcome' : names.neutral ? 'fewer with the outcome' : 'people helped') + ', of every 10,000 treated'
      : (claim.direction === 'higher' ? 'more' : 'fewer') + ' with the outcome, of every 10,000',
    extreme: (r, names) => 'An extreme case' + (r.c / r.nc > 0.9 ? ': nearly everyone ' + names.had + '.' : '.'),
    each: (drawn, total) => 'Too many to draw one by one: ' + whole(drawn) + ' of the ' + whole(total) + ' results are shown.',
    band: (s, claim, names) => names.trial
      ? outer(s.helped[0], s.helped[1]) + (claim.direction === 'higher' ? ' more of every 10,000 treated had the outcome'
        : names.neutral ? ' fewer of every 10,000 treated had the outcome' : ' of every 10,000 treated were helped')
      : outer(s.helped[0], s.helped[1]) + (claim.direction === 'higher' ? ' more' : ' fewer') + ' of every 10,000 ' + names.had,
    odds: 'This is about odds, not risk. A risk of 20 in 100 is odds of 20 to 80.',
    smallChange: 'A change this small may be in percentage points. Check the study.',
    // In equal groups the two risks mirror each other, so the change is the same. In uneven ones it's only close.
    twoRisks: c => 'Both fit this odds ratio, and the ' + (c.direction === 'higher' ? 'change' : 'number helped') +
      (Math.abs(c.nc - c.nt) <= 0.02 * (c.nc + c.nt) ? ' is the same either way.' : ' covers both.'),
    whichRisk: names => 'Which is closer to how common it was ' + names.comparison + '?',
    onlyRange: 'Worked out from the interval alone.',
    noPair: 'The groups may not be equal in size, or the study adjusted its figure.',
    picked: 'You picked how common it was.',
    // Chance is the bigger doubt, so a visitor's own answer always says how far it reaches
    chance(found, k, claim, helped = []) {
      const odds = claim.measure === 'odds', reach = [];
      for (const range of found.risks) for (const p of range) for (const r of [k.low, k.high]) {
        reach.push((odds ? r * p / (1 - p + r * p) : Math.min(1, r * p)) - p);
        if (!odds && p > 0.2) reach.push(1 - Math.pow(1 - p, r) - p); // a hazard ratio, when the outcome is common
      }
      const ends = reach.map(d => Math.abs(d) * 10000).concat(helped); // never narrower than the answer it's about
      return 'This range covers rounding and the formulas, not chance. By the study\u2019s own interval, the true effect could be from ' +
        near(Math.min(...ends)) + ' to ' + near(Math.max(...ends)) + ' in every 10,000.';
    },
    notTrial: 'Baseline was tested on randomized trials, and this story doesn\u2019t say it was one. So the difference may have another cause.',
    recovered: 'Worked out from the interval. The study\u2019s own numbers stay hidden until you check.',
    left: (now, before) => whole(now) + ' of ' + whole(before) + (now === 1 ? ' results still fits.' : ' results still fit.'),
    settled: total => total === 1 ? 'Only one result fits now.' : whole(total) + ' results still fit.',
    funnel: {
      all: 'possible tables', change: c => 'give ' + c.change + '% ' + c.direction + (c.measure === 'odds' ? ' odds' : ''), significance: 'pass the significance test',
      interval: 'have this interval', comparison: 'match the count', side: 'are on the side you picked', treated: 'match both counts', total: 'match the total'
    },
    published: (helped, inside) => 'The study\u2019s own counts say ' + whole(helped) + ' helped. ' + (inside ? 'Inside Baseline\u2019s range.' : 'Outside Baseline\u2019s range.'),
    publishedNote: (trial, s, names) => 'Baseline said ' + outer(s.helped[0], s.helped[1]) +
      '. In the study, ' + counts(trial, trial, names) + '.',
    // Two things a careful reader would ask, below the picture
    checkNote(trial, k, claim) {
      const risk = trial.c / trial.nc, far = end => whole(5 * Math.round(risk * Math.abs(1 - end) * 2000));
      const cut = (100 * Math.abs(1 - trial.t / trial.nt / risk)).toFixed(1);
      return 'Baseline\u2019s range covers rounding and the two formulas, not chance. By the study\u2019s own interval, the true effect could be about ' + far(k.high) + ' to ' + far(k.low) +
        ' helped. Its plain counts give ' + cut + '% ' + claim.direction + '. The ' + claim.change + '% also takes timing into account.';
    },
    // What the clue is, said before it's used
    clueHint: (own, odds) => (own ? 'Look for this range in the study\u2019s summary.' : 'The study\u2019s summary prints this range around its result.') +
      (odds ? ' For odds, it\u2019s narrowest when about half the people had the problem.' : ' The more people had the problem, the narrower it gets.'),
    people: (r, names) => (r && r.each > 1 ? 'Each mark is ' + r.each + ' people. ' : '') + 'Orange marks the people who ' + names.had + '. Where each person stands is random. The counts are exact.',
    badGuess: 'Type your guess as a number from 0 to 10,000, or press \u201cJust show me\u201d.',
    noDifference: 'This study found no clear difference.',
    question: (claim) => 'Out of the ' + whole(claim.nc) + ' people in the comparison group, how many had the outcome, and over how long?',
    whyClue: 'Four questions you could ask, and what one answer to each would still leave. The count settles the most.',
    whyClueHead: ['If you ask', 'And they say', 'It could still be, per 10,000'],
    whyClueRow(r, claim) {
      const ask = { sizes: 'How many were in each group?', p: 'What was the p-value?', percent: 'What percent of the comparison group had the outcome?', count: 'How many in the comparison group had the outcome?' }[r.ask];
      const answer = r.ask === 'sizes' ? 'two equal groups' : r.ask === 'p' ? 'below ' + r.answer : r.ask === 'percent' ? (r.answer < 1 ? 'under 1%' : r.answer + '%') : whole(r.answer) + ' of ' + whole(claim.nc);
      const low = people(r.least), high = people(r.most);
      return [ask, answer, (low === high ? low : low + ' to ' + high) + (claim.direction === 'higher' ? ' more' : ' fewer')];
    },
    questionOpen: 'How many people were in the comparison group, how many of them had the outcome, and over how long?',
    questionMore: 'And the same for the other group, if you have it.',
    fullHeadline(o) {
      const outcome = o.outcome || 'the outcome';
      if (o.parts && o.parts.length > 1) {
        return 'In a study of ' + whole(o.people) + ' people, ' + outcome + ' happened to either ' + eitherShare(o.parts.map(p => p.risk)) + ' ' + o.names.comparison +
          '. Whichever it was, ' + say.band({ helped: o.helped }, o.claim, o.names) + '.';
      }
      const base = baseForTwo(o.risk, o.treated);
      const a = share(o.risk[0], o.risk[1], base), b = share(o.treated[0], o.treated[1], base);
      return 'In a study of ' + whole(o.people) + ' people, ' + outcome + ' happened to ' + (o.exact ? '' : 'about ') + a + ' ' + o.names.comparison +
        ', and ' + (o.exact ? '' : 'about ') + b + ' ' + o.names.treated + '.';
    }
  };

  B.words = {
    say,
    whole, up, people, outOf, baseFor, baseForTwo, share, risk, risks, eitherShare, counts, treatedPer, changeText, notClear,
    problem, problems, everyone, sure, clash, figures, lessCertain, agreeNote, printed, mine, soft
  };

  B.groupNames = {
    example: { comparison: 'without the treatment', treated: 'with the treatment', had: 'got sick', trial: true },
    sprint: { comparison: 'with standard treatment', treated: 'with intensive treatment', had: 'had a major heart or blood vessel problem', trial: true },
    own: { comparison: 'in the comparison group', treated: 'in the treated group', had: 'had the outcome', trial: true },
    other: { comparison: 'in the comparison group', treated: 'in the other group', had: 'had the outcome', trial: false }
  };
})(typeof window !== 'undefined' ? window : globalThis);
