/*
 * studies.html: two to five trials of one question, put together by combine.js.
 * Each trial is a tower of 10,000 windows, one for each person treated. Press a
 * tower to leave that trial out and see what the answer does without it.
 */
(function () {
  'use strict';
  const B = window.Baseline, L = B.words.printed;
  const $ = id => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const MOST = 5, ROWS = 200;
  const whole = n => Math.round(n).toLocaleString('en-US');
  const NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five'], Cap = s => s[0].toUpperCase() + s.slice(1);
  const make = (tag, cls, s) => { const el = document.createElement(tag); if (cls) el.className = cls; if (s != null) el.textContent = s; return el; };

  /*
   * Inactivated flu vaccine against placebo in children: every trial in Analysis 2.1 of
   * Jefferson and others, Cochrane Database of Systematic Reviews 2018, CD004879.pub5.
   * counts: caught flu and group size, vaccinated then placebo. They're only shown
   * beside the answer, never used to work it out.
   */
  const FLU = {
    title: 'Do flu shots keep kids from catching flu?',
    lead: 'These are five results from four trials. Baseline sees only each one\u2019s ratio, interval and group sizes. The ratio compares the two groups, so 0.40 means 60% less flu with the vaccine. From those numbers, Baseline works out how common flu was, and then puts the results together.',
    had: 'caught flu', treated: 'vaccinated', without: 'without the shot', review: [0.36, 0.28, 0.48],
    notes: on => [
      on[1] && on[2] && 'The two family results aren\u2019t separate trials: about 70% of the 1986\u201387 families were also in the 1985\u201386 one, with the same vaccine or placebo.',
      on[3] && on[4] && 'The two toddler results are one study in two winters.',
      'Most of the five counted flu by virus tests, and some also by blood tests.',
      'They ran from 1974 to 2001. Flu and flu vaccines change, so this isn\u2019t a forecast for this winter.'
    ].filter(Boolean),
    trials: [
      { name: 'School, 1974\u201375', measure: 'risk', ratio: '0.31', low: '0.21', high: '0.47', nt: '300', nc: '275', counts: [28, 300, 82, 275] },
      { name: 'Families, 1985\u201386', measure: 'risk', ratio: '0.39', low: '0.21', high: '0.71', nt: '54', nc: '77', counts: [10, 54, 37, 77] },
      { name: 'Families, 1986\u201387', measure: 'risk', ratio: '0.38', low: '0.20', high: '0.72', nt: '54', nc: '82', counts: [9, 54, 36, 82] },
      { name: 'Toddlers, 1999\u20132000', measure: 'risk', ratio: '0.34', low: '0.18', high: '0.64', nt: '273', nc: '138', counts: [15, 273, 22, 138] },
      { name: 'Toddlers, 2000\u201301', measure: 'risk', ratio: '1.10', low: '0.35', high: '3.50', nt: '252', nc: '123', counts: [9, 252, 4, 123] }
    ]
  };
  const TYPED = { title: null, lead: 'These are the trials you typed in. Baseline works out how common the outcome was in each one, then puts them together.', had: 'had the outcome', treated: 'treated', without: 'without the treatment', review: null };

  /* ---------- the boxes ---------- */

  const FIELDS = [['name', 'Trial'], ['measure', 'Kind of ratio'], ['ratio', 'Ratio'], ['low', 'Low end'], ['high', 'High end'], ['nt', 'People treated'], ['nc', 'Comparison group']];
  const KINDS = [['risk', 'Risk ratio'], ['odds', 'Odds ratio'], ['hazard', 'Hazard ratio']];
  const sets = () => [...$('st-inputs').children], field = (set, key) => set.querySelector('[data-key="' + key + '"]');
  const choose = (key, options, value) => {
    const s = make('select');
    for (const [v, t] of options) { const o = make('option', '', t); o.value = v; s.append(o); }
    s.dataset.key = key; s.value = value;
    return s;
  };
  function addSet(t) {
    const set = make('fieldset');
    set.append(make('legend'));
    for (const [key, label] of FIELDS) {
      const box = make('label', key === 'name' ? 'st-wide' : ''), input = key === 'measure' ? choose(key, KINDS, t && t.measure || 'risk') : make('input');
      if (key !== 'measure') {
        input.dataset.key = key; input.autocomplete = 'off'; input.maxLength = key === 'name' ? 40 : 12; input.value = t && t[key] || '';
        if (key !== 'name') input.inputMode = key === 'nt' || key === 'nc' ? 'numeric' : 'decimal';
      }
      box.append(make('span', '', label), input);
      set.append(box);
    }
    const off = make('button', 'st-off', 'Remove');
    off.type = 'button';
    off.addEventListener('click', () => { const next = set.nextElementSibling || set.previousElementSibling; set.remove(); number(); if (next) field(next, 'name').focus(); else $('st-add').focus(); });
    const half = make('label', 'st-half');
    half.append(make('span', '', 'Did more than half of these people have the outcome?'), choose('common', [['', 'Choose one'], ['no', 'No'], ['yes', 'Yes'], ['unsure', 'I can\u2019t tell']], t && t.common || ''));
    set.append(off, half);
    const ask = () => { half.hidden = field(set, 'measure').value !== 'odds'; };
    field(set, 'measure').addEventListener('change', ask);
    ask();
    $('st-inputs').append(set);
    number();
    return set;
  }
  function number() {
    sets().forEach((s, i) => { s.firstChild.textContent = 'Trial ' + (i + 1); s.querySelector('.st-off').setAttribute('aria-label', 'Remove trial ' + (i + 1)); s.querySelector('.st-off').hidden = sets().length <= 2; });
    $('st-add').hidden = sets().length >= MOST;
  }
  function message(s, input) {
    $('st-message').hidden = !s;
    $('st-message').textContent = s || '';
    for (const f of $('st-form').querySelectorAll('[aria-invalid]')) f.removeAttribute('aria-invalid');
    if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); }
    return null;
  }
  const size = s => /^\d{1,3}(?:,\d{3})+$|^\d+$/.test(s.trim()) ? Number(s.replace(/,/g, '')) : NaN;
  function read() {
    const out = [];
    for (const [i, set] of sets().entries()) {
      const at = key => field(set, key).value, r = B.readRow({ name: at('name'), ratio: at('ratio'), low: at('low'), high: at('high') });
      if (r.empty && !at('nt').trim() && !at('nc').trim()) continue;
      if (r.empty) return message(L.problems.missing, field(set, 'ratio'));
      if (r.problem) return message(L.problems[r.problem], field(set, r.field));
      if (r.interval.low > 10) return message(L.problems.percent, field(set, 'ratio'));
      if (!B.agree(Object.assign({ p: null }, r.interval)).ok) return message('These numbers don\u2019t fit together. One of them is probably mistyped, so check them against the study.', field(set, 'ratio'));
      for (const key of ['nt', 'nc']) { const n = size(at(key)); if (!(n >= 2 && n <= B.MAX_PEOPLE)) return message('Type how many people were in each group of ' + (r.name || 'trial ' + (i + 1)) + ', as a whole number.', field(set, key)); }
      const t = { name: r.name || 'Trial ' + (i + 1), measure: at('measure'), interval: r.interval, nt: size(at('nt')), nc: size(at('nc')), common: null }, half = at('common');
      if (t.measure === 'odds') {
        if (half === 'yes' || half === 'no') t.common = half === 'yes';
        else if (!half) {
          const two = B.workBack({ nc: t.nc, nt: t.nt }, t.interval, { measure: 'odds' });
          if (!two.problem && two.risks.length === 2) return message('The odds ratio for ' + t.name + ' fits two answers: about ' + two.risks.map(x => Math.round((x[0] + x[1]) * 50) + '%').join(' or about ') + ' had the outcome without the treatment. Say whether it was more than half.', field(set, 'common'));
        }
      }
      out.push(t);
    }
    if (out.length < 2) return message('Type at least two trials. One trial alone goes on the page for a single study.', field(sets()[out.length], 'ratio'));
    if (!$('st-same').checked) return message('Trials that tested different things, or counted different outcomes, can\u2019t be averaged. If these match, tick the box.', $('st-same'));
    message('');
    return out;
  }

  /* ---------- the answer ---------- */

  let shown = null, drawn = 0;
  function start(story, trials) {
    shown = { story, trials, on: trials.map(() => true) };
    $('st-title').textContent = story.title || Cap(NUMBERS[trials.length]) + ' trials, put together';
    $('st-lead').textContent = story.lead;
    $('st-table').classList.toggle('is-typed', !story.review);
    street();
    work();
  }
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const inAll = (r, base) => { const d = base === 1000 ? 1 : 0, a = (r[0] * 100).toFixed(d), b = (r[1] * 100).toFixed(d); return a === b ? a + '%' : a + '% to ' + b + '%'; };
  const risk = r => inAll(r, r[0] < 0.1 ? 1000 : 100);
  const range = v => { const a = Math.abs(v[0]), b = Math.abs(v[1]); return [Math.min(a, b), Math.max(a, b)]; };
  // The change for 10,000 people, in words. It can run from fewer to more.
  function amount(v) {
    const lo = Math.round(v[0]), hi = Math.round(v[1]);
    if (lo < 0 && hi > 0) return whole(-lo) + ' fewer to ' + whole(hi) + ' more';
    const [a, b] = range([lo, hi]);
    return (a === b ? whole(a) : whole(a) + ' to ' + whole(b)) + (lo < 0 ? ' fewer' : ' more');
  }
  const less = x => Math.abs(x - 1) < 0.005 ? 'no difference' : Math.round(Math.abs(x - 1) * 100) + '% ' + (x < 1 ? 'less' : 'more');

  function work() {
    const { story, trials, on } = shown, used = trials.filter((t, i) => on[i]), r = B.combine(used, { model: 'random', method: 'mantel' });
    shown.r = r;
    const n = used.length, odds = r.scale === 'odds', big = $('st-big');
    if (r.problem) {
      big.className = 'st-big is-plain'; big.textContent = 'These can\u2019t be combined';
      $('st-unit').textContent = 'They print different kinds of ratio, and Baseline couldn\u2019t work out how common the outcome was in each, to bring them onto one scale.';
      $('st-differ').textContent = ''; $('agree').hidden = true; $('st-note').textContent = '';
      draw(null); return;
    }
    $('agree').hidden = false;
    const down = r.answer.ratio < 1, clear = !r.crosses && (r.ends[1] < 1 || r.ends[0] > 1);
    r.clear = clear;
    if (r.agree === 'no') {
      big.className = 'st-big is-plain'; big.textContent = 'They don\u2019t agree';
      $('st-unit').textContent = 'One number would hide that, so look at them one by one.';
    } else if (r.cautions.includes('two-risks') && !r.crosses) {
      big.className = 'st-big is-plain'; big.textContent = less(r.answer.ratio) + (odds ? ' in odds' : '');
      $('st-unit').textContent = 'How many people that is depends on how common the outcome was, and an odds ratio here fits two answers.';
    } else if (!r.change) {
      big.className = 'st-big is-plain'; big.textContent = less(r.answer.ratio);
      $('st-unit').textContent = 'Baseline couldn\u2019t work out how many people that is, because none of these intervals gives away how common the outcome was.';
    } else if (!clear) {
      big.className = 'st-big is-plain'; big.textContent = 'No clear difference';
      $('st-unit').textContent = 'Put together, the range of what\u2019s possible still includes no change.';
    } else {
      big.className = 'st-big' + (down ? '' : ' is-more'); big.textContent = amount(r.change);
      $('st-unit').textContent = story.had + ' in these trials, per 10,000 ' + story.treated;
    }
    $('st-differ').textContent = differ(r, used, story);
    $('st-note').textContent = big.textContent === (r.change && amount(r.change)) ? 'It\u2019s a range because Baseline works back from rounded numbers, and studies don\u2019t all use the same formula. Chance makes it wider: ' + amount(r.chance) + '.' : '';
    agree(r, used, story, n, odds);
    draw(r);
  }

  // A trial's ratio and interval on the answer's scale. When the kinds are mixed, that's a risk ratio at its worked-out starting risk.
  function onScale(r, t) {
    const k = t.interval;
    if (!r.converted || t.measure === 'risk' || !t.start) return k;
    const p = Math.sqrt(t.start[0] * t.start[1]), to = v => B.treatedShare(t.measure, v, p) / p;
    return { ratio: to(k.ratio), low: to(k.low), high: to(k.high) };
  }
  // One or two plain sentences on who says what
  function differ(r, used, story) {
    const down = r.trials.filter(t => t.interval.high < 1), up = r.trials.filter(t => t.interval.low > 1), not = r.trials.filter(t => t.interval.low <= 1 && t.interval.high >= 1), n = used.length;
    const each = g => g.length === n ? (n === 2 ? 'Both' : 'All ' + NUMBERS[n]) : Cap(NUMBERS[g.length]) + ' of the ' + NUMBERS[n];
    if (down.length && up.length) return each(down) + (down.length === 1 ? ' finds' : ' find') + ' fewer people ' + story.had.replace(/^had/, 'having').replace(/^caught/, 'catching') + ', and ' + NUMBERS[up.length] + (up.length === 1 ? ' finds' : ' find') + ' more.';
    const main = down.length ? down : up;
    if (!main.length) return 'None of them finds a clear difference alone.';
    const cuts = main.map(t => Math.round(Math.abs(onScale(r, t).ratio - 1) * 100)), a = Math.min(...cuts), b = Math.max(...cuts);
    let s = each(main) + (main.length === 1 ? ' finds ' : ' find ') + (a === b ? a : a + '% to ' + b) + '% ' + (down.length ? 'less' : 'more') + (r.scale === 'odds' ? ' in odds' : '') + (r.converted ? ', once they\u2019re all risk ratios' : '') + '.';
    if (not.length) {
      const rare = not.length === 1 && not[0].start && main.length > 1 && r.trials.every(t => t === not[0] || (t.start && t.start[0] > 3 * not[0].start[1]));
      s += rare ? ' The other can\u2019t tell. ' + (story.review ? 'It ran in the mildest winter, when only about ' : 'In that trial only about ') + Math.max(1, Math.round(not[0].start[0] * 100)) + ' in 100 ' + story.had + ' ' + story.without + ', so there was far less to prevent.'
        : not.length === 1 ? ' The other can\u2019t tell either way.' : ' The other ' + NUMBERS[not.length] + ' can\u2019t tell either way.';
    }
    return s;
  }

  function agree(r, used, story, n, odds) {
    const i2 = Math.round(r.pooled.i2), plain = r.trials.reduce((s, t) => s + onScale(r, t).ratio, 0) / n;
    $('agree-say').textContent = r.agree === 'yes' ? 'The gaps between them are about what chance alone would give.'
      : r.agree === 'partly' ? 'They differ by somewhat more than chance usually gives, so the answer has to stretch to fit them.'
      : 'They differ by far more than chance gives.';
    plot(r, story);
    $('st-average').textContent = r.agree === 'no' ? 'Any average lands between them and describes neither. Find out what was different first: the people, the dose, or how the outcome was counted.' : 'A plain average of the ratios' + (r.converted ? ', once they\u2019re all risk ratios,' : '') + ' says ' + less(plain) + (odds ? ' in odds' : '') + '. It counts every trial the same, however little each one knows. ' + (Math.abs(plain - r.answer.ratio) < 0.03 ? 'Here that makes little difference, but one small, odd trial can drag it a long way.' : 'Baseline says ' + less(r.answer.ratio) + (odds ? ' in odds' : '') + ', because a trial with a narrow interval counts for more.');
    const say = [], far = r.trials.filter(t => !t.start);
    if (r.cautions.includes('two')) say.push('Two trials are too few to show how much results like these really vary.');
    if (r.cautions.includes('unknown-start')) say.push('Baseline couldn\u2019t work out how common the outcome was in ' + list(far.map(t => t.name)) + ', so the number of people comes from the others.');
    if (r.cautions.includes('starts-differ')) { const k = r.trials.filter(t => t.start); k.sort((a, b) => a.start[0] + a.start[1] - b.start[0] - b.start[1]); say.push('By Baseline\u2019s working, ' + risk(k[0].start) + ' ' + story.had + ' ' + story.without + ' in one trial and ' + risk(k[k.length - 1].start) + ' in another. ' + (story.review ? 'In a mild flu year the same percentage helps far fewer people.' : 'The same percentage means far fewer people where the outcome is rare.')); }
    if (r.cautions.includes('one-leads')) say.push('One trial makes up most of this answer.');
    if (r.cautions.includes('two-risks')) say.push('An odds ratio here fits two answers for how common the outcome was. If you can find out whether it was more than half, say so below.');
    if (r.cautions.includes('lopsided')) say.push('One interval isn\u2019t centered on its ratio. Check it for a typo.');
    if (r.converted) say.push('These print different kinds of ratio. Baseline used how common the outcome was to turn them all into risk ratios.');
    if (story.review) say.push(...story.notes(shown.on));
    if (!say.length) say.push('Check that the trials gave the same treatment to the same kind of people. The numbers alone can\u2019t show that.');
    $('st-cautions').replaceChildren(...say.map(s => make('li', '', s)));
    $('st-rows').replaceChildren(...r.trials.map((t, i) => {
      const row = make('tr'), k = t.interval, f = (v, key) => v.toFixed(k.each[key]), c = used[i].counts, name = make('th', '', t.name);
      name.scope = 'row';
      row.append(name, make('td', '', (r.converted || t.measure !== 'risk' ? { risk: 'Risk', odds: 'Odds', hazard: 'Hazard' }[t.measure] + ' ratio ' : '') + f(k.ratio, 'ratio') + ' (' + f(k.low, 'low') + ' to ' + f(k.high, 'high') + ')'), make('td', '', whole(t.nt) + ' and ' + whole(t.nc)), make('td', '', t.start ? risk(t.start) : 'Can\u2019t be worked out'), make('td', 'st-real', c ? whole(c[2]) + ' of ' + whole(c[3]) + ', ' + (c[2] / c[3] * 100).toFixed(1) + '%' : ''));
      return row;
    }));
    $('st-foot').textContent = 'Each bar is a trial\u2019s 95% interval, where its true answer probably lies. The white mark is its ratio, and a thicker bar counts for more.' + (r.trials.some(t => t.interval.low <= 1 && t.interval.high >= 1) ? ' A blue bar can\u2019t tell either way.' : '') + (r.agree === 'no' ? '' : ' The dotted line and shaded band are the answer with all of them together.');
    const a = r.answer, own = a.ratio.toFixed(2) + ' (' + a.low.toFixed(2) + ' to ' + a.high.toFixed(2) + ')', check = $('st-check');
    check.textContent = 'Combined ratio: ' + own + '. ' + (i2 ? 'About ' + i2 + '% of the spread between the trials is more than chance would give.' : 'The trials spread no more than chance would give.');
    if (story.review && n === shown.trials.length) {
      const [x, y, z] = story.review, sum = i => used.reduce((s, t) => s + t.counts[i], 0), p = sum(2) / sum(3), link = make('a', '', 'Cochrane review');
      link.href = 'https://doi.org/10.1002/14651858.CD004879.pub5'; link.rel = 'noopener';
      check.append(' The ', link, ' these trials come from had all the counts, and got ' + x.toFixed(2) + ' (' + y.toFixed(2) + ' to ' + z.toFixed(2) + '). With the real starting risk, ' + Math.round(p * 100) + '%, that means ' + whole((1 - x) * p * 10000) + ' fewer in 10,000. The printed column comes from there too.');
    }
  }

  /* ---------- the intervals, on one scale ---------- */

  const NS = 'http://www.w3.org/2000/svg';
  function plot(r, story) {
    const W = Math.max(320, Math.round($('st-plot').clientWidth || 900)), slim = W < 700, left = slim ? 0 : 250, right = slim ? 8 : 130, gap = slim ? 74 : 58, top = 46, H = top + gap * (r.trials.length + (r.agree === 'no' ? 0 : 1)) + 30;
    const svg = document.createElementNS(NS, 'svg'), trials = r.trials.map(t => ({ name: t.name, weight: t.weight, k: onScale(r, t) })), put = (tag, at, s) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (s != null) e.textContent = s; svg.append(e); return e; };
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('aria-hidden', 'true');
    const all = trials.flatMap(t => [t.k.low, t.k.high]).concat(1), lo = Math.max(0.02, Math.min(...all) * 0.9), hi = Math.min(50, Math.max(...all, 1.2) * 1.1);
    const x = v => left + (Math.log(Math.min(hi, Math.max(lo, v))) - Math.log(lo)) / (Math.log(hi) - Math.log(lo)) * (W - left - right), a = r.answer, size = 17;
    const split = r.agree === 'no';
    if (!split) put('rect', { x: x(a.low), y: top - 8, width: Math.max(2, x(a.high) - x(a.low)), height: H - top - 18, fill: '#FFC861', opacity: .13 });
    if (!split) put('line', { x1: x(a.ratio), x2: x(a.ratio), y1: top - 8, y2: H - 26, stroke: '#FFC861', 'stroke-width': 2, 'stroke-dasharray': '2 5' });
    put('line', { x1: x(1), x2: x(1), y1: top - 8, y2: H - 26, stroke: '#fff', 'stroke-width': 1.5, opacity: .7 });
    put('text', { x: x(1), y: 24, 'text-anchor': x(1) > W - 90 ? 'end' : 'middle', 'font-size': size, 'font-weight': 650 }, 'No difference');
    if (x(1) - left > (slim ? 120 : 220)) put('text', { x: left, y: 24, 'font-size': size, class: 'soft' }, slim ? 'Fewer' : 'Fewer ' + story.had);
    if (W - right - x(1) > (slim ? 120 : 200)) put('text', { x: W - right, y: 24, 'text-anchor': 'end', 'font-size': size, class: 'soft' }, slim ? 'More' : 'More ' + story.had);
    const row = (y, name, k, color, thick, bold) => {
      const at = slim ? y + 18 : y;
      put('text', { x: 0, y: slim ? y - 8 : y + 6, 'font-size': size, 'font-weight': bold ? 800 : 600, stroke: '#070b18', 'stroke-width': 7, 'paint-order': 'stroke' }, name);
      put('line', { x1: x(k.low), x2: x(k.high), y1: at, y2: at, stroke: color, 'stroke-width': thick, 'stroke-linecap': 'butt' });
      put('rect', { x: x(k.ratio) - 2, y: at - Math.max(9, thick / 2 + 4), width: 4, height: 2 * Math.max(9, thick / 2 + 4), fill: '#fff' });
      put('text', { x: W, y: slim ? y - 8 : y + 6, 'text-anchor': 'end', 'font-size': size, 'font-weight': bold ? 800 : 600, stroke: '#070b18', 'stroke-width': 7, 'paint-order': 'stroke' }, less(k.ratio));
    };
    trials.forEach((t, i) => row(top + gap * (i + .5), t.name, t.k, t.k.low <= 1 && t.k.high >= 1 ? '#7e8bb0' : t.k.high < 1 ? '#d9a748' : '#ff5b4d', 4 + 26 * t.weight));
    if (!split) row(top + gap * (r.trials.length + .5), 'Together', a, a.high < 1 ? '#FFC861' : a.low > 1 ? '#ff5b4d' : '#c3cbe0', 16, true);
    $('st-plot').replaceChildren(svg);
    $('st-plot').setAttribute('aria-label', trials.map(t => t.name + ': ' + less(t.k.ratio) + ', interval ' + t.k.low.toFixed(2) + ' to ' + t.k.high.toFixed(2)).join('. ') + '. Together: ' + less(a.ratio) + ', interval ' + a.low.toFixed(2) + ' to ' + a.high.toFixed(2) + '.');
  }

  /* ---------- towers ---------- */

  function street() {
    const { trials, on, story } = shown, box = $('st-street');
    box.style.setProperty('--n', trials.length);
    box.replaceChildren(...trials.map((t, i) => {
      const li = make('li'), b = make('button');
      b.type = 'button'; b.setAttribute('aria-pressed', 'true');
      b.append(make('canvas'), make('span', 'st-name', t.name.replace(/\u2013/g, '\u2060\u2013\u2060')), make('span', 'st-count'));
      b.addEventListener('click', () => {
        if (on[i] && on.filter(Boolean).length <= 2) { const s = b.lastChild, was = s.dataset.was = s.dataset.was || s.textContent; s.textContent = 'Keep two'; setTimeout(() => { if (s.textContent === 'Keep two') s.textContent = was; delete s.dataset.was; }, 1500); return; }
        on[i] = !on[i]; b.setAttribute('aria-pressed', on[i]); work();
      });
      li.append(b);
      return li;
    }));
    const li = make('li', 'st-all');
    li.append(make('canvas'), make('span', 'st-name', 'Together'), make('span', 'st-count'));
    box.append(li);
    for (const c of box.querySelectorAll('canvas')) c.setAttribute('aria-hidden', 'true');
    $('st-key').dataset.had = story.had;
  }
  // Nobody can know which people, so the windows are random. Every tower of one shape uses the same order.
  const orders = {};
  function orderFor(columns) {
    if (orders[columns]) return orders[columns];
    const a = Uint16Array.from({ length: 10000 }, (_, i) => i);
    let seed = 20027;
    for (let i = a.length - 1; i > 0; i--) { seed = (seed * 48271) % 2147483647; const j = seed % (i + 1), hold = a[i]; a[i] = a[j]; a[j] = hold; }
    return orders[columns] = a;
  }
  const COLORS = { down: ['#FFC861', '#8f7542'], up: ['#FF5B4D', '#a8463e'], none: ['#26324f', '#26324f'] };
  // The dark windows are drawn once. After that each frame only adds the ones just lit.
  function paint(tower, part) {
    const { canvas, columns, changed, maybe, had, way, off } = tower, c = canvas.getContext('2d'), rows = 10000 / columns, sx = canvas.width / columns, sy = canvas.height / rows, order = orderFor(columns);
    const cells = (from, to, color, grow) => {
      c.fillStyle = color;
      for (let i = from; i < to; i++) { const k = order[i]; c.fillRect((k % columns) * sx + sx * (.17 - grow), Math.floor(k / columns) * sy + sy * (.17 - grow), sx * (.66 + 2 * grow), sy * (.66 + 2 * grow)); }
    };
    const lit = off ? 0 : changed + maybe;
    if (tower.done == null) {
      const end = off ? 0 : Math.min(10000, lit + had);
      c.fillStyle = '#0c1225'; c.fillRect(0, 0, canvas.width, canvas.height);
      cells(0, lit, '#26324f', 0);
      cells(lit, end, '#8b4546', 0);
      cells(end, 10000, off ? '#1a2238' : '#26324f', 0);
      tower.done = 0;
    }
    const to = Math.floor(lit * part), [bright, dim] = COLORS[way];
    cells(tower.done, Math.min(to, changed), bright, .12);
    cells(Math.max(tower.done, changed), to, dim, .12);
    tower.done = Math.max(tower.done, to);
  }
  function tower(canvas, columns, start, change, treatedMid, way, off) {
    const r = canvas.getBoundingClientRect(), scale = Math.min(3, Math.max(2, devicePixelRatio || 1));
    canvas.width = Math.round(r.width * scale); canvas.height = Math.round(r.height * scale);
    if (!start || !change) return { canvas, columns, changed: 0, maybe: 0, had: 0, way: 'none', off };
    const [a, b] = range(change), none = way === 'none', same = (start[0] + start[1]) / 2 * 10000;
    return { canvas, columns, changed: none ? 0 : Math.round(a), maybe: none ? 0 : Math.round(b - a), had: Math.round(none ? same : way === 'down' ? treatedMid * 10000 : same), way, off };
  }
  function draw(r) {
    const mine = ++drawn, { trials, on, story } = shown, items = [...$('st-street').children], all = items[items.length - 1], towers = [];
    let at = 0;
    trials.forEach((t, i) => {
      const li = items[i], count = li.querySelector('.st-count'), canvas = li.querySelector('canvas');
      if (!on[i] || !r) { count.textContent = on[i] ? '' : 'Left out'; towers.push(tower(canvas, 50, null, null, 0, 'none', true)); return; }
      const got = r.trials[at++], k = got.interval, way = k.high < 1 ? 'down' : k.low > 1 ? 'up' : 'none';
      count.textContent = got.asks ? 'Two possible risks' : r.agree === 'no' ? less(k.ratio) + (got.measure === 'odds' ? ' in odds' : '') : 'Counts for\n' + Math.round(got.weight * 100) + '%';
      const one = got.start && B.workOut([{ name: '', p: null, change: '', direction: k.ratio <= 1 ? 'lower' : 'higher', interval: k }], { nc: got.nc, nt: got.nt }, { measure: got.measure === 'hazard' ? null : got.measure })[0];
      towers.push(tower(canvas, 50, got.start, got.asks ? null : one && one.exact, got.start ? B.treatedShare(got.measure, k.ratio, (got.start[0] + got.start[1]) / 2) : 0, way, false));
    });
    const way = !r || r.agree === 'no' || !r.clear || !r.change ? 'none' : r.answer.ratio < 1 ? 'down' : 'up';
    all.querySelector('.st-count').textContent = r && r.agree === 'no' ? 'Not combined' : r && r.answer ? less(r.answer.ratio) + (r.scale === 'odds' ? ' in odds' : '') : '';
    towers.push(tower(all.querySelector('canvas'), innerWidth <= 620 ? 200 : 80, r && r.start, r && r.change, r && r.start ? B.treatedShare(r.scale, r.answer.ratio, (r.start[0] + r.start[1]) / 2) : 0, way, !r || r.agree === 'no'));
    const key = [], lit = new Set(towers.map(t => t.way));
    if (lit.has('down')) key.push(['#FFC861', story.review ? 'would have caught flu, but didn\u2019t' : 'would have had the outcome, but didn\u2019t']);
    if (lit.has('up')) key.push(['#FF5B4D', 'extra people who ' + story.had]);
    if (lit.has('down') || lit.has('up')) key.push([lit.has('down') ? '#8f7542' : '#a8463e', 'maybe']);
    key.push(['#8b4546', story.had + ' either way']);
    $('st-key').replaceChildren(...key.map(([c, s]) => { const li = make('li', '', s); li.style.setProperty('--c', c); return li; }));
    const began = performance.now();
    (function step(now) {
      if (mine !== drawn) return;
      const part = still.matches ? 1 : Math.min(1, Math.max(0, (now - began) / 900));
      for (const t of towers) paint(t, part);
      if (part < 1) requestAnimationFrame(step);
    })(began);
  }

  /* ---------- begin ---------- */

  const flu = () => {
    $('st-inputs').textContent = '';
    FLU.trials.forEach(addSet);
    $('st-same').checked = true;
    message('');
    const t = read();
    t.forEach((x, i) => { x.counts = FLU.trials[i].counts; });
    start(FLU, t);
  };
  $('st-form').addEventListener('input', e => { if (e.target.hasAttribute('aria-invalid')) message(''); });
  $('st-form').addEventListener('submit', e => {
    e.preventDefault();
    const t = read();
    if (!t) return;
    start(TYPED, t);
    $('st-title').tabIndex = -1;
    $('st-title').focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: still.matches ? 'instant' : 'smooth' });
  });
  $('st-add').addEventListener('click', () => field(addSet(), 'name').focus());
  $('st-clear').addEventListener('click', () => { $('st-inputs').textContent = ''; addSet(); addSet(); $('st-same').checked = false; message(''); field(sets()[0], 'name').focus(); });
  $('st-flu').addEventListener('click', () => { flu(); scrollTo({ top: 0, behavior: still.matches ? 'instant' : 'smooth' }); });
  let width = innerWidth, wait = 0;
  addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => { if (innerWidth !== width) { width = innerWidth; work(); } }, 200); });
  flu();
})();
