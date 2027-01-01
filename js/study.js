/*
 * "Paste a study", a step of "Try your own headline". B.readStudy finds the numbers, they light up
 * in the text, and a person can put any of them right before anything is worked out.
 * Without B.readStudy this file does nothing, and the scene is the same as if it weren't here.
 * What the boxes mean and the maths are in study-read.js. The answer is shown by own.js.
 */
(function () {
  'use strict';
  const B = window.Baseline, S = B.study, W = B.words;
  if (!B.readStudy || !window.Own) return;
  const $ = id => document.getElementById(id);

  // Written for this page from each trial's published numbers: NEJM 2015;373:2103 and JAMA 2002;288:321
  const EXAMPLES = [
    { label: 'Blood pressure trial', text: 'In this randomized trial, 4678 adults with high blood pressure were assigned to intensive treatment and 4683 to standard treatment. The trial stopped early, after a median of 3.26 years. By then 243 people in the intensive group and 319 in the standard group had had a major heart or blood vessel problem (hazard ratio, 0.75; 95% CI, 0.64 to 0.89; P<0.001). Deaths from any cause were also lower with intensive treatment, 155 against 210 (hazard ratio, 0.73; 95% CI, 0.60 to 0.90; P=0.003).' },
    { label: 'Hormone trial', text: 'A total of 16608 women aged 50 to 79 were randomly assigned to estrogen plus progestin (n = 8506) or placebo (n = 8102). After a mean of 5.2 years the trial was stopped. Estimated hazard ratios, with nominal 95% confidence intervals, were 1.26 (1.00-1.59) for breast cancer, 1.41 (1.07-1.85) for stroke and 2.13 (1.39-3.25) for a blood clot in the lung.' }
  ];
  const TYPES = { hazard: 'Hazard ratio', risk: 'Risk ratio', rate: 'Rate ratio', odds: 'Odds ratio' };
  const upper = s => s.replace(/^[a-z]/, c => c.toUpperCase());
  const box = (k, label, more) => '<label class="is-' + k + '"><span>' + label + '</span><input data-box="' + k + '" autocomplete="off" maxlength="' + (k === 'outcome' ? 80 : 14) + '"' + (more || ' inputmode="decimal"') + '></label>';

  const step = document.createElement('form');
  step.className = 'own-step study';
  step.dataset.step = 'study';
  step.noValidate = true;
  step.hidden = true;
  step.innerHTML =
    '<div class="study-top"><button class="own-link own-back" type="button" data-study="home">Back to headlines</button><button class="own-link own-back" type="button" data-study="edit">Change the text</button></div>' +
    '<h3 class="own-title" tabindex="-1" id="study-title">Paste a study\u2019s summary</h3>' +
    '<label class="own-label" for="study-text">Baseline finds its numbers and says what they mean in people.</label>' +
    '<textarea class="study-text" id="study-text" spellcheck="false" autocomplete="off" placeholder="Paste the part with the results"></textarea>' +
    '<div class="study-view" id="study-view" tabindex="0" role="group" aria-label="The study\u2019s text"></div>' +
    '<div class="own-examples study-results" id="study-results" role="group" aria-label="Results in this text"></div>' +
    '<p class="own-message" data-message role="alert" hidden></p>' +
    '<p class="own-note" id="study-hint" role="status"></p>' +
    '<fieldset class="own-fields study-boxes"><legend class="own-hidden">The numbers Baseline found</legend>' +
    box('outcome', 'What happened to people', ' placeholder="Name of the outcome"') +
    '<label class="is-type"><span>Kind of ratio</span><select data-box="type">' + Object.entries(TYPES).map(([k, s]) => '<option value="' + k + '">' + s + '</option>').join('') + '</select></label>' +
    box('ratio', 'Ratio') + box('low', '95% low') + box('high', '95% high') + box('p', 'P-value', '') +
    box('nt', 'People treated') + box('nc', 'Comparison') + box('et', 'Treated, had it') + box('ec', 'Others, had it') +
    '<label class="own-check"><input type="checkbox" data-box="trial"><span>A randomized trial: each person was put in a group by chance</span></label></fieldset>' +
    '<div class="own-row study-go"><button class="own-go" type="submit" id="study-go"></button><span class="own-examples" id="study-examples" role="group" aria-label="Examples"></span></div>';
  document.querySelector('#own .own-card').append(step);

  const inputs = Object.fromEntries([...step.querySelectorAll('[data-box]')].map(i => [i.dataset.box, i]));
  let source = '', results = [], randomized = null, spans = {}, active = null, asked = 0;

  /* ---------- the text ---------- */

  function phase(name) {
    step.dataset.phase = name;
    $('study-go').textContent = name === 'write' ? 'Find the numbers' : 'See it in people';
  }
  function draw(fresh) {
    let lit = 0;
    $('study-view').replaceChildren(...S.cut(source, spans).map(p => {
      if (!p.number) return document.createTextNode(p.text);
      const el = document.createElement(p.field ? 'mark' : 'span');
      el.className = p.field ? 'is-' + p.field + (fresh ? ' is-new' : '') : 'study-number';
      if (p.field) el.style.setProperty('--i', lit++);
      el.textContent = p.text;
      el.addEventListener('click', () => pick(p));
      return el;
    }));
    if (fresh) for (const [k, i] of Object.entries(inputs)) i.parentNode.style.setProperty('--i', Math.max(0, Object.keys(spans).indexOf(k)));
    point();
  }
  // The number that goes with the box someone is in
  function point() {
    for (const m of $('study-view').querySelectorAll('mark')) m.classList.toggle('is-here', !!active && m.classList.contains('is-' + active));
    for (const [k, i] of Object.entries(inputs)) i.parentNode.classList.toggle('is-here', k === active);
  }
  function pick(p) {
    if (!active) { if (p.field) inputs[p.field].focus(); return; }
    const k = active, sizes = ['nt', 'nc', 'et', 'ec'];
    inputs[k].value = sizes.includes(k) ? p.text.replace(/\d{4,}/, s => W.whole(Number(s))) : p.text;
    for (const other of Object.keys(spans)) if (spans[other][0] === p.start) delete spans[other];
    spans[k] = [p.start, p.end];
    inputs[k].parentNode.classList.remove('is-asked');
    say('');
    // On to the next empty one, if something is still missing
    const next = step.querySelector('.is-asked input:not([type=checkbox])');
    active = null;
    draw();
    (next || inputs[k]).focus({ preventScroll: true });
  }

  function say(s, input) {
    const m = step.querySelector('[data-message]');
    for (const f of step.querySelectorAll('[aria-invalid]')) f.removeAttribute('aria-invalid');
    m.hidden = !s;
    m.textContent = s;
    $('study-hint').hidden = !!s;
    if (input) { input.setAttribute('aria-invalid', 'true'); input.focus({ preventScroll: true }); }
  }

  /* ---------- reading it ---------- */

  const WORDS = {
    'no-results': 'I can\u2019t find a ratio with its interval here. Paste the part with the results, or click a box and then its number.',
    'too-long': 'That\u2019s more than Baseline reads at once. Paste only the part with the results.',
    'failed': 'The reader didn\u2019t load. Click a box, then its number in the text.'
  };
  async function read() {
    source = $('study-text').value.trim();
    if (!source) { say('Paste the part of the study with the results, or pick an example.', $('study-text')); return; }
    const mine = ++asked, go = $('study-go');
    say('');
    go.disabled = true;
    go.textContent = 'Reading\u2026';
    let found;
    try { found = await B.readStudy(source); } catch (e) { found = { results: [], problem: 'failed' }; }
    if (mine !== asked) return;
    go.disabled = false;
    if (found.problem === 'too-long') { phase('write'); say(WORDS['too-long'], $('study-text')); return; }
    results = found.results || [];
    randomized = found.randomized;
    left = S.leftOut(found.skipped);
    phase('read');
    const row = $('study-results');
    row.hidden = results.length < 2;
    row.replaceChildren(...results.slice(0, 6).map((r, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = upper(r.outcome || (TYPES[r.type] || 'Ratio') + (r.ratio ? ' ' + r.ratio : ''));
      b.addEventListener('click', () => choose(i));
      return b;
    }));
    choose(0);
    if (!results.length) { say((left ? left + ' ' : '') + (WORDS[found.problem] || WORDS['no-results'])); inputs.ratio.focus({ preventScroll: true }); }
    else $('study-view').focus({ preventScroll: true });
  }

  function choose(i) {
    const b = S.boxes(results[i] || { ask: [] }, randomized);
    for (const [k, input] of Object.entries(inputs)) {
      if (input.type === 'checkbox') input.checked = b.values[k]; else input.value = b.values[k];
      const label = input.parentNode;
      label.classList.toggle('is-asked', b.ask.includes(k));
      if (k === 'et' || k === 'ec') label.hidden = !(b.values.et && b.values.ec);
    }
    [...$('study-results').children].forEach((el, n) => el.setAttribute('aria-pressed', n === i));
    spans = b.spans;
    active = null;
    say('');
    $('study-hint').textContent = S.asks(b.ask, b.level) + (left && results.length ? ' ' + left : '');
    draw(true);
    const first = $('study-view').querySelector('mark'), view = $('study-view');
    view.scrollTop = first ? Math.max(0, first.offsetTop - view.clientHeight / 3) : 0;
  }

  step.addEventListener('focusin', e => { const k = e.target.dataset.box; if (k) { active = k === 'trial' || k === 'type' || k === 'outcome' ? null : k; point(); } });
  step.addEventListener('input', e => {
    const k = e.target.dataset.box;
    say('');
    if (!k) return;
    e.target.parentNode.classList.remove('is-asked');
    if (spans[k] && source.slice(...spans[k]) !== e.target.value) { delete spans[k]; draw(); }
  });
  step.addEventListener('submit', e => {
    e.preventDefault();
    if (step.dataset.phase === 'write') { read(); return; }
    const v = Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.type === 'checkbox' ? i.checked : i.value])), r = S.solve(v);
    if (r.problem) { say(r.words, inputs[r.box]); return; }
    window.Own.study(r, (v.outcome.trim() ? upper(v.outcome.trim()) + ': ' : '') + TYPES[v.type].toLowerCase() + ' ' + v.ratio + ', 95% interval ' + v.low + ' to ' + v.high);
  });

  /* ---------- in and out ---------- */

  function write() { asked++; $('study-go').disabled = false; phase('write'); say(''); $('study-text').focus({ preventScroll: true }); }
  function open(text) {
    phase('write');
    window.Own.clear();
    window.Own.go('study');
    say('');
    if (text) { $('study-text').value = text; read(); }
  }
  step.querySelector('[data-study=home]').addEventListener('click', () => { asked++; window.Own.clear(); window.Own.go('read', $('own-text')); });
  step.querySelector('[data-study=edit]').addEventListener('click', write);
  $('study-text').addEventListener('paste', () => setTimeout(read));
  for (const e of EXAMPLES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = e.label;
    b.addEventListener('click', () => { $('study-text').value = e.text; read(); });
    $('study-examples').append(b);
  }

  // The way in, from the headline box
  const way = document.createElement('button');
  way.type = 'button';
  way.className = 'own-link own-aside';
  way.textContent = 'Paste a study\u2019s summary instead';
  way.addEventListener('click', () => open(''));
  $('own-check-link').before(way);
  $('own-check-link').hidden = true; // check.html does the same by hand
  $('own-text').maxLength = 20000;
  $('own-text').addEventListener('paste', () => setTimeout(() => { const s = $('own-text').value; if (B.own.isStudy(s)) { $('own-text').value = ''; open(s); } }));
  window.Study = { open };
})();
