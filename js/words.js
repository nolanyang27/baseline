/*
 * Every sentence and number format on the page, in one place.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};

  const whole = n => Math.round(n).toLocaleString('en-US');
  const up = n => Math.ceil(n - 1e-9).toLocaleString('en-US'); // "treated for each one" rounds up
  const plural = (n, one, many) => whole(n) + ' ' + (Math.round(n) === 1 ? one : many);

  // "6 to 8 in every 100", with a base that keeps small risks readable.
  function outOf(low, high) {
    const base = low >= 0.02 ? 100 : low >= 0.002 ? 1000 : low >= 0.0002 ? 10000 : 1000000;
    const a = Math.round(low * base), b = Math.round(high * base);
    return { a, b, base, range: a === b ? whole(a) : whole(a) + ' to ' + whole(b) };
  }
  const share = (low, high) => {
    const r = outOf(low, high);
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

  // "24 of 10,000 had it without the treatment, 12 of 10,000 with the treatment."
  function counts(r, claim, names) {
    const one = (n, of, name) => inGroup(name)
      ? whole(n) + ' of ' + whole(of) + ' ' + name
      : whole(n) + ' of ' + whole(of) + ' ' + name;
    return one(r.c, claim.nc, names.comparison) + ', ' + one(r.t, claim.nt, names.treated);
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

  B.words = {
    whole, up, plural, outOf, share, risk, counts, helpedWord, eachWord, treatedPer, changeText,
    problem, problems, lessCertain
  };

  B.groupNames = {
    example: { comparison: 'without the treatment', treated: 'with the treatment' },
    sprint: { comparison: 'with standard treatment', treated: 'with intensive treatment' },
    own: { comparison: 'in the comparison group', treated: 'in the treated group' }
  };
})(typeof window !== 'undefined' ? window : globalThis);
