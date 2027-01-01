/*
 * The page. It moves through a few steps, one main button at a time:
 *   guess, open the field, use a clue, check it, read a whole study, try your own.
 * Counting lives in count.js, recovery in recover.js and odds.js, wording in words.js.
 * The 3D picture loads last. Everything here works before it starts and without it.
 */
(function () {
  'use strict';
  const B = window.Baseline, W = B.words, say = W.say;
  const $ = id => document.getElementById(id);
  const body = document.body;

  // What the visitor is looking at now
  const now = {
    example: null, claim: null, names: null, points: null, bytes: null,
    before: null,   // the count before any clue
    after: null,    // the count with the clue in
    clue: null, side: null, parts: null, found: null, guess: null, picked: -1, reading: null
  };
  let turn = 0; // goes up with every new claim, so late animations are ignored

  /* ---------- small helpers ---------- */

  const PARTS = ['claim', 'risk', 'claim-line', 'guess', 'ends', 'scene-key', 'picked', 'routes', 'clue', 'either', 'ask', 'certainty', 'full-headline',
    'study', 'own', 'next-step', 'working', 'message', 'result-line', 'result-note', 'truth-link', 'next-quiet', 'study-detail', 'why-clue'];
  const BELOW = ['full-headline', 'working', 'study-detail', 'why-clue'];

  function show(view, state, parts) {
    body.dataset.view = view;
    body.dataset.state = state;
    for (const id of PARTS) $(id).hidden = !parts.includes(id);
    $('scene').hidden = view === 'own';
    // With no grains to draw, a plain scale takes the picture's place
    for (const id of ['scene-canvas', 'scene-labels']) $(id).classList.toggle('is-waiting', ['no-difference', 'interval-only'].includes(state));
    $('takeaway').hidden = !parts.some(p => BELOW.includes(p));
  }

  // While the picture moves, the words keep their place but wait to be read.
  function wait(...ids) {
    if (ids.length) backUp();
    for (const id of ['scene-top', 'scene-bottom']) $(id).classList.toggle('is-waiting', ids.includes(id));
    for (const id of ['scene-top', 'scene-bottom']) $(id).inert = ids.includes(id);
    if (!ids.length && pressed) focusNext();
  }

  function backUp() {
    if (!pressed || $('scene').getBoundingClientRect().top >= 0) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('scene').scrollIntoView({ behavior: still ? 'instant' : 'smooth', block: 'start' });
  }

  // The pressed button is gone by now, so the keyboard moves on to the next one,
  // unless the visitor has already moved it somewhere else.
  let pressed = false;
  addEventListener('click', () => { pressed = true; }, true);
  function focusNext() {
    pressed = false;
    const at = document.activeElement;
    if (at !== body && at.getClientRects().length) return;
    const next = [...$('scene-bottom').querySelectorAll('.either .btn, .btn-primary, .route, .study-choice')].find(b => b.offsetParent);
    (next || $('result-line')).focus({ preventScroll: true });
  }
  const text = (id, s) => { $(id).textContent = s; };

  // One plain number, such as "1,000", "0.5" or "7%". Anything else is NaN.
  const plain = s => {
    const found = /^\s*(\d{1,3}(?: \d{3})+|\d[\d,]*(?:\.\d{1,6})?|\.\d{1,6})\s*(?:%|percent|people|patients|women|men)?\s*$/i.exec(s);
    return found ? Number(found[1].replace(/[, ]/g, '')) : NaN;
  };

  function nextStep(label, action, quiet) {
    const go = $('next-go'), other = $('next-quiet');
    $('next-step').hidden = !label && !quiet;
    go.hidden = !label;
    if (label) { go.textContent = label; go.onclick = action; }
    other.hidden = !quiet;
    if (quiet) { other.textContent = quiet[0]; other.onclick = quiet[1]; }
  }

  function message(s) {
    $('message').hidden = !s;
    $('message').textContent = s || '';
  }

  function makeCopy(button, source) {
    const label = button.textContent;
    button.addEventListener('click', async () => {
      const s = source();
      let done = false;
      try { await navigator.clipboard.writeText(s); done = true; } catch (e) {
        const box = document.createElement('textarea');
        box.value = s;
        box.className = 'visually-hidden';
        body.appendChild(box);
        box.select();
        try { done = document.execCommand('copy'); } catch (e2) { done = false; }
        box.remove();
        button.focus();
      }
      button.textContent = done ? 'Copied' : 'Select the text to copy it';
      setTimeout(() => { button.textContent = label; }, 1800);
    });
  }

  /* ---------- the picture ---------- */

  // The words never wait for a stuck picture.
  const inTime = moving => Promise.race([moving, new Promise(done => setTimeout(done, 12000))]);

  const scene = {
    on: false,
    catchUp: null, // what the picture should show if it starts after the visitor has moved on
    // Runs a scene call if there is a scene, and always gives back a promise.
    async call(name, ...args) {
      if (!scene.on) return undefined;
      try { return await inTime(window.Scene[name](...args)); } catch (e) { console.warn('Picture: ' + e.message); return undefined; }
    }
  };

  function loadScript(src) {
    return new Promise(done => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => done(true);
      s.onerror = () => done(false);
      body.appendChild(s);
    });
  }

  async function startScene() {
    if (!await loadScript('js/scene.js') || !window.Scene) { body.classList.add('no-scene'); return; }
    try { await document.fonts.load('900 100px "Schibsted Grotesk"'); } catch (e) { /* the fallback font will do */ }
    const mode = window.Scene.init($('scene-canvas'), $('scene-labels'));
    body.dataset.scene = mode;
    if (mode === 'none') { body.classList.add('no-scene'); return; }
    scene.on = true;
    window.Scene.onCount((n, final) => {
      if (now.points && now.points.sampled) return; // the picture shows a sample, so its count isn't ours
      text('result-line', final && now.after ? say.settled(now.after.total) : W.whole(n) + ' results still fit.');
    });
    window.Scene.onPick(i => pick(i));
    sendClaim();
    if (scene.catchUp) scene.catchUp();
  }

  function pointsNow() {
    if (!now.points) now.points = B.points(now.claim) || B.sample(now.claim, B.EACH_LIMIT);
    return now.points;
  }

  function sendClaim() {
    if (!scene.on || !now.claim) return;
    scene.call('setClaim', pointsNow(), {
      headline: now.example.change + '%', comparison: now.names.comparison, treated: now.names.treated
    });
  }

  /* ---------- claims ---------- */

  function setClaim(example, extra) {
    turn++;
    now.example = example;
    now.claim = B.makeClaim(Object.assign({
      change: example.change, direction: example.direction, measure: example.measure, people: example.people, nc: example.nc, nt: example.nt
    }, extra));
    now.names = B.groupNames[example.kind === 'own' && !example.randomized ? 'other' : example.kind];
    if (example.kind === 'own' && B.isGood(example.before)) now.names = Object.assign({ neutral: true }, now.names);
    scene.catchUp = null;
    now.points = null; now.bytes = null; now.clue = null; now.side = null; now.parts = null; now.after = null; now.guess = null; now.picked = -1;
    now.before = B.count(now.claim);
    text('claim-before', example.before);
    text('claim-number', example.change + '%');
    text('claim-after', example.after || '');
    text('claim-note', example.note || '');
    body.classList.toggle('claim-whole', !!example.whole);
    message('');
    text('certainty', '');
  }

  const both = r => ({ c: r.c, t: r.t, nc: now.claim.nc, nt: now.claim.nt });
  const countsText = r => W.counts(r, now.claim, now.names);

  /* ---------- 1. guess ---------- */

  const toValue = position => Math.max(1, Math.round(Math.pow(10, position / 250)));
  const toPosition = value => Math.round(250 * Math.log10(Math.min(10000, Math.max(1, value))));

  function start() {
    setClaim(B.examples.made);
    show('guess', 'ready', ['claim', 'claim-line', 'guess']);
    wait();
    sendClaim();
    text('scene-text', 'A large 50 percent, built from 500,039 grains, one for each result that fits the headline.');
  }

  // Back to the first screen. An open example gathers itself up into the 50% again.
  async function home(e) {
    e.preventDefault();
    history.replaceState(null, '', location.pathname + location.search);
    window.scrollTo({ top: 0 });
    if (now.example.kind !== 'example' || body.dataset.state !== 'counted' || now.after) { start(); return; }
    const mine = ++turn;
    now.picked = -1;
    scene.call('pick', null);
    scene.call('setGuess', null);
    show('guess', 'ready', ['claim', 'claim-line', 'guess']);
    wait('scene-top', 'scene-bottom');
    await scene.call('setStage', 'number');
    if (mine === turn) wait();
  }
  document.querySelector('.brand').addEventListener('click', home);

  $('marker').addEventListener('input', () => {
    $('guess-number').value = W.whole(toValue(Number($('marker').value)));
    $('marker').setAttribute('aria-valuetext', $('guess-number').value + ' people');
    body.dataset.state = 'guessing';
  });
  $('guess-number').addEventListener('input', () => {
    const v = plain($('guess-number').value);
    if (v > 0) $('marker').value = toPosition(v);
  });
  $('guess').addEventListener('submit', e => {
    e.preventDefault();
    const typed = $('guess-number').value, v = Math.round(plain(typed) * (/%|percent/i.test(typed) ? 100 : 1)); // 50% of 10,000 is 5,000
    if (!(v >= 0 && v <= 10000)) { message(say.badGuess); $('guess-number').focus(); return; }
    message('');
    $('guess-number').value = W.whole(v);
    open(v);
  });
  $('guess-skip').addEventListener('click', () => open(null));

  /* ---------- 2. open the field ---------- */

  // "24 of 10,000 got sick without the treatment" is the number health headlines leave out,
  // so phones keep that much. The rest sits in a span they hide.
  function endCounts(id, r) {
    const all = countsText(r) + '. ' + W.treatedPer(r, now.claim, now.names) + '.', at = all.indexOf(', ');
    const rest = document.createElement('span');
    rest.className = 'end-rest';
    rest.textContent = all.slice(at);
    $(id).replaceChildren(all.slice(0, at), rest);
  }

  function fillEnds(r) {
    const c = now.claim;
    text('low-number', W.people(r.least.helped));
    text('low-label', say.endLabel(c, now.names));
    endCounts('low-counts', r.least);
    text('high-number', W.people(r.most.helped));
    text('high-label', say.endLabel(c, now.names));
    endCounts('high-counts', r.most);
    text('high-note', say.extreme(both(r.most), now.names));
  }

  function fieldNote(r) {
    const c = now.claim, notes = [now.example.fieldNote || now.example.note || W.changeText(c).replace(/^./, s => s.toUpperCase()) + ', ' + W.whole(c.people) + ' people.'];
    if (!now.example.fieldNote && !now.example.note && c.significance === 'no') notes.push(W.notClear);
    if (c.measure === 'odds') notes.push(say.odds);
    if (now.example.kind === 'own' && Number(c.change) < 2) notes.push(say.smallChange);
    if (pointsNow().sampled) notes.push(say.each(now.points.n, r.total));
    return notes.join(' ');
  }

  async function open(guess) {
    const mine = turn, r = now.before, kind = now.example.kind, interval = now.example.interval;
    now.guess = guess;
    fillEnds(r);
    fillWorking();
    text('result-line', say.fits(r.total));
    text('result-note', guess != null ? say.guess(guess, r, now.claim) : kind === 'example' ? '' : fieldNote(r));
    text('scene-text', 'The grains spread out along a scale, from ' + W.whole(r.least.helped) + ' to ' + W.whole(r.most.helped) + ' ' + say.endLabel(now.claim, now.names) + '.');
    const parts = ['result-line', 'ends', 'scene-key', 'working'];
    if ($('result-note').textContent) parts.push('result-note');
    if (kind !== 'example') parts.push(interval ? 'clue' : 'routes');
    show('field', 'counting', parts);
    text('clue-hint', say.clueHint(kind === 'own', now.claim.measure === 'odds'));
    if (kind === 'example') nextStep('Now try a real one', openReal);
    else if (interval) { $('clue-input').value = ['low', 'high'].map(end => interval[end].toFixed(Math.max(2, interval.each ? interval.each[end] : 2))).join(' to '); nextStep(null); }
    else { pressRoute(null); nextStep(null, null, ['Change the headline', openOwn]); }

    wait('scene-top', 'scene-bottom');
    scene.catchUp = () => { window.Scene.setGuess(guess); window.Scene.setStage('field'); };
    scene.call('setGuess', guess);
    await scene.call('setStage', 'field');
    if (mine !== turn) return;
    wait();
    body.dataset.state = 'counted';
  }

  // The real headline stands on its own first, so it's clear what was claimed.
  function openReal() {
    setClaim(B.examples.sprint);
    show('guess', 'real', ['claim', 'claim-line']);
    nextStep('See what could fit', () => open(null));
    wait();
    sendClaim();
    window.scrollTo({ top: 0 });
    text('scene-text', 'A large 25 percent, built from one grain for each result that fits the headline.');
  }

  /* ---------- how the count got here ---------- */

  function fillWorking() {
    const list = $('funnel'), clues = [now.clue, now.side].filter(Boolean);
    list.textContent = '';
    for (const step of B.funnel(now.claim, clues)) {
      const li = document.createElement('li');
      li.className = 'funnel-step';
      const n = document.createElement('span');
      n.className = 'funnel-count';
      n.textContent = W.whole(step.left);
      const label = say.funnel[step.kind];
      li.append(n, ' ' + (typeof label === 'function' ? label(now.claim) : label));
      if (step.kind === 'interval') {
        const back = document.createElement('button');
        back.type = 'button';
        back.className = 'btn-quiet';
        back.id = 'clue-clear';
        back.textContent = 'Put these results back';
        back.addEventListener('click', clearClue);
        li.append(' ', back);
      }
      list.append(li);
    }
    const c = now.claim;
    text('working-note', W.changeText(c).replace(/^./, s => s.toUpperCase()) + '. ' + W.whole(c.nc) + ' ' + now.names.comparison + ', ' +
      W.whole(c.nt) + ' ' + now.names.treated + (c.equalAssumed ? ' (equal groups assumed)' : '') + '.');
  }

  /* ---------- 3. a picked grain ---------- */

  function pick(i) {
    if (!now.points || i < 0 || i >= now.points.n) return;
    now.picked = i;
    const p = now.points, r = { c: p.c[i], t: p.t[i] };
    const helped = B.per10k(r.c, p.nc, r.t, p.nt);
    $('picked').hidden = false;
    $('ends').hidden = true;
    $('picked-open').hidden = false;
    text('picked-open', 'See the people');
    text('picked-counts', 'One result: ' + countsText(r) + '. ' + W.whole(helped) + ' ' + say.endLabel(now.claim, now.names) + '.');
  }

  $('picked-open').addEventListener('click', async () => {
    const i = now.picked, p = now.points;
    if (i < 0) return;
    $('picked-open').hidden = true;
    body.dataset.view = 'inside';
    const r = await scene.call('setStage', 'people', { c: p.c[i], nc: p.nc, t: p.t[i], nt: p.nt });
    $('picked-counts').textContent += ' ' + say.people(r, now.names);
  });
  $('picked-close').addEventListener('click', () => {
    now.picked = -1;
    $('picked').hidden = true;
    $('ends').hidden = !!now.after;
    const inside = body.dataset.view === 'inside';
    body.dataset.view = 'field';
    scene.call('pick', null);
    if (inside) scene.call('setStage', now.after ? 'answer' : 'field');
  });

  /* ---------- 4. use a clue ---------- */

  $('clue').addEventListener('submit', e => {
    e.preventDefault();
    const k = B.readInterval($('clue-input').value, now.claim);
    if (!k) { message(W.problems['not-an-interval']); $('clue-input').focus(); return; }
    if (k.rough) { message(W.problems['too-coarse']); $('clue-input').focus(); return; }
    const own = now.example.kind === 'own', story = own && now.reading ? now.reading.text || '' : '', c = now.claim;
    if (B.isPooled(story)) { message(W.problems.pooled); return; }
    if (own && now.reading && now.reading.adjusted) k.adjusted = true;
    const r = B.workBack(c, k, { measure: c.measure === 'odds' ? 'odds' : null, cluster: B.isCluster(story), assumed: c.equalAssumed });
    if (r.problem) {
      message(W.problems[r.problem]);
      if (!['cluster', 'wrong-method'].includes(r.problem)) $('clue-input').focus();
      return;
    }
    if (r.crosses) { noDifference(r); return; }
    useClue(k, r);
  });

  // The interval replaces the assumption that p is below 0.05, so a result
  // that only just misses that test still counts.
  const fitting = clues => B.count(Object.assign({}, now.claim, { significance: 'any' }), clues);

  async function useClue(k, found) {
    message('');
    now.clue = k; now.side = null; now.found = found;
    now.after = fitting([k]);
    const answer = B.answerParts(now.claim, k, found, now.after);
    now.parts = answer.parts;
    now.span = Object.assign({}, answer.parts[0], { helped: answer.helped });
    if (!now.after.total) { onlyRange(); return; }
    now.bytes = B.ruledOut(now.claim, [k], pointsNow());
    fillWorking();
    answerScreen('recovered');
    await closeField(now.bytes, now.before.total);
  }

  // An odds ratio left two risks, and the visitor says which one fits
  async function pickRisk(part) {
    const left = now.after.total;
    now.parts = [part]; now.span = part;
    now.found = Object.assign({}, now.found, { risks: [now.found.risks[part.at]] });
    if (!left) { onlyRange(); return; }
    now.side = part.clue;
    now.after = fitting([now.clue, part.clue]);
    now.bytes = B.ruledOut(now.claim, [now.clue, part.clue], pointsNow());
    fillWorking();
    answerScreen('recovered');
    await closeField(now.bytes, left);
  }

  function askWhich() {
    const box = $('either-choices'), add = (label, action) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn';
      b.textContent = label;
      b.addEventListener('click', action);
      box.append(b);
    };
    text('either-question', say.whichRisk(now.names));
    box.textContent = '';
    now.parts.forEach((part, at) => add(W.share(part.risk[0], part.risk[1], W.baseFor(now.parts[0].risk[0])), () => pickRisk(Object.assign({ at }, part))));
  }

  // The field closes on what's left. The count falls with it, then the answer shows.
  async function closeField(bytes, from) {
    const mine = turn, s = now.span, line = $('result-line').textContent, note = $('result-note');
    text('result-line', say.settled(from));
    note.classList.add('is-waiting');
    wait('scene-bottom');
    scene.call('setBand', s.helped[0], s.helped[1], (s.risk[0] + s.risk[1]) / 2);
    scene.call('setRuledOut', bytes);
    await scene.call('setStage', 'answer');
    if (mine !== turn) return;
    if (scene.on && window.Scene.mode === 'webgl') await new Promise(done => setTimeout(done, 900)); // time to read the count
    if (mine !== turn) return;
    text('result-line', line);
    note.classList.remove('is-waiting');
    wait();
  }

  // What to doubt, below the answer. The worked example says it when it's checked.
  function doubts() {
    const own = now.example.kind === 'own';
    return [now.found.reasons.length ? W.lessCertain(now.found.reasons) : '', now.found.reasons.includes('no-pair') ? say.noPair : '', own ? say.chance(Object.assign({}, now.found, { risks: now.parts.map(p => p.risk) }), now.clue, now.claim, now.span.helped) : '',
      now.names.trial ? '' : say.notTrial].filter(Boolean).join(' ');
  }
  const fullHeadline = () => say.fullHeadline({
    people: now.claim.people, outcome: now.example.outcome, risk: now.span.risk, treated: now.span.treated, names: now.names,
    parts: now.parts, helped: now.span.helped, claim: now.claim
  });

  function answerScreen(state) {
    const r = now.after, s = now.span, trial = now.example.trial, two = now.parts.length > 1;
    text('result-line', W.risks(now.parts, now.names));
    text('result-note', say.left(r.total, now.before.total) + ' ' + say.band(s, now.claim, now.names) + '. ' +
      (trial ? say.recovered : two ? say.twoRisks(now.claim) : now.side ? say.picked : 'Worked out from the interval.'));
    const parts = ['result-line', 'result-note', 'full-headline', 'working', 'scene-key'], note = doubts();
    if (note) { text('certainty', note); parts.push('certainty'); }
    if (two) { askWhich(); parts.push('either'); }
    text('full-headline-text', fullHeadline());
    text('scene-text', W.whole(now.before.total - r.total) + ' grains fade. ' + W.whole(r.total) + ' keep their color.');
    show('field', state, parts);
    if (trial) nextStep('Check it against the study', check, ['Put the results back', clearClue]);
    else if (two) nextStep(null, null, ['Put the results back', clearClue]);
    else nextStep('Try another headline', openOwn, ['Put the results back', clearClue]);
  }

  // The interval alone still gives a range when no whole-number pair fits both.
  function onlyRange() {
    const two = now.parts.length > 1, reasons = now.found.reasons;
    if (!reasons.length) now.found = Object.assign({}, now.found, { reasons: ['no-pair'] });
    text('result-line', W.risks(now.parts, now.names));
    text('result-note', say.band(now.span, now.claim, now.names) + '. ' + say.onlyRange + (two ? ' ' + say.twoRisks(now.claim) : ''));
    text('certainty', doubts());
    text('full-headline-text', fullHeadline());
    if (two) askWhich();
    riskBar(now.parts);
    show('field', 'interval-only', ['result-line', 'result-note', 'risk', 'certainty', 'full-headline'].concat(two ? 'either' : []));
    text('scene-text', $('result-line').textContent);
    if (two) nextStep(null, null, ['Put the results back', clearClue]);
    else nextStep('Try another headline', openOwn, ['Put the results back', clearClue]);
    backUp();
    wait();
  }

  // One or two ranges on a scale from no one to everyone
  function riskBar(parts) {
    [$('risk-bar'), $('risk-bar-too')].forEach((bar, i) => {
      if (i) bar.hidden = parts.length < 2;
      if (!parts[i]) return;
      bar.style.setProperty('--low', parts[i].risk[0]);
      bar.style.setProperty('--high', parts[i].risk[1]);
    });
  }

  function noDifference(r) {
    turn++;
    const parts = r.risks.map(risk => ({ risk }));
    text('result-line', say.noDifference);
    text('result-note', W.risks(parts, now.names) + ' Its interval includes no change at all, so there’s no number helped to show.');
    riskBar(parts);
    show('field', 'no-difference', ['result-line', 'result-note', 'risk']);
    text('scene-text', $('result-line').textContent);
    nextStep('Try another headline', openOwn, ['Put the results back', clearClue]);
    backUp();
    wait();
  }

  async function clearClue() {
    now.clue = null; now.side = null; now.parts = null; now.after = null; now.bytes = null;
    scene.call('setBand', null);
    scene.call('setPublished', null);
    scene.call('setRuledOut', null);
    open(now.guess);
  }

  $('clue-none').addEventListener('click', () => openAsk());

  /* ---------- 5. check it ---------- */

  async function check() {
    const mine = turn, trial = B.trials.find(t => t.id === now.example.trial);
    const helped = B.per10k(trial.c, trial.nc, trial.t, trial.nt), s = now.span;
    const inside = helped >= s.helped[0] && helped <= s.helped[1];
    now.published = trial;
    text('result-line', say.published(helped, inside));
    text('result-note', say.publishedNote(trial, s, now.names));
    text('certainty', say.checkNote(trial, now.clue, now.claim));
    text('truth-link', now.example.source);
    $('truth-link').href = trial.url;
    show('field', 'checking', ['result-line', 'result-note', 'full-headline', 'certainty', 'working', 'truth-link', 'scene-key']);
    nextStep('Now see one whole trial', openStudy, ['See the people', () => publishedPeople(trial)]);
    wait('scene-top', 'scene-bottom');
    scene.call('setPublished', helped);
    await scene.call('setStage', 'published');
    if (mine !== turn) return;
    wait();
    body.dataset.state = 'checked';
  }

  async function publishedPeople(trial) {
    body.dataset.view = 'inside';
    $('next-quiet').hidden = true;
    $('scene-key').hidden = true;
    const r = await scene.call('setStage', 'people', { c: trial.c, nc: trial.nc, t: trial.t, nt: trial.nt });
    text('result-note', say.people(r, now.names));
    $('result-note').hidden = false;
  }

  /* ---------- 6. a whole study ---------- */

  const studyRows = [
    { id: 'pe', key: 'clot', name: 'Blood clot in the lung' },
    { id: 'stroke', key: 'stroke', name: 'Stroke' },
    { id: 'chd', key: 'heart', name: 'Heart disease' },
    { id: 'breast', key: 'breast', name: 'Breast cancer' },
    { id: 'colorectal', key: 'bowel', name: 'Bowel cancer' },
    { id: 'hip', key: 'hip', name: 'Hip fracture' }
  ];

  // Only the ratios, intervals and head count go in. Equal groups are assumed.
  function readStudy() {
    const h = B.hormoneTrial, groups = { nc: h.people / 2, nt: h.people / 2 };
    return studyRows.map(row => {
      const o = h.outcomes.find(x => x.id === row.id), r = B.recover(groups, o);
      const percent = Math.round(Math.abs(o.ratio - 1) * 100), more = o.ratio > 1;
      const ends = r.change.map(Math.abs).sort((a, b) => a - b);
      const published = B.per10k(o.c, h.nc, o.t, h.nt);
      return Object.assign({}, row, {
        percent, headline: percent + '%', direction: more ? 'extra' : 'fewer',
        exact: ends, low: Math.floor(ends[0]), high: Math.ceil(ends[1]),
        published, inside: published >= ends[0] && published <= ends[1], borderline: r.touches
      });
    });
  }

  function openStudy() {
    const rows = readStudy(), harms = rows.filter(r => r.direction === 'extra');
    showStudy({
      rows, choices: harms,
      who: 'women',
      title: 'One trial, four scary headlines',
      line: 'Hormone therapy against placebo, 16,608 women, about 5 years.',
      note: B.hormoneTrial.name + '. Baseline gets only its ratios, intervals and head count.',
      question: 'Which one scares you most?',
      falling: 'Now each grain is one of 10,000 women who took the hormones.',
      one: r => r.headline + ' more: about ' + r.low + ' to ' + r.high + ' extra women in every 10,000.',
      all: () => {
        const low = Math.min(...harms.map(r => r.low)), high = Math.max(...harms.map(r => r.high)), percents = harms.map(r => r.percent);
        return Math.min(...percents) + '% to ' + Math.max(...percents) + '% more. Each one is about ' + low + ' to ' + high + ' extra women in every 10,000.';
      },
      last: 'Very different percentages, about the same number of women. The illnesses aren’t equally serious.',
      landed() {
        fillStudyTable(rows);
        show('study', 'study-landed', ['result-line', 'result-note', 'truth-link', 'study-detail']);
        text('truth-link', 'The study, Table 2');
        $('truth-link').href = B.hormoneTrial.url;
        nextStep('Try your own headline', openOwn, ['Pick again', openStudy]);
      }
    });
  }

  // A visitor's own pasted study, dropped onto the same scale
  function openMine(rows, groups) {
    const L = W.mine, shown = rows.map((r, i) => ({
      key: 'r' + i, name: L.short(r.name), full: r.name, headline: r.change + '%', percent: Number(r.change),
      direction: r.state === 'none' ? 'unclear' : r.state, more: r.direction === 'higher', exact: r.exact, low: r.low, high: r.high
    }));
    showStudy({
      rows: shown, choices: shown, title: L.title(shown.length), line: L.line(groups.nc + groups.nt), note: L.note, question: L.question, falling: L.falling,
      one: L.one, all: () => L.all(shown), last: L.last,
      landed() {
        show('study', 'study-landed', ['result-line', 'result-note']);
        nextStep('Back to the list', () => { openOwn(); checkNumbers(); }, ['Pick again', () => openMine(rows, groups)]);
      }
    });
  }

  function showStudy(story) {
    turn++;
    text('claim-before', story.title);
    text('claim-number', '');
    text('claim-after', story.line);
    text('claim-note', story.note);
    body.classList.add('claim-whole');
    text('study-question', story.question);
    $('study-question').hidden = false;
    const box = $('study-choices');
    box.hidden = false;
    box.textContent = '';
    const way = r => r.direction === 'extra' || r.more ? 'more' : 'fewer';
    for (const r of story.choices) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn study-choice';
      b.dataset.key = r.key;
      const big = document.createElement('strong');
      big.textContent = r.headline;
      const name = document.createElement('span');
      name.textContent = way(r) + ': ' + W.soft(r.name);
      b.append(big, ' ', name);
      b.addEventListener('click', () => dropStudy(story, r));
      box.append(b);
    }
    show('study', 'study-pick', ['claim', 'claim-line', 'study']);
    nextStep(null);
    wait();
    window.scrollTo({ top: 0 });
    text('scene-text', story.choices.length + ' percentages, bigger ones drawn bigger: ' + story.choices.map(r => r.headline + ' ' + way(r) + ', ' + (r.full || r.name)).join('; ') + '.');
    const outcomes = story.rows.map(r => ({
      key: r.key, name: r.name, headline: r.headline, percent: r.percent, direction: r.direction,
      low: r.low, high: r.high, published: r.published, text: r.name + ', ' + r.headline + ' ' + way(r)
    }));
    outcomes.who = story.who || 'people';
    scene.catchUp = () => window.Scene.setStage('study', outcomes);
    // The drawing just came back into view, so let it take its new size before anything is placed
    const mine = turn;
    requestAnimationFrame(() => requestAnimationFrame(() => { if (mine === turn) scene.call('setStage', 'study', outcomes); }));
  }

  async function dropStudy(story, chosen) {
    const mine = turn;
    $('study-choices').hidden = true;
    body.dataset.state = 'study-falling';
    text('study-question', story.falling);
    let falls = null;
    if (scene.on) falls = window.Scene.study(chosen.key);
    if (falls) await inTime(falls.first);
    if (mine !== turn) return;
    text('result-line', story.one(chosen));
    $('claim').hidden = true;
    $('claim-line').hidden = true;
    $('result-line').hidden = false;
    if (falls) await inTime(falls.all);
    if (mine !== turn) return;
    text('result-line', story.all());
    text('result-note', story.last);
    story.landed();
    text('scene-text', $('result-line').textContent);
    wait();
  }

  // One table row. Heads are th with a scope, and so is the first cell of each row.
  function line(cells, tag) {
    const tr = document.createElement('tr');
    cells.forEach((c, i) => {
      const cell = document.createElement(i === 0 && tag !== 'th' ? 'th' : tag);
      if (cell.tagName === 'TH') cell.scope = tag === 'th' ? 'col' : 'row';
      cell.textContent = c;
      tr.append(cell);
    });
    return tr;
  }

  function fillWhy() {
    const t = $('why-clue-table'), head = document.createElement('thead'), main = document.createElement('tbody');
    text('why-clue-lead', say.whyClue);
    head.append(line(say.whyClueHead, 'th'));
    for (const r of B.questions(now.claim)) main.append(line(say.whyClueRow(r, now.claim), 'td'));
    t.replaceChildren(head, main);
  }

  function fillStudyTable(rows) {
    const t = $('study-table');
    t.textContent = '';
    const head = document.createElement('thead'), main = document.createElement('tbody');
    head.append(line(['Outcome', 'As a headline', 'Baseline works out, per 10,000', 'The study’s own counts'], 'th'));
    for (const r of rows) {
      const word = r.direction === 'extra' ? ' extra' : ' fewer';
      const tr = line([
        r.name, r.headline + (r.direction === 'extra' ? ' more' : ' fewer'), r.low + ' to ' + r.high + word + (r.borderline ? ', borderline' : ''),
        r.inside ? Math.round(r.published) + word : r.published.toFixed(2) + word + ', just outside Baseline\u2019s ' + r.exact[0].toFixed(1) + ' to ' + r.exact[1].toFixed(1)
      ], 'td');
      tr.className = r.inside ? 'is-inside' : 'is-outside';
      main.append(tr);
    }
    t.append(head, main);
    const notes = $('study-notes');
    notes.textContent = '';
    for (const s of [
      'These are six of 22 outcomes in the paper\u2019s table. Blood clots in the leg rose too, by 107%, and by more women: about 71 extra in every 10,000.',
      'The paper printed plain numbers too, 7 or 8 extra a year for each of these four. Baseline didn’t get them. They’re the check.',
      'These are the intervals in the paper’s summary. With its stricter ones, which allow for testing many outcomes, all four harms could be no difference. Breast cancer’s summary interval already touches it.',
      'One trial from 2002. Advice on these medicines has changed since, so it’s a question for a doctor.'
    ]) {
      const p = document.createElement('p');
      p.textContent = s;
      notes.append(p);
    }
  }

  /* ---------- 7. ask the question instead ---------- */

  function pressRoute(which) {
    $('route-interval').setAttribute('aria-pressed', which === 'interval');
    $('route-ask').setAttribute('aria-pressed', which === 'ask');
  }
  $('route-interval').addEventListener('click', () => {
    pressRoute('interval');
    $('clue').hidden = false;
    $('ask').hidden = true;
    $('clue-input').value = '';
    $('clue-input').focus();
  });
  $('route-ask').addEventListener('click', () => openAsk());

  function openAsk() {
    pressRoute('ask');
    text('ask-question', say.question(now.claim));
    text('ask-more', say.questionMore);
    $('answer-input').value = '';
    $('answer-of').value = W.whole(now.claim.nc);
    message('');
    const small = now.claim.people <= 200000; // larger studies take over a second to compare
    if (small) fillWhy();
    const parts = ['result-line', 'ask', 'working'];
    if (small) parts.push('why-clue');
    if (now.example.kind === 'own') parts.push('routes');
    text('result-line', say.fits(now.before.total));
    show('ask', 'counted', parts);
    wait();
    nextStep(null, null, now.example.kind === 'own' ? ['Change the headline', openOwn] : ['Back to the clue', () => open(now.guess)]);
  }
  makeCopy($('ask-copy'), () => $('ask-question').textContent + ' ' + $('ask-more').textContent);

  $('answer-example').addEventListener('click', () => {
    const c = now.claim, aim = Math.max(1, Math.round(c.nc / 100));
    const fit = B.count(c, [{ kind: 'comparison', low: aim, high: aim }]).total ? aim
      : (B.nearest(c, Math.sqrt(now.before.least.helped * now.before.most.helped)) || { c: aim }).c;
    $('answer-input').value = W.whole(fit);
    $('answer-of').value = W.whole(c.nc);
    useAnswer(true);
  });
  $('answer-form').addEventListener('submit', e => { e.preventDefault(); useAnswer(false); });

  async function useAnswer(madeUp) {
    const c = now.claim;
    // "100 of 10,000" typed in one box fills both
    const pair = /^(.+?)\s*(?:\/|\bout of\b|\bof\b|\bin\b)(?:\s+every)?\s*(.+)$/i.exec($('answer-input').value);
    if (pair && plain(pair[1]) >= 0 && plain(pair[2]) > 0) {
      $('answer-input').value = pair[1].trim();
      $('answer-of').value = W.whole(plain(pair[2]));
    }
    const typed = $('answer-input').value.trim(), percent = /%|percent/i.test(typed);
    const n = plain(typed), of = plain($('answer-of').value);
    if (!typed || !(n >= 0) || (!percent && !(of > 0)) || (!percent && n > of)) {
      message('Type how many people had the outcome, such as 100 of ' + W.whole(c.nc) + '.');
      $('answer-input').focus();
      return;
    }
    let low, high;
    if (percent) {
      const half = 0.5 * Math.pow(10, -(String(typed).replace(/[^\d.]/g, '').split('.')[1] || '').length);
      low = Math.max(1, Math.ceil((n - half) / 100 * c.nc)); high = Math.ceil((n + half) / 100 * c.nc) - 1;
    } else {
      low = Math.floor(n / of * c.nc + 1e-9); high = Math.ceil(n / of * c.nc - 1e-9);
    }
    const clue = { kind: 'comparison', low, high }, r = B.count(c, [clue]);
    if (!r.total) {
      message(W.whole(n) + (percent ? '%' : ' of ' + W.whole(of)) + ' doesn’t fit this headline. The study may have adjusted its figure, or the count may be for a different outcome.');
      return;
    }
    message('');
    now.clue = clue; now.after = r;
    now.span = { helped: [r.least.helped, r.most.helped], risk: r.risk, treated: r.treated };
    fillWorking();
    const one = r.total === 1;
    text('result-line', one ? countsText(r.least) + '.' : W.risk(r.risk[0], r.risk[1], now.names));
    text('result-note', (one ? W.whole(r.least.helped) + ' ' + say.endLabel(c, now.names) : say.band(now.span, c, now.names)) + '. ' +
      (one ? W.treatedPer(r.least, c, now.names) + '. ' : '') + (madeUp ? 'This used an example number, not one from a study.' : ''));
    text('full-headline-text', say.fullHeadline({ people: c.people, outcome: now.example.outcome, risk: r.risk, treated: r.treated, names: now.names, exact: one }));
    show('ask', 'answered', ['result-line', 'result-note', 'full-headline', 'working']);
    nextStep(now.example.kind === 'own' ? 'Try another headline' : 'Try your own headline', openOwn, ['Put the results back', clearAnswer]);
    await closeField(B.ruledOut(c, [clue], pointsNow()), now.before.total);
  }

  function clearAnswer() {
    now.clue = null; now.after = null;
    scene.call('setBand', null);
    scene.call('setRuledOut', null);
    openAsk();
  }

  makeCopy($('full-headline-copy'), () => $('full-headline-text').textContent);

  /* ---------- 8. your own headline ---------- */

  function openOwn() {
    turn++;
    wait();
    show('own', 'own', ['own']);
    ownMessage('');
    window.scrollTo({ top: 0 });
    $('claim-input').focus({ preventScroll: true });
  }
  function ownMessage(s, input) {
    $('own-message').hidden = !s;
    text('own-message', s || '');
    for (const f of $('claim-form').querySelectorAll('[aria-invalid]')) f.removeAttribute('aria-invalid');
    if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); }
    if (s) $('own-message').scrollIntoView({ block: 'nearest' });
  }
  $('reading-fields').addEventListener('input', () => ownMessage(''));
  $('own-back').addEventListener('click', start);
  $('nav-own').addEventListener('click', openOwn);
  $('own-go').addEventListener('click', openOwn);

  for (const s of B.ownExamples) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = s;
    b.addEventListener('click', () => { $('claim-input').value = s; readOwn(); showOwn(); });
    $('own-examples').append(b);
  }
  function readOwn() {
    const r = B.parse($('claim-input').value);
    now.reading = r;
    const equal = r.people != null && r.nc == null;
    $('field-change').value = r.change || '';
    $('field-direction').value = (r.direction || 'lower') + (r.measure === 'odds' ? ' odds' : '');
    $('field-comparison').value = r.nc != null ? W.whole(r.nc) : equal ? W.whole(Math.ceil(r.people / 2)) : '';
    $('field-treated').value = r.nt != null ? W.whole(r.nt) : equal ? W.whole(Math.floor(r.people / 2)) : '';
    $('randomized').checked = B.isTrial(r.text);
    $('adjusted').checked = r.adjusted || r.loose;
    return r;
  }
  function readTyped() {
    readOwn();
    ownMessage('');
    $('reading-fields').hidden = !now.reading.change && now.reading.people == null;
  }
  $('claim-input').addEventListener('input', readTyped);

  /* ---------- 9. a study's printed numbers, every result on one scale ---------- */

  const MOST_ROWS = 8;
  const FIELDS = [['name', 'Outcome'], ['ratio', 'Ratio'], ['low', '95% interval, low end'], ['high', 'High end'], ['p', 'P-value, if printed']];

  function addRow(values) {
    const box = $('numbers-rows'), n = box.children.length + 1;
    const row = document.createElement('fieldset'), legend = document.createElement('legend');
    row.className = 'numbers-row';
    legend.className = 'numbers-legend';
    legend.textContent = 'Result ' + n;
    row.append(legend);
    FIELDS.forEach(([key, label], i) => {
      const field = document.createElement('label'), name = document.createElement('span'), input = document.createElement('input');
      field.className = 'field numbers-' + key;
      name.className = 'field-label';
      name.textContent = label;
      input.className = 'field-input';
      input.autocomplete = 'off';
      if (key !== 'name') input.inputMode = 'decimal';
      input.maxLength = key === 'name' ? 60 : 12;
      input.dataset.key = key;
      input.value = values ? values[i] : '';
      field.append(name, input);
      row.append(field);
    });
    box.append(row);
    $('numbers-add').hidden = n >= MOST_ROWS;
    return row;
  }
  const rowField = (row, key) => row.querySelector('[data-key="' + key + '"]');
  $('numbers-add').addEventListener('click', () => rowField(addRow(), 'name').focus());

  for (const s of B.printedExamples) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = s.label;
    b.addEventListener('click', () => {
      $('numbers-rows').textContent = '';
      s.rows.forEach(r => addRow(r));
      $('numbers-comparison').value = s.nc;
      $('numbers-treated').value = s.nt;
      $('numbers-randomized').checked = s.trial;
      $('numbers-kind').value = s.measure || '';
      checkNumbers();
    });
    $('numbers-examples').append(b);
  }
  addRow();

  function numbersMessage(s, input) {
    $('numbers-message').hidden = !s;
    text('numbers-message', s || '');
    for (const f of $('numbers').querySelectorAll('[aria-invalid]')) f.removeAttribute('aria-invalid');
    if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); }
  }
  // What was worked out no longer matches what's typed, so it goes
  $('numbers').addEventListener('input', () => { $('summary').hidden = true; numbersMessage(''); });
  $('numbers').addEventListener('submit', e => { e.preventDefault(); checkNumbers(); });

  function checkNumbers() {
    const L = W.printed, results = [];
    numbersMessage('');
    $('summary').hidden = true;
    for (const row of $('numbers-rows').children) {
      const typed = Object.fromEntries(FIELDS.map(([key]) => [key, rowField(row, key).value])), r = B.readRow(typed);
      if (r.empty) continue;
      if (r.problem) { numbersMessage(L.problems[r.problem], rowField(row, r.field)); return; }
      results.push(Object.assign(r, { name: r.name || row.firstChild.textContent }));
    }
    if (!results.length) { numbersMessage(L.problems.missing, rowField($('numbers-rows').firstChild, 'ratio')); return; }
    const size = id => { const v = $(id).value.trim(); return v ? plain(v) : null; };
    const nc = size('numbers-comparison'), nt = size('numbers-treated'), trial = $('numbers-randomized').checked;
    for (const [id, n] of [['numbers-comparison', nc], ['numbers-treated', nt]]) {
      if (n !== null && !(Number.isInteger(n) && n >= 2 && n <= 1000000)) { numbersMessage(L.problems.size, $(id)); return; }
    }
    if (nc && nt && nc + nt > 1000000) { numbersMessage(W.problems['too-many'], $('numbers-comparison')); return; }
    showResults(results, trial && nc && nt ? { nc, nt } : null, trial, $('numbers-kind').value || null);
  }

  function showResults(results, groups, trial, measure) {
    const L = W.printed, rows = B.workOut(results, groups, { measure }), list = $('summary-rows');
    const wrong = rows.filter(r => r.state === 'misprint').length, scaled = rows.some(r => r.exact);
    list.textContent = '';
    $('summary').hidden = false;
    $('summary-axis').hidden = !scaled;
    text('summary-title', L.title(rows.length, wrong));
    text('summary-lead', wrong === rows.length ? L.fix : !trial ? L.notTrial : !groups ? L.noSizes : L.lead);
    // The scale runs to the biggest clear difference
    const most = Math.max(1, ...rows.map(r => r.state === 'none' || !r.exact ? 0 : r.exact[1])), place = v => 0.5 + v / most * 0.48;
    // Up to six can fall onto the scale. Clear differences go first, then the rest, in the order typed.
    const clear = rows.filter(r => ['extra', 'fewer'].includes(r.state)), usable = rows.filter(r => clear.includes(r) || r.state === 'none');
    const six = [...clear, ...usable.filter(r => r.state === 'none')].slice(0, 6), drop = $('summary-drop');
    drop.hidden = six.length < 2 || !clear.length;
    text('summary-drop', W.mine.button(six.length, usable.length));
    drop.onclick = () => openMine(usable.filter(r => six.includes(r)), groups);
    for (const r of rows) {
      const li = document.createElement('li'), opens = clear.includes(r) || r.state === 'none';
      li.className = 'summary-row is-' + ({ misprint: 'unusable', waiting: 'waiting-row' }[r.state] || r.state) + (r.agree.ok ? '' : ' is-odd');
      const go = document.createElement(opens ? 'button' : 'div'), bar = document.createElement('span'), says = document.createElement('span');
      if (opens) go.type = 'button';
      go.className = opens ? 'summary-name' : 'summary-name is-still';
      const name = document.createElement('strong'), headline = document.createElement('span');
      name.textContent = r.name;
      headline.textContent = L.headline(r, measure);
      go.append(name, ' ', headline);
      if (opens) go.addEventListener('click', () => openResult(r, groups, measure));
      bar.className = 'summary-bar';
      bar.setAttribute('aria-hidden', 'true');
      if (r.state === 'extra' || r.state === 'fewer') {
        const ends = r.exact.map(v => place(r.state === 'fewer' ? -v : v)).sort((a, b) => a - b);
        li.style.setProperty('--low', ends[0]);
        li.style.setProperty('--high', ends[1]);
      }
      says.className = 'summary-result';
      says.textContent = L.result(r);
      li.append(go, bar, says);
      if (!r.agree.ok || r.state === 'unusable') {
        const note = document.createElement('p');
        note.className = 'summary-note';
        note.textContent = r.agree.ok ? W.problems[r.problem] : W.agreeNote(r);
        li.append(note);
      }
      list.append(li);
    }
    body.dataset.state = 'summary';
    $('summary-title').focus({ preventScroll: true });
    $('summary').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }

  function openResult(r, groups, measure) {
    now.reading = null;
    openClaim({
      randomized: true,
      before: r.name + ', ' + W.printed.headline(r, measure), change: r.change, direction: r.direction, measure, nc: groups.nc, nt: groups.nt,
      interval: r.interval, outcome: r.name.split(' ').length <= 5 && !/^Result \d+$|^.{1,2}$/.test(r.name) ? W.soft(r.name) : null,
      note: r.name + ': ' + W.printed.headline(r, measure) + ', ' + W.whole(groups.nc + groups.nt) + ' people.'
    }, { significance: 'any' }, false);
  }

  function showOwn() {
    if (!now.reading) readOwn();
    if (/9\d(?:\.\d+)?\s?(?:%|per\s?cent)\s*(?:CI\b|confidence|credible)/i.test($('claim-input').value) || $('claim-input').value.length > 600) {
      // Part of a study, not a headline. Reading those got too much wrong, so the visitor types the numbers.
      ownMessage(W.printed.study);
      $('reading-fields').hidden = true;
      body.dataset.state = 'cannot-count';
      rowField($('numbers-rows').firstChild, 'ratio').focus();
      return;
    }
    const r = now.reading;
    const typed = $('field-change').value, change = plain(typed) >= 0 ? typed.replace(/[^\d.]/g, '') : '';
    const nc = Math.round(plain($('field-comparison').value)), nt = Math.round(plain($('field-treated').value));
    const given = v => v > 0, edited = change && given(nc) && given(nt) && !['points', 'absolute'].includes(r.problem);
    const [direction, odds] = $('field-direction').value.split(' ');
    let problem = r.problem;
    if (edited) {
      const people = nc + nt;
      problem = Number(change) <= 0 ? 'no-change' : Number(change) > 100 && direction === 'lower' ? 'over-100'
        : people < 4 || nc < 2 || nt < 2 ? 'too-few' : people > 1000000 ? 'too-many' : null;
    } else if (change && ['no-people', 'two-figures', 'direction', 'level', null].includes(problem)) problem = given(nc) || given(nt) ? 'one-group' : 'no-people';
    else if (!problem) problem = 'no-change';
    if (problem) {
      body.dataset.state = 'cannot-count';
      $('reading-fields').hidden = ['points', 'absolute', 'empty'].includes(problem);
      const box = typed && !change || ['two-figures', 'direction', 'level'].includes(problem) ? 'field-change'
        : problem === 'no-people' ? 'field-treated' : problem === 'one-group' ? (given(nt) ? 'field-comparison' : 'field-treated') : null;
      ownMessage(typed && !change ? W.problems['not-a-number'] : W.problem(Object.assign({}, r, { problem })), box && $(box));
      if (!box) $('claim-input').focus({ preventScroll: true });
      return;
    }
    openClaim({
      randomized: $('randomized').checked,
      before: r.text || change + '% ' + direction + (odds ? ' odds' : ' risk'),
      change: change.replace(/^0+(?=\d)/, '').replace(/^\./, '0.'), direction, measure: odds || null, nc, nt,
      note: r.upTo ? '“Up to” is the best case.' : ''
    }, {
      loose: $('adjusted').checked, within: change === r.change ? r.within : null, significance: r.significance
    }, r.assumed.groups && nc + nt === r.people);
  }

  function openClaim(example, extra, equal) {
    setClaim(Object.assign({ kind: 'own', whole: true, after: '' }, example), extra);
    now.claim.equalAssumed = equal && Math.abs(now.claim.nc - now.claim.nt) <= 1;
    if (!now.before.total) {
      body.dataset.state = 'no-fit';
      ownMessage(W.problems['no-fit']);
      return;
    }
    show('field', 'counting', ['claim']);
    sendClaim();
    window.scrollTo({ top: 0 });
    open(null);
  }
  $('claim-form').addEventListener('submit', e => { e.preventDefault(); if (!now.reading) readOwn(); showOwn(); });

  /* ---------- go ---------- */

  start();
  requestAnimationFrame(() => setTimeout(startScene, 0));
  if (/^#(own|study|real)$/.test(location.hash)) {
    ({ own: openOwn, study: openStudy, real: openReal })[location.hash.slice(1)]();
  }
})();
