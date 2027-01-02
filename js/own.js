/*
 * "Try your own headline", step by step over the city:
 *   read      the headline, and how it was read
 *   range     every result that fits, with a slider that changes the city
 *   interval  the study's 95% interval, and then the answer
 *   ask       the question to send when there isn't one, and then the answer
 * What each step works out is in own-read.js. The city is City.people, City.sky and City.keep.
 */
(function () {
  'use strict';
  const B = window.Baseline, W = B.words, O = B.own, L = B.link, say = W.say;
  const $ = id => document.getElementById(id), box = $('own');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const STOPS = 301;

  // Real trials, in real.js: a button for each of the first few, and one more that goes through the rest
  const EXAMPLES = B.real, BUTTONS = 4;

  let reading = null;  // what parse.js made of the headline
  let read = null;     // the claim, its names and kind
  let all = null, points = null, stops = [], shown = null; // every result, the stars, the slider, and what the city shows
  let here = false, sweep = 0;

  /* ---------- the city ---------- */

  // The page works the same without it
  const city = (name, ...args) => { if (here && window.City && window.City[name]) window.City[name](...args); };
  let kept = null;
  function people(p) { shown = p; city('people', p); }
  function sky(p) { points = p; kept = null; city('sky', p); }
  function keep(bytes) { kept = bytes; city('keep', bytes || new Uint8Array(points.n)); }

  // The stars keep clear of the card, whatever its width
  function aim() { city('arch', 'own', (box.querySelector('.own-card').getBoundingClientRect().right + 44) / innerWidth * 2 - 1); }
  addEventListener('resize', aim);

  // Until there are stars to show, the city spells the headline's percentage
  function spell() {
    const n = String(typed().change || '').replace('%', '').trim();
    shown = null;
    if (/^\d{1,3}(\.\d)?$/.test(n)) { city('sign', n + '%'); city('go', 'billboard'); } else people({ still: 0, changed: 0, maybe: 0, kind: 'neutral' });
  }

  // The scene is on screen: give the city back what this scene was showing
  function enter() {
    const back = !here;
    here = true;
    aim();
    if (!back) return;
    if (points) { city('sky', points); if (kept) city('keep', kept); }
    if (shown) city('people', shown); else spell(); // an answer opened from a link was worked out before the city was here
  }
  function leave() { here = false; cancelAnimationFrame(sweep); }

  /* ---------- moving between steps ---------- */

  const text = (id, s) => { $(id).textContent = s; };
  const part = name => box.querySelector('.own-step[data-step="' + name + '"]');
  function go(name, focus) {
    cancelAnimationFrame(sweep);
    message('');
    box.dataset.step = name;
    for (const s of box.querySelectorAll('.own-step')) s.hidden = s.dataset.step !== name;
    aim();
    const at = focus || part(name).querySelector('[tabindex="-1"]');
    if (at) at.focus({ preventScroll: true });
    land(name);
  }
  function land(name) {
    // When the top of the card is out of sight, a new step starts where it can be seen
    const top = box.querySelector('.own-card').getBoundingClientRect().top;
    // On a phone or an upright tablet the sky is above the card, so the steps about the stars start with the sky in view.
    const phone = innerWidth <= 760 || innerWidth < innerHeight * .9, bottom = box.querySelector('.own-card').getBoundingClientRect().bottom, sky = !phone ? 0 : name === 'range' ? .42 : name === 'answer' ? .34 : 0;
    if (top < innerHeight * Math.max(0, sky - .02) || !phone && top > 96 && bottom > innerHeight) scrollBy({ top: top - (sky ? innerHeight * sky : phone ? innerHeight * .25 : 88), behavior: still.matches ? 'instant' : 'smooth' });
  }
  function message(s, input) {
    $('own-study').hidden = $('own-said').hidden = true;
    for (const f of box.querySelectorAll('[aria-invalid]')) f.removeAttribute('aria-invalid');
    for (const m of box.querySelectorAll('[data-message]')) { m.hidden = !s || m.closest('.own-step').hidden; m.textContent = s || ''; }
    if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); }
  }
  for (const b of box.querySelectorAll('[data-back]')) b.addEventListener('click', () => b.dataset.back === 'read' ? home() : range());

  /* ---------- 1. the headline ---------- */

  const BOXES = { change: 'own-change', direction: 'own-direction', nc: 'own-nc', nt: 'own-nt', trial: 'own-trial', rough: 'own-rough' };
  const typed = () => Object.fromEntries(Object.entries(BOXES).map(([k, id]) => [k, $(id).type === 'checkbox' ? $(id).checked : $(id).value]));
  const example = () => EXAMPLES.find(e => e.text === $('own-text').value.trim());

  // Every box, or only the ones named. While one is asked for, the examples make room for it.
  function openFields(open, only) {
    $('own-fields').hidden = !open;
    for (const [k, id] of Object.entries(BOXES)) $(id).closest('label').hidden = !!only && !only.includes(k);
    $('own-read').classList.toggle('is-open', open);
    $('own-edit').setAttribute('aria-expanded', open && !only);
    text('own-edit', open && !only ? 'Done' : 'Change');
  }
  const pickable = () => !!(reading && reading.figures);
  function how() {
    const s = O.how(typed(), reading);
    $('own-how').hidden = !s;
    text('own-nt-name', $('own-trial').checked ? 'People treated' : 'Group in the headline'); // no one is "treated" with coffee
    text('own-how-text', s);
    const f = typed();
    const lost = !f.change && !pickable() && (reading.text || '').length > 12;
    const nice = O.good(reading.text); // "50% more smokers quit" isn't a risk, and no usual rate fits it
    for (const o of $('own-direction').options) if (!o.value.includes('odds')) o.textContent = o.value + (nice ? ' chance' : ' risk');
    $('own-usual').hidden = nice || O.crisis(reading.text) || !f.change && O.asked(reading) || f.change === reading.change && O.passing(reading) || !(f.change && !f.nt && !f.nc && !reading.spare || lost); // no number of people, or no percentage, so nothing to count
    text('own-usual', lost ? 'What to ask instead' : 'Use the usual rate');
    // Two percentages in one headline: a button for each
    const pick = !typed().change && !O.crisis(reading.text) && reading.figures || [];
    $('own-figures').hidden = !pick.length;
    $('own-figures-row').replaceChildren(...pick.map(f => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'own-btn';
      b.textContent = O.label(f);
      b.addEventListener('click', () => { reading.picked = f; $('own-change').value = f.change; $('own-direction').value = f.direction; how(); $('own-read').requestSubmit(); });
      return b;
    }));
    if (!points) spell();
  }
  let sized = false; // were the group sizes typed, seen in the boxes, or in the link?
  let held = ''; // an interval typed before the group sizes were known
  let told = false; // has the visitor, or the link they opened, said what the group sizes are?
  function readIt() {
    told = sized = false; held = '';
    reading = B.parse($('own-text').value);
    for (const [k, v] of Object.entries(O.fields(reading))) if (typeof v === 'boolean') $(BOXES[k]).checked = v; else $(BOXES[k]).value = v;
    for (const b of $('own-examples').querySelectorAll('[data-text]')) b.setAttribute('aria-pressed', b.dataset.text === $('own-text').value.trim());
    how();
    message('');
    inView();
  }
  // On a phone the examples push the button off the screen, so a headline of your own takes their place
  const inView = () => { $('own-read').classList.toggle('is-typed', !!$('own-text').value.trim() && !$('own-examples').querySelector('[aria-pressed=true]')); };
  const load = e => { linked(false); $('own-text').value = e.text; readIt(); openFields(false); };
  for (const e of EXAMPLES.slice(0, BUTTONS)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = e.label;
    b.dataset.text = e.text;
    b.addEventListener('click', () => load(e));
    $('own-examples').append(b);
  }
  let next = BUTTONS;
  const another = document.createElement('button');
  another.type = 'button';
  another.textContent = 'Another trial';
  another.addEventListener('click', () => { load(EXAMPLES[next]); next = next + 1 < EXAMPLES.length ? next + 1 : BUTTONS; });
  $('own-examples').append(another);
  const story = document.createElement('button');
  story.type = 'button';
  story.textContent = 'October 1995, double';
  story.dataset.text = B.usually.STORY;
  story.addEventListener('click', () => { load({ text: B.usually.STORY }); usual(false); });
  $('own-examples').prepend(story);
  $('own-text').addEventListener('input', e => { linked(false); readIt(); openFields(false); if (/paste|drop/i.test(e.inputType || '')) $('own-read').querySelector('.own-go[type=submit]').scrollIntoView({ block: 'nearest', behavior: still.matches ? 'instant' : 'smooth' }); });
  $('own-text').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('own-read').requestSubmit(); } });
  $('own-edit').addEventListener('click', () => { message(''); openFields($('own-edit').getAttribute('aria-expanded') === 'false'); });
  $('own-fields').addEventListener('input', () => { if (!$('own-trial').checked) reading.said = false; how(); message(''); });
  // One total and an interval: the group sizes are missing. A randomized trial nearly always splits people in half.
  const halves = said => {
    reading.said = said;
    const f = O.fields(reading);
    $('own-nt').value = f.nt; $('own-nc').value = f.nc; $('own-trial').checked = said;
  };
  const askTrial = words => {
    const maybe = O.couldBeTrial(reading);
    message(words + (maybe ? ' ' + W.problems['maybe-trial'] : ''), $('own-nt'));
    $('own-said').hidden = !maybe;
  };
  $('own-said').addEventListener('click', () => { halves(true); openFields(false); how(); $('own-read').requestSubmit(); });

  const NARROW = $('own-narrow').textContent;
  $('own-read').addEventListener('submit', e => {
    e.preventDefault();
    // Enter pressed while the page is still scrolling here would stop it on another scene
    if (box.getBoundingClientRect().top > innerHeight * .2) box.scrollIntoView({ behavior: 'instant', block: 'start' });
    const r = O.check(reading, typed());
    if (r.problem === 'crisis') { usual(false); return; } // before anything else: no number, and who to call
    if (r.problem === 'study') { // its text goes along, and each number is picked there by hand
      message(r.words);
      $('own-study').href = L.make(new URL('check.html', location.href).href, { headline: $('own-text').value });
      $('own-study').hidden = false;
      $('own-study').focus();
      return;
    }
    if (r.problem === 'both') { bothCounts(B.counts.answer($('own-text').value)); return; }
    if (r.problem === 'two-figures' && reading.figures) { message(r.words); $('own-figures-row').firstChild.focus(); return; }
    if (r.problem === 'no-people' && $('own-fields').hidden && !O.carried(reading)) { usual(false); return; } // most headlines: no interval and nothing to count, so the usual rate
    if (O.asked(reading) && r.problem === reading.problem) { if (r.box) openFields(true, r.opens); message(r.words, r.box ? $(BOXES[r.box]) : $('own-text')); return; }
    if (r.problem && B.usually.other($('own-text').value)) { usual(false); return; } // a change over time, or an amount: what to ask
    if (r.problem === 'too-many') { usual(false); return; } // too many to count here, and the usual rate doesn't need the number
    if (r.problem) {
      if (r.box) openFields(true, r.opens);
      if (r.problem === 'uneven') askTrial(r.words); else message(r.words, r.box ? $(BOXES[r.box]) : $('own-text'));
      return;
    }
    // Sizes that aren't plain are a guess. They go in the boxes, and the next press says they're right.
    if ($('own-fields').hidden && !told && O.unsure(reading, r)) { openFields(true, ['nt', 'nc']); message(W.sure, $('own-nt')); return; }
    if (!$('own-fields').hidden || sized) r.claim.equalAssumed = false; // typed or seen, so not a guess
    const clue = O.carried(reading) || held, got = clue && O.interval(clue, r), clash = O.eventsNote(reading, r, got);
    if ($('own-fields').hidden && !told && clash) { openFields(true, ['nt', 'nc']); message(clash + ' ' + W.clash, $('own-nt')); return; }
    told = true;
    if (!$('own-fields').hidden) sized = true;
    read = r;
    if (example()) read.names.had = example().had;
    all = B.count(read.claim);
    box.dataset.kind = O.look(read);
    sky(B.points(read.claim) || B.sample(read.claim, B.EACH_LIMIT));
    stops = O.stops(points, all, STOPS);
    for (const q of box.querySelectorAll('[data-quote]')) q.textContent = reading.text || read.claim.change + '% ' + typed().direction;
    // What was read, sizes and all, so a misread can be seen. The page's own trials were checked against their papers.
    readAs(example() ? '' : O.how(typed(), reading).split(/(?<=\.)\s+(?=It doesn)/)[0]); // the answer says further down when it wasn't a randomized trial
    $('own-clue').value = ''; $('own-count-in').value = ''; $('own-count-of').value = read.claim.equalAssumed && !read.names.trial ? '' : W.whole(read.claim.nc); used = {};
    relabel();
    city('go', 'own');
    // A headline that brings its interval gets its answer at once. The range is one press back.
    const counted = clue ? '' : O.eventsMean(reading, read);
    $('own-events').hidden = !counted;
    text('own-events', counted);
    $('own-asking').hidden = !!clue || !!example(); // with an interval in hand, that comes first
    text('own-asking-text', toAsk());
    text('own-cant', clue ? 'The percentage alone can\u2019t tell you.' : 'You can\u2019t tell from this headline.');
    text('own-narrow', clue && clue !== held ? 'Your headline gives the 95% interval, and that narrows this.' : NARROW);
    if (!got || got.problem) { range(true); return; }
    $('own-clue').value = clue;
    used = { interval: clue };
    if (got.none) noDifference(got); else answer(got, [got.k]);
  });

  const readAs = s => { for (const p of box.querySelectorAll('[data-read-as]')) { p.textContent = s; p.hidden = !s; } };
  function relabel() {
    text('own-undo', 'Put the stars back');
    text('own-full-title', 'What the headline could have said');
  }

  // A new headline starts with an empty sky and a dark city, so nothing old stands beside it
  function clear() {
    all = points = kept = null;
    spell();
    city('hideSky');
  }
  function home() {
    clear();
    go('read', $('own-text'));
  }

  /* ---------- 2. the range ---------- */

  const ends = (low, high) => [W.people(low), W.people(high)];
  const fit = (el, list) => el.style.setProperty('--n', list.join('').length + 1.6);
  // "people helped, of every 10,000 treated"
  const unit = () => O.unit(read);

  function range(fresh) {
    go('range');
    if (kept) keep(null);
    const list = ends(all.least.helped, all.most.helped), c = read.claim;
    text('own-low', list[0]); text('own-high', list[1]);
    fit($('own-ends'), list);
    text('own-unit', unit() + '.');
    const top = O.topEnd(read, all);
    text('own-top', top);
    text('own-count', W.whole(all.total) + (all.total === 1 ? ' result fits' : ' results fit') +
      (points.sampled ? '. The sky shows ' + W.whole(points.n) + '.' : ' this headline, one star each. Drag to walk through them.') + (c.significance === 'no' ? ' ' + W.notClear : '') + (c.measure === 'odds' ? ' ' + say.odds : ''));
    const luck = example() ? '' : O.luck(read, all);
    $('own-luck').hidden = !luck;
    text('own-luck', luck);
    if (fresh && !still.matches && here) { sweepFrom(0, 0); return; }
    if (fresh) $('own-slider').value = 0;
    stop();
  }
  function stop() {
    const s = $('own-slider'), r = stops[Number(s.value)];
    s.style.setProperty('--at', s.value / (STOPS - 1) * 100 + '%');
    const p = O.people(read, r), rows = key('own-key', p);
    s.setAttribute('aria-valuetext', rows.map(row => row.text).join(', ') + ', of every 10,000');
    people(p);
  }
  function key(id, p, r) {
    const rows = O.key(read, p, r);
    $(id).replaceChildren(...rows.map(row => { const li = document.createElement('li'); li.className = 'is-' + row.part; li.textContent = row.text; return li; }));
    return rows;
  }
  const upper = s => s.replace(/^./, c => c.toUpperCase());
  // The city runs once from the lowest result to the highest, then goes back to the lowest. The middle would look like an answer, and it isn't one
  function sweepFrom(from, rest) {
    const s = $('own-slider'), began = performance.now(), up = 2600, down = 900, ease = x => x * x * (3 - 2 * x);
    (function step(now) {
      const t = Math.max(0, now - began), top = STOPS - 1;
      s.value = Math.round(t < up ? from + (top - from) * ease(t / up) : top + (rest - top) * ease(Math.min(1, (t - up) / down)));
      stop();
      if (t < up + down) sweep = requestAnimationFrame(step);
    })(began);
  }
  for (const kind of ['pointerdown', 'keydown']) $('own-slider').addEventListener(kind, () => cancelAnimationFrame(sweep));
  $('own-slider').addEventListener('input', () => { cancelAnimationFrame(sweep); stop(); });
  $('own-yes').addEventListener('click', () => {
    const e = example();
    go('interval', $('own-clue'));
    const own = !e && O.carried(reading);
    text('own-clue-label', e ? 'This one is from ' + e.from + '.' : own ? 'This one is from your headline.' : 'Look in the study\u2019s summary for two numbers after \u201c95% CI\u201d.' +
      (read.claim.measure === 'odds' ? '' : ' The more people had the outcome, the narrower they are.'));
    if ((e || own) && !$('own-clue').value) $('own-clue').value = e ? e.clue : own;
  });
  $('own-no').addEventListener('click', () => usual(true));
  $('own-usual').addEventListener('click', () => usual(false));
  $('own-instead').addEventListener('click', ask);

  /* ---------- 3. the interval ---------- */

  $('own-clue').addEventListener('input', () => message(''));
  $('own-interval').addEventListener('submit', e => {
    e.preventDefault();
    const got = O.interval($('own-clue').value, read);
    $('own-instead').classList.toggle('is-next', !!got.ask);
    if (got.problem === 'uneven') { // the sizes come first, and then this interval is used
      held = $('own-clue').value;
      go('read');
      $('own-nt').value = $('own-nc').value = '';
      openFields(true, ['nt', 'nc']); how(); askTrial(got.words);
      return;
    }
    if (got.problem) { message(got.words, $('own-clue')); return; }
    used = { interval: $('own-clue').value };
    if (got.none) { noDifference(got); return; }
    answer(got, [got.k]);
  });

  function noDifference(got) {
    const mid = got.parts.length === 1 ? got.parts[0].risk : null;
    words('No clear difference');
    $('own-risk').hidden = false;
    text('own-result-unit', 'The interval includes no change at all, so there\u2019s no number ' + (read.kind === 'harmed' ? 'harmed' : read.kind === 'helped' ? 'helped' : 'changed') + ' to show.');
    text('own-risk', W.risks(got.parts, read.names));
    for (const id of ['own-paper', 'own-either', 'own-left', 'own-doubts', 'own-full', 'own-result-key', 'own-split']) $(id).hidden = true;
    $('own-end').hidden = false;
    onCard = null;
    $('own-copy').hidden = true;
    people({ still: mid ? Math.round((mid[0] + mid[1]) / 2 * 10000) : 0, changed: 0, maybe: 0, kind: 'neutral' });
    if (all) keep(B.ruledOut(read.claim, [got.k], points));
    go('answer');
  }
  // The headline gives both counts, so there's nothing to work out: its own numbers, on the same scale
  function bothCounts(got) {
    clear();
    read = got.read;
    box.dataset.kind = O.look(read);
    for (const q of box.querySelectorAll('[data-quote]')) q.textContent = reading.text;
    relabel();
    readAs('');
    text('own-undo', 'Change the headline');
    text('own-full-title', 'This headline already gives both numbers');
    used = {};
    const look = O.people(read, { risk: [got.rates[0], got.rates[0]], treated: [got.rates[1], got.rates[1]], helped: [got.number, got.number] });
    if (got.number) words(W.whole(got.number)); else words('No difference');
    text('own-result-unit', got.number ? unit() + '.' + (got.luck ? ' ' + got.luckSays : '') : got.both.then ? 'The rate was the same both times.' : 'Both groups had the same rate.');
    text('own-full-text', got.text);
    text('own-left', 'From its own numbers, ' + got.said + '. Giving both is what a good health headline does.' + (got.both.then ? '' : ' Ask how long the study ran.'));
    const doubts = got.doubts;
    text('own-doubts', doubts);
    for (const id of ['own-paper', 'own-either', 'own-risk', 'own-split']) $(id).hidden = true;
    for (const id of ['own-left', 'own-full', 'own-end', 'own-copy']) $(id).hidden = false;
    $('own-doubts').hidden = !doubts;
    $('own-result-key').hidden = !got.number;
    $('own-copy').dataset.more = '';
    onCard = got.number ? Object.assign({ trial: read.names.trial, title: 'What its own counts come to' }, look) : null;
    key('own-result-key', look);
    people(look);
    city('go', 'own');
    go('answer');
  }
  let onCard = null;
  B.onCard = () => onCard;
  function words(s) { $('own-result').className = 'own-ends is-words'; text('own-result', s); }

  /*
   * The answer, from an interval or a count. got.parts holds one possible starting risk, or two
   * for some odds ratios, and then the visitor says which is closer.
   */
  function answer(got, clues, picked) {
    const parts = picked ? [picked] : got.parts, two = parts.length > 1, left = picked ? O.fitting(read.claim, clues) : got.left;
    const exact = !got.found && left.total === 1;
    const list = O.ends(exact ? [got.helped[0], got.helped[0]] : got.helped).map(v => v < 1 ? 'Under 1' : W.whole(v));
    const big = list.map(s => { const el = document.createElement('span'); el.className = 'own-big'; el.textContent = s; return el; });
    const to = document.createElement('span');
    to.className = 'own-to';
    to.textContent = ' to ';
    $('own-result').className = 'own-ends';
    $('own-result').replaceChildren(...(big[1] ? [big[0], to, big[1]] : big));
    fit($('own-result'), list.concat('to'));
    text('own-result-unit', unit() + '.' + (got.found && got.found.touches ? ' Borderline: one end of the interval is no change at all.' : ''));
    text('own-risk', exact ? upper(W.counts(left.least, read.claim, read.names)) + '. ' + W.treatedPer(left.least, read.claim, read.names) + '.' : W.risks(parts, read.names));

    if (!picked) choices(got, clues);
    paper(Object.assign({}, got, { parts }));
    $('own-either').hidden = got.parts.length < 2;
    $('own-left').hidden = $('own-result-key').hidden = false;
    text('own-left', (used.interval && used.interval === O.carried(reading) ? 'Worked out from the interval in your headline, ' + used.interval + '. ' : '') + (left.total ? say.left(left.total, all.total) : say.onlyRange));
    const doubt = got.found ? O.doubts(read, Object.assign({}, got, { left, parts }), !two) : got.sample ? 'This used an example number, not one from a study.' : read.names.trial ? '' : say.notTrial;
    const clash = used.interval && O.eventsNote(reading, read, Object.assign({}, got, { parts })), doubts = [clash, doubt].filter(Boolean).join(' ');
    $('own-doubts').hidden = !doubts;
    text('own-doubts', doubts);
    $('own-full').hidden = two;
    $('own-risk').hidden = !two && !exact; // the sentence below already says it
    $('own-either-label').hidden = !two;
    $('own-end').hidden = two;
    $('own-copy').hidden = false;
    text('own-full-text', O.sentence(read, Object.assign({}, got, { parts }), exact));

    // One total, split in half: what that assumes, and how far the answer moves if it isn't so
    const split = !sized && !example() && used.interval && got.found ? O.split(read, used.interval) : '';
    $('own-split').hidden = !split;
    text('own-split', split);
    $('own-copy').dataset.more = split;

    const look = O.people(read, { risk: parts[0].risk, treated: parts[0].treated, helped: got.helped });
    onCard = Object.assign({ trial: read.names.trial, from: used.interval ? 'its interval' : 'the study\u2019s count' }, look); // for the picture, in card.js
    key('own-result-key', two ? Object.assign({}, look, { still: null }) : look, parts[0]);
    people(two ? Object.assign(look, { still: 0 }) : look); // who still had it waits for the visitor's pick
    keep(B.ruledOut(read.claim, clues, points));
    if (!picked) go('answer');
  }

  // For a real trial opened from the page and left as it was: the paper's own count, on the same scale as the answer
  function paper(got) {
    const e = example(), asRead = e && Object.entries(O.fields(reading)).every(([k, v]) => typed()[k] === v);
    const show = asRead && got.found && got.parts.length === 1 && $('own-clue').value.trim() === e.clue;
    $('own-paper').hidden = !show;
    if (!show) return;
    const c = O.counted(e, read, got), low = Math.min(c.low, c.share), high = Math.max(c.high, c.share), pad = (high - low) * .35, at = v => (v - low + pad) / (high - low + 2 * pad) * 100 + '%';
    const r = $('own-ruler').style;
    r.setProperty('--low', at(c.low)); r.setProperty('--high', at(c.high)); r.setProperty('--paper-at', at(c.share));
    text('own-ruler-low', (c.low * 100).toFixed(1) + '%'); text('own-ruler-high', (c.high * 100).toFixed(1) + '%');
    text('own-paper-text', c.words);
    $('own-paper-link').href = e.url;
    text('own-paper-link', upper(e.from.replace(/^(?:the|a) /, '')));
  }

  function choices(got, clues) {
    const row = $('own-choices'), base = W.baseFor(got.parts[0].risk[0]);
    row.replaceChildren();
    if (got.parts.length < 2) return;
    text('own-either-label', say.whichRisk(read.names));
    for (const p of got.parts) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'own-btn';
      b.textContent = W.share(p.risk[0], p.risk[1], base);
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => {
        for (const other of row.children) other.setAttribute('aria-pressed', other === b);
        answer(got, clues.concat(p.clue), p);
      });
      row.append(b);
    }
  }
  $('own-undo').addEventListener('click', () => all ? range() : home());
  $('own-again').addEventListener('click', () => { $('own-text').select(); home(); $('own-text').select(); });

  /* ---------- 4. the question ---------- */

  // A handful of windows among 10,000 is hard to find, so those shine brighter
  const SPOTS = [[.06, .34], [.25, .22], [.16, .44], [.34, .36], [.10, .16], [.40, .15], [.30, .48], [.02, .24], [.21, .31], [.37, .25], [.14, .27], [.28, .13]];
  function rare(p, harm) {
    people(p);
    const n = p.changed + p.maybe;
    if (!n || n > SPOTS.length || !here || !window.City || !City.near) return;
    const tall = innerWidth < innerHeight * .9;
    City.few(SPOTS.slice(0, n).map(([x, y], i) => { const v = (i < p.changed ? 1 : .25) * 12; return [tall ? City.near((x - .2) * 1.4, y * .8) : City.near(x, y), 0, harm ? v : 0, harm ? 0 : v, 0]; }));
  }

  // No interval and no count: what the headline would mean at the usual rate, in usual.js
  function usual(ranged) {
    const f = typed();
    for (const q of box.querySelectorAll('[data-quote]')) q.textContent = reading.text || f.change + '% ' + f.direction;
    city('hideSky');
    go('usual');
    B.usually.open({
      change: f.change, direction: f.direction, size: O.size({ change: f.change, direction: f.direction, upTo: reading.upTo && f.change === reading.change }), text: O.crisis(reading.text) ? reading.text : O.about(reading, f), trial: f.trial, people: rare, least: ranged && all && all.least ? all.least.helped : 0, // the study's size says it can't be fewer
      whole: reading.text, link: () => reading.text ? L.make(location.href, { headline: reading.text }) : '',
      back: () => { if (!ranged) { home(); return; } city('sky', points); range(); },
      ask: ranged && (() => { city('sky', points); ask(); })
    });
    land('usual'); // its words are in now, and on a phone they make the card taller
  }

  let from = '';
  // A study that isn't a trial rarely has two equal groups, so the question doesn't guess at the size
  const toAsk = () => (read.claim.equalAssumed && !read.names.trial ? say.questionOpen : say.question(read.claim)).replace('had the outcome', read.names.had) + ' ' + say.questionMore;
  function ask() {
    text('own-question', toAsk());
    text('own-last', O.last(read, all));
    go('ask');
  }
  for (const id of ['own-count-in', 'own-count-of']) $(id).addEventListener('input', () => { from = ''; message(''); });
  $('own-ask').addEventListener('submit', e => { e.preventDefault(); useCount(from === 'sample'); });
  $('own-sample').addEventListener('click', () => {
    $('own-count-in').value = W.whole(O.sampleAnswer(read, all));
    $('own-count-of').value = read.claim.equalAssumed && !read.names.trial ? '' : W.whole(read.claim.nc);
    from = 'sample';
    useCount(true);
  });
  function useCount(sample) {
    const got = O.answer($('own-count-in').value, $('own-count-of').value, read);
    if (got.problem) { message(got.words, $('own-count-in')); return; }
    used = sample ? {} : { count: $('own-count-in').value, of: $('own-count-of').value };
    answer(Object.assign(got, { sample }), [got.clue]);
  }

  const sends = matchMedia('(pointer: coarse)').matches && !!navigator.share; // a phone opens its own share sheet
  for (const b of box.querySelectorAll('[data-copy]')) {
    if (b.dataset.share && sends) b.textContent = b.dataset.share;
    const label = b.textContent;
    b.addEventListener('click', async () => {
      const el = $(b.dataset.copy);
      let done = false;
      if (b.dataset.share && sends) { try { await navigator.share({ text: el.textContent }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText([el.textContent, b.dataset.more].filter(Boolean).join(' ')); done = true; } catch (e) {
        getSelection().selectAllChildren(el);
        try { done = document.execCommand('copy'); } catch (e2) { done = false; }
      }
      b.textContent = done ? 'Copied' : 'Selected, now copy it';
      setTimeout(() => { b.textContent = label; }, 1800);
    });
  }

  /* ---------- links in and out ---------- */

  let used = {}; // the clue behind the answer on screen
  function linked(yes) { for (const p of box.querySelectorAll('[data-linked]')) p.hidden = !yes; }
  $('own-link').addEventListener('click', async () => {
    const url = L.make(location.href, Object.assign({ headline: $('own-text').value }, L.changed(typed(), reading), O.unsure(reading, read) ? { nt: typed().nt, nc: typed().nc } : {}, used));
    try { await navigator.clipboard.writeText(url); } catch (e) { prompt('Copy this link', url); return; }
    text('own-link', 'Link copied');
    setTimeout(() => text('own-link', 'Copy link'), 1800);
  });

  // index.html#headline=... opens here with the headline read, and its clue used if it brought one
  function openLink() {
    const v = L.read(location.hash);
    if (!v) return;
    if (box.dataset.step !== 'read') { clear(); go('read'); }
    box.scrollIntoView({ behavior: 'instant', block: 'start' });
    $('own-text').value = v.headline;
    readIt();
    openFields(false);
    for (const [k, id] of Object.entries(BOXES)) if (k in v) { if (typeof v[k] === 'boolean') $(id).checked = v[k]; else $(id).value = v[k]; }
    told = sized = !!(v.nt && v.nc);
    if (v.trial && O.uneven(reading) && !sized) halves(true); // the sender said it was a randomized trial
    how();
    linked(!!v.headline && !example()); // the page's own trials are real
    if (!v.headline && !v.change) { $('own-text').focus({ preventScroll: true }); return; }
    $('own-read').requestSubmit();
    if (!['range', 'answer'].includes(box.dataset.step) || v.interval && v.interval === used.interval) return;
    if (v.interval) { $('own-yes').click(); $('own-clue').value = v.interval; $('own-interval').requestSubmit(); }
    else if (v.count) { ask(); $('own-count-in').value = v.count; if (v.of) $('own-count-of').value = v.of; useCount(false); }
  }
  addEventListener('hashchange', openLink);
  (function wait() { if (window.ready || performance.now() > 8000) openLink(); else setTimeout(wait, 60); })();

  // The bookmark is for dragging. Pressed here, it says so instead of opening the page again.
  $('own-mark').href = L.bookmark(location.href);
  $('own-mark').addEventListener('click', e => {
    e.preventDefault();
    text('own-mark', 'Drag me up there');
    setTimeout(() => text('own-mark', 'Check with Baseline'), 1800);
  });

  $('own-text').value = EXAMPLES[0].text;
  readIt();
  window.Own = { enter, leave, go, clear };
})();
