/*
 * The page. It moves through a few steps, one main button at a time:
 *   guess, open the field, use a clue, check it, read a whole study, try your own.
 * Counting lives in count.js, recovery in recover.js, wording in words.js.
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
    clue: null, guess: null, picked: -1, reading: null
  };
  let turn = 0; // goes up with every new claim, so late animations are ignored

  /* ---------- small helpers ---------- */

  const PARTS = ['claim', 'risk', 'claim-line', 'guess', 'ends', 'scene-key', 'picked', 'routes', 'clue', 'ask', 'certainty', 'full-headline',
    'study', 'own', 'next-step', 'working', 'message', 'result-line', 'result-note', 'truth-link', 'next-quiet', 'study-detail'];
  const BELOW = ['full-headline', 'working', 'study-detail'];

  function show(view, state, parts) {
    body.dataset.view = view;
    body.dataset.state = state;
    for (const id of PARTS) $(id).hidden = !parts.includes(id);
    $('scene').hidden = view === 'own';
    // With no difference to draw, a plain scale takes the picture's place
    for (const id of ['scene-canvas', 'scene-labels']) $(id).classList.toggle('is-waiting', state === 'no-difference');
    $('takeaway').hidden = !parts.some(p => BELOW.includes(p));
  }

  // While the picture moves, the words keep their place but wait to be read.
  function wait(...ids) {
    if (ids.length && pressed && $('scene').getBoundingClientRect().top < 0) {
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      $('scene').scrollIntoView({ behavior: still ? 'instant' : 'smooth', block: 'start' });
    }
    for (const id of ['scene-top', 'scene-bottom']) $(id).classList.toggle('is-waiting', ids.includes(id));
    for (const id of ['scene-top', 'scene-bottom']) $(id).inert = ids.includes(id);
    if (!ids.length && pressed) focusNext();
  }

  // The pressed button is gone by now, so the keyboard moves on to the next one,
  // unless the visitor has already moved it somewhere else.
  let pressed = false;
  addEventListener('click', () => { pressed = true; }, true);
  function focusNext() {
    pressed = false;
    const at = document.activeElement;
    if (at !== body && at.getClientRects().length) return;
    const next = [...$('scene-bottom').querySelectorAll('.btn-primary, .route, .study-choice')].find(b => b.offsetParent);
    (next || $('result-line')).focus({ preventScroll: true });
  }
  const text = (id, s) => { $(id).textContent = s; };

  // One plain number, such as "1,000", "0.5" or "7%". Anything else is NaN.
  const plain = s => {
    const found = /^\s*(\d[\d,]*(?:\.\d{1,6})?|\.\d{1,6})\s*(?:%|percent|people|patients|women|men)?\s*$/i.exec(s);
    return found ? Number(found[1].replace(/,/g, '')) : NaN;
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
      change: example.change, direction: example.direction, people: example.people, nc: example.nc, nt: example.nt
    }, extra));
    now.names = B.groupNames[example.kind] || B.groupNames.own;
    scene.catchUp = null;
    now.points = null; now.bytes = null; now.clue = null; now.after = null; now.guess = null; now.picked = -1;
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
    const v = Math.round(plain($('guess-number').value));
    open(v >= 0 ? Math.min(10000, v) : null);
  });
  $('guess-skip').addEventListener('click', () => open(null));

  /* ---------- 2. open the field ---------- */

  function fillEnds(r) {
    const c = now.claim;
    text('low-number', W.people(r.least.helped));
    text('low-label', say.endLabel(c));
    text('low-counts', countsText(r.least) + '. ' + W.treatedPer(r.least, c) + '.');
    text('high-number', W.people(r.most.helped));
    text('high-label', say.endLabel(c));
    text('high-counts', countsText(r.most) + '. ' + W.treatedPer(r.most, c) + '.');
    text('high-note', say.extreme(both(r.most)));
  }

  async function open(guess) {
    const mine = turn, r = now.before, kind = now.example.kind, interval = now.example.interval;
    now.guess = guess;
    fillEnds(r);
    fillWorking();
    text('result-line', say.fits(r.total));
    text('result-note', guess != null ? say.guess(guess, r, now.claim) : pointsNow().sampled ? say.each(now.points.n, r.total) : kind === 'example' ? '' : now.example.note);
    text('scene-text', 'The grains spread out along a scale, from ' + W.whole(r.least.helped) + ' to ' + W.whole(r.most.helped) + ' ' + say.endLabel(now.claim) + '.');
    const parts = ['result-line', 'ends', 'scene-key', 'working'];
    if ($('result-note').textContent) parts.push('result-note');
    if (kind !== 'example') parts.push(interval ? 'clue' : 'routes');
    show('field', 'counting', parts);
    if (kind === 'example') nextStep('Now try a real one', openReal);
    else if (interval) { $('clue-input').value = interval.low.toFixed(2) + ' to ' + interval.high.toFixed(2); nextStep(null); }
    else { pressRoute(null); nextStep(null, null, ['Change the headline', openOwn]); }

    wait('scene-top', 'scene-bottom');
    scene.catchUp = () => { window.Scene.setGuess(guess); window.Scene.setStage('field'); };
    scene.call('setGuess', guess);
    await scene.call('setStage', 'field');
    if (mine !== turn) return;
    wait();
    body.dataset.state = 'counted';
  }

  function openReal() {
    setClaim(B.examples.sprint);
    show('field', 'counting', ['claim', 'claim-line']);
    sendClaim();
    window.scrollTo({ top: 0 });
    open(null);
  }

  /* ---------- how the count got here ---------- */

  function fillWorking() {
    const list = $('funnel'), clues = now.clue ? [now.clue] : [];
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
    text('picked-counts', 'One result: ' + countsText(r) + '. ' + W.whole(helped) + ' ' + say.endLabel(now.claim) + '.');
  }

  $('picked-open').addEventListener('click', async () => {
    const i = now.picked, p = now.points;
    if (i < 0) return;
    $('picked-open').hidden = true;
    body.dataset.view = 'inside';
    const r = await scene.call('setStage', 'people', { c: p.c[i], nc: p.nc, t: p.t[i], nt: p.nt });
    $('picked-counts').textContent += ' ' + (r && r.each > 1 ? 'Each mark is ' + r.each + ' people. ' : '') + 'Where each person stands is random. The counts are exact.';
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
    if (now.reading && now.reading.adjusted && now.example.kind === 'own') k.adjusted = true;
    const r = B.recover(now.claim, k);
    if (r.problem) { message(W.problems[r.problem]); $('clue-input').focus(); return; }
    if (r.crosses) { noDifference(r); return; }
    useClue(k, r);
  });

  async function useClue(k, recovered) {
    const mine = turn;
    message('');
    now.clue = k;
    // The interval replaces the assumption that p is below 0.05, so a result
    // that only just misses that test still counts.
    now.after = B.count(Object.assign({}, now.claim, { significance: 'any' }), [k]);
    now.span = B.answerSpan(recovered, now.after);
    if (!now.after.total) { onlyRange(recovered); return; }
    now.bytes = B.ruledOut(now.claim, [k], pointsNow());
    fillWorking();
    answerScreen('recovered', recovered);
    await closeField(now.bytes);
  }

  // The field closes on what's left. The count falls with it, then the answer shows.
  async function closeField(bytes) {
    const mine = turn, s = now.span, line = $('result-line').textContent, note = $('result-note');
    text('result-line', say.settled(now.before.total));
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

  function answerScreen(state, recovered) {
    const r = now.after, s = now.span, trial = now.example.trial;
    text('result-line', W.risk(s.risk[0], s.risk[1], now.names.comparison));
    const from = now.clue.kind === 'interval' ? (trial ? say.recovered : 'Worked out from the interval.') : '';
    text('result-note', say.band(s, now.claim) + '. ' + from);
    const parts = ['result-line', 'result-note', 'full-headline', 'working', 'scene-key'];
    if (recovered && recovered.reasons.length) { text('certainty', W.lessCertain(recovered.reasons)); parts.push('certainty'); }
    text('full-headline-text', say.fullHeadline({
      people: now.claim.people, outcome: now.example.outcome, risk: s.risk, treated: s.treated, names: now.names
    }));
    text('scene-text', W.whole(now.before.total - r.total) + ' grains fade. ' + W.whole(r.total) + ' keep their color.');
    show('field', state, parts);
    if (trial) nextStep('Check it against the study', check, ['Put the results back', clearClue]);
    else nextStep('Try another headline', openOwn, ['Put the results back', clearClue]);
  }

  // The interval alone still gives a range when no whole-number pair fits both.
  function onlyRange(r) {
    text('result-line', W.risk(r.risk[0], r.risk[1], now.names.comparison));
    text('result-note', 'Worked out from the interval alone. No pair of counts fits both the headline and the interval exactly, which often means the study adjusted its figure.');
    text('certainty', W.lessCertain(r.reasons.length ? r.reasons : ['adjusted']));
    text('full-headline-text', say.fullHeadline({ people: now.claim.people, outcome: now.example.outcome, risk: r.risk, treated: r.treated, names: now.names }));
    show('field', 'recovered', ['result-line', 'result-note', 'certainty', 'full-headline']);
    nextStep('Try another headline', openOwn, ['Put the results back', clearClue]);
  }

  function noDifference(r) {
    turn++;
    text('result-line', say.noDifference);
    text('result-note', W.risk(r.risk[0], r.risk[1], now.names.comparison) + ' Its interval includes no change at all, so there’s no number helped to show.');
    $('risk-bar').style.setProperty('--low', r.risk[0]);
    $('risk-bar').style.setProperty('--high', r.risk[1]);
    show('field', 'no-difference', ['result-line', 'result-note', 'risk']);
    nextStep('Try another headline', openOwn);
  }

  async function clearClue() {
    now.clue = null; now.after = null; now.bytes = null;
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
    text('truth-link', now.example.source);
    $('truth-link').href = trial.url;
    show('field', 'checking', ['result-line', 'result-note', 'full-headline', 'working', 'truth-link', 'scene-key']);
    nextStep('Now read a whole study', openStudy, ['See the people', () => publishedPeople(trial)]);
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
    text('result-note', (r && r.each > 1 ? 'Each mark is ' + r.each + ' people. ' : '') + 'Where each person stands is random. The counts are exact.');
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

  async function openStudy() {
    turn++;
    const rows = readStudy(), harms = rows.filter(r => r.direction === 'extra');
    text('claim-before', 'One trial, four scary headlines');
    text('claim-number', '');
    text('claim-after', 'Hormone therapy against placebo, 16,608 women, about 5 years.');
    text('claim-note', B.hormoneTrial.name + '. Baseline gets only its ratios, intervals and head count.');
    body.classList.add('claim-whole');
    text('study-question', 'Which one scares you most?');
    $('study-question').hidden = false;
    const box = $('study-choices');
    box.hidden = false;
    box.textContent = '';
    for (const r of harms) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn study-choice';
      b.dataset.key = r.key;
      const big = document.createElement('strong');
      big.textContent = r.headline;
      const name = document.createElement('span');
      name.textContent = 'more: ' + r.name.toLowerCase();
      b.append(big, ' ', name);
      b.addEventListener('click', () => dropStudy(rows, r));
      box.append(b);
    }
    show('study', 'study-pick', ['claim', 'claim-line', 'study']);
    nextStep(null);
    wait();
    window.scrollTo({ top: 0 });
    text('scene-text', 'Four percentages, each sized by its own number: ' + harms.map(r => r.headline + ' more, ' + r.name).join('; ') + '.');
    const outcomes = rows.map(r => ({
      key: r.key, name: r.name, headline: r.headline, percent: r.percent, direction: r.direction,
      low: r.low, high: r.high, published: r.published, text: r.name + ', ' + r.headline + (r.direction === 'extra' ? ' more' : ' fewer')
    }));
    scene.catchUp = () => window.Scene.setStage('study', outcomes);
    scene.call('setStage', 'study', outcomes);
  }

  async function dropStudy(rows, chosen) {
    const mine = turn, harms = rows.filter(r => r.direction === 'extra');
    $('study-choices').hidden = true;
    body.dataset.state = 'study-falling';
    text('study-question', 'Now each grain is one of 10,000 women who took the hormones.');
    let falls = null;
    if (scene.on) falls = window.Scene.study(chosen.key);
    if (falls) await inTime(falls.first);
    if (mine !== turn) return;
    text('result-line', chosen.headline + ' more: about ' + chosen.low + ' to ' + chosen.high + ' extra women in every 10,000.');
    $('claim').hidden = true;
    $('claim-line').hidden = true;
    $('result-line').hidden = false;
    if (falls) await inTime(falls.all);
    if (mine !== turn) return;
    const low = Math.min(...harms.map(r => r.low)), high = Math.max(...harms.map(r => r.high));
    const percents = harms.map(r => r.percent);
    text('result-line', Math.min(...percents) + '% to ' + Math.max(...percents) + '% more. Each one is about ' + low + ' to ' + high + ' extra women in every 10,000.');
    text('result-note', 'Very different percentages, about the same number of women. The illnesses aren’t equally serious.');
    fillStudyTable(rows);
    show('study', 'study-landed', ['result-line', 'result-note', 'truth-link', 'study-detail']);
    text('truth-link', 'The study, Table 2');
    $('truth-link').href = B.hormoneTrial.url;
    text('scene-text', $('result-line').textContent);
    nextStep('Try your own headline', openOwn, ['Pick again', openStudy]);
    wait();
  }

  function fillStudyTable(rows) {
    const t = $('study-table');
    t.textContent = '';
    const line = (cells, tag) => {
      const tr = document.createElement('tr');
      cells.forEach((c, i) => {
        const cell = document.createElement(i === 0 && tag !== 'th' ? 'th' : tag);
        if (cell.tagName === 'TH') cell.scope = tag === 'th' ? 'col' : 'row';
        cell.textContent = c;
        tr.append(cell);
      });
      return tr;
    };
    const head = document.createElement('thead'), main = document.createElement('tbody');
    head.append(line(['Outcome', 'As a headline', 'Baseline works out, per 10,000', 'The study’s own counts'], 'th'));
    for (const r of rows) {
      const word = r.direction === 'extra' ? ' extra' : ' fewer';
      const tr = line([
        r.name, r.headline + (r.direction === 'extra' ? ' more' : ' fewer'), r.low + ' to ' + r.high + word + (r.borderline ? ', borderline' : ''),
        r.inside ? Math.round(r.published) + word : r.published.toFixed(2) + word + ', just outside our ' + r.exact[0].toFixed(1) + ' to ' + r.exact[1].toFixed(1)
      ], 'td');
      tr.className = r.inside ? 'is-inside' : 'is-outside';
      main.append(tr);
    }
    t.append(head, main);
    const notes = $('study-notes');
    notes.textContent = '';
    for (const s of [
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
    const parts = ['result-line', 'ask', 'working'];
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
    text('result-line', one ? countsText(r.least) + '.' : W.risk(r.risk[0], r.risk[1], now.names.comparison));
    text('result-note', (one ? W.whole(r.least.helped) + ' ' + say.endLabel(c) : say.band(now.span, c)) + '. ' +
      (one ? W.treatedPer(r.least, c) + '. ' : '') + (madeUp ? 'This used an example number, not one from a study.' : ''));
    text('full-headline-text', say.fullHeadline({ people: c.people, outcome: now.example.outcome, risk: r.risk, treated: r.treated, names: now.names, exact: one }));
    show('ask', 'answered', ['result-line', 'result-note', 'full-headline', 'working']);
    nextStep(now.example.kind === 'own' ? 'Try another headline' : 'Try your own headline', openOwn, ['Put the results back', clearAnswer]);
    await closeField(B.ruledOut(c, [clue], pointsNow()));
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
  function ownMessage(s) {
    $('own-message').hidden = !s;
    text('own-message', s || '');
  }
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
    $('field-direction').value = r.direction || 'lower';
    $('field-comparison').value = r.nc != null ? W.whole(r.nc) : equal ? W.whole(Math.ceil(r.people / 2)) : '';
    $('field-treated').value = r.nt != null ? W.whole(r.nt) : equal ? W.whole(Math.floor(r.people / 2)) : '';
    $('adjusted').checked = r.adjusted || r.loose;
    return r;
  }
  $('claim-input').addEventListener('input', () => {
    readOwn();
    ownMessage('');
    $('reading-fields').hidden = !now.reading.change && now.reading.people == null;
  });

  function showOwn() {
    const r = now.reading || readOwn();
    const typed = $('field-change').value, change = plain(typed) >= 0 ? typed.replace(/[^\d.]/g, '') : '';
    const nc = Math.round(plain($('field-comparison').value)), nt = Math.round(plain($('field-treated').value));
    const edited = change && nc && nt && !['points', 'absolute', 'odds'].includes(r.problem);
    let problem = r.problem;
    if (edited) {
      const people = nc + nt;
      problem = Number(change) <= 0 ? 'no-change' : Number(change) > 100 && $('field-direction').value === 'lower' ? 'over-100'
        : people < 4 || nc < 2 || nt < 2 ? 'too-few' : people > 1000000 ? 'too-many' : null;
    } else if (!problem) problem = change ? 'no-people' : 'no-change';
    if (problem) {
      ownMessage(typed && !change ? W.problems['not-a-number'] : W.problem(Object.assign({}, r, { problem })));
      body.dataset.state = 'cannot-count';
      $('reading-fields').hidden = ['points', 'absolute', 'odds', 'empty'].includes(problem);
      $(problem === 'no-people' ? 'field-treated' : 'claim-input').focus();
      return;
    }
    const whole = r.text;
    setClaim({
      kind: 'own', whole: true, before: whole || change + '% ' + $('field-direction').value + ' risk', after: '',
      change: change.replace(/^0+(?=\d)/, '').replace(/^\./, '0.'), direction: $('field-direction').value, nc, nt,
      note: r.upTo ? '“Up to” is the best case.' : ''
    }, {
      loose: $('adjusted').checked, within: change === r.change ? r.within : null, significance: r.significance
    });
    now.claim.equalAssumed = Math.abs(nc - nt) <= 1 && !!r.assumed.groups;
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
