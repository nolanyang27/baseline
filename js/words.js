/*
 * Every sentence and number format on the page, in one place.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};

  const whole = n => Math.round(n).toLocaleString('en-US');
  const outer = (low, high) => people(low < 1 ? low : Math.floor(low + 1e-9)) + ' to ' + whole(Math.ceil(high - 1e-9)); // never narrower than worked out
  const up = n => Math.ceil(n - 1e-9).toLocaleString('en-US'); // "treated for each one" rounds up
  const people = n => n < 0.95 ? 'Under 1' : whole(n);

  // "6 to 8 in every 100", with a base that keeps small risks readable.
  const baseFor = low => low >= 0.02 ? 100 : low >= 0.002 ? 1000 : low >= 0.0002 ? 10000 : 1000000;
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

  // "24 of 10,000 got sick without the treatment, 12 of 10,000 with the treatment"
  function counts(r, claim, names) {
    const one = (n, of, name) => whole(n) + ' of ' + whole(of) + ' ' + name;
    const had = inGroup(names.comparison) ? '' : names.had + ' ';
    return one(r.c, claim.nc, had + names.comparison) + ', ' + one(r.t, claim.nt, names.treated);
  }

  // Only a randomized trial can say the treatment did it, so other studies get plainer words.
  const treatedPer = (r, claim, names) => up(r.treatedPer) + (names.trial
    ? ' treated ' + (claim.direction === 'higher' ? 'for each extra case' : 'for each one helped')
    : ' people for each one ' + (claim.direction === 'higher' ? 'more' : 'fewer'));

  // "50% lower" with how it was read
  function changeText(claim) {
    const points = (claim.hi - claim.lo) / 2 / claim.scale * 100;
    const wide = points > 0.5 ? ', give or take ' + (+points.toFixed(2)) + ' points' : '';
    return claim.change + '% ' + claim.direction + wide;
  }

  const notClear = 'The story says there was no clear difference, so these are only the results that could be chance.';

  const fixFirst = 'Baseline stops here, because a wrong number would give a wrong answer. Check the study. If it\u2019s a misprint, fix it above and try again.';

  const problems = {
    'empty': 'Type or paste a headline that gives a percentage and a number of people.',
    'no-change': 'I can\u2019t find how big the change is. Try \u201ccuts risk by 50%, 20,000 people\u201d.',
    'no-people': 'The story doesn\u2019t say how many people. Without that there\u2019s no upper limit. Try 1,000, 20,000 or 100,000 to see how much it matters.',
    'odds': 'Odds and risk aren\u2019t the same number. Baseline counts risk, so look for a relative risk or a percentage.',
    'per-step': 'This figure is for each step up, such as each extra hour. Baseline compares one group with another, so look for a figure that does too.',
    'not-risk': 'This looks like a change in a measurement, such as weight or a score. Baseline works with how many people something happened to.',
    'share': 'This gives a share of one group, with no other group to compare it with. So there\u2019s nothing hidden here to count.',
    'too-few': 'A study needs at least 4 people here.',
    'too-many': 'Baseline counts studies of up to 1,000,000 people.',
    'over-100': 'A risk can\u2019t fall by more than 100%. Check the figure in the story.',
    'no-fit': 'No pair of counts gives this change with this many people. The study may have adjusted its result, or split its groups differently.',
    'not-a-number': 'Type one number for the change, such as 50 or 7.5.',
    'not-an-interval': 'That needs a low end and a high end, such as 0.64 to 0.89.',
    'ratio-outside': 'The headline\u2019s figure falls outside this interval. It may belong to a different result, or one of them may be a misprint.',
    'pooled': 'This puts several studies together, and its interval also carries how much they differ. Baseline works back from one study at a time.',
    'too-coarse': 'This interval is printed too roughly to work back from. Ask for the count instead.',
    'wrong-method': 'Baseline can\u2019t work back from this interval. Too few people had the outcome, and the interval was made with a different method. Ask for the count instead.',
    'none-left': 'No result fits both the headline and this clue. It may belong to a different result, or the study may have adjusted its figure.'
  };

  function problem(reading) {
    if (reading.problem === 'points') {
      const n = Math.ceil(100 / reading.points - 1e-9);
      return 'This one already gives you the real difference: ' + reading.points + ' in every 100, or ' + whole(n) + ' treated for each one it changed.';
    }
    if (reading.problem === 'absolute') {
      return 'Nothing is missing. This story gives both numbers: ' + reading.pair[0] + '% and ' + reading.pair[1] + '%. Ask how long the study ran.';
    }
    return problems[reading.problem] || problems['no-change'];
  }

  const reasons = {
    'adjusted': 'the study adjusted its figure for age or other differences',
    'few-events': 'fewer than 100 people in the study had the outcome',
    'lopsided': 'the interval was made with a different method'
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

  const summary = {
    title: (n, scale) => n === 1 ? 'One result' : whole(n) + ' results' + (scale ? ', on one scale' : ''),
    nothingToAsk: 'There\u2019s nothing here to work out. Each result either prints both risks already or has a number that doesn\u2019t fit.',
    lead: 'People for every 10,000 treated, worked out from each ratio and interval. Pick one to open it.',
    notTrial: 'Head counts are only worked out for randomized trials. Other studies often compare more than two groups, or groups that differed from the start. Whether the printed numbers fit together is checked either way.',
    check(s, pressed) {
      if (pressed) return 'Type how many people were in each group.';
      if (s.nc) return 'Check the group sizes first, because every answer depends on them. Baseline read ' + whole(s.nc) + ' and ' + whole(s.nt) + '.';
      if (s.people) return 'Check the group sizes first, because every answer depends on them. Baseline read ' + whole(s.people) + ' people and split them equally.';
      if (s.seen.length > 1) return 'This names more than one head count: ' + s.seen.map(whole).join(', ') + '. Type how many people were in each group.';
      return 'Type how many people were in each group. ' + (s.seen.length ? 'Baseline read ' + whole(s.seen[0]) + ' people in more than two groups.' : 'Baseline couldn\u2019t find it.');
    },
    none: list => 'There\u2019s nothing here Baseline can use. ' + summary.skipped(list) + ' It needs a hazard, risk or rate ratio with a 95% interval.',
    result: r => r.state === 'waiting' ? 'These numbers fit together' : r.state === 'none' ? 'No clear difference' : r.state === 'misprint' ? 'Check the paper first'
      : r.state === 'printed' ? 'Nothing missing: ' + r.printed[0] + '% and ' + r.printed[1] + '%' : r.state === 'unusable' ? 'Can\u2019t be worked out'
      : (r.low < 1 ? 'Under 1' : whole(r.low)) + ' to ' + whole(r.high) + (r.state === 'extra' ? ' more' : ' fewer') + (r.borderline ? ', borderline' : ''),
    headline: r => (Number(r.change) === 0 ? 'The same' : r.change + '% ' + (r.direction === 'higher' ? 'more' : 'less')) + (r.people ? ', ' + whole(r.people) + ' people' : ''),
    printed: r => r.percent ? '' : 'printed as ' + ['ratio', 'low', 'high'].map(k => r.interval[k].toFixed(r.interval.each[k])).join(' (').replace(/ \(([^(]*)$/, ' to $1)'),
    why: { outside: 'figures outside their own interval, so one of them is misprinted or misread', odds: 'odds ratios, which aren\u2019t risk', level: 'intervals that aren\u2019t 95%', difference: 'differences, which need no working out', 'no-figure': 'intervals with no figure beside them', unnamed: 'figures not called a risk, rate or hazard ratio' },
    skipped: list => 'Left out: ' + [...new Set(list.map(s => summary.why[s.why]))].join('; ') + '.'
  };

  /* ---------- a pasted study, dropped onto the scale ---------- */

  // A name in the middle of a sentence: "Stroke" to "stroke", but not HIV, Covid or Crohn\u2019s
  const soft = s => /^[A-Z][a-z]/.test(s) && !/^(?:Alzheimer|Parkinson|Crohn|Covid|Hodgkin|Ebola|Zika|Lyme|Down)/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
  const NUMBERS = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
  const way = r => r.direction === 'extra' ? 'more' : 'fewer';
  const amount = r => (r.low < 1 ? 'under 1' : whole(r.low)) + ' to ' + whole(r.high) + ' ' + way(r) + ' in every 10,000';
  const mine = {
    button: (n, all) => n < all ? 'Drop ' + NUMBERS[n] + ' of them on the scale' : 'Drop them on the scale',
    title: n => 'One study, ' + NUMBERS[n] + ' headlines',
    line: n => whole(n) + ' people. The bigger the percentage, the bigger it\u2019s drawn.',
    note: 'Worked out from the numbers you pasted.',
    question: 'Which one sounds biggest?',
    falling: trial => 'Now each grain is one of 10,000 people' + (trial ? ' treated.' : '.'),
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
    endLabel: (claim, names) => names.trial ? (claim.direction === 'higher' ? 'people harmed' : 'people helped') + ', of every 10,000 treated'
      : (claim.direction === 'higher' ? 'more' : 'fewer') + ' with the outcome, of every 10,000',
    extreme: (r, names) => 'An extreme case' + (r.c / r.nc > 0.9 ? ': nearly everyone ' + names.had + '.' : '.'),
    each: (drawn, total) => 'Too many to draw one by one: ' + whole(drawn) + ' of the ' + whole(total) + ' results are shown.',
    band: (s, claim, names) => names.trial
      ? outer(s.helped[0], s.helped[1]) + ' of every 10,000 treated were ' + (claim.direction === 'higher' ? 'harmed' : 'helped')
      : outer(s.helped[0], s.helped[1]) + (claim.direction === 'higher' ? ' more' : ' fewer') + ' of every 10,000 ' + names.had,
    notTrial: 'Baseline was tested on randomized trials, and this story doesn\u2019t say it was one. So the difference may have another cause.',
    recovered: 'Worked out from the interval. The study\u2019s own numbers stay hidden until you check.',
    left: (now, before) => whole(now) + ' of ' + whole(before) + (now === 1 ? ' results still fits.' : ' results still fit.'),
    settled: total => total === 1 ? 'Only one result fits now.' : whole(total) + ' results still fit.',
    funnel: {
      all: 'possible tables', change: c => 'give ' + c.change + '% ' + c.direction, significance: 'pass the significance test',
      interval: 'have this interval', comparison: 'match the count', treated: 'match both counts', total: 'match the total'
    },
    published: (helped, inside) => 'The study\u2019s own counts say ' + whole(helped) + '. ' + (inside ? 'Inside Baseline\u2019s range.' : 'Outside Baseline\u2019s range.'),
    publishedNote: (trial, s, names) => 'Baseline said ' + outer(s.helped[0], s.helped[1]) +
      '. In the study, ' + counts(trial, trial, names) + '.',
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
    questionMore: 'And the same for the other group, if you have it.',
    fullHeadline(o) {
      const outcome = o.outcome || 'the outcome';
      const base = baseFor(Math.min(o.risk[0], o.treated[0])); // one base for both, so they compare
      const a = share(o.risk[0], o.risk[1], base), b = share(o.treated[0], o.treated[1], base);
      return 'In a study of ' + whole(o.people) + ' people, ' + outcome + ' happened to ' + (o.exact ? '' : 'about ') + a + ' ' + o.names.comparison +
        ', and ' + (o.exact ? '' : 'about ') + b + ' ' + o.names.treated + '.';
    }
  };

  B.words = {
    say,
    whole, up, people, outOf, share, risk, counts, treatedPer, changeText, notClear, fixFirst,
    problem, problems, lessCertain, agreeNote, summary, mine, soft
  };

  B.groupNames = {
    example: { comparison: 'without the treatment', treated: 'with the treatment', had: 'got sick', trial: true },
    sprint: { comparison: 'with standard treatment', treated: 'with intensive treatment', had: 'had a major heart problem', trial: true },
    own: { comparison: 'in the comparison group', treated: 'in the treated group', had: 'had the outcome', trial: true },
    other: { comparison: 'in the comparison group', treated: 'in the other group', had: 'had the outcome', trial: false }
  };
})(typeof window !== 'undefined' ? window : globalThis);
