/*
 * "Paste a study", without the page. B.readStudy finds the numbers in the text. This file cuts the
 * text where they stand, says which boxes still need a person, and hands the checked numbers to the
 * same maths a headline gets. Nothing is worked out from numbers that don't fit each other.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {}, W = B.words, O = B.own;

  // Every box, with how it's named in a sentence
  const NAMES = {
    ratio: 'the ratio', low: 'the low end of the interval', high: 'the high end of the interval', p: 'the p-value',
    nt: 'how many were treated', nc: 'how many were in the comparison group', et: 'how many treated people had it', ec: 'how many others had it',
    type: 'the kind of ratio', trial: 'if people were put in groups by chance'
  };
  const NEEDED = ['ratio', 'low', 'high', 'nt', 'nc'];

  /*
   * The text in order, cut at every number: [{ text, start, end, number, field }].
   * field is the box a number belongs to, from spans = { ratio: [start, end], ... }.
   */
  function cut(text, spans) {
    const marks = [], out = [];
    for (const [field, at] of Object.entries(spans || {})) {
      if (at && at[0] >= 0 && at[1] > at[0] && at[1] <= text.length) marks.push({ field, start: at[0], end: at[1] });
    }
    for (const m of text.matchAll(/\d+(?:[,\u202f\u00a0]\d{3})+(?:\.\d+)?|\d+(?:[.\u00b7]\d+)?|[.\u00b7]\d+/g)) marks.push({ start: m.index, end: m.index + m[0].length });
    // What the reader found comes first, and then nothing overlaps it
    marks.sort((a, b) => !!b.field - !!a.field || a.start - b.start);
    const kept = [];
    for (const m of marks) if (!kept.some(k => m.start < k.end && k.start < m.end)) kept.push(m);
    let from = 0;
    const plain = to => { if (to > from) out.push({ text: text.slice(from, to), start: from, end: to }); };
    for (const m of kept.sort((a, b) => a.start - b.start)) {
      plain(m.start);
      out.push(Object.assign({ text: text.slice(m.start, m.end), number: true }, m));
      from = m.end;
    }
    plain(text.length);
    return out;
  }

  /*
   * One result from the reader, as boxes: { values, ask, spans, level }. What it isn't sure of stays
   * empty, so a guess never looks like something it read.
   */
  function boxes(r, randomized) {
    const level = r.level && Number(r.level) !== 95 ? Number(r.level) : 95;
    const unsure = new Set((r.ask || []).filter(k => NAMES[k]));
    if (level !== 95) { unsure.add('low'); unsure.add('high'); }
    const given = k => r[k] != null && r[k] !== '' && !unsure.has(k);
    const values = { outcome: r.outcome || '', type: given('type') ? r.type : 'hazard', trial: randomized === true };
    for (const k of ['ratio', 'low', 'high', 'p']) values[k] = given(k) ? String(r[k]) : '';
    for (const k of ['nt', 'nc', 'et', 'ec']) values[k] = given(k) ? W.whole(Number(r[k])) : '';
    const ask = Object.keys(NAMES).filter(k => NEEDED.includes(k) ? !values[k] : k === 'type' && unsure.has(k));
    if (randomized == null) ask.push('trial');
    return { values, ask, level, spans: Object.fromEntries(Object.entries(r.spans || {}).filter(([k]) => values[k] && NAMES[k])) };
  }

  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  // What to do next, in one or two sentences
  // "Left out: 0.72, which has a 90% interval."
  function leftOut(skipped) {
    const by = new Map();
    for (const r of skipped || []) if (r.reason === 'level' && r.ratio) by.set(r.level, (by.get(r.level) || []).concat(String(r.ratio)));
    const and = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1];
    return by.size ? 'Left out: ' + [...by].map(([level, l]) => and(l) + (l.length > 1 ? ', which have ' + level + '% intervals' : ', which has a ' + level + '% interval')).join(', and ') + '.' : '';
  }

  function asks(ask, level) {
    if (level && level !== 95) return 'This result has a ' + level + '% interval, and Baseline works with 95% ones. If the study gives a 95% interval too, put it in the two boxes.';
    const names = ask.map(k => NAMES[k]);
    if (!names.length) return 'Check these against the text. To fix one, click its box, then the right number.';
    return 'I\u2019m not sure of ' + (names.length > 3 ? names.length + ' of these' : list(names)) + '. Click ' + (names.length > 1 ? 'each' : 'the') + ' box, then ' + (names.length > 1 ? 'its' : 'the') + ' number in the text.';
  }

  const refuse = (problem, words, box) => ({ problem, words, box });

  /*
   * What's in the boxes, worked out. Returns { problem, words, box } or
   * { read, got, printed }, where read and got are what own-read.js makes of a headline and its interval.
   */
  function solve(v) {
    const L = W.printed, r = B.readRow({ name: v.outcome, ratio: v.ratio, low: v.low, high: v.high, p: v.p });
    if (r.empty) return refuse('missing', L.problems.missing, 'ratio');
    if (r.problem) return refuse(r.problem, L.problems[r.problem], r.field);
    const nt = O.plain(v.nt), nc = O.plain(v.nc);
    for (const [box, n] of [['nt', nt], ['nc', nc]]) if (!(Number.isInteger(n) && n >= 2)) return refuse('size', L.problems.size, box);
    if (nt + nc > B.MAX_PEOPLE) return refuse('too-many', W.problems['too-many'], 'nt');

    const odds = v.type === 'odds', [row] = B.workOut([r], { nc, nt }, { measure: odds ? 'odds' : null });
    if (row.state === 'misprint') return refuse('misprint', W.agreeNote(row) + ' Check it against the text.', row.agree.odd.length === 1 ? row.agree.odd[0] : 'ratio');
    if (row.state === 'unusable') return refuse(row.problem, W.problems[row.problem], 'low');

    const claim = B.makeClaim({ change: r.change, direction: r.direction, measure: odds ? 'odds' : null, nc, nt, within: r.interval.each.ratio < 2 ? 5 : null, significance: 'any' });
    const good = !r.name || B.isGood(r.name); // with no name, no one can say which way is better
    const read = {
      claim, outcome: O.happenedTo(r.name) ? '' : r.name, text: '', adjusted: false,
      names: Object.assign({}, B.groupNames[v.trial ? 'own' : 'other'], good ? { neutral: true } : {}, O.happenedTo(r.name) ? { had: O.happenedTo(r.name) } : {}),
      kind: !v.trial || good ? 'neutral' : r.direction === 'higher' ? 'harmed' : 'helped'
    };
    const got = O.solve(r.interval, read);
    if (got.problem) return refuse(got.problem, got.words, 'low');
    if (!got.none) claim.significance = 'yes'; // the same stars a headline gets
    return { read, got, printed: got.none ? '' : printed(O.plain(v.et), nt, O.plain(v.ec), nc, got, read) };
  }

  // The study's own counts, when it prints them: the answer, checked in the open
  function printed(et, nt, ec, nc, got, read) {
    if (!(Number.isInteger(et) && Number.isInteger(ec) && et <= nt && ec <= nc)) return '';
    const more = et / nt - ec / nc, people = Math.round(Math.abs(more) * 10000), [low, high] = got.helped;
    const same = (more > 0) === (read.claim.direction === 'higher'), inside = same && people >= Math.floor(low) && people <= Math.ceil(high);
    return 'The study\u2019s own counts, ' + W.whole(et) + ' of ' + W.whole(nt) + ' and ' + W.whole(ec) + ' of ' + W.whole(nc) + ', give ' + W.whole(people) +
      ' of every 10,000. That\u2019s ' + (inside ? 'inside this range.' : 'outside this range, so they may be for another time or outcome.');
  }

  B.study = { cut, boxes, asks, leftOut, solve };
})(typeof window !== 'undefined' ? window : globalThis);
