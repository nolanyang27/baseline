/*
 * The lower half of the page, and math.html. Four pictures, all drawn from the trials and the results:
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
  // Slow pictures come in parts. Each part is built in a quiet moment, before the canvas scrolls into view
  const quiet = window.requestIdleCallback ? f => window.requestIdleCallback(f, { timeout: 900 }) : f => setTimeout(f, 40);
  const copyOf = c => { const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); return o; };
  function stage(canvas, draw, parts) {
    const g = canvas.getContext('2d'), s = { g, w: 0, h: 0, k: 1, seen: false, near: false, built: 0, first: null };
    let asked = 0, queued = false;
    s.build = upTo => { while (s.built < upTo) parts[s.built++](s); };
    s.again = () => { s.built = 0; s.ahead(); s.ask(); };
    s.ahead = () => { if (!parts || queued || !s.near || !s.w || s.built >= parts.length) return; queued = true; quiet(() => { queued = false; if (s.w && s.built < parts.length) parts[s.built++](s); s.ahead(); }); };
    const go = now => { asked = 0; if (!s.w) return; g.setTransform(s.k, 0, 0, s.k, 0, 0); g.clearRect(0, 0, s.w, s.h); if (draw(s, now)) s.ask(); };
    s.ask = () => { if (!asked && s.seen) asked = requestAnimationFrame(go); };
    new ResizeObserver(() => { s.w = canvas.clientWidth; s.h = canvas.clientHeight; s.k = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(s.w * s.k); canvas.height = Math.round(s.h * s.k); s.fresh = true; s.built = 0; s.ahead(); s.ask(); }).observe(canvas);
    new IntersectionObserver(e => { s.seen = e[0].isIntersecting; s.ask(); }, { rootMargin: '80px' }).observe(canvas);
    if (parts) new IntersectionObserver(e => { s.near = e[0].isIntersecting; s.ahead(); }, { rootMargin: '2400px' }).observe(canvas);
    return s;
  }
  const whenSeen = (target, run, part) => { const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { o.disconnect(); run(); } }, { threshold: part || .35 }); o.observe(target); };
  document.fonts.ready.then(() => dispatchEvent(new Event('resize')));

  /* ---------- 1. Thirty-one trials, on math.html ---------- */
  if ($('run-plot')) (function () {
    // every trial here starts above 0.6%, so the scale can too, and each range gets more height
    const LOW = .006, place = risk => clamp(Math.log(risk / LOW) / Math.log(1 / LOW), 0, 1);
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
        labels.push([text, small ? 14 : left - 96, yy - 8]);
      }
      labels.push(['Starting risk', small ? 14 : left - 96, Math.round(y(1)) - (small ? 30 : 36), true]);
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
        wall.addColorStop(0, '#3a4674'); wall.addColorStop(.14, '#283359'); wall.addColorStop(1, '#19213f'); g.fillStyle = wall; g.fillRect(r.x, floor, r.w, ground - floor);
        const foot = g.createLinearGradient(0, floor, 0, ground); foot.addColorStop(0, 'rgba(7,11,24,0)'); foot.addColorStop(1, 'rgba(7,11,24,.5)'); g.fillStyle = foot; g.fillRect(r.x, floor, r.w, ground - floor);
        g.fillStyle = '#5a6a9e'; g.fillRect(r.x, floor, r.w, 2);
        if (!small && r.w > 22) { const k = hash(i, 3); g.fillStyle = '#35447a'; if (k > .45) g.fillRect(r.x + r.w * .2, floor - 7, r.w * .34, 7); if (k > .62) { g.fillStyle = '#6b7db8'; g.fillRect(r.x + r.w * .64, floor - 20 - 12 * k, 1.5, 20 + 12 * k); } }
        // its windows
        const n = Math.max(1, Math.floor((r.w - 3) / cell)), ww = cell - (small ? 1.6 : 3), pad = (r.w - n * cell + (cell - ww)) / 2, a = y(r.now[0]), b = y(r.now[1]);
        for (let yy = ground - step, f = 0; yy > floor + 3; yy -= step, f++) for (let c = 0; c < n; c++) { g.fillStyle = `rgba(10,16,38,${.34 + .34 * hash(i * 97 + c, f)})`; g.fillRect(r.x + pad + c * cell, yy, ww, step - 4); }
        if (a - b > .5 && age > 0) { // the range, exact to the pixel, with its windows lit
          g.save(); g.beginPath(); g.rect(r.x, b, r.w, a - b); g.clip();
          g.fillStyle = wrong ? '#c93a34' : `rgba(${mix(214, 255, flood) | 0},${mix(142, 190, flood) | 0},${mix(46, 80, flood) | 0},${mix(1, .10, flood)})`; g.fillRect(r.x, b, r.w, a - b);
          for (let yy = ground - step, f = 0; yy > floor - step; yy -= step, f++) { if (yy > a || yy + step < b) continue; for (let c = 0; c < n; c++) { const v = .72 + .28 * hash(i * 31 + c, f + 5); g.fillStyle = wrong ? `rgba(255,${128 * v | 0},${108 * v | 0},1)` : `rgba(255,${226 * v + 14 | 0},${158 * v | 0},${mix(1, .42, flood)})`; g.fillRect(r.x + pad + c * cell, yy, ww, step - 4); } }
          g.restore();
          if (!flood) { g.fillStyle = wrong ? RED : GOLD; g.fillRect(r.x, b - 1, r.w, 2); g.fillRect(r.x, a - 1, r.w, 2); }
          if (wrong && both) { const beam = g.createLinearGradient(0, floor - 120, 0, floor); beam.addColorStop(0, 'rgba(255,91,77,0)'); beam.addColorStop(1, 'rgba(255,91,77,.42)'); g.fillStyle = beam; g.fillRect(r.x, floor - 120, r.w, 120); g.strokeStyle = '#ff8d7c'; g.lineWidth = 2; g.strokeRect(r.x - 2, b - 2, r.w + 4, a - b + 4); }
        }
        if (line > 0) { const over = small ? .7 : 3, ty = y(place(r.truth)), half = (r.w / 2 + over) * line, m = r.x + r.w / 2; g.fillStyle = NIGHT; g.fillRect(m - half - 1, ty - 2.5, 2 * half + 2, 5); g.fillStyle = '#fff'; g.fillRect(m - half, ty - 1.25, 2 * half, 2.5); }
        r.roof = floor;
      }
      g.globalAlpha = 1;
      // light spills out of the lit floors
      { const q = glowing.getContext('2d'), f = 6; glowing.width = Math.ceil(w / f); glowing.height = Math.ceil(h / f); for (const r of rows) if (r.now[1] - r.now[0] > .002 && r.start !== Infinity) { q.globalAlpha = hover && r !== rows[picked] ? .35 : 1; q.fillStyle = r.red ? RED : '#ffb347'; q.fillRect(r.x / f, y(r.now[1]) / f, r.w / f, Math.max(1.4, (y(r.now[0]) - y(r.now[1])) / f)); }
        g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .5; g.filter = `blur(${small ? 8 : 15}px)`; g.drawImage(glowing, 0, 0, glowing.width * f, glowing.height * f); g.filter = 'none'; g.restore(); }
      shape = { ground, roof, water, h, w }; g.globalAlpha = 1;
      g.font = `600 ${small ? 15 : 18}px ${FONT}`; over = { labels, tags: [], font: g.font };
      // names: the one being read, and the misses
      const tag = (i, strong) => {
        const r = rows[i], text = said[r.t.id] && !strong ? said[r.t.id] : r.t.name, font = `${strong ? 750 : 700} ${small ? 15 : strong && hover ? 22 : r.red ? 20 : 17}px ${FONT}`, ty = r.roof - (small ? 10 : 34), x = r.x + r.w / 2, from = r.roof - 2, red = r.red;
        const by = ((r.truth - r.found[1][1]) * 100).toFixed(2), more = strong && hover && !small ? exact(r.found[both ? 1 : 0], r.truth).join(' worked out, ') + ' published' : !strong && w > 900 ? `Missed by ${by} points` : '', fine = `600 17px ${FONT}`;
        g.font = fine; const mw = more ? g.measureText(more).width : 0; g.font = font; const tw = Math.max(mw, g.measureText(text).width), m = clamp(x, tw / 2 + 10, w - tw / 2 - 10);
        over.tags.push(q => {
          q.font = font; q.textAlign = 'center'; q.strokeStyle = strong ? '#fff' : red ? RED : 'rgba(255,255,255,.4)'; q.lineWidth = 1.5; q.beginPath(); q.moveTo(x, from); q.lineTo(x, ty + 5); q.stroke();
          q.lineWidth = 6; q.lineJoin = 'round'; q.strokeStyle = NIGHT; const up = more ? 23 : 0; if (more) { q.fillStyle = 'rgba(7,11,24,.86)'; q.fillRect(m - tw / 2 - 10, ty - up - 22, tw + 20, up + 30); } q.strokeText(text, m, ty - up); q.fillStyle = strong ? '#fff' : red ? '#ff8a7f' : MUTED; q.fillText(text, m, ty - up);
          if (more) { q.font = fine; q.strokeText(more, m, ty); q.fillStyle = strong && !red ? '#ffd88c' : '#ffc0b6'; q.fillText(more, m, ty); }
        });
        return [m - tw / 2 - 8, m + tw / 2 + 8];
      };
      if (ran && settled) {
        const taken = [tag(picked, true)];
        if (both) rows.forEach((r, i) => { if (i !== picked && r.red) { const m = r.x + r.w / 2; if (taken.every(q => m + 50 < q[0] || m - 50 > q[1])) taken.push(tag(i)); } });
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
      for (const [text, x, yy, head] of over.labels) { g.fillStyle = head ? PAPER : MUTED; g.font = head ? over.font.replace('600', '800') : over.font; g.fillText(text, x, yy); }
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
      rows.forEach((r, i) => { r.from = r.now.slice(); r.start = still.matches ? now - 2000 : now + i * 14; }); read(); table(); redraw(); setTimeout(() => { done = -1; redraw(); }, 1200);
    });
    const pick = e => { const x = e.clientX - plot.getBoundingClientRect().left; let best = 0, d = 1e9; rows.forEach((r, i) => { const q = Math.max(0, r.x - x, x - r.x - r.w); if (q < d) { d = q; best = i; } }); if (best !== picked || !hover) { picked = best; hover = true; read(); redraw(); } };
    plot.addEventListener('pointermove', pick); plot.addEventListener('pointerdown', pick);
    plot.addEventListener('pointerleave', () => { hover = false; redraw(); });
    plot.addEventListener('keydown', e => {
      const to = { ArrowRight: picked + 1, ArrowUp: picked + 1, ArrowLeft: picked - 1, ArrowDown: picked - 1, Home: 0, End: total - 1 }[e.key];
      if (to == null) return; e.preventDefault(); picked = clamp(to, 0, total - 1); hover = true; read(); redraw();
    });
    plot.addEventListener('blur', () => { hover = false; redraw(); });
    function table() {
      $('run-rows').textContent = '';
      for (const r of rows) {
        const n = both ? 1 : 0, tr = el('tr'), name = el('th'), a = el('a', '', r.t.name); name.scope = 'row'; a.href = r.t.url; a.rel = 'noopener'; name.append(a);
        tr.append(name, el('td', '', whole(r.people)), el('td', '', print(r.t.ratio) + ' (' + print(r.t.low) + ' to ' + print(r.t.high) + ')'), ...exact(r.found[n], r.truth).map(x => el('td', '', x)), el('td', r.inside[n] ? '' : 'is-out', r.inside[n] ? 'Inside' : 'Outside'));
        $('run-rows').append(tr);
      }
      $('run-with').textContent = both ? 'both interval formulas' : 'one interval formula';
    }
    table(); read(); whenSeen(plot, run, .3);
  })();

  /* ---------- 2. The locked tests, as the rooms of one building ---------- */
  (function () {
    const more = B.pageData, DARK = '#3a1b10', MID = '#7d4520', PALE = '#fff0cd', CREAM = '#ffe2a4';
    const SHORT = ['Vitamin D and flu', 'Ondansetron for diarrhea', 'Cash and HIV treatment', 'Breathing pressure in chest surgery', 'Depression relapse', 'Bowel surgery leaks', 'Pneumonia care in hospitals', 'Breastfeeding calls', 'T-cell lymphoma', 'Antibiotics after miscarriage',
      'Kawasaki disease', 'Pens for joining a trial', 'Tuberculosis pills on video', 'Quit-smoking game', 'Naltrexone implant', 'Diabetes and weight loss', 'Older adults with bowel cancer', 'Multiple myeloma', 'Lung surgery in children', 'Mesothelioma radiation'];
    const PLATE = ['Blood thinner for ablation', 'Statin and arthritis', 'Heart rehab phone calls', 'Liver illness in pregnancy', 'Heart attack arm cuffs', 'Prize-linked savings', 'Birth control messages', 'Pneumonia breathing help', 'Bowel cancer drug', 'Progesterone and smoking',
      'Early palliative care', 'Lung cancer biosimilar', 'Lung cancer screening', 'Antibiotics after birth', 'Freezing cervical lesions', 'Muscle relaxant side effect', 'Levofloxacin in myeloma', 'Fracture screening', 'Shorter colon cancer chemo', 'App for transplant pills'];
    const sets = { second: [B.results.second, more.second], trials: [B.results.trials, more.first], extra: [B.results.extra, more.extra], left: [B.leftOut, B.leftOut] };

    /* What stands in each room. One unit is a hundredth of the window's width, and zero is its sill */
    const path = (g, d, fill) => { g.fillStyle = fill; g.fill(new Path2D(d)); };
    const line = (g, d, color, width) => { g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
    const dot = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    const box = (g, x, y, w, h, fill) => { g.fillStyle = fill; g.fillRect(x, y, w, h); };
    const stand = (g, x, top, fill = DARK) => { dot(g, x, top + 6, 6, fill); path(g, `M${x - 10} 0V${top + 24}q0-10 10-10t10 10V0z`, fill); };
    const sit = (g, x, seat, way, fill = DARK) => { dot(g, x, seat - 31, 6, fill); path(g, `M${x - 8} ${seat}v-15q0-8 8-8t8 8v15z`, fill); line(g, `M${x} ${seat - 3}h${way * 15}V-3`, fill, 7); };
    const lamp = (g, x, top) => { line(g, `M${x} 0V${top + 12}`, DARK, 1.6); path(g, `M${x - 11} ${top + 15}l5-14h12l5 14z`, PALE); };
    const plant = (g, x, h) => { path(g, `M${x - 7} 0l-2-13h18l-2 13z`, '#a4562a'); for (const a of [-16, -9, -2, 6, 13]) line(g, `M${x} -12q${a * .3} ${-h * .6} ${a} ${-h + Math.abs(a)}`, '#4c5522', 3.2); };
    const table = (g, x, w, h) => { box(g, x, -h, w, 3.5, DARK); box(g, x + 3, -h, 2.6, h, DARK); box(g, x + w - 5.6, -h, 2.6, h, DARK); };
    const bed = (g, x, w) => { box(g, x, -38, 3, 38, DARK); box(g, x + w - 3, -24, 3, 24, DARK); path(g, `M${x + 3}-10v-12h${w - 6}v12z`, MID); path(g, `M${x + 20}-22q6-9 ${w - 40}-7l17 7z`, '#f1cf96'); path(g, `M${x + 4}-22q1-8 14-7l3 7z`, PALE); };
    const drip = (g, x) => { line(g, `M${x} 0V-74M${x - 8} 0h16M${x - 7} -72h14`, DARK, 1.7); path(g, `M${x + 3}-70h9v14l-4.500 5-4.500-5z`, PALE); line(g, `M${x + 7.500}-51q0 22-12 26`, DARK, .9); };
    const books = (g, x, y, n) => { for (let i = 0; i < n; i++) box(g, x + i * 4, y - 9 - hash(i, 5) * 5, 3.300, 9 + hash(i, 5) * 5, [DARK, '#93502a', '#6a3517', '#c07a3d'][i * 7 % 4]); };
    const picture = (g, x, y, w, h) => { box(g, x, y, w, h, DARK); box(g, x + 2, y + 2, w - 4, h - 4, '#f8d694'); path(g, `M${x + 2} ${y + h - 2}l${w * .3}-${h * .5} ${w * .22} ${h * .3} ${w * .16}-${h * .2} ${w * .2} ${h * .4}z`, '#c98341'); };
    const ROOMS = [
      g => { picture(g, 20, -88, 26, 20); lamp(g, 78, -66); sit(g, 42, -20, 1); },
      g => { box(g, 12, -72, 42, 3, DARK); for (const [x, h] of [[15, 15], [25, 11], [34, 17], [45, 12]]) { box(g, x, -72 - h, 7, h, '#c8742e'); box(g, x - .5, -75 - h, 8, 3.500, PALE); } path(g, 'M54 0V-22q0-5 5-5V-42q0-8 8-8h12q8 0 8 8v15q5 0 5 5V0z', MID); sit(g, 72, -18, -1); },
      g => { table(g, 8, 36, 27); path(g, 'M17-27h18l-3-8h-12z', DARK); line(g, 'M15-38q11-8 22 0', DARK, 4.500); stand(g, 68, -66); line(g, 'M60-44L50-56', DARK, 4); picture(g, 12, -84, 20, 24); },
      g => { line(g, 'M10 0V-38M54 0V-38M10-33h44M10-8h44', DARK, 2.600); for (let x = 16; x < 54; x += 6) line(g, `M${x}-33V-8`, DARK, 1.200); line(g, 'M32-96V-74M22-70h20', DARK, 1.200); for (const x of [22, 32, 42]) dot(g, x, -65, 3, '#c8742e'); stand(g, 76, -66); path(g, 'M67-38q-12 3-9 14t12 8z', DARK); },
      g => { path(g, 'M18 0V-20q0-5 6-5V-46q0-9 10-9h12q10 0 10 9v21q6 0 6 5V0z', '#8a4b25'); sit(g, 40, -19, 1); line(g, 'M33-36L24-24', DARK, 5); box(g, 20, -31, 9, 9, '#5a6f9a'); line(g, 'M24-22q0 14 46-2', DARK, 1); box(g, 68, -34, 15, 13, DARK); box(g, 70, -32, 11, 7, PALE); table(g, 64, 26, 20); },
      g => { table(g, 10, 80, 26); path(g, 'M28-34q0-12 15-12h10q12 0 14 8l5 2v7l-5 1q-3 5-7 5v4h-6v-4H45v4h-6v-5q-11-2-11-10z', '#c8742e'); box(g, 44, -46, 9, 1.800, DARK); for (const y of [-56, -64]) { dot(g, 49, y, 3.500, PALE); } dot(g, 64, -37, 1.300, DARK); },
      g => { lamp(g, 24, -60); stand(g, 62, -64); },
      g => { bed(g, 6, 62); drip(g, 76); box(g, 80, -50, 14, 16, DARK); line(g, 'M82-42h3l2-5 2 9 2-4h2', '#ffcf70', 1.200); dot(g, 20, -31, 5, DARK); },
      g => { bed(g, 20, 60); lamp(g, 12, -58); },
      g => { plant(g, 24, 52); path(g, 'M44-26h50v5H44zM50-21h4V0h-4zM84-21h4V0h-4z', DARK); box(g, 60, -31, 15, 5, MID); line(g, 'M66-33l9-4', PALE, 2); stand(g, 80, -72); },
      g => { bed(g, 30, 64); dot(g, 45, -31, 5, DARK); sit(g, 16, -19, 1); picture(g, 54, -86, 28, 20); },
      g => { table(g, 8, 84, 28); path(g, 'M26-28h20v-4H38q9-4 7-16l-8-12-7 4 8 13q0 8-9 11z', DARK); line(g, 'M28-42h12', DARK, 2.500); for (const x of [56, 65, 74, 83]) { box(g, x, -40, 5, 12, '#f8d694'); box(g, x, -34, 5, 6, '#c8742e'); } box(g, 12, -74, 76, 3, DARK); books(g, 16, -74, 9); for (const x of [60, 70, 80]) path(g, `M${x}-74l-4-9h1v-6h6v6h1l-4 9z`, '#c8742e'); },
      g => { g.lineWidth = 11; g.strokeStyle = '#8a4b25'; g.beginPath(); g.arc(36, -36, 25, 0, 7); g.stroke(); g.lineWidth = 2; g.strokeStyle = PALE; g.beginPath(); g.arc(36, -36, 19, 0, 7); g.stroke(); box(g, 30, -25, 62, 5, DARK); box(g, 66, -20, 9, 20, DARK); path(g, 'M38-25q8-9 46-5v5z', MID); dot(g, 86, -31, 5, DARK); },
      g => { path(g, 'M12-24h34q-2 14-10 14H22q-8 0-10-14z', MID); path(g, 'M12-24q0-20 18-20v20z', '#c8742e'); line(g, 'M18-10L12 0M40-10L46 0', DARK, 2.500); stand(g, 70, -68); line(g, 'M62-42L48-32', DARK, 4); box(g, 62, -92, 20, 14, DARK); box(g, 64, -90, 16, 10, '#f8d694'); },
      g => {},
      g => { line(g, 'M50-110V-84', DARK, 2); path(g, 'M30-80q20-10 40 0l-5 6H35z', PALE); box(g, 14, -30, 72, 5, DARK); box(g, 46, -25, 8, 25, DARK); path(g, 'M24-30q10-10 50-5v5z', MID); dot(g, 24, -36, 5, DARK); stand(g, 80, -70, '#54301f'); },
      g => { for (const y of [-22, -46, -70, -94]) { box(g, 8, y, 50, 2.500, DARK); books(g, 11, y, 11); } box(g, 6, -106, 2.500, 106, DARK); box(g, 57, -106, 2.500, 106, DARK); lamp(g, 72, -64); sit(g, 84, -18, -1); },
      g => { box(g, 12, -92, 34, 46, DARK); box(g, 14, -90, 30, 42, '#fff6de'); line(g, 'M29-86v34M22-82h14M21-76h16M22-70h14M24-64h10M29-52l-6 2M29-52l6 2', '#8d5a33', 2); stand(g, 72, -68); line(g, 'M64-44L50-62', DARK, 4); },
      g => { drip(g, 20); path(g, 'M34 0V-20q0-5 5-5l-3-22q0-7 8-7h9q7 0 7 7l3 22q5 0 5 5V0z', '#8a4b25'); sit(g, 52, -18, 1); box(g, 72, -88, 20, 22, PALE); box(g, 72, -88, 20, 5, '#c0592f'); for (let i = 0; i < 9; i++) box(g, 75 + i % 3 * 5, -80 + (i / 3 | 0) * 4.500, 3, 2.500, i < 5 ? '#c0592f' : '#d9b27a'); },
      g => { stand(g, 34, -70); line(g, 'M42-46L52-54', DARK, 4); box(g, 50, -63, 7, 12, DARK); box(g, 51, -62, 5, 9, PALE); table(g, 54, 38, 26); for (let i = 0; i < 5; i++) box(g, 58 + i * 6, -32, 5, 6, i % 2 ? '#c8742e' : PALE); plant(g, 12, 34); }
    ];
    const WALLS = [['#ffdf9c', '#f0a548'], ['#ffd07a', '#dc8a34'], ['#ffe9be', '#eab06a'], ['#ffc890', '#d67b41'], ['#ffdb86', '#e2962f']];

    // A lit room: walls that meet in the distance, the light it has, and what stands in it
    function room(g, x, y, w, h, n, seed) {
      const [near, far] = WALLS[seed * 3 % 5], k = hash(seed, 3), bx = x + w * .13, bw = w * .74, by = y + h * .1, bh = h * .66;
      const lit = g.createRadialGradient(x + w * (.3 + .4 * k), y + h * .24, 2, x + w * .5, y + h * .45, w * .95); lit.addColorStop(0, '#fffae6'); lit.addColorStop(.3, near); lit.addColorStop(1, far);
      g.fillStyle = lit; g.fillRect(x, y, w, h);
      const side = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill(); };
      side([[x, y], [bx, by], [bx, by + bh], [x, y + h]], 'rgba(150,72,24,.30)'); side([[x + w, y], [bx + bw, by], [bx + bw, by + bh], [x + w, y + h]], 'rgba(150,72,24,.20)');
      side([[x, y], [x + w, y], [bx + bw, by], [bx, by]], 'rgba(255,246,220,.35)'); side([[x, y + h], [x + w, y + h], [bx + bw, by + bh], [bx, by + bh]], 'rgba(106,46,14,.55)');
      g.save(); g.translate(x, y + h * .965); g.scale(w / 100, w / 100); const tall = h / w; if (tall < 1.08) g.scale(1, tall / 1.08); ROOMS[n](g); g.restore();
      const low = g.createLinearGradient(0, y + h * .5, 0, y + h); low.addColorStop(0, 'rgba(60,20,8,0)'); low.addColorStop(1, 'rgba(60,20,8,.30)'); g.fillStyle = low; g.fillRect(x, y, w, h);
      if (seed % 4 === 1) { g.fillStyle = 'rgba(255,236,196,.92)'; const d = h * (.14 + .12 * k); g.fillRect(x, y, w, d); g.fillStyle = 'rgba(150,86,34,.35)'; for (let q = 3; q < d; q += 3.5) g.fillRect(x, y + q, w, 1); }
      if (seed % 4 === 2) for (const s of [0, 1]) { const c = w * (.15 + .05 * k), a = s ? x + w : x, m = s ? -1 : 1; g.fillStyle = ['#b4532f', '#a8642c', '#93452f'][seed % 3]; g.beginPath(); g.moveTo(a, y); g.lineTo(a + m * c * 1.5, y); g.quadraticCurveTo(a + m * c * .7, y + h * .6, a + m * c * .8, y + h); g.lineTo(a, y + h); g.fill(); g.strokeStyle = 'rgba(70,24,8,.35)'; g.lineWidth = 1.2; for (const q of [.35, .7]) { g.beginPath(); g.moveTo(a + m * c * 1.5 * q, y); g.lineTo(a + m * c * .8 * q, y + h); g.stroke(); } }
    }
    function glass(g, x, y, w, h, seed) {
      const sky = g.createLinearGradient(0, y, 0, y + h); sky.addColorStop(0, '#1d1a38'); sky.addColorStop(1, '#0c0d20'); g.fillStyle = sky; g.fillRect(x, y, w, h);
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = 'rgba(190,178,240,.10)'; const s = x + w * hash(seed, 9) * .4; g.beginPath(); g.moveTo(s + w * .3, y); g.lineTo(s + w * .55, y); g.lineTo(s + w * .15, y + h); g.lineTo(s - w * .1, y + h); g.fill(); g.restore();
    }
    let brick = null;
    function bricks(g) {
      if (!brick) {
        const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = 240; c.height = 80; q.fillStyle = '#4b3049'; q.fillRect(0, 0, 240, 80);
        for (let r = 0; r < 10; r++) for (let i = -1; i < 15; i++) { const v = hash(r * 31 + 5, (i + 15) % 15); q.fillStyle = `rgb(${70 + v * 26 | 0},${44 + v * 15 | 0},${66 + v * 14 | 0})`; q.fillRect(i * 16 + (r % 2) * 8, r * 8, 15, 7); }
        brick = c;
      }
      return g.createPattern(brick, 'repeat');
    }

    // The whole front, drawn once as it ends and once with every light off
    function front(g, s, wins, wall, lights, alone) {
      const { w, h } = s, { x0, x1, top, base } = wall, k = s.k;
      const fade = (y0, y1, ...c) => { const q = g.createLinearGradient(0, y0, 0, y1); c.forEach((v, i) => q.addColorStop(i / (c.length - 1), v)); return q; };
      if (!alone) { // dusk, and the buildings behind
        g.fillStyle = fade(0, base, 'rgba(7,11,24,1)', 'rgba(20,18,46,1)', 'rgba(58,40,84,1)', 'rgba(122,66,92,1)'); g.fillRect(0, 0, w, base);
        for (const layer of [0, 1]) for (let x = -20, i = 0; x < w; i++) { const bw = 46 + hash(i, 70 + layer) * 70, bh = (x + bw / 2 < (wall.words || 0) ? .15 : 1) * (base - top) * (layer ? .25 + hash(i, 72) * .5 : .62 + hash(i, 74) * .34), y = base - bh; g.fillStyle = layer ? '#1e1733' : '#34264c'; g.fillRect(x, y, bw, bh); for (let b = y + 10; b < base - 8; b += 13) for (let a = x + 7; a < x + bw - 8; a += 10) { const v = hash(a | 0, b | 0); g.fillStyle = v > .86 ? 'rgba(255,205,130,.5)' : 'rgba(170,140,190,.07)'; g.fillRect(a, b, 4, 6); } x += bw + hash(i, 76) * 8; }
      }
      // the wall
      g.fillStyle = bricks(g); g.fillRect(x0, top, x1 - x0, base - top);
      const across = g.createLinearGradient(x0, 0, x1, 0); across.addColorStop(0, 'rgba(255,150,130,.16)'); across.addColorStop(.06, 'rgba(20,10,34,.12)'); across.addColorStop(.7, 'rgba(14,8,28,.32)'); across.addColorStop(1, 'rgba(8,6,20,.62)'); g.fillStyle = across; g.fillRect(x0, top, x1 - x0, base - top);
      const rows = [...new Set(wins.map(q => q.y))].sort((a, b) => a - b), cols = wins.filter(q => q.y === rows[0]).sort((a, b) => a.x - b.x);
      // piers between every second pair of windows
      cols.forEach((q, i) => { if (i % 2 && i < cols.length - 1) { const m = (q.x + q.w + cols[i + 1].x) / 2, t = Math.min(12, (cols[i + 1].x - q.x - q.w) * .5); g.fillStyle = 'rgba(0,0,0,.34)'; g.fillRect(m + t / 2, top, t * .5, base - top); g.fillStyle = '#5d3f58'; g.fillRect(m - t / 2, top, t, base - top); g.fillStyle = 'rgba(255,178,150,.35)'; g.fillRect(m - t / 2, top, 1.5, base - top); } });
      // a stone band under each floor, which carries the names
      for (const q of wall.bands) { g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x0, q.y + q.h, x1 - x0, 7); g.fillStyle = fade(q.y, q.y + q.h, '#54405c', '#3a2b46'); g.fillRect(x0 - 3, q.y, x1 - x0 + 6, q.h); g.fillStyle = 'rgba(255,196,170,.55)'; g.fillRect(x0 - 3, q.y, x1 - x0 + 6, 1.5); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x0 - 3, q.y + q.h - 2, x1 - x0 + 6, 2); }
      // the cornice
      const ch = alone ? 14 : 22; g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x0, top + ch, x1 - x0, 8); g.fillStyle = fade(top - 4, top + ch, '#7b5a72', '#46324f'); g.fillRect(x0 - 8, top - 4, x1 - x0 + 16, ch); g.fillStyle = 'rgba(255,200,176,.75)'; g.fillRect(x0 - 8, top - 4, x1 - x0 + 16, 1.5);
      g.fillStyle = 'rgba(20,10,28,.5)'; for (let x = x0; x < x1 - 4; x += 14) g.fillRect(x, top + ch - 9, 7, 7);
      // the windows
      for (const [i, q] of wins.entries()) {
        const { x, y, w: a, h: b, kind, half, n } = q, bad = kind === 'out' || kind === 'shut', t = Math.max(4, a * .055);
        g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(x - t, y - t * 1.5 + 4, a + 2 * t + 4, b + t * 2.5);
        g.fillStyle = bad && lights ? '#8d2f31' : '#6a4d66'; g.fillRect(x - t, y - t * 1.6, a + 2 * t, b + t * 2.6); g.fillStyle = bad && lights ? '#ff8d7c' : 'rgba(255,202,178,.65)'; g.fillRect(x - t, y - t * 1.6, a + 2 * t, 1.5);
        g.fillStyle = '#150e20'; g.fillRect(x - 1, y - 1, a + 2, b + 2);
        g.save(); g.beginPath(); g.rect(x, y, a, b); g.clip();
        if (!lights || kind === 'out' || kind === 'dark') glass(g, x, y, a, b, i);
        else if (kind === 'shut') { for (let r = y, c = 0; r < y + b; r += b / 13, c++) { g.fillStyle = fade(r, r + b / 13, '#5c3a4a', '#2c1a2b'); g.fillRect(x, r, a, b / 13 - 1.2); } }
        else { room(g, x, y, a, b, n, i); if (half) { const left = half === 'right'; glass(g, left ? x : x + a / 2, y, a / 2, b, i); } }
        // the frame in front, and the shade the wall throws on it
        g.fillStyle = 'rgba(10,4,14,.5)'; g.fillRect(x, y, a, Math.max(3, b * .03)); g.fillRect(x, y, Math.max(2.5, a * .025), b);
        if (kind !== 'shut') { const f = Math.max(2, a * .026), bar = (bx, by, bw, bh) => { g.fillStyle = '#2c1a2c'; g.fillRect(bx, by, bw, bh); g.fillStyle = 'rgba(255,214,170,.28)'; g.fillRect(bx, by, bw > bh ? bw : 1, bw > bh ? 1 : bh); }, type = half ? 0 : i % 5;
          if (type === 0) { bar(x + a / 2 - f / 2, y, f, b); bar(x, y + b * .27, a, f); } else if (type === 1) { bar(x, y + b * .24, a, f); bar(x + a * .33, y, f, b * .24); bar(x + a * .66, y, f, b * .24); } else if (type === 2) { bar(x + a * .3, y, f, b); bar(x + a * .7, y, f, b); } else if (type === 3) { bar(x, y + b * .5, a, f); bar(x + a / 2, y, f, b * .5); } else { bar(x + a * .5, y + b * .24, f, b); bar(x, y + b * .24, a, f); } }
        g.restore();
        if (bad && lights) { g.strokeStyle = RED; g.lineWidth = Math.max(2.5, a * .03); g.strokeRect(x - 1, y - 1, a + 2, b + 2); }
        g.fillStyle = bad && lights ? '#a8393a' : '#846077'; g.fillRect(x - t * 1.5, y + b + 1, a + t * 3, t * .9); g.fillStyle = lights && kind === 'in' ? 'rgba(255,214,140,.9)' : 'rgba(255,202,178,.5)'; g.fillRect(x - t * 1.5, y + b + 1, a + t * 3, 1.5);
      }
      // light that gets out of the rooms
      if (lights) {
        const f = 8, c = document.createElement('canvas'), q = c.getContext('2d'); c.width = Math.ceil(w / f); c.height = Math.ceil(h / f);
        for (const v of wins) { if (v.kind === 'dark') continue; q.fillStyle = v.kind === 'in' ? '#ff9a3c' : '#ff4438'; q.globalAlpha = v.kind === 'in' ? 1 : .45; const half = v.half ? .5 : 1; q.fillRect((v.x + (v.half === 'right' ? v.w / 2 : 0)) / f, v.y / f, v.w * half / f, v.h / f); }
        g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .14; g.filter = `blur(${15 * k}px)`; g.drawImage(c, 0, 0, c.width * f, c.height * f); g.restore();
      }
      // the street: a curb, and the front again in the wet road
      const deep = Math.min(h - base, 96); g.fillStyle = alone ? 'rgba(0,0,0,0)' : '#0d0b1c'; if (!alone) g.fillRect(0, base, w, deep);
      const tall = Math.min(base - top, deep * 2.2), pic = copyOf(g.canvas); g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
      for (let d = 0; d < deep - 6; d += 2) { const from = base - (d + 2) / deep * tall, sway = Math.sin(d * .7) * d * .05; g.globalAlpha = .5 * (1 - d / deep) ** 1.3; g.drawImage(pic, 0, from * k, w * k, tall / deep * 2 * k, sway * k, (base + 6 + d) * k, w * k, 2 * k + 1); }
      g.restore(); g.fillStyle = '#5b4560'; g.fillRect(alone ? x0 - 14 : 0, base, alone ? x1 - x0 + 28 : w, 5); g.fillStyle = 'rgba(255,200,170,.4)'; g.fillRect(alone ? x0 - 14 : 0, base, alone ? x1 - x0 + 28 : w, 1);
      if (!alone) { const end = g.createLinearGradient(0, base + deep - 30, 0, base + deep); end.addColorStop(0, 'rgba(7,11,24,0)'); end.addColorStop(1, NIGHT); g.fillStyle = end; g.fillRect(0, base + deep - 30, w, 30); g.fillStyle = NIGHT; g.fillRect(0, base + deep - 1, w, h); }
      // what holds the letters up
      if (wall.sign) { const a = wall.sign.x, b = a + wall.sign.w, y = wall.sign.y, foot = top - 4; g.strokeStyle = '#8a6a84'; g.lineWidth = 2; g.beginPath(); g.moveTo(a, y); g.lineTo(b, y); const gap = (foot - y) * 1.5; for (let x = a; x < b - 2; x += gap) { const e = Math.min(b, x + gap); g.moveTo(x, y); g.lineTo(x, foot); g.moveTo(x, foot); g.lineTo(e, y); g.moveTo(x, y); g.lineTo(e, foot); } g.moveTo(b, y); g.lineTo(b, foot); g.globalAlpha = .7; g.stroke(); g.globalAlpha = 1; }
    }

    function door(g, q) {
      const m = q.x + q.w / 2, w = Math.min(54, q.w * .5), h = q.h * .82, y = q.y + q.h + 24 - h; g.fillStyle = '#6a4d66'; g.fillRect(m - w / 2 - 7, y - 7, w + 14, h + 7); g.fillStyle = '#2b1724'; g.fillRect(m - w / 2, y, w, h); g.fillStyle = '#ffd48a'; g.fillRect(m - w / 2 + 6, y + 7, w - 12, h * .2); g.fillStyle = '#4a2a35'; for (const s of [0, 1]) g.fillRect(m - w / 2 + 5 + s * w / 2, y + h * .32, w / 2 - 9, h * .6); dot(g, m + 4, y + h * .62, 2, '#ffd48a');
      g.fillStyle = '#8d3b3c'; g.beginPath(); g.moveTo(m - w * .62, y - 20); g.lineTo(m + w * .62, y - 20); g.lineTo(m + w * .85, y); g.lineTo(m - w * .85, y); g.fill(); for (const s of [-1, 1]) { const x = m + s * (w / 2 + 18), l = g.createRadialGradient(x, y + 16, 0, x, y + 16, 26); l.addColorStop(0, 'rgba(255,226,160,.9)'); l.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = l; g.fillRect(x - 26, y - 10, 52, 52); dot(g, x, y + 16, 4, '#fff3d4'); }
    }
    function building(host, offset) {
      const canvas = host.querySelector('canvas'), holes = () => [...host.querySelectorAll('.pane')], alone = !host.classList.contains('facade-big') && !host.classList.contains('facade-left'); let off = null, on = null, began = 0, wins = [];
      const order = holes().map((_, i) => i).sort((a, b) => hash(a, 77 + offset) - hash(b, 77 + offset)), late = holes().length * 62 + 460;
      let make = null;
      const measure = s => {
          const o = canvas.getBoundingClientRect(), at = e => { const r = e.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; }, wallBox = at(host.querySelector('.wall'));
          wins = holes().map((b, i) => ({ ...at(b.querySelector('.hole')), kind: b.dataset.kind, half: b.dataset.half, n: (i * (alone ? 7 : 1) + offset) % 20 }));
          for (const q of wins) if (q.n === 14 && q.kind === 'in') q.n = 16; // the one empty room
          const plates = holes().map(b => b.querySelector('.pane-plate')).filter(p => p && p.offsetHeight > 4).map(at), bands = [...new Map(plates.map(p => [Math.round(p.y), p])).values()].map(p => ({ y: p.y, h: Math.max(...plates.filter(q => Math.round(q.y) === Math.round(p.y)).map(q => q.h)) }));
          const way = host.querySelector('.door'), sign = host.querySelector('.sign'), sb = sign && at(sign.querySelector('.sign-text')), rest = host.querySelector('.tally'); if (rest) { const last = at(rest.lastElementChild); sb.h = last.y + last.h + 12 - sb.y; }
          const wall = { x0: wallBox.x, x1: wallBox.x + wallBox.w, top: wallBox.y, base: wallBox.y + wallBox.h, bands, words: host.dataset.set === 'left' && wallBox.x > 200 ? wallBox.x - 6 : 0, sign: sb && { x: sb.x + 8, w: sb.w - 16, y: sb.y + sb.h } };
          make = lights => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = canvas.width; c.height = canvas.height; g.setTransform(s.k, 0, 0, s.k, 0, 0); front(g, s, wins, wall, lights, alone); if (way && way.offsetHeight) door(g, at(way)); return c; };
          off = make(false);
      };
      const view = stage(canvas, (s, now) => {
        s.build(2);
        const g = s.g, k = s.k, t = !began ? 0 : still.matches ? 1e6 : now - began; g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
        if (t > late + 500) g.drawImage(on, 0, 0);
        else { g.drawImage(off, 0, 0); order.forEach((i, n) => { const a = clamp((t - n * 62) / 160, 0, 1), q = wins[i], e = Math.max(5, q.w * .07); if (!a) return; g.globalAlpha = a; const x = (q.x - e) * k, y = (q.y - e * 1.5) * k, w = (q.w + 2 * e) * k, h = (q.h + 2.6 * e) * k; g.drawImage(on, x, y, w, h, x, y, w, h); }); if (t > late) { g.globalAlpha = (t - late) / 500; g.drawImage(on, 0, 0); } }
        g.restore(); return began && t <= late + 500;
      }, [measure, () => { on = make(true); }]);
      new ResizeObserver(() => { s_fresh(); }).observe(host.querySelector('.wall')); function s_fresh() { view.again(); }
      document.fonts.ready.then(s_fresh);
      whenSeen(host.querySelector('.wall'), () => { began = performance.now(); view.ask(); }, .3);
    }

    let open = null;
    function close(back) { if (!open) return; open.button.setAttribute('aria-expanded', 'false'); open.box.remove(); const b = open.button; open = null; if (back) b.focus(); }
    function show(button, r, info, name, house) {
      const same = open && open.button === button; close(); if (same) return;
      const kind = !r.ranges ? 'is-shut' : r.truth == null ? 'is-dark' : r.inside ? 'is-in' : 'is-out', box = el('div', 'opened ' + kind), inner = el('div', 'opened-room'), share = r.ranges || [];
      box.id = 'opened'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', name);
      inner.append(el('h4', '', name), el('p', '', info.outcome[0].toUpperCase() + info.outcome.slice(1) + '.'));
      if (share.length) {
        const scale = el('div', 'scale'), ends = el('div', 'ends'); scale.setAttribute('aria-hidden', 'true'); ends.setAttribute('aria-hidden', 'true');
        for (const q of share) { const i = el('i', share.length > 1 && !(r.truth >= q[0] && r.truth <= q[1]) && r.inside ? 'is-other' : ''); i.style.setProperty('--a', place(q[0])); i.style.setProperty('--b', place(q[1])); scale.append(i); }
        if (r.truth != null) { const b = el('b'); b.style.setProperty('--a', place(r.truth)); scale.append(b); }
        for (const [v, text] of [[.01, '1 in 100'], [.1, '1 in 10'], [1, 'everyone']]) { const s = el('span', '', text); s.style.setProperty('--a', place(v)); ends.append(s); }
        inner.append(scale, ends);
      } else inner.append(el('p', '', info.problem ? 'Turned down. Too few people had the outcome, and the interval was made with a method Baseline can’t work back from.' : 'Turned down. Version 1 couldn’t read odds ratios.'));
      const dl = el('dl'); if (share.length) dl.append(el('dt', '', share.length > 1 ? 'Two ranges' : 'Worked out'), el('dd', '', share.map(q => r.inside || r.truth == null ? range(q) : exact(q, r.truth)[0]).join('\nor ')));
      if (r.truth == null) { dl.append(el('dt', '', 'In the paper'), el('dd', '', 'Couldn’t be checked')); dl.append(el('dt', '', 'Printed'), el('dd', '', info.kind + ' ' + info.printed.replace(/\(.*\)/, m => m.replace(/ /g, '\u00a0')))); inner.append(el('p', '', r.why)); } else dl.append(el('dt', '', r.place ? 'In the paper' : 'Published'), el('dd', '', (r.counted ? r.counted + ', ' : '') + (share.length && !r.inside ? share.map(q => exact(q, r.truth)[1]).sort((a, b) => b.length - a.length)[0] : percent(r.truth)) + (share.length ? r.inside ? ', inside' : ', outside' : '')), el('dt', '', 'Printed'), el('dd', '', info.kind + ' ' + info.printed.replace(/\(.*\)/, m => m.replace(/ /g, '\u00a0')))); inner.append(dl);
      const a = el('a', '', 'Open the study'); a.href = info.url; a.rel = 'noopener'; inner.append(a);
      const x = el('button', 'shut'); x.type = 'button'; x.setAttribute('aria-label', 'Close the window'); x.innerHTML = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'; x.addEventListener('click', () => close(true)); inner.append(x);
      box.append(inner, el('div', 'leaf leaf-l'), el('div', 'leaf leaf-r')); button.parentNode.append(box); button.setAttribute('aria-expanded', 'true'); open = { button, box };
      // over the window it came from, but never off the screen
      const hole = button.querySelector('.hole').getBoundingClientRect(), frame = box.offsetParent.getBoundingClientRect(), bw = box.offsetWidth, bh = box.offsetHeight, edge = innerWidth > 700 ? 84 : 16, wide = document.documentElement.clientWidth;
      const leftAt = clamp(hole.left + hole.width / 2 - bw / 2, edge, wide - edge - bw), area = button.closest('.facade').getBoundingClientRect(), top = button.closest('.wall').getBoundingClientRect(), roof = top.height > bh - 40 ? top.top - 8 : area.top + 8, topAt = clamp(hole.top + hole.height / 2 - bh / 2, roof, Math.max(roof, area.bottom - bh - 8));
      box.style.left = leftAt - frame.left + 'px'; box.style.top = topAt - frame.top + 'px';
      if (topAt + bh > innerHeight - 12 || topAt < 70) box.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
    }
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && open) close(true); });
    document.addEventListener('pointerdown', e => { if (open && !open.box.contains(e.target) && !open.button.contains(e.target)) close(); });
    let across = innerWidth; addEventListener('resize', () => { if (innerWidth !== across) { across = innerWidth; close(); } });

    [...document.querySelectorAll('.low .facade')].forEach((host, f) => {
      const [list, infos] = sets[host.dataset.set], wall = host.querySelector('.wall'), sign = host.querySelector('.sign-text');
      if (sign) sign.textContent = list.filter(r => r.inside).length + ' of ' + list.length;
      list.forEach((raw, i) => {
        const r = { ...raw, ranges: raw.ranges || (raw.range ? [raw.range] : null) }, two = r.ranges && r.ranges.length > 1, name = host.dataset.set === 'extra' ? SHORT[i] : r.name;
        const li = el('li'), b = el('button', 'pane ' + (!r.ranges ? 'is-shut' : r.truth == null ? 'is-dark' : r.inside ? 'is-in' : 'is-out')), says = !r.ranges ? 'Turned down' : r.truth == null ? 'Couldn’t be checked' : !r.inside ? 'Outside' : two ? 'One of two' : 'Inside';
        b.dataset.kind = !r.ranges ? 'shut' : r.truth == null ? 'dark' : r.inside ? 'in' : 'out'; if (two && r.inside) b.dataset.half = r.truth >= r.ranges[0][0] && r.truth <= r.ranges[0][1] ? 'left' : 'right';
        b.type = 'button'; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-label', name + '. ' + says + '.'); b.append(el('span', 'hole'));
        if (host.dataset.set === 'left') { const plate = el('span', 'pane-plate'); plate.append(el('span', 'pane-name', r.name), el('span', 'pane-says', says)); b.append(plate); }
        if (host.dataset.set === 'second') { const plate = el('span', 'pane-plate'); plate.append(el('span', 'pane-name', PLATE[i]), el('span', 'pane-says', says)); b.append(plate); }
        b.addEventListener('click', () => show(b, r, infos[i], name)); li.append(b); wall.append(li);
      });
      if (host.dataset.set === 'second') { const d = el('li', 'door'); d.setAttribute('aria-hidden', 'true'); wall.append(d); }
      building(host, f * 3);
    });
  })();

  /* ---------- 3. Why it matters ---------- */
  if ($('stories')) (function () {
    const TEENS = 1017, LIT = Math.round(TEENS * .57); let shape = null, off = null, on = null, began = 0;
    // The numerals take the place the page leaves for them. Their windows are as large as 1,017 of them can be
    function plan(s) {
      const o = s.g.canvas.getBoundingClientRect(), n = $('teens-place').getBoundingClientRect(), left = n.left - o.left, ground = n.bottom - o.top, w = n.width, h = n.height;
      const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = Math.round(s.w); c.height = Math.round(s.h);
      const font = z => { g.font = `900 ${z}px ${FONT}`; g.letterSpacing = -z * .02 + 'px'; return g.measureText('57%'); };
      let z = 200, m = font(z); z *= Math.min(w / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight), h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent)); m = font(z);
      const x = left + m.actualBoundingBoxLeft, y = ground - m.actualBoundingBoxDescent, wide = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, high = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent; g.fillText('57%', x, y);
      const px = g.getImageData(0, 0, c.width, c.height).data, ok = (a, b) => px[((b | 0) * c.width + (a | 0)) * 4 + 3] > 127;
      const all = q => { const out = [], ch = q * 1.3; for (let n = 1; n * ch < high + ch; n++) for (let a = left; a < left + wide; a += q) if (ok(a + q / 2, ground - (n - .5) * ch)) out.push([a, ground - n * ch]); return out; };
      let lo = 2, hi = 40; for (let i = 0; i < 26; i++) { const q = (lo + hi) / 2; if (all(q).length >= TEENS) lo = q; else hi = q; }
      const list = all(lo), cut = new Set(list.map((_, i) => i).sort((p, q) => hash(p, 4) - hash(q, 4)).slice(0, list.length - TEENS)), kept = list.filter((_, i) => !cut.has(i));
      kept.map((_, i) => i).sort((p, q) => hash(p, 1) - hash(q, 1)).forEach((i, n) => { kept[i][2] = n; });
      return { q: lo, kept, x, y, z, ground, left, wide, high };
    }
    // a tower of the skyline. The near ones keep to the numerals' grid of windows
    function tower(g, ground, a, top, b, tint, near, q, left) {
        const ch = q * 1.3;
        const wall = g.createLinearGradient(a, 0, a + b, 0); wall.addColorStop(0, tint[0]); wall.addColorStop(.12, tint[1]); wall.addColorStop(1, tint[2]); const v = hash(a | 0, 12), mid = a + b / 2; g.fillStyle = wall;
        if (v < .3) { g.beginPath(); g.moveTo(a + b * .1, top); g.lineTo(mid, top - b * .5); g.lineTo(a + b * .9, top); g.fill(); g.fillRect(mid - .8, top - b * .5 - 26, 1.6, 30); } else if (v < .55) { g.fillRect(a + b * .2, top - 12, b * .6, 13); g.fillRect(a + b * .34, top - 24, b * .32, 13); g.fillRect(mid - .8, top - 54, 1.6, 32); } else if (v < .7) { g.beginPath(); g.moveTo(a, top + 1); g.lineTo(a + b, top - b * .3); g.lineTo(a + b, top + 1); g.fill(); } else g.fillRect(a + b * .6, top - 8, b * .2, 9);
        g.fillRect(a, top, b, ground - top); g.fillStyle = `rgba(255,170,140,${near ? .34 : .2})`; g.fillRect(a, top, b, 1.2);
        const cw = near ? q : 7, chh = near ? ch : 9, from = near ? left + Math.ceil((a + 3 - left) / q) * q : a + 4; for (let yy = ground - chh, f = 0; yy > top + 4; yy -= chh, f++) for (let xx = from, i = 0; xx < a + b - cw - 2; xx += cw, i++) { const u = hash(f * 13 + (a | 0), i); g.fillStyle = u > .972 ? 'rgba(255,214,150,.75)' : `rgba(226,178,190,${near ? .07 + u * .08 : .05 + u * .05})`; g.fillRect(xx + cw * .16, yy + chh * .18, cw * .68, chh * .62); }
    }
    function quay(c, g, s, ground) {
      const { w, h, k } = s;
      const deep = h - ground, pic = copyOf(c); g.fillStyle = '#0b0d1d'; g.fillRect(0, ground, w, deep); g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
      for (let d = 0; d < deep; d += 2) { const sway = Math.sin(d * .9) * (1 + d * .05) + Math.sin(d * .23) * d * .05, from = ground - 4 - (d + 2) * 1.5; if (from < 0) break; g.globalAlpha = .95 * (1 - d / deep) ** .7 * (.72 + .28 * Math.sin(d * 1.7)); g.drawImage(pic, 0, from * k, w * k, 3 * k, sway * k, (ground + 8 + d) * k, w * k, 2 * k + 1); } g.restore();
      const dim = g.createLinearGradient(0, ground, 0, h); dim.addColorStop(0, 'rgba(7,11,24,.08)'); dim.addColorStop(.22, 'rgba(7,11,24,.34)'); dim.addColorStop(.42, 'rgba(7,11,24,.86)'); dim.addColorStop(1, NIGHT); g.fillStyle = dim; g.fillRect(0, ground, w, deep);
      g.fillStyle = '#3b3247'; g.fillRect(0, ground - 3, w, 10); g.fillStyle = 'rgba(255,196,172,.4)'; g.fillRect(0, ground - 3, w, 1);
      for (let a = 20, i = 0; a < w; a += 46 + hash(i, 96) * 40, i++) { const glow = g.createRadialGradient(a, ground - 7, 0, a, ground - 7, 11); glow.addColorStop(0, 'rgba(255,250,235,1)'); glow.addColorStop(.2, 'rgba(255,236,205,.8)'); glow.addColorStop(1, 'rgba(255,220,180,0)'); g.fillStyle = glow; g.fillRect(a - 11, ground - 18, 22, 22); }
    }
    function draw(s, lights) {
      const c = document.createElement('canvas'), g = c.getContext('2d'), { w, h, k } = s, { q, kept, x, y, z, ground, left, high } = shape, ch = q * 1.3; c.width = s.g.canvas.width; c.height = s.g.canvas.height; g.setTransform(k, 0, 0, k, 0, 0);
      const sky = g.createLinearGradient(0, 0, 0, ground); for (const [p, v] of [[0, '#070b18'], [.22, '#15152f'], [.5, '#33295a'], [.74, '#5c3f74'], [.9, '#a35a72'], [1, '#d77f6f']]) sky.addColorStop(p, v); g.fillStyle = sky; g.fillRect(0, 0, w, ground);
      for (const [layer, tints] of [[0, ['#6b4a72', '#523a66', '#43305a']], [1, ['#8a5263', '#3c2840', '#261b33']]]) for (let a = -30, i = 0; a < w; i++) { const b = (layer ? q * (6 + Math.round(hash(i, 90) * 6)) + 6 : 44 + hash(i, 91) * 52), over = clamp((a - left) / (shape.wide * 1.08), 0, 1) < 1 && a > left - 90, t = layer ? high * (over ? .62 + hash(i, 92) * .5 : .3 + hash(i, 93) * .4) : high * (.75 + hash(i, 94) * .6); tower(g, ground, a, ground - t, b, tints, layer, q, left); a += b + (layer ? 2 : hash(i, 95) * 14); }
      const mist = g.createLinearGradient(0, ground - high * .5, 0, ground); mist.addColorStop(0, 'rgba(190,100,120,0)'); mist.addColorStop(1, 'rgba(190,100,120,.2)'); g.fillStyle = mist; g.fillRect(0, ground - high * .5, w, high * .5);
      // the numerals: 57% of their windows have the light on
      const set = () => { g.font = `900 ${z}px ${FONT}`; g.letterSpacing = -z * .02 + 'px'; };
      const face = document.createElement('canvas'), e = face.getContext('2d'); face.width = c.width; face.height = c.height; e.setTransform(k, 0, 0, k, 0, 0);
      e.fillStyle = lights ? '#6a4b4f' : '#4a3550'; e.fillRect(left - q, ground - high - ch, shape.wide + 2 * q, high + 2 * ch);
      for (const [a, b, i] of kept) {
        const v = hash(i, 8), lit = lights && i < LIT, wx = a + q * .1, wy = b + ch * .1, ww = q * .8, wh = ch * .76;
        if (lit) { const p = .88 + .12 * v, t = e.createLinearGradient(0, wy, 0, wy + wh); t.addColorStop(0, `rgb(255,${246 * p | 0},${216 * p | 0})`); t.addColorStop(1, `rgb(255,${224 * p | 0},${164 * p | 0})`); e.fillStyle = t; } else e.fillStyle = lights ? `rgba(${40 + 20 * v | 0},${28 + 12 * v | 0},${52 + 14 * v | 0},.9)` : '#33263f';
        e.fillRect(wx, wy, ww, wh); if (q > 6) { e.fillStyle = lit ? 'rgba(150,96,56,.5)' : 'rgba(255,200,180,.08)'; e.fillRect(wx + ww / 2 - .5, wy, 1, wh); }
      }
      e.globalCompositeOperation = 'destination-in'; e.font = `900 ${z}px ${FONT}`; e.letterSpacing = -z * .02 + 'px'; e.fillStyle = '#000'; e.fillText('57%', x, y);
      if (lights) { g.save(); g.globalCompositeOperation = 'lighter'; set(); g.fillStyle = 'rgba(255,186,110,.5)'; g.filter = `blur(${z * .05 * k}px)`; g.fillText('57%', x, y); g.restore(); }
      g.drawImage(face, 0, 0, w, h);
      if (lights) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .5; g.filter = `blur(${5 * k}px)`; g.drawImage(face, 0, 0, w, h); g.restore(); }
      quay(c, g, s, ground);
      return c;
    }
    const canvas = $('teens'), view = stage(canvas, (s, now) => {
      s.build(3);
      const t = !began ? 0 : still.matches ? 9 : (now - began) / 1000, g = s.g, k = s.k; g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
      if (t > 2.3) g.drawImage(on, 0, 0);
      else { g.drawImage(off, 0, 0); const many = LIT * ease(clamp(t / 1.8, 0, 1)), { q, kept } = shape, a = q * k, b = q * 1.3 * k; for (const [x, y, n] of kept) if (n < many) g.drawImage(on, x * k, y * k, a, b, x * k, y * k, a, b); if (t > 1.8) { g.globalAlpha = (t - 1.8) * 2; g.drawImage(on, 0, 0); } }
      g.restore(); return began && t < 2.3;
    }, [s => { shape = plan(s); }, s => { off = draw(s, false); }, s => { on = draw(s, true); }]);
    whenSeen(canvas, () => { began = performance.now(); view.ask(); }, .4);
    document.fonts.ready.then(() => view.again());

    // 100 summaries of trials, one window each: 51 give the starting risk, 28 don't but Baseline can be used, and 21 stay dark
    const GIVEN = '#ffdfa4', BACK = '#ffbe4a'; let dark = null, lamps = null, studied = 0;
    function street(s) {
      const { w, h } = s, small = w < 1000, side = small ? Math.max(16, w * .05) : Math.max(64, (w - 1600) / 2), wide = w - 2 * side, cols = small ? [5, 4, 3] : [17, 4, 3], gap = small ? .7 : 1.3, ground = h - (small ? 74 : 112), ratio = small ? 1.14 : 1.16;
      const u = Math.min(wide / (cols[0] + cols[1] + cols[2] + 2 * gap), h * (small ? .5 : .55) / ((small ? 12.5 : 7) * ratio)), ch = u * ratio, spare = wide - u * (cols[0] + cols[1] + cols[2]); let x = side;
      return { small, ground, u, ch, blocks: [51, 28, 21].map((n, i) => { const b = { n, i, x, w: cols[i] * u, cols: cols[i], floors: Math.floor(n / cols[i]), win: [] }; for (let j = 0; j < n; j++) { const f = Math.floor(j / b.cols), last = f === b.floors, c = last ? (b.cols - n % b.cols) / 2 + j % b.cols : j % b.cols; b.win.push([x + c * u, ground - (f + 1) * ch - u * .12, hash(i * 100 + j, 31)]); } b.win.slice().sort((p, q) => p[2] - q[2]).forEach((p, j) => { p[3] = j; }); b.top = ground - Math.ceil(n / b.cols) * ch - u * .3; b.wall = ground - b.floors * ch - u * .3; x += b.w + (i ? 0 : spare * .5) + (i ? spare * .5 : 0); return b; }) };
    }
    function night(s, lights) {
      const c = document.createElement('canvas'), g = c.getContext('2d'), { w, h, k } = s, { small, ground, u, ch, blocks } = street(s); c.width = s.g.canvas.width; c.height = s.g.canvas.height; g.setTransform(k, 0, 0, k, 0, 0);
      const sky = g.createLinearGradient(0, 0, 0, ground); for (const [p, v] of [[0, '#070b18'], [.3, '#0e1330'], [.66, '#242250'], [1, '#54406f']]) sky.addColorStop(p, v); g.fillStyle = sky; g.fillRect(0, 0, w, ground);
      for (let i = 0; i < w / 7; i++) { g.fillStyle = `rgba(255,244,226,${.1 + .5 * hash(i, 41) ** 4})`; const r = .7 + 1.1 * hash(i, 42) ** 5; g.fillRect(hash(i, 43) * w, hash(i, 44) ** 1.4 * ground * .7, r, r); }
      const tall = 7 * ch; for (let a = -20, i = 0; a < w; i++) { const b = (small ? 26 : 46) + hash(i, 51) * (small ? 26 : 56); tower(g, ground, a, ground - tall * (.22 + hash(i, 52) * .46), b, ['#35305c', '#292751', '#201f43'], false, u, 0); a += b + hash(i, 53) * 12; }
      const haze = g.createLinearGradient(0, ground - tall * .5, 0, ground); haze.addColorStop(0, 'rgba(112,84,140,0)'); haze.addColorStop(1, 'rgba(140,96,140,.28)'); g.fillStyle = haze; g.fillRect(0, ground - tall * .5, w, tall * .5);
      const shine = [];
      for (const b of blocks) {
        const walls = [['#6d4a58', '#4c3446', '#35263a'], ['#7a5142', '#563a3c', '#3c2933'], ['#3d3a5e', '#2c2a49', '#211f38']][b.i], x = b.x - u * .22, bw = b.w + u * .44, f = g.createLinearGradient(x, 0, x + bw, 0); f.addColorStop(0, walls[0]); f.addColorStop(Math.min(.5, u / bw), walls[1]); f.addColorStop(1, walls[2]);
        g.fillStyle = 'rgba(5,7,18,.4)'; g.fillRect(x + bw, b.wall + 8, u * .22, ground - b.wall - 8); g.fillStyle = f; g.fillRect(x, b.wall, bw, ground - b.wall);
        if (b.top < b.wall) { const m = b.x + b.w / 2; g.fillRect(m - u * .7, b.top, u * 1.4, b.wall - b.top); g.fillStyle = walls[0]; g.fillRect(m - u * .78, b.top - 4, u * 1.56, 5); }
        // brick courses, a cornice with its teeth, and the ledge under each floor
        g.fillStyle = 'rgba(0,0,0,.1)'; for (let y = b.wall + 4; y < ground; y += small ? 4 : 6) g.fillRect(x, y, bw, 1);
        g.fillStyle = walls[0]; g.fillRect(x - u * .1, b.wall - u * .16, bw + u * .2, u * .17); g.fillStyle = 'rgba(255,214,190,.35)'; g.fillRect(x - u * .1, b.wall - u * .16, bw + u * .2, 1.2); g.fillStyle = 'rgba(0,0,0,.3)'; for (let a = x; a < x + bw - 3; a += u * .2) g.fillRect(a, b.wall + 1, u * .1, u * .07);
        for (const [wx, wy, v, n] of b.win) {
          const X = wx + u * .15, Y = wy + ch * .12, W = u * .7, H = ch * .66, on = lights && b.i < 2 || b.i === 0, hue = b.i ? BACK : GIVEN; g.fillStyle = 'rgba(8,8,20,.6)'; g.fillRect(X - 2, Y - 2, W + 4, H + 4);
          if (on) {
            const t = g.createRadialGradient(X + W * (.3 + .4 * v), Y + H * .22, 0, X + W / 2, Y + H * .4, H); t.addColorStop(0, b.i ? '#fff0bd' : '#fffaf0'); t.addColorStop(.4, hue); t.addColorStop(1, b.i ? '#d97f1e' : '#d9a773'); g.fillStyle = t; g.fillRect(X, Y, W, H); shine.push([X, Y, W, H, hue]);
            const z = hash(n + b.i * 60, 61), ink = b.i ? 'rgba(120,58,16,.75)' : 'rgba(110,70,60,.6)'; g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip(); g.fillStyle = ink;
            if (z < .26) { g.globalAlpha = .7; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + W * .34, Y); g.quadraticCurveTo(X + W * .26, Y + H * .6, X + W * .12, Y + H); g.lineTo(X, Y + H); g.moveTo(X + W, Y); g.lineTo(X + W * .66, Y); g.quadraticCurveTo(X + W * .74, Y + H * .6, X + W * .88, Y + H); g.lineTo(X + W, Y + H); g.fill(); }
            else if (z < .42) { g.globalAlpha = .45; for (let a = Y; a < Y + H * (.2 + v * .4); a += H * .07) g.fillRect(X, a, W, H * .035); }
            else if (z < .6) { const m = X + W * (.3 + .4 * v), r = W * .11; g.beginPath(); g.arc(m, Y + H * .5, r, 0, 7); g.fill(); g.beginPath(); g.moveTo(m - r * 1.9, Y + H); g.quadraticCurveTo(m - r * 1.9, Y + H * .64, m, Y + H * .63); g.quadraticCurveTo(m + r * 1.9, Y + H * .64, m + r * 1.9, Y + H); g.fill(); }
            else if (z < .74) { const m = X + W * (.25 + .5 * v); g.fillRect(m - W * .15, Y + H * .78, W * .3, H * .22); for (const d of [-.5, 0, .5]) { g.beginPath(); g.ellipse(m + d * W * .2, Y + H * .64, W * .06, H * .17, d, 0, 7); g.fill(); } }
            g.restore();
          } else { const t = g.createLinearGradient(X, Y, X + W, Y + H); t.addColorStop(0, '#141733'); t.addColorStop(.5, '#0c0e22'); t.addColorStop(1, '#090a19'); g.fillStyle = t; g.fillRect(X, Y, W, H); g.fillStyle = 'rgba(150,164,214,.13)'; g.beginPath(); g.moveTo(X + W * .5, Y); g.lineTo(X + W * .8, Y); g.lineTo(X + W * .4, Y + H); g.lineTo(X + W * .1, Y + H); g.fill(); }
          g.fillStyle = on ? 'rgba(74,40,34,.8)' : 'rgba(120,120,160,.25)'; g.fillRect(X + W / 2 - .7, Y, 1.4, H); if (!small) g.fillRect(X, Y + H * .36, W, 1.4); g.fillStyle = walls[0]; g.fillRect(X - 3, Y + H + 1, W + 6, small ? 2 : 3.5);
        }
      }
      g.save(); g.globalCompositeOperation = 'lighter'; g.filter = `blur(${u * .3 * k}px)`; g.globalAlpha = .3;
      const lit = document.createElement('canvas'), e = lit.getContext('2d'); lit.width = Math.ceil(w / 4); lit.height = Math.ceil(h / 4); e.scale(.25, .25); for (const [X, Y, W, H, hue] of shine) { e.fillStyle = hue; e.fillRect(X, Y, W, H); }
      g.drawImage(lit, 0, 0, lit.width * 4, lit.height * 4); g.restore(); // one blur for all of them
      // the count stands on each roof
      const say = (text, x, y, size, color, weight) => { g.font = `${weight} ${size}px ${FONT}`; g.letterSpacing = weight > 800 ? -size * .035 + 'px' : '0px'; g.textAlign = 'center'; g.fillStyle = color; g.fillText(text, x, y); };
      blocks.forEach((b, i) => { const m = b.x + b.w / 2, lines = small ? [['give it'], ['Baseline can', 'be used'], ['it can’t']][i] : [['give the starting risk'], ['Baseline can be used'], ['it can’t be']][i], size = small ? clamp(u * .5, 15, 20) : clamp(u * .4, 17, 21), y = b.top - (small ? 16 : 24), up = (lines.length - 1) * size * 1.15, color = ['#fff1d2', '#ffc861', '#c9cfe4'][i];
        lines.forEach((t, n) => say(t, m, y - up + n * size * 1.15, size, color, 650)); g.save(); if (i < 2 && (lights || !i)) { g.shadowColor = i ? 'rgba(255,170,60,.75)' : 'rgba(255,214,150,.6)'; g.shadowBlur = 22 * k; } say(String(b.n), m, y - up - size * 1.25, small ? clamp(u * 1.5, 44, 64) : clamp(u * 1.35, 54, 84), color, 850); g.restore(); });
      quay(c, g, s, ground); return c;
    }
    const studies = $('studies'), later = stage(studies, (s, now) => {
      s.build(2);
      const g = s.g, k = s.k, t = !studied ? 0 : still.matches ? 9 : (now - studied) / 1000; g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
      if (t > 3.4) g.drawImage(lamps, 0, 0);
      else { g.drawImage(dark, 0, 0); const { u, ch, blocks } = street(s), many = 28 * clamp((t - .7) / 2, 0, 1); for (const [x, y, , n] of blocks[1].win) if (n < many) g.drawImage(lamps, x * k, y * k, u * k, ch * k, x * k, y * k, u * k, ch * k); if (t > 2.8) { g.globalAlpha = clamp((t - 2.8) / .6, 0, 1); g.drawImage(lamps, 0, 0); } }
      g.restore(); return studied && t < 3.4;
    }, [s => { dark = night(s, false); }, s => { lamps = night(s, true); }]);
    whenSeen(studies, () => { studied = performance.now(); later.ask(); }, .45);
    document.fonts.ready.then(() => later.again());

    // Each story is a clipping. Where the starting risk should be, there's a hole
    const rough = (i, n, d) => { // paper cut by hand: a few points along each side, a little off the line
      const p = []; for (const side of [0, 1, 2, 3]) for (let j = 0; j < n; j++) { const a = j / n * 100, e = (hash(i * 7 + side, j) * d).toFixed(2); p.push([`${a}% ${e}px`, `calc(100% - ${e}px) ${a}%`, `${100 - a}% calc(100% - ${e}px)`, `${e}px ${100 - a}%`][side]); } return `polygon(${p.join(',')})`; };
    const rank = { no: 0, yes: 1, unknown: 2 };
    B.pageData.stories.slice().sort((a, b) => rank[a.has] - rank[b.has]).forEach((r, i) => {
      const li = el('li', r.has), a = el('a'), ask = el('span', 'from'); a.href = r.url; a.rel = 'noopener';
      li.style.setProperty('--turn', (hash(i, 31) * 4.4 - 2.2).toFixed(2) + 'deg'); li.style.setProperty('--wide', Math.round(150 + Math.min(70, r.claim.length) * (r.has === 'no' ? 2.3 : 1.7) + hash(i, 32) * 30) + 'px'); li.style.setProperty('--paper', ['#f4efe2', '#ebe4d2', '#f8f5ec', '#e9e5dc'][i * 3 % 4]); li.style.setProperty('--drop', (hash(i, 33) * 14 - 7).toFixed(1) + 'px');
      if (r.has === 'unknown') ask.append('The page wouldn’t open'); else { ask.append('Starting risk: '); const v = el(r.has === 'no' ? 'i' : 'b', '', r.has === 'no' ? '' : r.risk); if (r.has === 'no') { v.setAttribute('role', 'img'); v.setAttribute('aria-label', 'missing'); v.style.clipPath = rough(i + 60, 4, 5); } ask.append(v); }
      a.style.clipPath = rough(i, 7, 4); a.append(el('small', '', r.site), el('span', 'claim', r.claim[0].toUpperCase() + r.claim.slice(1)), ask); li.append(a); $('stories').append(li);
    });
  })();

  /* ---------- 4. Night to morning, over one class ---------- */
  if ($('dawn')) (function () {
    const MARKS = [0, 5, 13, 20, 28, 36], END = 45;
    stage($('dawn'), s => {
      const { g, w, h } = s, side = w < 820 ? 0 : Math.max(Math.min(72, Math.max(20, w * .044)), (w - wide(w)) / 2), X = m => side + m / END * (w - 2 * side), when = x => clamp((x - side) / (w - 2 * side), 0, 1);
      const sky = g.createLinearGradient(0, 0, w, 0); for (const [p, c] of [[0, '#0a1023'], [.35, '#16204a'], [.6, '#46457f'], [.8, '#b0707f'], [.93, '#f3a76f'], [1, '#ffd08a']]) sky.addColorStop(p, c); g.fillStyle = sky; g.fillRect(0, 0, w, h);
      const veil = g.createLinearGradient(0, 0, 0, h); veil.addColorStop(0, NIGHT); veil.addColorStop(.42, 'rgba(7,11,24,.18)'); veil.addColorStop(1, 'rgba(7,11,24,0)'); g.fillStyle = veil; g.fillRect(0, 0, w, h);
      for (const layer of [0, 1]) { let x = -8, i = 0; while (x < w) {
        const bw = (layer ? 26 : 34) + hash(i, layer + 40) * (layer ? 44 : 52), bh = h * (layer ? .14 + .40 * hash(i, 51 + layer) : .30 + .42 * hash(i, 61)), t = when(x + bw / 2), y = h - bh;
        g.fillStyle = layer ? `rgb(${mix(13, 58, t) | 0},${mix(19, 34, t) | 0},${mix(40, 58, t) | 0})` : `rgb(${mix(20, 138, t) | 0},${mix(28, 82, t) | 0},${mix(58, 100, t) | 0})`; g.fillRect(x, y, bw + .5, bh);
        for (let yy = y + 8; yy < h - 6; yy += 11) for (let xx = x + 5; xx < x + bw - 6; xx += 9) { const r = hash(xx * 3 | 0, yy * 7 + layer | 0); if (r < .5 * (1 - t * 1.08)) { g.fillStyle = `rgba(255,${190 + r * 70 | 0},100,${layer ? .95 : .5})`; g.fillRect(xx, yy, 4.5, 6); } else if (layer) { g.fillStyle = `rgba(190,205,255,${.06 + t * .05})`; g.fillRect(xx, yy, 4.5, 6); } }
        x += bw + (layer ? hash(i, 9) * 20 : 0); i++; } }
      if (w >= 820) { g.fillStyle = 'rgba(255,255,255,.55)'; for (const m of MARKS) g.fillRect(Math.round(X(m)), h * .5, 1, h * .5); }
      return false;
    });
  })();
})();
