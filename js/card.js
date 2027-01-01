/*
 * A picture of the answer to save or send: the headline, the number it left out, and a city of exactly
 * 10,000 windows with the right ones lit. Drawn here in the browser, so nothing is uploaded.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};
  const W = 1080, H = 1350, EDGE = 64, COLS = 119, PEOPLE = 10000;
  const COLOR = { night: '#070B18', paper: '#F3F1EA', muted: '#A9B2C7', gold: '#FFC861', red: '#FF5B4D', amber: '#B9813A', dark: '#2C3A60' };

  // The same order every time, so the same answer always gives the same picture
  function dice(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

  // Buildings that hold exactly 10,000 windows: { x, w, h } in windows, and how many the last top row is short
  function skyline() {
    const roll = dice(11), list = [];
    for (let x = 0; x < COLS;) {
      const w = Math.min(COLS - x, 5 + Math.floor(roll() * 7)), middle = 1 - Math.abs((x + w / 2) / COLS - .55) * 1.1;
      if (w > 2) list.push({ x, w, h: Math.round(26 + 100 * Math.max(0, middle) * (.3 + 1 * roll())) });
      x += w + 1;
    }
    const total = () => list.reduce((n, b) => n + b.w * b.h, 0);
    for (let i = 0; total() < PEOPLE; i = (i + 5) % list.length) list[i].h++;
    for (let i = 0; total() - PEOPLE >= Math.min(...list.map(b => b.w)); i = (i + 5) % list.length) if (total() - list[i].w >= PEOPLE) list[i].h--;
    return { list, short: total() - PEOPLE };
  }
  function windows() {
    const { list, short } = skyline(), all = [];
    list.forEach((b, i) => {
      for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (i || y < b.h - 1 || x < b.w - short) all.push([b.x + x, y]);
    });
    const roll = dice(29);
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    return all;
  }

  // Lines of text no wider than the card. The last one ends in … when there's more
  function lines(c, text, wide, most) {
    const out = [];
    for (const word of text.split(/\s+/)) {
      const line = out.length ? out[out.length - 1] + ' ' + word : word;
      if (out.length && c.measureText(line).width <= wide) out[out.length - 1] = line; else out.push(word);
    }
    if (out.length <= most) return out;
    let last = out[most - 1];
    while (c.measureText(last + '\u2026').width > wide || /[,\s]$/.test(last)) last = last.slice(0, -1);
    return out.slice(0, most - 1).concat(last + '\u2026');
  }

  /*
   * what = { headline, title, number, unit, pair, city, small, last, lit: [[count, color], ...], key: [[words, color], ...] }
   * small is the sources and limits. lit is drawn in order, each group in windows of its own.
   */
  function draw(canvas, what) {
    canvas.width = W; canvas.height = H;
    const c = canvas.getContext('2d'), wide = W - EDGE * 2, type = (weight, size) => { c.font = weight + ' ' + size + 'px "Schibsted Grotesk", system-ui, sans-serif'; };
    const put = (text, y, size, weight, color, most, gap) => { type(weight, size); c.fillStyle = color; const all = lines(c, text, wide, most); all.forEach((l, i) => c.fillText(l, EDGE, y + i * size * gap)); return y + (all.length - 1) * size * gap; };
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#050812'); sky.addColorStop(.62, '#0D1630'); sky.addColorStop(1, '#1D2C52');
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    c.textBaseline = 'alphabetic';

    let y = put('The headline', 92, 28, 600, COLOR.muted, 1, 1);
    y = put('\u201c' + what.headline.replace(/[.\s]+$/, '') + '\u201d', y + 54, 44, 700, COLOR.paper, 3, 1.16);
    y = put(what.title || 'What it left out', y + 74, 28, 600, COLOR.muted, 1, 1);
    let size = 132;
    for (type(900, size); c.measureText(what.number).width > wide; type(900, size)) size -= 4;
    y = put(what.number, y + size * .9, size, 900, what.color, 1, 1);
    y = put(what.unit, y + 52, 34, 600, COLOR.paper, 2, 1.25);
    if (what.pair) y = put(what.pair, y + 46, 34, 600, COLOR.muted, 1, 1);

    // what goes under the city is measured first, so none of it is ever cut off, and the city gets the rest
    type(500, 22);
    const notes = lines(c, what.small, wide, 7), rows = [[]];
    type(600, 25);
    let used = 0;
    for (const k of what.key) {
      const long = c.measureText(k[0]).width + 62;
      if (used + long > wide + 32 && rows[rows.length - 1].length) { rows.push([]); used = 0; }
      rows[rows.length - 1].push(k); used += long;
    }
    const keys = what.key.length ? rows.length : 0, ground = H - 118 - 30 - notes.length * 29 - 44 - keys * 38 - 14, px = wide / COLS, tallest = Math.max(...skyline().list.map(b => b.h)), py = Math.min(5.6, (ground - y - 56) / tallest);
    const all = windows(), paint = (from, to, color) => { c.fillStyle = color; for (let i = from; i < to && i < all.length; i++) c.fillRect(EDGE + all[i][0] * px, ground - (all[i][1] + 1) * py, px * .64, py * .6); };
    c.fillStyle = '#0A1022';
    for (const b of skyline().list) c.fillRect(EDGE + b.x * px - px * .2, ground - b.h * py - py, b.w * px + px * .1, b.h * py + py);
    paint(0, all.length, COLOR.dark);
    let at = 0;
    for (const [n, color] of what.lit) {
      c.globalAlpha = .28; c.fillStyle = color;
      for (let i = at; i < at + n && i < all.length; i++) c.fillRect(EDGE + all[i][0] * px - 3, ground - (all[i][1] + 1) * py - 3, px * .64 + 6, py * .6 + 6);
      c.globalAlpha = 1; paint(at, at + n, color); at += n;
    }

    let below = ground + 14;
    for (const row of keys ? rows : []) {
      let x = EDGE;
      type(600, 25); below += 38;
      for (const [words, color] of row) {
        c.fillStyle = color; c.fillRect(x, below - 19, 20, 20);
        c.fillStyle = COLOR.paper; c.fillText(words, x + 30, below); x += c.measureText(words).width + 62;
      }
    }
    below += 36; type(600, 24); c.fillStyle = COLOR.paper; c.fillText(what.city, EDGE, below);
    below += 8; type(500, 22); c.fillStyle = COLOR.muted;
    for (const l of notes) c.fillText(l, EDGE, below += 29);
    type(700, 22); c.fillStyle = COLOR.paper; c.fillText(what.last, EDGE, H - 96);
    type(800, 30); c.fillStyle = COLOR.paper; c.fillText('Baseline', EDGE, H - 42);
    type(600, 26); c.fillStyle = COLOR.muted; c.textAlign = 'right'; c.fillText('baseline-headlines.vercel.app', W - EDGE, H - 42); c.textAlign = 'left';
  }

  B.card = { draw, windows, lines, COLOR, W, H };
  if (typeof module !== 'undefined') module.exports = B.card;
  if (typeof document === 'undefined') return;

  const $ = id => document.getElementById(id), said = id => $(id).textContent.trim().replace(/\s+/g, ' ');
  // What's on screen in "Try your own", as a card
  function fromAnswer() {
    const s = B.onCard(), sentence = said('own-full-text').split(/(?<=[a-z\d]\.) (?=[A-Z])/), number = said('own-result').replace(/\s*to\s*/g, ' to ');
    const base = { headline: quoted(), number, unit: said('own-result-unit'), city: 'Each of the 10,000 windows is one person.', last: 'About groups of people, not about you. Ask a doctor or pharmacist.' };
    if (!s) return Object.assign(base, { title: 'What its interval says', color: COLOR.paper, lit: [], key: [], small: said('own-risk') });
    const color = s.kind === 'helped' ? COLOR.gold : s.kind === 'harmed' ? COLOR.red : COLOR.paper, dim = s.kind === 'helped' ? '#8F7440' : s.kind === 'harmed' ? '#93392F' : '#7C7F8A', still = /helped|fewer/.test(base.unit) ? COLOR.red : COLOR.amber;
    const items = [...$('own-result-key').children].filter(li => !li.hidden).map(li => li.textContent.trim()), colors = [color].concat(s.maybe ? dim : [], still);
    return Object.assign(base, { title: 'What it left out, worked out from ' + s.from, color, lit: [[s.changed, color], [s.maybe, dim], [s.still || 0, still]], key: items.map((t, i) => [t, colors[i] || still]),
      small: [s.trial ? '' : 'This may be a link, not a cause.', sentence[0]].concat(sentence.filter(t => /^(?:Counting chance|Chance)/.test(t))).filter(Boolean).join(' ') });
  }
  const quoted = () => document.querySelector('.own-step:not([hidden]) [data-quote]').textContent;
  function fromUsual() {
    const c = B.usually.card();
    const color = c.higher ? COLOR.red : COLOR.paper, dim = c.higher ? '#93392F' : '#7C7F8A';
    return Object.assign(c, { headline: quoted(), title: 'At the usual rate, that means', color: COLOR.paper, lit: [[c.still, COLOR.amber], [c.changed, color], [c.maybe, dim]],
      key: c.tiny ? [] : [[c.higher ? 'Usually' : 'Still', COLOR.amber], [c.higher ? 'More' : 'Fewer', c.changed ? color : dim]] });
  }
  async function save(what, button) {
    const canvas = document.createElement('canvas'), label = button.textContent;
    await document.fonts.load('900 40px "Schibsted Grotesk"').catch(() => {});
    draw(canvas, what);
    const blob = await new Promise(done => canvas.toBlob(done, 'image/png')), file = typeof File === 'function' && new File([blob], 'baseline.png', { type: 'image/png' });
    if (file && matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'baseline.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    button.textContent = 'Picture saved'; setTimeout(() => { button.textContent = label; }, 1800);
  }
  $('own-card').addEventListener('click', e => save(fromAnswer(), e.currentTarget));
  $('usual-card').addEventListener('click', e => save(fromUsual(), e.currentTarget));
})(typeof window !== 'undefined' ? window : globalThis);
