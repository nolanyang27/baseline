/*
 * check.html: a study's printed numbers. First, do they fit together (agree.js)?
 * Then each result is worked back to people (printed.js) and drawn as a tower of
 * 10,000 windows, one for each person treated.
 */
(function () {
  'use strict';
  const B = window.Baseline, W = B.words, L = W.printed, O = B.own;
  const $ = id => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const MOST_ROWS = 8, COLUMNS = 50, ROWS = 200;
  const FIELDS = [['name', 'Outcome'], ['ratio', 'Ratio'], ['low', '95% low'], ['high', '95% high'], ['p', 'P-value']];
  const text = (id, s) => { $(id).textContent = s; };

  /* ---------- the boxes ---------- */

  function addRow(values) {
    const row = document.createElement('fieldset'), legend = document.createElement('legend'), n = $('check-rows').children.length + 1;
    row.className = 'check-row';
    legend.className = 'own-hidden';
    legend.textContent = 'Result ' + n;
    row.append(legend);
    FIELDS.forEach(([key, label], i) => {
      const field = document.createElement('label'), name = document.createElement('span'), input = document.createElement('input');
      name.textContent = label;
      input.dataset.key = key;
      input.autocomplete = 'off';
      input.maxLength = key === 'name' ? 60 : 12;
      if (key === 'name') input.placeholder = 'Name of the outcome'; else input.inputMode = 'decimal';
      input.value = values && values[i] || '';
      field.append(name, input);
      row.append(field);
    });
    $('check-rows').append(row);
    $('check-add').hidden = n >= MOST_ROWS;
    return row;
  }
  const field = (row, key) => row.querySelector('[data-key="' + key + '"]');
  $('check-add').addEventListener('click', () => field(addRow(), 'name').focus());

  function message(s, input) {
    $('check-message').hidden = !s;
    text('check-message', s || '');
    for (const f of $('check-form').querySelectorAll('[aria-invalid]')) f.removeAttribute('aria-invalid');
    if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); }
  }

  for (const s of B.printedExamples) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = s.label;
    b.addEventListener('click', () => { $('check-paste').hidden = true; load(s); check(); });
    $('check-examples').append(b);
  }
  function load(s) {
    $('check-rows').textContent = '';
    s.rows.forEach(r => addRow(r));
    $('check-nc').value = s.nc; $('check-nt').value = s.nt;
    $('check-trial').checked = s.trial;
    $('check-kind').value = s.measure || '';
    press(s.label);
  }
  const press = label => { for (const b of $('check-examples').children) b.setAttribute('aria-pressed', b.textContent === label); };

  // What was worked out no longer matches what's typed, so it goes
  $('check-form').addEventListener('input', () => { $('check-result').hidden = true; message(''); press(null); });
  $('check-form').addEventListener('submit', e => {
    e.preventDefault();
    if (!check()) return;
    $('check-says').focus({ preventScroll: true });
    $('check-result').scrollIntoView({ block: 'nearest', behavior: still.matches ? 'instant' : 'smooth' });
  });

  function check() {
    const results = [];
    message('');
    $('check-result').hidden = true;
    for (const row of $('check-rows').children) {
      const typed = Object.fromEntries(FIELDS.map(([key]) => [key, field(row, key).value])), r = B.readRow(typed);
      if (r.empty) continue;
      if (O.crisis(typed.name)) { message(W.problems.crisis); return false; } // no number, and who to call
      if (r.problem) { message(L.problems[r.problem], field(row, r.field)); return false; }
      results.push(Object.assign(r, { name: r.name || row.firstChild.textContent }));
    }
    if (!results.length) { message(L.problems.missing, field($('check-rows').firstChild, 'ratio')); return false; }
    const size = id => { const v = $(id).value.trim(); return v ? O.plain(v) : null; }, nc = size('check-nc'), nt = size('check-nt');
    for (const [id, n] of [['check-nt', nt], ['check-nc', nc]]) {
      if (n !== null && !(Number.isInteger(n) && n >= 2 && n <= B.MAX_PEOPLE)) { message(L.problems.size, $(id)); return false; }
    }
    if (nc && nt && nc + nt > B.MAX_PEOPLE) { message(W.problems['too-many'], $('check-nc')); return false; }
    const trial = $('check-trial').checked;
    show(results, trial && nc && nt ? { nc, nt } : null, trial, $('check-kind').value || null);
    return true;
  }

  /* ---------- what came back ---------- */

  let drawn = 0;
  function show(results, groups, trial, measure) {
    const rows = B.workOut(results, groups, { measure }), wrong = rows.filter(r => r.state === 'misprint').length, street = $('check-street'), mine = ++drawn;
    $('check-result').hidden = false;
    $('check-more').hidden = true;
    text('check-says', L.title(rows.length, wrong));
    text('check-note', wrong === rows.length ? L.fix.replace(' above', ' in the boxes') : !trial ? L.notTrial.replace(' above', '') : !groups ? L.noSizes : 'People for every 10,000 treated, worked out from each ratio and interval. Pick a tower to open it.');
    street.textContent = '';
    const towers = rows.map(r => {
      const li = document.createElement('li'), button = document.createElement('button'), canvas = document.createElement('canvas');
      const line = (tag, cls, s) => { const el = document.createElement(tag); el.className = cls; el.textContent = s; return el; };
      li.className = 'is-' + r.state;
      button.type = 'button';
      button.className = 'check-tower';
      button.setAttribute('aria-expanded', 'false');
      canvas.setAttribute('aria-hidden', 'true');
      const loud = L.headline(r, measure), at = loud.indexOf(' ');
      button.append(...(Number(r.change) ? [line('strong', '', loud.slice(0, at)), line('span', 'check-way', loud.slice(at + 1))] : [line('strong', '', 'Same')]),
        line('span', 'check-name', r.name), canvas, line('span', 'check-people', L.result(r)));
      button.addEventListener('click', () => more(button, r, groups, measure));
      li.append(button);
      street.append(li);
      const clear = r.state === 'extra' || r.state === 'fewer', read = reader(r, groups, measure);
      const found = groups && r.exact ? B.workBack(groups, r.interval, { measure }) : null, one = found && found.risks.length === 1;
      const p = clear || r.state === 'none' ? O.people(read, { risk: r.risk, treated: r.treated, helped: clear ? r.exact : [0, 0] }) : null;
      return { canvas, p, state: r.state, still: one };
    });
    $('check-result').classList.toggle('is-flat', !towers.some(t => t.p));
    $('check-key').hidden = !towers.some(t => t.p);
    for (const way of ['fewer', 'extra']) $('check-key').querySelector('.is-' + way).hidden = !rows.some(r => r.state === way);
    requestAnimationFrame(() => light(towers, mine));
    // The first thing that needs a look opens by itself
    const odd = rows.findIndex(r => !r.agree.ok || r.state === 'unusable');
    if (odd >= 0) more(street.children[odd].firstChild, rows[odd], groups, measure);
  }
  const reader = (r, groups, measure) => ({
    claim: { nc: groups ? groups.nc : 1, nt: groups ? groups.nt : 1, people: groups ? groups.nc + groups.nt : 0, direction: r.direction, measure: measure || 'risk' },
    names: Object.assign({}, B.groupNames.own, { neutral: true }), kind: 'neutral'
  });

  function more(button, r, groups, measure) {
    const was = button.getAttribute('aria-expanded') === 'true';
    for (const b of $('check-street').querySelectorAll('button')) b.setAttribute('aria-expanded', 'false');
    $('check-more').hidden = was;
    if (was) return;
    button.setAttribute('aria-expanded', 'true');
    text('check-more-name', r.name + ', ' + L.headline(r, measure));
    const says = [W.agreeNote(r)], doubt = [];
    if (r.agree.ok && r.state === 'unusable') says.push(W.problems[r.problem]);
    if (r.exact) {
      const read = reader(r, groups, measure), found = B.workBack(groups, r.interval, { measure });
      const parts = found.risks.map((risk, i) => ({ risk, treated: found.treateds[i] }));
      if (r.state === 'none') says.push('The interval includes no change at all. ' + W.risks(parts, read.names));
      else {
        says.push(O.sentence(read, { parts, helped: r.exact }));
        if (r.borderline) says.push('Borderline: one end of the interval is no change at all.');
        doubt.push(O.chance(read, { found, parts, k: r.interval, helped: r.exact }));
        if (r.reasons.length) doubt.push(W.lessCertain(r.reasons));
      }
    }
    text('check-more-text', says.join(' '));
    text('check-more-doubt', doubt.join(' '));
    $('check-more-doubt').hidden = !doubt.length;
  }

  /* ---------- towers ---------- */

  // Nobody can know which people, so the windows are random. Every tower uses the same order.
  const order = (() => {
    const list = Uint16Array.from({ length: COLUMNS * ROWS }, (_, i) => i);
    let seed = 20027;
    for (let i = list.length - 1; i > 0; i--) {
      seed = (seed * 48271) % 2147483647;
      const j = seed % (i + 1), hold = list[i];
      list[i] = list[j]; list[j] = hold;
    }
    return list;
  })();
  const COLORS = { extra: ['#FF5B4D', '#a8463e'], fewer: ['#FFC861', '#8f7542'] };

  function draw(tower, part) {
    const { canvas, p, state } = tower, c = canvas.getContext('2d'), w = canvas.width, h = canvas.height, sx = w / COLUMNS, sy = h / ROWS;
    const cell = (i, color, grow) => {
      const k = order[i], x = (k % COLUMNS) * sx, y = Math.floor(k / COLUMNS) * sy;
      c.fillStyle = color;
      c.fillRect(x + sx * (.19 - grow), y + sy * (.19 - grow), sx * (.62 + 2 * grow), sy * (.62 + 2 * grow));
    };
    c.fillStyle = '#0c1225'; c.fillRect(0, 0, w, h);
    const from = p ? p.changed + p.maybe + p.still : 0;
    for (let i = from; i < order.length; i++) cell(i, state === 'misprint' || state === 'unusable' ? '#151b30' : '#26324f', 0);
    if (!p) return;
    const hot = COLORS[state] || [], lit = p.changed + p.maybe;
    for (let i = lit; i < lit + p.still; i++) cell(i, tower.still ? '#74393b' : '#26324f', 0);
    // Who it changed goes last and a little larger, so a handful can still be seen
    const few = lit < 400;
    for (let i = Math.floor(lit * part) - 1; i >= 0; i--) {
      if (i < p.changed && few) { c.globalAlpha = .12; cell(i, hot[0], 2); c.globalAlpha = .3; cell(i, hot[0], 1); c.globalAlpha = 1; }
      cell(i, i < p.changed ? hot[0] : hot[1], few ? .36 : .12);
    }
  }
  function light(towers, mine) {
    for (const t of towers) {
      const r = t.canvas.getBoundingClientRect(), scale = Math.min(3, Math.max(2, devicePixelRatio || 1));
      t.canvas.width = Math.round(r.width * scale); t.canvas.height = Math.round(r.height * scale);
    }
    const began = performance.now();
    (function step(now) {
      if (mine !== drawn) return;
      const part = still.matches ? 1 : Math.min(1, Math.max(0, (now - began) / 900));
      for (const t of towers) draw(t, part);
      if (part < 1) requestAnimationFrame(step);
    })(began);
  }
  let wait = 0;
  addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => { if (!$('check-result').hidden && innerWidth !== width) check(); width = innerWidth; }, 200); });
  let width = innerWidth;

  /* ---------- a study brought over from "Try your own headline" ---------- */

  // Every number in it is a button. Which box it belongs in is the reader's call, so nothing is guessed.
  const NEXT = { ratio: 'the ratio', low: 'the low end of its 95% interval', high: 'the high end of its 95% interval', p: 'the p-value', 'check-nt': 'how many people were treated', 'check-nc': 'how many were in the comparison group' };
  const key = input => input && (input.dataset.key || input.id);
  let box = null;
  function aim(input) {
    box = NEXT[key(input)] ? input : null;
    text('check-next', box ? 'Now click ' + NEXT[key(box)] + '.' : 'Check the boxes, then press \u201cCheck these numbers\u201d.');
  }
  function paste(s) {
    // An interval the headline already prints goes straight into the boxes, to be checked and not retyped
    const found = O.printedRows(s).slice(0, MOST_ROWS), sizes = O.fields(B.parse(s)), known = found.length && sizes.nt && sizes.nc && !(B.parse(s).assumed || {}).groups;
    load({ rows: found.length ? found.map(r => ['', r.ratio, r.low, r.high]) : [[]], nc: known ? sizes.nc : '', nt: known ? sizes.nt : '', trial: B.isTrial(s), measure: /\bodds ratio\b/i.test(s) ? 'odds' : '' });
    $('check-result').hidden = true;
    message('');
    $('check-paste').hidden = false;
    const filled = new Set(found.flatMap(r => [r.ratio, r.low, r.high]).concat(known ? [sizes.nt, sizes.nc] : []));
    $('check-text').replaceChildren(...O.cut(s).map(piece => {
      if (!piece.number) return document.createTextNode(piece.text);
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = piece.text;
      if (filled.has(piece.text)) b.classList.add('is-used');
      b.addEventListener('click', () => {
        if (!box) return;
        const row = box.closest('.check-row') || $('check-rows').lastChild, at = key(box);
        box.value = piece.text.replace(/\u00b7/g, '.');
        box.dispatchEvent(new Event('input', { bubbles: true }));
        b.classList.add('is-used');
        aim(at === 'ratio' ? field(row, 'low') : at === 'low' ? field(row, 'high') : at === 'check-nt' ? $('check-nc') : at === 'check-nc' || $('check-nt').value ? null : $('check-nt'));
      });
      return b;
    }));
    aim(found.length ? known ? null : $('check-nt') : field($('check-rows').firstChild, 'ratio'));
    if (found.length) text('check-next', 'These numbers are filled in from your text. ' + $('check-next').textContent);
  }
  $('check-form').addEventListener('focusin', e => { if (!$('check-paste').hidden && NEXT[key(e.target)]) aim(e.target); });

  const brought = B.link.read(location.hash);
  if (brought && brought.headline) paste(brought.headline); else { load(B.printedExamples[1]); check(); }
})();

// A page change that the browser cuts short isn't an error
for (const type of ['pageswap', 'pagereveal']) addEventListener(type, e => { const v = e.viewTransition; if (v) for (const p of [v.ready, v.finished]) p.catch(() => {}); });
