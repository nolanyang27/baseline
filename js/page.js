/*
 * The lower half of the page. Four pictures, all drawn from the trials and the results:
 * the live run as a skyline, the locked tests as windows, the survey as lit numerals,
 * and a night that ends as the lesson does.
 */
(function () {
  'use strict';
  const B = window.Baseline, $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)');
  const GOLD = '#ffc861', RED = '#ff5b4d', PAPER = '#f3f1ea', MUTED = '#c3cada', NIGHT = '#070b18';
  const FONT = '"Schibsted Grotesk", system-ui, sans-serif';
  const wide = w => clamp(w * .82, 1360, 1640); // as --wide in page.css
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
  const hash = (a, b) => { let h = Math.imul(a + 11, 374761393) ^ Math.imul(b + 7, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const el = (tag, name, text) => { const e = document.createElement(tag); if (name) e.className = name; if (text != null) e.textContent = text; return e; };
  const percent = v => { const n = 100 * v; return (n >= 99.95 ? '100' : n < 10 ? n.toFixed(1) : n.toFixed(n % 1 < .05 || n % 1 > .95 ? 0 : 1)) + '%'; };
  const range = r => percent(r[0]).replace('%', '') + '% to ' + percent(r[1]), whole = n => n.toLocaleString('en-US'),
    // one more decimal when a miss is so near that rounding would hide it
    exact = (r, v) => { const near = (v < r[0] || v > r[1]) && r.some(x => percent(x) === percent(v)), p = x => near ? (100 * x).toFixed(2) + '%' : percent(x); return [p(r[0]).replace('%', '') + '% to ' + p(r[1]), p(v)]; }, print = n => n.toFixed(Math.max(2, (String(n).split('.')[1] || '').length));
  // 0.3% to everyone, where each step is the same multiple
  const LOW = .003, place = risk => clamp(Math.log(risk / LOW) / Math.log(1 / LOW), 0, 1);

  // A canvas that keeps its size and sharpness, and draws only while it can be seen
  function stage(canvas, draw) {
    const g = canvas.getContext('2d'), s = { g, w: 0, h: 0, k: 1, seen: false, first: null };
    let asked = 0;
    const go = now => { asked = 0; if (!s.w) return; g.setTransform(s.k, 0, 0, s.k, 0, 0); g.clearRect(0, 0, s.w, s.h); if (draw(s, now)) s.ask(); };
    s.ask = () => { if (!asked && s.seen) asked = requestAnimationFrame(go); };
    new ResizeObserver(() => { s.w = canvas.clientWidth; s.h = canvas.clientHeight; s.k = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(s.w * s.k); canvas.height = Math.round(s.h * s.k); s.fresh = true; s.ask(); }).observe(canvas);
    new IntersectionObserver(e => { s.seen = e[0].isIntersecting; s.ask(); }, { rootMargin: '80px' }).observe(canvas);
    return s;
  }
  const whenSeen = (target, run, part) => { const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { o.disconnect(); run(); } }, { threshold: part || .35 }); o.observe(target); };
  document.fonts.ready.then(() => dispatchEvent(new Event('resize')));

  /* ---------- 1. Thirty-one trials ---------- */
  (function () {
    const plot = $('run-plot'), rows = B.trials.map(t => ({ t, truth: t.c / t.nc, people: t.nc + t.nt })).sort((a, b) => a.truth - b.truth);
    // Only the head count goes in, so the groups are taken as equal
    const work = (t, both) => B.recover({ nc: Math.ceil((t.nc + t.nt) / 2), nt: Math.floor((t.nc + t.nt) / 2) }, t, both ? undefined : 'plain');
    for (const r of rows) {
      r.found = [work(r.t, false).risk, work(r.t, true).risk];
      r.inside = r.found.map(x => r.truth >= x[0] && r.truth <= x[1]);
      r.top = Math.max(place(Math.max(...r.found.flat())), place(r.truth));
      r.now = [0, 0]; r.from = [0, 0]; r.start = Infinity; r.red = 0;
    }
    let both = true, picked = rows.findIndex(r => r.t.id === 'sprint'), hover = false, done = 0, ran = false, mode = 'run';
    const total = rows.length, said = { crash2: 'CRASH-2', pfizer: 'Pfizer vaccine', sprint: 'SPRINT', recovery: 'RECOVERY', rakai: 'HIV, Uganda', ttm: 'TTM' };

    let busyNow = false; const city = document.createElement('canvas'), glowing = document.createElement('canvas'); let stale = true;
    const view = stage($('run-canvas'), (s, now) => {
      if (city.width !== s.g.canvas.width || city.height !== s.g.canvas.height) { city.width = s.g.canvas.width; city.height = s.g.canvas.height; stale = true; }
      if (stale || busyNow) { const g = city.getContext('2d'); g.setTransform(s.k, 0, 0, s.k, 0, 0); g.clearRect(0, 0, s.w, s.h); stale = false; busyNow = paint({ ...s, g }, now); }
      water(s, now);
      return busyNow || (!still.matches && s.seen);
    });
        function paint(s, now) {
      const { g, w, h } = s, small = w < 700, water = small ? 58 : 92, ground = h - water, roof = small ? 70 : 92, left = small ? 76 : Math.max(112, (w - wide(w)) / 2 + 96), right = small ? 14 : Math.max(40, (w - wide(w)) / 2);
      const y = p => ground - p * (ground - roof), gap = small ? 1.5 : clamp(w / 205, 3, 7), weights = rows.map(r => 1 + Math.sqrt(r.people) / 62), sum = weights.reduce((a, b) => a + b, 0);
      let x = left; for (const [i, r] of rows.entries()) { r.w = (w - left - right - gap * (total - 1)) * weights[i] / sum; r.x = x; x += r.w + gap; }
      // the glow of the city, low on the sky
      const glow = g.createLinearGradient(0, roof, 0, ground); glow.addColorStop(0, 'rgba(46,66,136,0)'); glow.addColorStop(1, 'rgba(74,98,184,.42)'); g.fillStyle = glow; g.fillRect(0, roof, w, ground - roof);
      // the scale
      const labels = []; g.textBaseline = 'alphabetic';
      for (const [v, text] of [[.01, '1 in 100'], [.1, '1 in 10'], [1, 'everyone']]) {
        const yy = Math.round(y(place(v))) + .5; g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 1; g.beginPath(); g.moveTo(small ? 0 : left - 96, yy); g.lineTo(w, yy); g.stroke();
        labels.push([text, small ? 14 : left - 96, yy - 7]);
      }
      let busy = false, settled = 0;
      const cell = small ? 4.5 : w > 1100 ? 8 : 6.5, step = small ? 7 : 10;
      for (const [i, r] of rows.entries()) {
        const age = now - r.start, goal = r.found[both ? 1 : 0].map(place), dim = hover && i !== picked;
        let line = 1, flood = 0;
        if (age < 0 || r.start === Infinity) { if (!ran || mode === 'run') { r.now = [0, 0]; line = 0; } busy = busy || r.start !== Infinity; }
        else if (mode === 'run') { // every floor lights, then the interval narrows it down
          const up = clamp(age / 260, 0, 1), cut = ease(clamp((age - 240) / 620, 0, 1)); line = clamp((age - 760) / 240, 0, 1);
          r.now = [mix(0, goal[0], cut), mix(up, goal[1], cut)]; flood = 1 - cut; if (age < 1000) busy = true; else settled++;
        } else { const t = ease(clamp(age / 650, 0, 1)); r.now = [mix(r.from[0], goal[0], t), mix(r.from[1], goal[1], t)]; if (age < 650) busy = true; else settled++; }
        const wrong = line === 1 && !(r.truth >= Math.exp(Math.log(LOW) * (1 - r.now[0])) * .9995 && r.truth <= Math.exp(Math.log(LOW) * (1 - r.now[1])) * 1.0005);
        r.red = wrong ? 1 : 0;
        g.globalAlpha = dim ? .5 : 1;
        // the building
        const floor = y(Math.max(r.top, flood ? r.now[1] : 0)) - step, wall = g.createLinearGradient(r.x, 0, r.x + r.w, 0);
        wall.addColorStop(0, '#5468a8'); wall.addColorStop(.14, '#3a4a82'); wall.addColorStop(1, '#222d57'); g.fillStyle = wall; g.fillRect(r.x, floor, r.w, ground - floor);
        const foot = g.createLinearGradient(0, floor, 0, ground); foot.addColorStop(0, 'rgba(7,11,24,0)'); foot.addColorStop(1, 'rgba(7,11,24,.5)'); g.fillStyle = foot; g.fillRect(r.x, floor, r.w, ground - floor);
        g.fillStyle = '#8295d4'; g.fillRect(r.x, floor, r.w, 2);
        if (!small && r.w > 22) { const k = hash(i, 3); g.fillStyle = '#35447a'; if (k > .45) g.fillRect(r.x + r.w * .2, floor - 7, r.w * .34, 7); if (k > .62) { g.fillStyle = '#6b7db8'; g.fillRect(r.x + r.w * .64, floor - 20 - 12 * k, 1.5, 20 + 12 * k); } }
        // its windows
        const n = Math.max(1, Math.floor((r.w - 3) / cell)), ww = cell - (small ? 1.6 : 3), pad = (r.w - n * cell + (cell - ww)) / 2, a = y(r.now[0]), b = y(r.now[1]);
        for (let yy = ground - step, f = 0; yy > floor + 3; yy -= step, f++) for (let c = 0; c < n; c++) { g.fillStyle = `rgba(10,16,38,${.34 + .34 * hash(i * 97 + c, f)})`; g.fillRect(r.x + pad + c * cell, yy, ww, step - 4); }
        if (a - b > .5 && age > 0) { // the range, exact to the pixel, with its windows lit
          g.save(); g.beginPath(); g.rect(r.x, b, r.w, a - b); g.clip();
          g.fillStyle = wrong ? 'rgba(255,91,77,.34)' : `rgba(255,190,80,${mix(.36, .10, flood)})`; g.fillRect(r.x, b, r.w, a - b);
          for (let yy = ground - step, f = 0; yy > floor - step; yy -= step, f++) { if (yy > a || yy + step < b) continue; for (let c = 0; c < n; c++) { const v = .72 + .28 * hash(i * 31 + c, f + 5); g.fillStyle = wrong ? `rgba(255,${100 * v | 0},${84 * v | 0},1)` : `rgba(255,${205 * v + 18 | 0},${110 * v | 0},${mix(1, .42, flood)})`; g.fillRect(r.x + pad + c * cell, yy, ww, step - 4); } }
          g.restore();
          if (!flood) { g.fillStyle = wrong ? RED : GOLD; g.fillRect(r.x, b - 1, r.w, 2); g.fillRect(r.x, a - 1, r.w, 2); }
        }
        if (line > 0) { const over = small ? .7 : 3, ty = y(place(r.truth)), half = (r.w / 2 + over) * line, m = r.x + r.w / 2; g.fillStyle = NIGHT; g.fillRect(m - half - 1, ty - 3.5, 2 * half + 2, 7); g.fillStyle = '#fff'; g.fillRect(m - half, ty - 1.5, 2 * half, 3); }
        r.roof = floor;
      }
      g.globalAlpha = 1;
      // light spills out of the lit floors
      { const q = glowing.getContext('2d'), f = 6; glowing.width = Math.ceil(w / f); glowing.height = Math.ceil(h / f); for (const r of rows) if (r.now[1] - r.now[0] > .002 && r.start !== Infinity) { q.globalAlpha = hover && r !== rows[picked] ? .35 : 1; q.fillStyle = r.red ? RED : '#ffb347'; q.fillRect(r.x / f, y(r.now[1]) / f, r.w / f, Math.max(1.4, (y(r.now[0]) - y(r.now[1])) / f)); }
        g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .5; g.filter = `blur(${small ? 8 : 15}px)`; g.drawImage(glowing, 0, 0, glowing.width * f, glowing.height * f); g.filter = 'none'; g.restore(); }
      shape = { ground, roof, water, h, w }; g.globalAlpha = 1;
      g.font = `500 ${small ? 15 : 16}px ${FONT}`; over = { labels, tags: [], font: g.font };
      // names: the one being read, and the misses
      const tag = (i, strong) => {
        const r = rows[i], text = said[r.t.id] && !strong ? said[r.t.id] : r.t.name, font = `${strong ? 750 : 600} ${small ? 15 : strong && hover ? 22 : 17}px ${FONT}`, ty = r.roof - (small ? 10 : 34), x = r.x + r.w / 2, from = r.roof - 2, red = r.red;
        const more = strong && hover && !small ? exact(r.found[both ? 1 : 0], r.truth).join(' worked out, ') + ' published' : '', fine = `600 16px ${FONT}`;
        g.font = fine; const mw = more ? g.measureText(more).width : 0; g.font = font; const tw = Math.max(mw, g.measureText(text).width), m = clamp(x, tw / 2 + 10, w - tw / 2 - 10);
        over.tags.push(q => {
          q.font = font; q.textAlign = 'center'; q.strokeStyle = strong ? '#fff' : red ? RED : 'rgba(255,255,255,.4)'; q.lineWidth = 1.5; q.beginPath(); q.moveTo(x, from); q.lineTo(x, ty + 5); q.stroke();
          q.lineWidth = 6; q.lineJoin = 'round'; q.strokeStyle = NIGHT; const up = more ? 23 : 0; if (more) { q.fillStyle = 'rgba(7,11,24,.86)'; q.fillRect(m - tw / 2 - 10, ty - up - 22, tw + 20, up + 30); } q.strokeText(text, m, ty - up); q.fillStyle = strong ? '#fff' : red ? '#ff8a7f' : MUTED; q.fillText(text, m, ty - up);
          if (more) { q.font = fine; q.strokeText(more, m, ty); q.fillStyle = red ? '#ff9a90' : '#ffd88c'; q.fillText(more, m, ty); }
        });
        return [m - tw / 2 - 8, m + tw / 2 + 8];
      };
      if (ran && settled) {
        const taken = [tag(picked, true)];
        if (!small && both) rows.forEach((r, i) => { if (i !== picked && r.red) { const m = r.x + r.w / 2; if (taken.every(q => m + 50 < q[0] || m - 50 > q[1])) taken.push(tag(i)); } });
      }
      if (settled !== done) { done = settled; score(); }
      return busy;
    }
    // The same city upside down in the water, squeezed to fit and pulled sideways in strips
    function water(s, now) {
      const g = s.g, k = s.k, { ground, roof, water: deep, w } = shape, t = still.matches ? 0 : now / 1000, strip = 2, pull = (ground - roof + 30) / (deep - 4);
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(city, 0, 0);
      for (let d = 0; d < deep - 4; d += strip) {
        const sway = Math.sin(d * .5 + t * 1.5) * (.8 + d * .05) + Math.sin(d * .19 - t * .9) * d * .05, from = ground - (d + strip) * pull;
        g.globalAlpha = .8 * (1 - d / deep) ** .9; g.drawImage(city, 0, Math.max(0, from * k), w * k, strip * pull * k, sway * k, (ground + d + 2) * k, w * k, strip * k + 1);
      }
      g.restore(); g.globalAlpha = 1; g.fillStyle = '#3a4a80'; g.fillRect(0, ground, w, 1.5);
      g.textAlign = 'left'; g.font = over.font; g.fillStyle = MUTED; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = NIGHT;
      for (const [text, x, yy] of over.labels) g.fillText(text, x, yy);
      for (const draw of over.tags) draw(g);
    }
    let shape = null, over = null;
    const redraw = () => { stale = true; view.ask(); };
    document.fonts.ready.then(redraw);

    function score() {
      const n = rows.filter(r => r.start !== Infinity && performance.now() - r.start >= (mode === 'run' ? 1000 : 650)).filter(r => r.inside[both ? 1 : 0]).length, box = $('run-score');
      if (done === total) { const k = rows.filter(r => r.inside[both ? 1 : 0]).length; box.innerHTML = ''; box.append(el('b', '', k + ' of ' + total), both ? 'published risks inside' : 'inside, with one formula'); }
      else box.firstElementChild.textContent = n + ' of ' + total;
    }
    function read() {
      const { t, truth, found, inside, people } = rows[picked], r = found[both ? 1 : 0], ok = inside[both ? 1 : 0], cut = Math.round(Math.abs(1 - t.ratio) * 100);
      $('run-name').textContent = t.name;
      $('run-what').textContent = t.compared[0].toUpperCase() + t.compared.slice(1) + ', ' + t.year + '. Counted: ' + t.outcome + '.';
      const saw = $('run-saw'); saw.textContent = cut + '% ' + (t.ratio < 1 ? 'lower' : 'higher') + ', ' + whole(people) + ' people'; saw.append(el('small', '', 'Interval ' + print(t.low) + ' to ' + print(t.high)));
      const [span, real] = exact(r, truth); $('run-range').textContent = span; const truthBox = $('run-truth'); truthBox.textContent = real; truthBox.append(el('small', '', ok ? 'Inside' : 'Outside')); $('run-range').append(el('small', '', 'had the problem without the treatment'));
      $('run-key').classList.toggle('is-out', !ok);
      plot.setAttribute('aria-valuenow', picked + 1);
      plot.setAttribute('aria-valuetext', t.name + '. Worked out ' + span + '. Published ' + real + ', ' + (ok ? 'inside.' : 'outside.'));
    }
    function run() {
      mode = 'run'; ran = true; done = 0; const now = performance.now(); $('run-score').innerHTML = ''; $('run-score').append(el('b', '', '0 of ' + total), 'inside so far');
      rows.forEach((r, i) => { r.start = still.matches ? now - 2000 : now + 150 + i * 62; }); redraw();
    }
    $('run-again').addEventListener('click', run);
    $('run-both').addEventListener('change', e => {
      both = e.target.checked; const now = performance.now(); mode = 'switch'; ran = true; done = 0;
      rows.forEach((r, i) => { r.from = r.now.slice(); r.start = still.matches ? now - 2000 : now + i * 14; }); read(); redraw(); setTimeout(() => { done = -1; redraw(); }, 1200);
    });
    const pick = e => { const x = e.clientX - plot.getBoundingClientRect().left; let best = 0, d = 1e9; rows.forEach((r, i) => { const q = Math.max(0, r.x - x, x - r.x - r.w); if (q < d) { d = q; best = i; } }); if (best !== picked || !hover) { picked = best; hover = true; read(); redraw(); } };
    plot.addEventListener('pointermove', pick); plot.addEventListener('pointerdown', pick);
    plot.addEventListener('pointerleave', () => { hover = false; redraw(); });
    plot.addEventListener('keydown', e => {
      const to = { ArrowRight: picked + 1, ArrowUp: picked + 1, ArrowLeft: picked - 1, ArrowDown: picked - 1, Home: 0, End: total - 1 }[e.key];
      if (to == null) return; e.preventDefault(); picked = clamp(to, 0, total - 1); hover = true; read(); redraw();
    });
    plot.addEventListener('blur', () => { hover = false; redraw(); });
    for (const r of rows) {
      const tr = el('tr'), name = el('th'), a = el('a', '', r.t.name); name.scope = 'row'; a.href = r.t.url; a.rel = 'noopener'; name.append(a);
      tr.append(name, el('td', '', whole(r.people)), el('td', '', print(r.t.ratio) + ' (' + print(r.t.low) + ' to ' + print(r.t.high) + ')'), ...exact(r.found[1], r.truth).map(x => el('td', '', x)), el('td', r.inside[1] ? '' : 'is-out', r.inside[1] ? 'Inside' : 'Outside'));
      $('run-rows').append(tr);
    }
    read(); whenSeen(plot, run, .3);
  })();

  /* ---------- 2. The locked tests ---------- */
  (function () {
    const more = B.pageData;
    const SHORT = ['Vitamin D and flu', 'Ondansetron for diarrhea', 'Cash and HIV treatment', 'Breathing pressure in chest surgery', 'Depression relapse', 'Bowel surgery leaks', 'Pneumonia care in hospitals', 'Breastfeeding calls', 'T-cell lymphoma', 'Antibiotics after miscarriage',
      'Kawasaki disease', 'Pens for joining a trial', 'Tuberculosis pills on video', 'Quit-smoking game', 'Naltrexone implant', 'Diabetes and weight loss', 'Older adults with bowel cancer', 'Multiple myeloma', 'Lung surgery in children', 'Mesothelioma radiation'];
    const sets = { second: [B.results.second, more.second], trials: [B.results.trials, more.first], extra: [B.results.extra, more.extra] };

    // What can be seen through a lit window. Each is a little different, as rooms are
    function room(i, lit) { // lit: which halves have the light on
      const h = hash(i, 21), cloth = ['#c9772e', '#b8642a', '#d98a3a', '#a9582c'][i % 4], id = 'rm' + i, open = 12 + h * 12, parts = [];
      const half = (x, on) => {
        if (!on) return `<rect x="${x}" width="50" height="106" fill="#0a1024"/><path d="M${x + 4} 78L${x + 40} 6h9L${x + 4} 96z" fill="#5b71b8" opacity=".16"/>`;
        return `<rect x="${x}" width="50" height="106" fill="url(#${id})"/>`;
      };
      parts.push(`<defs><radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${34 + h * 32}" cy="38" r="80"><stop offset="0" stop-color="#fff0c4"/><stop offset=".35" stop-color="#ffcf70"/><stop offset="1" stop-color="#e08f2c"/></radialGradient></defs>`, half(0, lit[0]), half(50, lit[1]));
      if (lit[0] && lit[1]) {
        const k = i % 5, lamp = 34 + h * 32;
        if (k === 0) parts.push(`<path d="M${lamp} 0V24" stroke="#8a4f17" stroke-width="1.4"/><path d="M${lamp - 11} 35l6-11h10l6 11z" fill="#a8601f"/><circle cx="${lamp}" cy="37" r="4" fill="#fffbe8"/>`);
        if (k === 1) parts.push(`<path d="M0 84h60v22H0z" fill="#9a5520"/><path d="M12 84V66h22v18" fill="#8a4a1a"/><path d="M17 62c-3-10 2-16 6-18 4 3 9 8 5 18z" fill="#6f6a1e"/>`);
        if (k === 2) parts.push('<path d="M58 20h36v62H58z" fill="#a05a20"/><path d="M58 40h36M58 61h36" stroke="#713a10" stroke-width="2"/><path d="M62 24v15M66 27v12M70 23v16M75 26v13M84 24v15M63 45v15M68 43v17M78 46v14M82 44v16M88 45v15" stroke="#5f2e0c" stroke-width="3"/>');
        if (k === 3) parts.push('<path d="M22 46h40v26H22z" fill="#8c4c1a"/><path d="M26 50h32v18H26z" fill="#ffe9ad"/><path d="M8 84h84v5H8z" fill="#7e4216"/><path d="M40 72v12" stroke="#7e4216" stroke-width="5"/>');
        if (k === 4) parts.push(`<path d="M${lamp + 8} 106V58" stroke="#8a4f17" stroke-width="2"/><path d="M${lamp - 4} 60l6-16h12l6 16z" fill="#fff3cf"/><path d="M6 88c0-10 30-12 34-2v20H6z" fill="#9b5522"/>`);
        parts.push(`<path d="M0 0h${open}c-2 40 0 70-${open * .5} 106H0z" fill="${cloth}" opacity=".88"/><path d="M100 0h-${open}c2 40 0 70 ${open * .5} 106H100z" fill="${cloth}" opacity=".88"/><path d="M${open * .4} 0v104M${100 - open * .4} 0v104" stroke="#6b3510" stroke-opacity=".35" stroke-width="2"/>`);
      }
      return parts.join('');
    }
    const shutters = '<rect width="100" height="106" fill="#150d18"/>' + Array.from({ length: 13 }, (_, n) => `<path d="M0 ${n * 8.2 + 1}h100v5.2H0z" fill="#3c2833"/>`).join('') + '<path d="M0 0h100v2H0z" fill="#150d18"/>';

    let open = null;
    function close(back) { if (!open) return; open.button.setAttribute('aria-expanded', 'false'); open.box.remove(); const b = open.button; open = null; if (back) b.focus(); }
    function show(button, r, info, name, house) {
      const same = open && open.button === button; close(); if (same) return;
      const kind = !r.ranges ? 'is-shut' : r.inside ? 'is-in' : 'is-out', box = el('div', 'opened ' + kind), inner = el('div', 'opened-room'), share = r.ranges || [];
      box.id = 'opened'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', name);
      inner.append(el('h4', '', name), el('p', '', info.outcome[0].toUpperCase() + info.outcome.slice(1) + '.'));
      if (share.length) {
        const scale = el('div', 'scale'), ends = el('div', 'ends'); scale.setAttribute('aria-hidden', 'true'); ends.setAttribute('aria-hidden', 'true');
        for (const q of share) { const i = el('i', share.length > 1 && !(r.truth >= q[0] && r.truth <= q[1]) && r.inside ? 'is-other' : ''); i.style.setProperty('--a', place(q[0])); i.style.setProperty('--b', place(q[1])); scale.append(i); }
        const b = el('b'); b.style.setProperty('--a', place(r.truth)); scale.append(b);
        for (const [v, text] of [[.01, '1 in 100'], [.1, '1 in 10'], [1, 'everyone']]) { const s = el('span', '', text); s.style.setProperty('--a', place(v)); ends.append(s); }
        inner.append(scale, ends);
      } else inner.append(el('p', '', info.problem ? 'Turned down. Too few people had the outcome, and the interval was made with a method Baseline can’t work back from.' : 'Turned down. Version 1 couldn’t read odds ratios.'));
      const dl = el('dl'); if (share.length) dl.append(el('dt', '', share.length > 1 ? 'Two ranges' : 'Worked out'), el('dd', '', share.map(q => r.inside ? range(q) : exact(q, r.truth)[0]).join('\nor ')));
      dl.append(el('dt', '', 'Published'), el('dd', '', (share.length && !r.inside ? share.map(q => exact(q, r.truth)[1]).sort((a, b) => b.length - a.length)[0] : percent(r.truth)) + (share.length ? r.inside ? ', inside' : ', outside' : '')), el('dt', '', 'Printed'), el('dd', '', info.kind + ' ' + info.printed.replace(/\(.*\)/, m => m.replace(/ /g, '\u00a0')))); inner.append(dl);
      const a = el('a', '', 'Open the study'); a.href = info.url; a.rel = 'noopener'; inner.append(a);
      const x = el('button', 'shut'); x.type = 'button'; x.setAttribute('aria-label', 'Close the window'); x.innerHTML = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'; x.addEventListener('click', () => close(true)); inner.append(x);
      box.append(inner, el('div', 'leaf leaf-l'), el('div', 'leaf leaf-r')); button.parentNode.append(box); button.setAttribute('aria-expanded', 'true'); open = { button, box };
      // over the window it came from, but never off the screen
      const hole = button.querySelector('.hole').getBoundingClientRect(), frame = box.offsetParent.getBoundingClientRect(), bw = box.offsetWidth, bh = box.offsetHeight, edge = 16, wide = document.documentElement.clientWidth;
      const leftAt = clamp(hole.left + hole.width / 2 - bw / 2, edge, wide - edge - bw), area = button.closest('.street').getBoundingClientRect(), topAt = clamp(hole.top + hole.height / 2 - bh / 2, area.top + 8, area.bottom - bh - 8);
      box.style.left = leftAt - frame.left + 'px'; box.style.top = topAt - frame.top + 'px';
      if (topAt + bh > innerHeight - 12 || topAt < 70) box.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
    }
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && open) close(true); });
    document.addEventListener('pointerdown', e => { if (open && !open.box.contains(e.target) && !open.button.contains(e.target)) close(); });
    let across = innerWidth; addEventListener('resize', () => { if (innerWidth !== across) { across = innerWidth; close(); } });

    let id = 0;
    for (const r of B.results.second) $('mini').append(el('i', r.first ? 'is-lit' : ''));
    for (const house of document.querySelectorAll('.low .house')) {
      const [list, infos] = sets[house.dataset.set], wall = house.querySelector('.wall');
      $('sign-' + house.dataset.set).textContent = list.filter(r => r.inside).length + ' of ' + list.length;
      list.forEach((raw, i) => {
        const r = { ...raw, ranges: raw.ranges || (raw.range ? [raw.range] : null) }, two = r.ranges && r.ranges.length > 1, name = house.dataset.set === 'extra' ? SHORT[i] : r.name.replace('Progesterone', 'Proges\u00adterone');
        const li = el('li'), b = el('button', 'pane ' + (!r.ranges ? 'is-shut' : r.inside ? 'is-in' : 'is-out')), hole = el('span', 'hole'), glow = el('span', 'glow');
        const lit = !r.inside ? [0, 0] : two ? r.ranges.map(q => r.truth >= q[0] && r.truth <= q[1]) : [1, 1];
        glow.innerHTML = '<svg viewBox="0 0 100 106" preserveAspectRatio="none" aria-hidden="true">' + (r.ranges ? room(id++, lit) : shutters) + '</svg>'; hole.append(glow);
        b.type = 'button'; b.setAttribute('aria-expanded', 'false'); b.append(hole, el('span', 'pane-name', name), document.createTextNode(' '), el('span', 'pane-says', !r.ranges ? 'Turned down' : !r.inside ? 'Outside' : two ? 'In one of two' : 'Inside'));
        b.addEventListener('click', () => show(b, r, infos[i], name, house)); li.append(b); wall.append(li);
      });
    }
  })();

  /* ---------- 3. Why it matters ---------- */
  (function () {
    const TEENS = 1017, LIT = Math.round(TEENS * .57); let cells = null, began = 0;
    // The numerals are cut into windows. The size is chosen so there are 1,017 of them
    function cut(w, h) {
      const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = Math.round(w); c.height = Math.round(h);
      let size = h * 1.3; g.font = `850 ${size}px ${FONT}`; g.letterSpacing = -size * .04 + 'px'; let m = g.measureText('57%'); size *= Math.min(w * .985 / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft), h * .97 / m.actualBoundingBoxAscent);
      g.font = `850 ${size}px ${FONT}`; g.letterSpacing = -size * .04 + 'px'; m = g.measureText('57%'); g.fillText('57%', m.actualBoundingBoxLeft, h - m.actualBoundingBoxDescent - 2);
      const px = g.getImageData(0, 0, c.width, c.height).data, full = (x, y, cw, ch) => { let n = 0; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const q = ((y + (b + .5) * ch / 4 | 0) * c.width + (x + (a + .5) * cw / 4 | 0)) * 4 + 3; if (px[q] > 127) n++; } return n; };
      const all = s => { const out = [], cw = s, ch = s * 1.32; for (let y = 0; y + ch <= c.height; y += ch) for (let x = 0; x + cw <= c.width; x += cw) { const n = full(x, y, cw, ch); if (n >= 7) out.push([x, y, n]); } return out; };
      let a = 3, b = 60; for (let i = 0; i < 26; i++) { const s = (a + b) / 2; if (all(s).length >= TEENS) a = s; else b = s; }
      const list = all(a).sort((p, q) => q[2] - p[2]).slice(0, TEENS), order = list.map((_, i) => i).sort((p, q) => hash(p, 1) - hash(q, 1)); order.forEach((i, n) => { list[i][3] = n; });
      return { s: a, list };
    }
    const canvas = $('teens'), view = stage(canvas, (s, now) => {
      if (s.fresh || !cells) { cells = cut(s.w, s.h); s.fresh = false; }
      const t = !began ? 0 : still.matches ? 1 : clamp((now - began) / 1900, 0, 1), on = LIT * ease(t), cw = cells.s, ch = cw * 1.32, g = s.g;
      for (const [x, y, , n] of cells.list) {
        if (n < on) { const v = hash(n, 8); g.fillStyle = `rgb(255,${190 + 30 * v | 0},${84 + 50 * v | 0})`; g.fillRect(x + cw * .1, y + ch * .08, cw * .8, ch * .84); g.fillStyle = 'rgba(120,64,8,.28)'; g.fillRect(x + cw * .47, y + ch * .08, cw * .06 + .5, ch * .84); }
        else { g.fillStyle = '#1b2545'; g.fillRect(x + cw * .1, y + ch * .08, cw * .8, ch * .84); g.fillStyle = 'rgba(160,182,240,.13)'; g.fillRect(x + cw * .1, y + ch * .08, cw * .8, ch * .2); }
      }
      return began && t < 1;
    });
    whenSeen(canvas, () => { began = performance.now(); view.ask(); }, .4);
    document.fonts.ready.then(() => { cells = null; view.ask(); });
    const rank = { no: 0, yes: 1, unknown: 2 };
    for (const r of B.pageData.stories.slice().sort((a, b) => rank[a.has] - rank[b.has])) {
      const li = el('li', r.has), a = el('a'), claim = el('span', '', ''); claim.append(el('span', 'claim', r.claim[0].toUpperCase() + r.claim.slice(1)), el('small', '', r.site)); a.href = r.url; a.rel = 'noopener';
      a.append(claim, el('b', '', r.has === 'no' ? 'Of what?' : r.has === 'yes' ? 'From ' + r.risk : 'Wouldn’t open')); li.append(a); $('stories').append(li);
    }
  })();

  /* ---------- 4. Night to morning, over twenty minutes ---------- */
  (function () {
    const MARKS = [0, 3, 7, 11, 17, 20];
    stage($('dawn'), s => {
      const { g, w, h } = s, side = w < 820 ? 0 : Math.max(Math.min(72, Math.max(20, w * .044)), (w - wide(w)) / 2), X = m => side + m / 20 * (w - 2 * side), when = x => clamp((x - side) / (w - 2 * side), 0, 1);
      const sky = g.createLinearGradient(0, 0, w, 0); for (const [p, c] of [[0, '#0a1023'], [.35, '#16204a'], [.6, '#46457f'], [.8, '#b0707f'], [.93, '#f3a76f'], [1, '#ffd08a']]) sky.addColorStop(p, c); g.fillStyle = sky; g.fillRect(0, 0, w, h);
      const veil = g.createLinearGradient(0, 0, 0, h); veil.addColorStop(0, NIGHT); veil.addColorStop(.42, 'rgba(7,11,24,.18)'); veil.addColorStop(1, 'rgba(7,11,24,0)'); g.fillStyle = veil; g.fillRect(0, 0, w, h);
      for (const layer of [0, 1]) { let x = -8, i = 0; while (x < w) {
        const bw = (layer ? 26 : 34) + hash(i, layer + 40) * (layer ? 44 : 52), bh = h * (layer ? .14 + .40 * hash(i, 51 + layer) : .30 + .42 * hash(i, 61)), t = when(x + bw / 2), y = h - bh;
        g.fillStyle = layer ? `rgb(${mix(13, 58, t) | 0},${mix(19, 34, t) | 0},${mix(40, 58, t) | 0})` : `rgb(${mix(20, 138, t) | 0},${mix(28, 82, t) | 0},${mix(58, 100, t) | 0})`; g.fillRect(x, y, bw + .5, bh);
        for (let yy = y + 8; yy < h - 6; yy += 11) for (let xx = x + 5; xx < x + bw - 6; xx += 9) { const r = hash(xx * 3 | 0, yy * 7 + layer | 0); if (r < .5 * (1 - t * 1.08)) { g.fillStyle = `rgba(255,${190 + r * 70 | 0},100,${layer ? .95 : .5})`; g.fillRect(xx, yy, 4.5, 6); } else if (layer) { g.fillStyle = `rgba(190,205,255,${.06 + t * .05})`; g.fillRect(xx, yy, 4.5, 6); } }
        x += bw + (layer ? hash(i, 9) * 20 : 0); i++; } }
      if (w >= 820) { g.fillStyle = 'rgba(255,255,255,.55)'; for (const m of MARKS.slice(0, 5)) g.fillRect(Math.round(X(m)), h * .5, 1, h * .5); }
      return false;
    });
  })();
})();
