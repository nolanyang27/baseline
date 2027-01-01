/*
 * "How it works": why an interval's width gives the starting risk back.
 *
 * One study, 1,000 people in each group, a ratio of 0.60. Each bead is one
 * possible risk in the comparison group, a whole number of people, placed at the
 * width the 95% interval would then have. There are two strings of beads, because
 * studies use two formulas. The level band is the printed interval, as wide as
 * its rounding allows. The answer is where the strings cross the band, and it
 * comes from the same code as the rest of the page (recover.js and odds.js).
 */
(function () {
  'use strict';
  const B = window.Baseline, $ = id => document.getElementById(id), figure = $('width');
  if (!figure || !B.recoverOdds) return;

  const N = 1000, RATIO = 0.6, groups = { nc: N, nt: N }, TOP = 0.3, Z = 1.96, K = 0.5 / Z;
  const KINDS = {
    risk: {
      low: 0.49, high: 0.74, names: ['Counting people', 'Counting time'],
      widths: p => { const both = 1 / (p * N) + 1 / (RATIO * p * N); return [Math.sqrt(both - 2 / N), Math.sqrt(both)]; },
      solve: k => { const r = B.recover(groups, k); return { risks: [r.risk], change: r.change }; },
      wide: 'Too wide. More people must have had the problem.', narrow: 'Too narrow. Fewer people must have had the problem.'
    },
    odds: {
      low: 0.47, high: 0.76, names: ['Usual formula', 'Exact formula'],
      widths: p => { const s = Math.sqrt(B.oddsSpread(N, N, RATIO, p)); return [s, s + K * s * s]; },
      solve: k => { const r = B.recoverOdds(groups, k); return { risks: r.risks, change: r.change }; },
      wide: 'Too wide. The risk must be nearer the middle.', narrow: 'Too narrow. The risk must be nearer one of the ends.'
    }
  };
  for (const name in KINDS) {
    const kind = KINDS[name], k = { ratio: RATIO, low: kind.low, high: kind.high, decimals: 2 };
    Object.assign(kind, kind.solve(k));
    kind.band = B.widthRange(k).map(Math.sqrt);
    kind.beads = [0, 1].map(which => Float32Array.from({ length: N - 1 }, (_, i) => kind.widths((i + 1) / N)[which]));
    kind.helped = kind.change.map(Math.abs).sort((a, b) => a - b).map(v => Math.round(v).toLocaleString('en-US'));
  }

  const canvas = $('width-plot'), ctx = canvas.getContext('2d'), slider = $('width-risk'), css = getComputedStyle(document.documentElement);
  const color = name => css.getPropertyValue(name).trim();
  const INK = color('--ink'), SOFT = color('--soft'), VIOLET = color('--violet');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const percent = v => { const n = v * 100; return (n < 10 && n % 1 > 0.05 && n % 1 < 0.95 ? n.toFixed(1) : Math.round(n)) + '%'; };
  const interval = s => [RATIO * Math.exp(-Z * s), RATIO * Math.exp(Z * s)];
  const say = s => interval(s).map(v => v.toFixed(2)).join(' to ');
  const inside = (kind, p) => kind.risks.some(r => p >= r[0] - 5e-4 && p <= r[1] + 5e-4);

  let now = 'risk', from = 'risk', turn = 1, started = 0, width = 0, height = 0, ratio = 1, waiting = 0;
  const PAD = 15; // half of the slider's handle, so the handle sits under its bead
  const x = p => PAD + p * (width - 2 * PAD), floor = () => height - 34, y = s => floor() - s / TOP * (floor() - 6);

  // The slider runs from no one to everyone. Neither end has an interval
  const tried = () => Math.min(0.99, Math.max(0.01, slider.value / N));

  // One shaded bead, drawn once and stamped
  const stamps = {};
  function stamp(name, light, body, dark) {
    const size = 64, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = c.height = size;
    const shade = g.createRadialGradient(size * 0.36, size * 0.3, 1, size * 0.5, size * 0.5, size * 0.5);
    shade.addColorStop(0, light); shade.addColorStop(0.4, body); shade.addColorStop(1, dark);
    g.fillStyle = shade;
    g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 1, 0, 7); g.fill();
    stamps[name] = c;
  }
  stamp('fits', '#f3a9f0', '#c445c6', '#7d1f8f');
  stamp('out', '#ffffff', '#cfd2e1', '#a4a8c2');
  const bead = (name, px, py, r) => ctx.drawImage(stamps[name], px - r, py - r, 2 * r, 2 * r);

  function draw() {
    waiting = 0;
    if (!width) return;
    if (turn < 1) {
      turn = still.matches ? 1 : Math.min(1, (performance.now() - started) / 700);
      ask();
    }
    const ease = turn < 0.5 ? 4 * turn ** 3 : 1 - (2 - 2 * turn) ** 3 / 2, a = KINDS[from], b = KINDS[now], mix = (u, v) => u + (v - u) * ease;
    const small = width < 560, font = small ? 15 : width > 1500 ? 20 : 16, risk = tried();
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.textBaseline = 'alphabetic';
    const words = (text, px, py, align, weight, fill) => {
      ctx.font = `${weight || 500} ${font}px ${getComputedStyle(figure).fontFamily}`;
      ctx.textAlign = align;
      ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = color('--ground'); ctx.strokeText(text, px, py);
      ctx.fillStyle = fill || SOFT; ctx.fillText(text, px, py);
    };

    // What each level means, as the interval a study would print
    const middle = x(0.53);
    ctx.fillStyle = color('--line');
    for (const s of [0.05, 0.1, 0.15, 0.2, 0.25]) ctx.fillRect(PAD, Math.round(y(s)), width - 2 * PAD, 1);

    const top = y(mix(a.band[1], b.band[1])), bottom = y(mix(a.band[0], b.band[0]));
    // Where the strings cross the band, dropped to the scale
    ctx.globalAlpha = Math.max(0, turn * 2 - 1);
    for (const r of b.risks) {
      const shade = ctx.createLinearGradient(0, top, 0, floor());
      shade.addColorStop(0, 'rgb(143 54 211 / 0.34)'); shade.addColorStop(1, 'rgb(143 54 211 / 0.12)');
      ctx.fillStyle = shade;
      ctx.fillRect(x(r[0]), top, x(r[1]) - x(r[0]), floor() - top);
      ctx.fillStyle = VIOLET;
      ctx.fillRect(x(r[0]), floor() - 3, x(r[1]) - x(r[0]), 7);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgb(143 54 211 / 0.24)'; ctx.fillRect(PAD, top, width - 2 * PAD, bottom - top);
    ctx.fillStyle = VIOLET; ctx.fillRect(PAD, top - 1, width - 2 * PAD, 2); ctx.fillRect(PAD, bottom - 1, width - 2 * PAD, 2);

    // The beads: pale where the width rules them out
    const r = small ? 4 : 6, every = small ? 10 : 5;
    for (const fits of [false, true]) for (const which of [1, 0]) for (let i = every - 1; i < N - 1; i += every) {
      const p = (i + 1) / N, good = turn === 1 && inside(b, p);
      if (good !== fits) continue;
      const s = mix(a.beads[which][i], b.beads[which][i]);
      if (s > TOP * 1.04) continue;
      bead(fits ? 'fits' : 'out', x(p), y(s), (fits ? r * 1.4 : r) * (which ? 0.8 : 1));
    }

    for (const s of [0.15, 0.2, 0.25]) words(say(s), middle, y(s) - 7, 'center');
    words('Wider', middle, font + 2, 'center');
    words('Printed: ' + b.low + ' to ' + b.high, middle, top - 9, 'center', 800, INK);

    // The scale
    ctx.fillStyle = INK; ctx.fillRect(PAD, floor(), width - 2 * PAD, 2);
    for (let n = 0; n <= 100; n += 5) { const long = n % 25 === 0; ctx.fillRect(x(n / 100) - 1, floor(), 2, long ? 10 : 5); if (long) words(n + '%', n === 100 ? width : n ? x(n / 100) : 0, height - 4, n === 100 ? 'right' : n ? 'center' : 'left'); }
    if (turn === 1) b.risks.forEach((range, i) => {
      const text = percent(range[0]) + ' to ' + percent(range[1]), left = i === 1;
      words(text, left ? x(range[0]) - 9 : x(range[1]) + 9, floor() - (left && small ? 35 : 13), left ? 'right' : 'left', 800, INK);
    });

    // The risk being tried
    const both = b.widths(risk), level = y(Math.min(both[0], TOP));
    ctx.fillStyle = INK; ctx.fillRect(x(risk) - 1, level, 2, floor() - level);
    for (const s of [both[1], both[0]]) if (s <= TOP && turn === 1) {
      ctx.beginPath(); ctx.arc(x(risk), y(s), small ? 7 : 9, 0, 7);
      ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = small ? 3 : 4; ctx.strokeStyle = INK; ctx.stroke();
    }
  }
  const ask = () => { if (!waiting) waiting = requestAnimationFrame(draw); };

  // The same facts in words and bars
  const place = v => Math.log(v / 0.3) / Math.log(1.2 / 0.3);
  function bar(row, name, ends, text) {
    row.style.setProperty('--low', Math.max(0, place(ends[0])));
    row.style.setProperty('--high', Math.min(1, place(ends[1])));
    row.querySelector('.width-name').textContent = name;
    row.querySelector('.width-ends').textContent = text;
  }
  function update() {
    const kind = KINDS[now], risk = tried(), widths = kind.widths(risk), fits = inside(kind, risk), rows = figure.querySelectorAll('.width-row');
    bar(rows[0], 'Printed', [kind.low, kind.high], kind.low + ' to ' + kind.high);
    widths.forEach((s, i) => bar(rows[i + 1], kind.names[i], interval(s), say(s)));
    figure.classList.toggle('is-fitting', fits);
    const verdict = fits ? 'That fits the printed ' + kind.low + ' to ' + kind.high + '.' : widths[0] > kind.band[0] ? kind.wide : kind.narrow;
    const all = percent(risk);
    $('width-says').textContent = 'If ' + all + ' had the problem without the treatment: ';
    $('width-verdict').textContent = verdict;
    slider.setAttribute('aria-valuetext', all + '. The interval would be ' + say(widths[0]) + ', or ' + say(widths[1]) + '. ' + verdict);
    ask();
  }
  function choose(name) {
    if (name !== now) { from = now; now = name; turn = 0; started = performance.now(); }
    const kind = KINDS[now], span = r => percent(r[0]) + ' to ' + percent(r[1]), helped = kind.helped[0] + ' to ' + kind.helped[1];
    for (const b of figure.querySelectorAll('[data-kind]')) b.setAttribute('aria-pressed', b.dataset.kind === now);
    $('width-answer').textContent = now === 'risk'
      ? 'The curve meets the printed width once. So ' + span(kind.risks[0]) + ' had the problem without the treatment, and ' + helped + ' of every 10,000 treated were helped.'
      : 'This curve turns back up, so it meets the printed width twice: ' + kind.risks.map(span).join(', or ') + '. Either way, ' + helped + ' of every 10,000 treated were helped. Only the risk needs one more question.';
    update();
  }
  function fit() {
    width = canvas.clientWidth; height = canvas.clientHeight; ratio = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    ask();
  }

  for (const b of figure.querySelectorAll('[data-kind]')) b.addEventListener('click', () => choose(b.dataset.kind));
  slider.addEventListener('input', update);
  // The picture can be dragged too
  const drag = e => { const box = canvas.getBoundingClientRect(); slider.value = Math.round((e.clientX - box.left - PAD) / (box.width - 2 * PAD) * N); update(); };
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); drag(e); });
  canvas.addEventListener('pointermove', e => { if (canvas.hasPointerCapture(e.pointerId)) drag(e); });
  figure.hidden = false;
  new ResizeObserver(fit).observe(canvas);
  document.fonts.ready.then(ask);
  choose('risk');
})();
