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

  // Group names: "with standard treatment" follows "had it";
  // "in the comparison group" follows "people".
  const inGroup = name => /^in /.test(name);

  // "About 6 to 8 in every 100 people had it with standard treatment."
  function risk(low, high, name) {
    const s = 'About ' + share(low, high) + ' people ';
    return inGroup(name) ? s + name + ' had it.' : s + 'had it ' + name + '.';
  }

  // "24 of 10,000 had it without the treatment, 12 of 10,000 with the treatment"
  function counts(r, claim, names) {
    const one = (n, of, name) => whole(n) + ' of ' + whole(of) + ' ' + name;
    const had = inGroup(names.comparison) ? '' : 'had it ';
    return one(r.c, claim.nc, had + names.comparison) + ', ' + one(r.t, claim.nt, names.treated);
  }

  const helpedWord = claim => claim.direction === 'higher' ? 'harmed' : 'helped';
  const eachWord = claim => claim.direction === 'higher' ? 'for each extra case' : 'for each one helped';
  const treatedPer = (r, claim) => up(r.treatedPer) + ' treated ' + eachWord(claim);

  // "50% lower" with how it was read
  function changeText(claim) {
    const points = (claim.hi - claim.lo) / 2 / claim.scale * 100;
    const wide = points > 0.5 ? ', give or take ' + (+points.toFixed(2)) + ' points' : '';
    return claim.change + '% ' + claim.direction + wide;
  }

  const problems = {
    'empty': 'Type or paste a headline that gives a percentage and a number of people.',
    'no-change': 'I can\u2019t find how big the change is. Try \u201ccuts risk by 50%, 20,000 people\u201d.',
    'no-people': 'The story doesn\u2019t say how many people. Without that there\u2019s no upper limit. Try 1,000, 20,000 or 100,000 to see how much it matters.',
    'odds': 'Odds and risk aren\u2019t the same number. Baseline counts risk, so look for a relative risk or a percentage.',
    'too-few': 'A study needs at least 4 people here.',
    'too-many': 'Baseline counts studies of up to 1,000,000 people.',
    'over-100': 'A risk can\u2019t fall by more than 100%. Check the figure in the story.',
    'no-fit': 'No pair of counts gives this change with this many people. The study may have adjusted its result, or split its groups differently.',
    'not-a-number': 'Type one number for the change, such as 50 or 7.5.',
    'not-an-interval': 'That needs a low end and a high end, such as 0.64 to 0.89.',
    'ratio-outside': 'The headline\u2019s figure falls outside this interval. It may belong to a different result, or one of them may be a misprint.',
    'too-coarse': 'This interval is printed too roughly to work back from. Ask for the count instead.',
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
    endLabel: claim => (claim.direction === 'higher' ? 'more people had it' : 'people helped') + ', of every 10,000 treated',
    extreme: r => 'An extreme case' + (r.c / r.nc > 0.9 ? ': nearly everyone had it.' : '.'),
    each: (drawn, total) => 'Too many to draw one by one: ' + whole(drawn) + ' of the ' + whole(total) + ' results are shown.',
    band: (s, claim) => outer(s.helped[0], s.helped[1]) + ' of every 10,000 treated ' + (claim.direction === 'higher' ? 'had it because of the treatment' : 'were helped'),
    recovered: 'Worked out from the interval. The study\u2019s own numbers stay hidden until you check.',
    settled: total => total === 1 ? 'Only one result fits now.' : whole(total) + ' results still fit.',
    funnel: {
      all: 'possible tables', change: c => 'give ' + c.change + '% ' + c.direction, significance: 'pass the significance test',
      interval: 'have this interval', comparison: 'match the count', treated: 'match both counts', total: 'match the total'
    },
    published: (helped, inside) => 'The study\u2019s own counts say ' + whole(helped) + '. ' + (inside ? 'Inside our range.' : 'Outside our range.'),
    publishedNote: (trial, s, names) => 'Our answer was ' + outer(s.helped[0], s.helped[1]) +
      '. In the study, ' + counts(trial, trial, names) + '.',
    noDifference: 'This study found no clear difference.',
    question: (claim) => 'Out of the ' + whole(claim.nc) + ' people in the comparison group, how many had the outcome, and over how long?',
    questionMore: 'And the same for the treated group, if you have it.',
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
    whole, up, people, outOf, share, risk, counts, helpedWord, eachWord, treatedPer, changeText,
    problem, problems, lessCertain
  };

  B.groupNames = {
    example: { comparison: 'without the treatment', treated: 'with the treatment' },
    sprint: { comparison: 'with standard treatment', treated: 'with intensive treatment' },
    own: { comparison: 'in the comparison group', treated: 'in the treated group' }
  };
})(typeof window !== 'undefined' ? window : globalThis);
