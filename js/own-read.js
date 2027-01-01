/*
 * "Try your own headline", without the page: what the boxes mean, what stops them,
 * and what each step hands to the city. The maths is in count.js, recover.js and odds.js.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {}, W = B.words;

  // One plain number, such as "1,000", "0.5" or "7%". Anything else is NaN.
  function plain(s) {
    const found = /^\s*(\d{1,3}(?: \d{3})+|\d[\d,]*(?:\.\d{1,6})?|\.\d{1,6})\s*(?:%|percent|people|patients|women|men)?\s*$/i.exec(s);
    return found ? Number(found[1].replace(/[, ]/g, '')) : NaN;
  }

  /* ---------- the headline and its boxes ---------- */

  // What a headline puts in the boxes
  function fields(reading) {
    const r = reading, equal = r.people != null && r.nc == null;
    return {
      change: r.change || '',
      direction: (r.direction || 'lower') + (r.measure === 'odds' ? ' odds' : ''),
      nc: r.nc != null ? W.whole(r.nc) : equal ? W.whole(Math.ceil(r.people / 2)) : '',
      nt: r.nt != null ? W.whole(r.nt) : equal ? W.whole(Math.floor(r.people / 2)) : '',
      trial: B.isTrial(r.text || ''), rough: !!(r.adjusted || r.loose)
    };
  }

  // "Read as 9% lower risk, 10,063 people treated and 10,064 not, in a randomized trial."
  function how(typed) {
    const { change, nt, nc } = typed;
    if (!change && !nt && !nc) return '';
    const start = 'Read as ' + (change ? change + '% ' + typed.direction + (typed.direction.includes('odds') ? '' : ' risk') : 'no clear change');
    if (!nt && !nc) return start + '. It doesn\u2019t say how many people were in the study.';
    if (!nt) return start + ', ' + nc + ' people not treated. It doesn\u2019t say how many were treated.';
    if (!nc) return start + ', ' + nt + ' people treated. It doesn\u2019t say how many were in the other group.';
    return start + ', ' + nt + ' people treated and ' + nc + ' not' + (typed.trial ? ', in a randomized trial.' : '. It doesn\u2019t say it was a randomized trial.');
  }

  const STUDY = /9\d(?:\.\d+)?\s?(?:%|per\s?cent)\s*(?:CI\b|confidence|credible)/i;
  const isStudy = text => STUDY.test(text) || text.length > 600;
  const NO_NUMBER = ['points', 'absolute'], CHANGE = ['change', 'direction'];

  /*
   * Returns { problem, words, box, opens } or { claim, names, kind, text, adjusted }.
   *   box    the field to fix, when there is one
   *   opens  the fields to show, and no others
   *   kind   'helped' or 'harmed' for a randomized trial, 'neutral' for anything else
   */
  function check(reading, typed) {
    const r = reading, story = r.text || '';
    if (isStudy(story)) {
      return { problem: 'study', words: 'This looks like part of a study, not a headline. Check its printed numbers instead, so nothing gets misread.' };
    }
    const change = plain(typed.change) >= 0 ? typed.change.replace(/[^\d.]/g, '') : '';
    const nc = Math.round(plain(typed.nc)), nt = Math.round(plain(typed.nt)), given = v => v > 0;
    const [direction, odds] = typed.direction.split(' ');
    let problem = r.problem;
    if (change && given(nc) && given(nt) && !NO_NUMBER.includes(r.problem)) {
      problem = Number(change) <= 0 ? 'no-change' : Number(change) > 100 && direction === 'lower' ? 'over-100'
        : nc + nt < 4 || nc < 2 || nt < 2 ? 'too-few' : nc + nt > B.MAX_PEOPLE ? 'too-many' : null;
    } else if (typed.change.trim() && !change) {
      return { problem: 'not-a-number', words: W.problems['not-a-number'], box: 'change', opens: CHANGE };
    } else if (change && ['no-people', 'two-figures', 'direction', 'level', null].includes(problem)) problem = given(nc) || given(nt) ? 'one-group' : 'no-people';
    else if (!problem) problem = 'no-change';
    if (problem) {
      const box = ['two-figures', 'direction', 'level'].includes(problem) ? 'change' : problem === 'no-people' ? 'nt' : problem === 'one-group' ? (given(nt) ? 'nc' : 'nt') : undefined;
      return { problem, words: W.problem(Object.assign({}, r, { problem })), box, opens: box === 'change' ? CHANGE : box ? ['nt', 'nc'] : [] };
    }

    const claim = B.makeClaim({
      change: change.replace(/^0+(?=\d)/, '').replace(/^\./, '0.'), direction, measure: odds || null, nc, nt,
      loose: typed.rough, within: change === r.change ? r.within : null, significance: r.significance
    });
    claim.equalAssumed = !!(r.assumed && r.assumed.groups) && nc + nt === r.people && Math.abs(nc - nt) <= 1;
    if (!B.count(claim).total) return { problem: 'no-fit', words: W.problems['no-fit'] };
    const good = B.isGood(story), names = Object.assign({}, B.groupNames[typed.trial ? 'own' : 'other'], good ? { neutral: true } : {});
    return { claim, names, text: story, adjusted: !!r.adjusted, kind: !typed.trial || good ? 'neutral' : direction === 'higher' ? 'harmed' : 'helped' };
  }

  /* ---------- the slider ---------- */

  /*
   * One real result for each stop, evenly spaced by how many times bigger the number gets.
   * points is what the sky draws, all is B.count(claim).
   */
  function stops(points, all, n) {
    const { nc, nt } = points, low = Math.log2(all.least.helped), high = Math.log2(all.most.helped), step = (high - low) / (n - 1) || 1;
    const best = new Int32Array(n).fill(-1), off = new Float64Array(n).fill(Infinity);
    for (let i = 0; i < points.n; i++) {
      const at = (points.x[i] - low) / step, k = Math.min(n - 1, Math.max(0, Math.round(at))), d = Math.abs(at - k);
      if (d < off[k]) { off[k] = d; best[k] = i; }
    }
    const list = [];
    for (let k = 0; k < n; k++) {
      const i = best[k], last = list[k - 1];
      const r = k === 0 ? all.least : k === n - 1 ? all.most : i < 0 ? last : { c: points.c[i], t: points.t[i] };
      const helped = B.per10k(r.c, nc, r.t, nt);
      list.push(last && helped < last.helped ? last : { c: r.c, t: r.t, helped });
    }
    return list;
  }

  /* ---------- what the city shows ---------- */

  // One number when both ends round to it. Otherwise never narrower than it was worked out.
  const ends = ([low, high]) => Math.round(low) === Math.round(high) ? [Math.round(low)] : [Math.floor(low + 1e-9), Math.ceil(high - 1e-9)];
  const few = (v, first) => v < 1 ? (first ? 'Under 1' : 'under 1') : W.whole(v);

  // A rough range, widened to round numbers that suit its width: 1,155 to 2,004 is 1,100 to 2,100
  function rough([low, high]) {
    const by = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, high - low))))), a = Math.floor(low / by) * by, b = Math.ceil(high / by) * by;
    return Math.round(low) === Math.round(high) ? W.whole(low) : few(a) + ' to ' + W.whole(b);
  }

  // For one result { c, t }, or for a range { risk, treated, helped }. Out of 10,000 people treated.
  function people(read, r) {
    const { nc, nt, direction } = read.claim, more = direction === 'higher', middle = s => (s[0] + s[1]) / 2;
    const even = more ? (r.risk ? middle(r.risk) : r.c / nc) : (r.treated ? middle(r.treated) : r.t / nt);
    const [low, high] = r.helped && r.helped.length ? r.helped : Array(2).fill(B.per10k(r.c, nc, r.t, nt));
    const [changed, top = changed] = ends([low, high]), maybe = top - changed;
    return { still: Math.max(0, Math.min(Math.round(even * 10000), 10000 - changed - maybe)), changed, maybe, kind: read.kind };
  }

  /* ---------- the interval ---------- */

  const no = (problem, ask) => ({ problem, words: W.problems[problem], ask: !!ask });
  // The interval stands in for "p is below 0.05", so a result that only just misses that still counts.
  const fitting = (claim, clues) => B.count(Object.assign({}, claim, { significance: 'any' }), clues);

  /*
   * Returns one of
   *   { problem, words, ask }        refused. ask is true when the count would still settle it
   *   { none, parts }                the interval includes no change, so no one is called helped
   *   { k, found, parts, helped, left }
   */
  function interval(text, read) {
    const { claim } = read, k = B.readInterval(text, claim);
    if (!k) return no('not-an-interval');
    if (k.rough) return no('too-coarse', true);
    if (B.isPooled(read.text)) return no('pooled');
    if (read.adjusted) k.adjusted = true;
    return solve(k, read);
  }
  function solve(k, read) {
    const { claim } = read, found = B.workBack(claim, k, { measure: claim.measure === 'odds' ? 'odds' : null, cluster: B.isCluster(read.text), assumed: claim.equalAssumed });
    if (found.problem) return no(found.problem, ['cluster', 'wrong-method'].includes(found.problem));
    if (found.crosses) return { none: true, k, found, parts: found.risks.map(risk => ({ risk })) };
    const left = fitting(claim, [k]), answer = B.answerParts(claim, k, found, left);
    return { k, found, left, parts: answer.parts, helped: answer.helped };
  }

  // What to doubt, in the order a careful reader would ask
  function doubts(read, got) {
    const why = got.found.reasons.length || got.left.total ? got.found.reasons : ['no-pair'];
    return [chance(read, got), why.length ? W.lessCertain(why) : '', why.includes('no-pair') ? W.say.noPair : '', read.names.trial ? '' : W.say.notTrial].filter(Boolean).join(' ');
  }

  // Chance is the bigger doubt, and the range doesn't cover it. Same numbers as W.say.chance, in fewer words.
  function chance(read, got) {
    const found = Object.assign({}, got.found, { risks: got.parts.map(p => p.risk) }); // the starting risks on the page
    const m = /from (.+?) to (.+?) in every/.exec(W.say.chance(found, got.k, read.claim, got.helped));
    return 'This range covers rounding and the formulas, not chance. Across these starting risks, the study\u2019s own interval allows ' + m[1] + ' to ' + m[2] + ' ' + word(read) + '.';
  }
  const word = read => ({ helped: 'helped', harmed: 'harmed' })[read.kind] || (read.claim.direction === 'higher' ? 'more' : 'fewer');

  /*
   * The key to the city, for what people() gave. r is the same range it was given, if it was one,
   * because the windows can only show its middle. Returns [{ part, text }].
   * Only a randomized trial can say who was helped or harmed.
   */
  function key(read, p, r) {
    const more = read.claim.direction === 'higher', had = read.names.had, even = r && (more ? r.risk : r.treated), about = even && rough(even.map(v => v * 10000));
    const rows = [{ part: 'changed', text: few(p.changed, true) + ' ' + word(read) }];
    if (p.maybe) rows.push({ part: 'maybe', text: 'Up to ' + W.whole(p.maybe) + ' more ' + (p.kind === 'neutral' ? 'on top' : word(read)) });
    if (p.still != null) rows.push({ part: 'still', text: (about && about.includes(' to ') ? 'About ' + about : W.whole(p.still)) + ' ' + had + (p.kind === 'neutral' ? ' either way' : more ? ' anyway' : ' even so') });
    return rows;
  }

  // What the headline could have said
  function sentence(read, got, exact) {
    const { claim, names } = read, had = names.had + (read.outcome ? ' (' + W.soft(read.outcome) + ')' : ''), about = exact ? '' : 'about ', list = ends(got.helped);
    // "107 to 209 of every 10,000 treated were helped"
    const band = list.map(v => few(v)).join(' to ') + W.say.band({ helped: got.helped }, claim, names).replace(/^.+? to [\d,]+/, '');
    const start = 'In a study of ' + W.whole(claim.people) + ' people, ', [one] = got.parts;
    if (got.parts.length > 1) {
      return start + 'either ' + W.eitherShare(got.parts.map(p => p.risk)) + ' ' + names.comparison + ' ' + had + '. Whichever it was, ' + band + '.';
    }
    const base = W.baseFor(Math.min(...[one.risk[0], one.treated[0], 1].filter(v => v > 0))); // one base for both, so they compare
    return start + about + W.share(one.risk[0], one.risk[1], base) + ' ' + names.comparison + ' ' + had + ', and ' + about + W.share(one.treated[0], one.treated[1], base) + ' ' + names.treated + ' did. So ' + band + '.';
  }

  /* ---------- the count someone sent back ---------- */

  function answer(typed, typedOf, read) {
    const { claim } = read;
    let text = String(typed).trim(), of = plain(typedOf);
    const pair = /^(.+?)\s*(?:\/|\bout of\b|\bof\b|\bin\b)(?:\s+every)?\s*(.+)$/i.exec(text); // "100 of 10,000" in one box
    if (pair && plain(pair[1]) >= 0 && plain(pair[2]) > 0) { text = pair[1].trim(); of = plain(pair[2]); }
    const percent = /%|percent/i.test(text), n = plain(text);
    if (!(n >= 0) || (percent ? n > 100 : !(of > 0) || n > of)) return { problem: 'count', words: 'Type how many people had the outcome, such as 100 of ' + W.whole(claim.nc) + '.' };
    let low, high;
    if (percent) {
      const half = 0.5 * Math.pow(10, -(text.replace(/[^\d.]/g, '').split('.')[1] || '').length);
      low = Math.max(1, Math.ceil((n - half) / 100 * claim.nc)); high = Math.ceil((n + half) / 100 * claim.nc) - 1;
    } else {
      low = Math.floor(n / of * claim.nc + 1e-9); high = Math.ceil(n / of * claim.nc - 1e-9);
    }
    const clue = { kind: 'comparison', low, high }, left = B.count(claim, [clue]);
    if (!left.total) {
      return { problem: 'no-match', words: W.whole(n) + (percent ? '%' : ' of ' + W.whole(of)) + ' doesn\u2019t fit this headline. The study may have adjusted its figure, or the count may be for a different outcome.' };
    }
    return { clue, left, helped: [left.least.helped, left.most.helped], parts: [{ risk: left.risk, treated: left.treated }] };
  }

  // A count that fits, to show what an answer does
  function sampleAnswer(read, all) {
    const { claim } = read, aim = Math.max(1, Math.round(claim.nc / 100));
    return B.count(claim, [{ kind: 'comparison', low: aim, high: aim }]).total ? aim : B.nearest(claim, Math.sqrt(all.least.helped * all.most.helped)).c;
  }

  B.own = { plain, fields, how, isStudy, check, stops, ends, people, interval, solve, fitting, doubts, chance, key, sentence, answer, sampleAnswer };
})(typeof window !== 'undefined' ? window : globalThis);
