/*
 * The same city for browsers without 3D graphics, painted on a flat canvas. Same
 * towers, same 10,000 windows, same calls. Every result is still one star: each adds
 * its own light to one pixel. The picture is still, and moves of the camera are fades.
 */
(function (root) {
  'use strict';
  const City = root.City, N = City.N, start3d = City.start, { lay, pose, town, shapeOf, CELL, FOOT, LID } = City.parts, plan = City.plan, cam = City.cam;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  function randomFrom(seed) {
    let s = seed >>> 0;
    return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  let canvas, ctx, W = 0, H = 0, ratio = 1, wide = 1.6, made = null, far = null, seeds, order, groups, running = false, dirty = true, fade = 0;
  let day = 0, dim = 1, sunk = false, state = { type: 'dark' }, mask = null;
  const light = new Float32Array(N * 4);                    // gold, red, white, low: how each window is lit
  const layer = () => { const c = document.createElement('canvas'); return { c, x: c.getContext('2d') }; };
  let scene, old, lit, soft, glowed, dots, copy;

  /* ---------- color: light in, screen color out ---------- */

  const curve = m => clamp((m * (2.51 * m + .03)) / (m * (2.43 * m + .59) + .14), 0, 1);
  const show = new Uint8Array(4096); for (let i = 0; i < 4096; i++) show[i] = Math.round(255 * Math.pow(i / 4095, 1 / 2.2));
  function film(r, g, b) {
    r *= 1.35; g *= 1.35; b *= 1.35;
    const m = Math.max(r, g, b) + 1e-5, k = curve(m) / m * .58;
    return [show[(r * k + curve(r) * .42) * 4095 | 0], show[(g * k + curve(g) * .42) * 4095 | 0], show[(b * k + curve(b) * .42) * 4095 | 0]];
  }
  const css = c => { const [r, g, b] = film(c[0], c[1], c[2]); return `rgb(${r},${g},${b})`; };

  const SKY = {
    dusk: [[.56, .17, .085], [.052, .044, .125], [.0045, .0095, .034]],
    night: [[.022, .040, .088], [.0065, .013, .036], [.0016, .0034, .012]],
    dawn: [[.95, .5, .3], [.3, .28, .44], [.045, .09, .2]]
  };
  function skyAt(h) {
    h = Math.max(h, 0);
    const a = 1 - smooth(-.02, .24, h), b = 1 - smooth(.04, .60, h), of = s => mix3(mix3(s[2], s[1], b), s[0], a * a);
    return day < 1 ? mix3(of(SKY.dusk), of(SKY.night), day) : mix3(of(SKY.night), of(SKY.dawn), day - 1);
  }

  const STONE = [[.40, .34, .29], [.13, .16, .22], [.38, .40, .45], [.07, .10, .15], [.31, .17, .13]];
  const unit = v => { const n = Math.hypot(...v); return v.map(x => x / n); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let air, suns;
  function weather() {
    air = add(add([.0010, .0024, .0075], skyAt(.34), .42), skyAt(.06), .035);
    const dusk = 1 - clamp(day, 0, 1), dawn = clamp(day - 1, 0, 1);
    suns = { dusk, dawn, L: unit([mix(-.86, .9, dawn), .10, .32]), M: unit([.62, .55, .45]), low: skyAt(0) };
  }
  // Light on a wall that faces n, without the street lamps
  function wall(b, n, lamps) {
    const { dusk, dawn, L, M, low } = suns, kind = Math.min(4, Math.floor(b.type * 5)), stone = STONE[kind].map(v => v * (.55 + .75 * b.tone) * .86);
    let l = mix3([.030, .041, .078], [.022, .022, .040], dusk); l = add(l, [.16, .15, .19], dawn);
    if (n[1] > .7) l = l.map(v => v * 1.5);
    l = add(l, low, (.115 * dusk + .30 * dawn) * Math.max(dot(n, L), 0));
    l = add(l, [.030, .040, .070], Math.max(dot(n, M), 0) * (1 - .5 * dusk) * (1 - dawn));
    if (lamps) l = add(l, [.17, .165, .17], lamps);
    const haze = b.haze != null ? b.haze : clamp(-b.z / 66, 0, 1) * .34 + .04 * b.tone;
    return mix3([stone[0] * l[0], stone[1] * l[1], stone[2] * l[2]], air, haze);
  }

  /* ---------- the camera ---------- */

  const TAN = Math.tan(plan.fov * Math.PI / 360);
  let eye = { x: 0, y: 0, z: 1 };
  function project(x, y, z) {
    const d = (eye.z - z) * TAN;
    return [((x - eye.x) / (d * W / H) + (cam.side || 0) + 1) / 2, (1 - (y - eye.y) / d + cam.shift) / 2];
  }
  const X = (x, z) => ((x - eye.x) / ((eye.z - z) * TAN * W / H) + (cam.side || 0) + 1) / 2 * W;
  const Y = (y, z) => (1 - (y - eye.y) / ((eye.z - z) * TAN) + cam.shift) / 2 * H;

  /* ---------- painting ---------- */

  function shoreline() {                                   // low haze-blue buildings far behind
    const random = randomFrom(5), list = [];
    for (let k = 1; k >= 0; k--) {
      const z = -120 - k * 70, grow = 1 - z / plan.distance, span = plan.width * 1.25 * grow;
      for (let x = -span; x < span;) {
        const cols = Math.round(9 + random() * 20), out = clamp(Math.abs(x) / span, 0, 1);
        const rows = Math.round(10000 / plan.cols * (.34 + random() * .62 * (1 - .55 * out)) * (k ? .80 : .66) * grow * (1 - .5 * out));
        list.push({ x, z, cols, rows, haze: k ? .93 : .82, type: random(), tone: random(), crown: random() });
        x += cols + random() * 6;
      }
    }
    return list;
  }

  function poly(x, points, color) {
    x.fillStyle = color; x.beginPath();
    points.forEach(([a, b, c], i) => (i ? x.lineTo(X(a, c), Y(b, c)) : x.moveTo(X(a, c), Y(b, c))));
    x.closePath(); x.fill();
  }
  const face = (x, x0, x1, y0, y1, z, color) => { x.fillStyle = color; const a = X(x0, z), b = Y(y1, z); x.fillRect(a, b, X(x1, z) - a, Y(y0, z) - b); };

  let tips = [];
  function crown(x, b, x0, x1, y, z, deep, c) {
    const w = x1 - x0, m = (x0 + x1) / 2, kind = b.layer === 2 ? b.top : b.layer === 1 ? (b.mid ? 7 : [0, 2, 4, 0, 6, 0][b.top]) : 6, wash = suns.dawn ? 0 : .012;
    if (kind === 7) return;                                 // in front of the letters, roofs stay flat
    const bright = css(add(c.raw, [1, 1.1, 1.35], wash)), plain = c.front;
    const needle = (at, y0, tall) => { if (b.mid) tall *= .62; face(x, at - .4, at + .4, y0, y0 + tall * .42, z, plain); face(x, at - .14, at + .14, y0 + tall * .42, y0 + tall, z, plain); tips.push([at, y0 + tall + .3, z]); };
    if (kind === 1) {
      let yy = y; for (const [p, q, h] of [[.15, .85, 3.2], [.28, .72, 3.6], [.40, .60, 4.2]]) { face(x, x0 + w * p, x0 + w * q, yy, yy + h, z, bright); yy += h; }
      needle(m, yy, 9 + 9 * b.tone);
    } else if (kind === 2) {
      const h = Math.min(w * .75, 11), left = b.tone > .5;
      poly(x, [[x0, y, z], [x1, y, z], [x1, y + (left ? 1 : h), z], [x0, y + (left ? h : 1), z]], bright);
    } else if (kind === 3) {
      const h = Math.min(w * .9, 13), d = z - deep * .45;
      poly(x, [[x0, y, z], [x1, y, z], [m, y + h, d]], bright); needle(m, y + h - .6, 5 + 5 * b.type);
    } else if (kind === 4) {
      const h = 3.5 + 3.5 * b.tone;
      face(x, x0 + w * .12, x1 - w * .12, y, y + h * .7, z, bright);
      for (let a = x0; a <= x1 + .01; a += Math.max(1, w / 10)) face(x, a - .14, a + .14, y, y + h, z, plain);
    } else if (kind === 6) {
      if (w > 6 && b.crown > .35 && Math.abs(m) > plan.width * .33) {
        const c0 = x0 + w * (.25 + .5 * b.tone), yy = y + 1.3;
        for (const d of [-.8, .7]) face(x, c0 + d, c0 + d + .16, y, yy, z, plain);
        face(x, c0 - 1.15, c0 + 1.15, yy, yy + 2.3, z, plain); poly(x, [[c0 - 1.3, yy + 2.3, z], [c0 + 1.3, yy + 2.3, z], [c0, yy + 3.3, z]], plain);
      }
    } else {
      const r1 = .16 + .22 * b.crown, r2 = .56 + .3 * b.tone, h = 1.4 + 2.2 * b.tone;
      face(x, x0 + w * r1, x0 + w * r2, y, y + h, z, plain);
      if (kind === 5) needle(x0 + w * (r1 + r2) / 2, y + h, 8 + 13 * b.type);
    }
  }

  // What one window looks like: its own light, or a little of the night in the glass
  const WARM = [1, .50, .10], ALARM = [1, .060, .050], LAMP = [1, .72, .42];
  function paneColor(i) {
    const k = i * 4, s = seeds, g = light[k], r = light[k + 1], w = light[k + 2], bright = .62 + .76 * s[k + 2] * s[k + 2] + .16 * s[k];
    if (g + r + w < .01) return null;
    return [(g * WARM[0] + r * ALARM[0] + w * LAMP[0]) * bright, (g * WARM[1] + r * ALARM[1] + w * LAMP[1]) * bright, (g * WARM[2] + r * ALARM[2] + w * LAMP[2]) * bright];
  }

  const SHADES = 6;
  function paintTower(x, b, glow) {
    const mid = b.x + b.cols * CELL[0] / 2, tip = b.tiers[b.tiers.length - 1], raw = wall(b, [0, 0, 1]);
    const c = { raw, front: css(raw), lamp: css(wall(b, [0, 0, 1], .5)), side: css(wall(b, [mid > eye.x ? -1 : 1, 0, 0])), ledge: css(add(raw, skyAt(.05), .05)) };
    const foot = x.createLinearGradient(0, Y(0, b.z), 0, Y(22, b.z));
    foot.addColorStop(0, c.lamp); foot.addColorStop(.35, css(wall(b, [0, 0, 1], .14))); foot.addColorStop(1, c.front);
    face(x, b.x - .22, b.x + b.cols + .22, 0, FOOT, b.z, foot);
    b.tiers.forEach((q, i) => {
      const x0 = b.x + q.c0, x1 = b.x + q.c1, y0 = i ? FOOT + q.r0 * CELL[1] : 0, y1 = FOOT + q.r1 * CELL[1], back = b.z - b.deep + i * 1.6;
      if (mid > eye.x) poly(x, [[x0, y0, b.z], [x0, y1, b.z], [x0, y1, back], [x0, y0, back]], c.side);
      else poly(x, [[x1, y0, b.z], [x1, y1, b.z], [x1, y1, back], [x1, y0, back]], c.side);
      face(x, x0, x1, y0, y1, b.z, foot);
      // piers and floors catch a little more light
      const kind = Math.min(4, Math.floor(b.type * 5)), bay = [4, 0, 6, 6, 3][kind], floors = [9, 24, 0, 12, 6][kind];
      if (bay) for (let k = q.c0; k <= q.c1; k += bay) face(x, b.x + k - .09, b.x + k + .09, y0, y1, b.z, c.ledge);
      if (floors) for (let k = q.r0 + floors; k < q.r1; k += floors) face(x, x0, x1, FOOT + k * CELL[1] - .12, FOOT + k * CELL[1] + .12, b.z, c.ledge);
      face(x, x0 - .12, x1 + .12, y1, y1 + LID, b.z, c.ledge);
    });
    crown(x, b, b.x + tip.c0, b.x + tip.c1, FOOT + b.rows * CELL[1] + LID, b.z, b.deep, c);

    // windows, in one sweep for each shade
    const [pw, ph] = shapeOf(b.type), sx = X(pw, b.z) - X(0, b.z), sy = Y(0, b.z) - Y(ph, b.z), haze = clamp(-b.z / 66, 0, 1) * .34;
    const dark = Array.from({ length: SHADES }, () => []), on = [];
    for (const i of groups[b.at] || []) {
      const p = made.panes[i], a = X(p[0], b.z) - sx / 2, d = Y(p[1], b.z) - sy / 2, col = paneColor(i);
      if (col) on.push(a, d, col); else dark[seeds[i * 4] * SHADES | 0].push(a, d);
    }
    for (let s = 0; s < SHADES; s++) {
      if (!dark[s].length) continue;
      const v = (s + .5) / SHADES, low = .085 * (.10 + .55 * v * v * v), cool = add([.30 * low, .48 * low, .78 * low], skyAt(.24), .07);
      x.fillStyle = css(mix3(cool, air, haze)); x.beginPath();
      for (let j = 0; j < dark[s].length; j += 2) x.rect(dark[s][j], dark[s][j + 1], sx, sy);
      x.fill();
    }
    for (let j = 0; j < on.length; j += 3) glow.push(on[j], on[j + 1], sx, sy, on[j + 2]);
    for (let j = 0; j < on.length; j += 3) { x.fillStyle = css(on[j + 2]); x.fillRect(on[j], on[j + 1], sx, sy); }
  }

  let chart = City.chart, bars = null;
  function paintBars(x, glow) {
    const { bin, slot, across, each, sx, sy } = bars, pw = sx * .82, ph = sy * .86;
    for (let i = 0; i < N; i++) {
      if (bin[i] < 0) continue;
      const a = -chart.width / 2 + bin[i] * each + (slot[i] % across + .8) * sx, b = 2 + (Math.floor(slot[i] / across) + .5) * sy, col = paneColor(i) || [.03, .05, .09];
      const px = X(a - pw / 2, 0), py = Y(b + ph / 2, 0), w = X(a + pw / 2, 0) - px, h = Y(b - ph / 2, 0) - py;
      x.fillStyle = css(col); x.fillRect(px, py, w, h); glow.push(px, py, w, h, col);
    }
  }

  function sprite(color) {
    const s = layer(); s.c.width = s.c.height = 64;
    const g = s.x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgba(${color},.75)`); g.addColorStop(.18, `rgba(${color},.30)`); g.addColorStop(.5, `rgba(${color},.07)`); g.addColorStop(1, `rgba(${color},0)`);
    s.x.fillStyle = g; s.x.fillRect(0, 0, 64, 64); return s.c;
  }
  const halo = c => [c[0] * .8, c[1] * .62, c[2] * .42];      // light that spreads turns warmer
  const spark = { gold: sprite('255,176,70'), red: sprite('255,80,66'), white: sprite('225,232,255') };

  function paintCity() {
    const x = scene.x, glow = []; tips = [];
    eye = { x: cam.x * plan.width, y: Math.max(1.5, cam.y * plan.tall), z: cam.z * plan.distance };
    x.setTransform(ratio, 0, 0, ratio, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    weather();
    const level = (1 + cam.shift) / 2 * H, sky = x.createLinearGradient(0, level, 0, level - H);
    for (let i = 0; i <= 16; i++) { const h = i / 16; sky.addColorStop(h, css(add(skyAt(h), mix3([.05, .022, .014], [.012, .016, .030], Math.min(day, 1)), .5 * Math.exp(-h * 5)))); }
    x.fillStyle = sky; x.fillRect(0, 0, W, H);
    x.fillStyle = css(add([.002, .004, .008], skyAt(.25), .10)); x.fillRect(0, level, W, H - level);
    for (const b of far) {
      const c = css(wall(b, [0, 0, 1])), w = b.cols, y = FOOT + b.rows * CELL[1];
      face(x, b.x, b.x + w, 0, y, b.z, c);
      if (b.crown > .6) { const a = b.x + w * (.3 + .4 * b.tone); face(x, a - 2, a + 2, y, y + 4, b.z, c); if (b.crown > .8) face(x, a - .3, a + .3, y, y + 16, b.z, c); }
    }
    if (sunk && bars) paintBars(x, glow);
    else for (const b of made.sorted) paintTower(x, b, glow);

    // glow: many lights are softened together, a few each get their own halo
    const shore = Y(0, .25);
    x.globalCompositeOperation = 'lighter';
    const many = glow.length / 5 > 700;
    if (many) {
      let from = lit, w = lit.c.width = Math.ceil(W / 2), h = lit.c.height = Math.ceil(H / 2);
      lit.x.setTransform(.5, 0, 0, .5, 0, 0); lit.x.fillStyle = '#000'; lit.x.fillRect(0, 0, W, H);
      for (let j = 0; j < glow.length; j += 5) { lit.x.fillStyle = css(halo(glow[j + 4])); lit.x.fillRect(glow[j], glow[j + 1], glow[j + 2], glow[j + 3]); }
      soft.forEach((s, i) => {
        w = s.c.width = Math.max(2, w >> 1); h = s.c.height = Math.max(2, h >> 1);
        s.x.drawImage(from.c, 0, 0, w, h); from = s;
      });
      // added up while small, so the screen is covered once and not four times
      const g = glowed, gw = g.c.width = soft[0].c.width, gh = g.c.height = soft[0].c.height; g.x.globalCompositeOperation = 'lighter';
      soft.forEach((s, i) => { g.x.globalAlpha = [.26, .26, .24, .22][i]; g.x.drawImage(s.c, 0, 0, gw, gh); });
      x.globalAlpha = 1; x.drawImage(g.c, 0, 0, W, H);
    } else for (let j = 0; j < glow.length; j += 5) {
      const c = glow[j + 4], k = Math.max(...c), s = clamp(5 + 4.5 * k, 6, 26) * clamp(W / 1000, .6, 1.3), cx = glow[j] + glow[j + 2] / 2, cy = glow[j + 1] + glow[j + 3] / 2;
      x.globalAlpha = clamp(k * .5, .12, 1);
      x.drawImage(c[1] < c[0] * .2 ? spark.red : spark.gold, cx - s, cy - s, s * 2, s * 2);
    }
    x.globalAlpha = 1;
    if (!sunk) for (const [a, b, z] of tips) { const r = 3.2, px = X(a, z), py = Y(b, z); x.globalAlpha = .28 + .5 * Math.abs(Math.sin(a * 7)); x.drawImage(spark.white, px - r, py - r, r * 2, r * 2); }
    const step = 4.2, n = Math.floor(plan.width * 1.5 / step);
    for (let i = -n; i <= n; i++) { const px = X(i * step, 1), r = 5; x.globalAlpha = .9; if (px > -9 && px < W + 9) x.drawImage(spark.white, px - r, Y(1.9, 1) - r, r * 2, r * 2); }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';

    // water: the city upside down, broken into ripples
    const top = Math.min(H, shore), deep = H - top;
    if (deep > 1) {
      const random = randomFrom(9), pic = copy.c;              // from a copy, since a canvas is slow to draw onto itself
      copy.x.drawImage(scene.c, 0, 0);
      x.fillStyle = css(add([.0012, .003, .006], skyAt(.25), .02)); x.fillRect(0, top, W, deep + 1);
      for (let y = 0; y < deep;) {
        const band = 1 + y / 60, push = (random() - .5) * (1.5 + y * .05), from = top - y * 1.02 - band - 1 - random() * y * .10;
        if (from < 0) break;
        x.globalAlpha = (many ? .24 : .46) + .2 * random();
        x.drawImage(pic, 0, from * ratio, W * ratio, Math.max(1, band * ratio), push, top + y, W, band + .5);
        if (many) {                                         // bright windows smear down the water
          x.globalCompositeOperation = 'lighter'; x.globalAlpha = .26 + .3 * random();
          x.drawImage(soft[0].c, 0, from / 4, W / 4, Math.max(1, band / 4), push * 2, top + y, W, band + .5); x.globalCompositeOperation = 'source-over';
        }
        y += band;
      }
      x.globalAlpha = 1;
    }
    const v = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.hypot(W, H) / 2);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.2)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
  }

  /* ---------- the sky of results ---------- */

  let A, G, L, Z = [0, 1], span = [0, 1], field = null, shown = false, sum = null, image = null;
  let born = 0, swept = 0, flat = 0, wantFlat = 0, wantSweep = 0, paintedBorn = 0, paintedSweep = 0, starDirty = false, drawn = 0;
  // The arch is placed by city.js, so both versions always agree
  const held = () => ({ at: [0, 0, 0, 0], set(...v) { this.at = v; } });
  function arch(name, left) {
    const { su, archShape } = City.parts;
    for (const k of ['uArch', 'uAngles', 'uLine']) if (!su[k].value) su[k].value = held();
    archShape(name, left);
    const at = v => v.at || [v.x, v.y, v.z, v.w];
    A = at(su.uArch.value); G = at(su.uAngles.value); L = at(su.uLine.value); starDirty = true;
  }
  const spot = (helped, dev, out) => {
    const s = (helped - span[0]) / Math.max(span[1] - span[0], 1e-3), a = mix(G[0], G[1], s), r = 1 + dev * G[2], f = flat * flat * (3 - 2 * flat);
    out[0] = A[0] - Math.cos(a) * A[2] * r; out[1] = A[1] + Math.sin(a) * A[3] * r;
    if (f > 0) { out[0] = mix(out[0], mix(L[0], L[1], (helped - Z[0]) / (Z[1] - Z[0])), f); out[1] = mix(out[1], L[2] + dev * L[3], f); }
    return out;
  };
  const skyPoint = (helped, dev) => { const p = spot(helped, dev || 0, [0, 0]); return [(p[0] + 1) / 2, (1 - p[1]) / 2]; };

  function setSky(points, options) {
    const { c, t, nc, nt, n } = points, pos = new Float32Array(n * 2), random = randomFrom(3), seed = new Float32Array(n);
    let lo = Infinity, hi = -Infinity, rl = Infinity, rh = -Infinity;
    for (let i = 0; i < n; i++) {
      const a = c[i] / nc, b = t[i] / nt, h = Math.abs(a - b) * 10000, r = a ? b / a : 1;
      pos[i * 2] = h; pos[i * 2 + 1] = r; seed[i] = random();
      if (h < lo) lo = h; if (h > hi) hi = h; if (r < rl) rl = r; if (r > rh) rh = r;
    }
    const mid = (rl + rh) / 2, hw = Math.max((rh - rl) / 2, 1e-9);
    for (let i = 0; i < n; i++) pos[i * 2 + 1] = -(pos[i * 2 + 1] - mid) / hw;
    // the stars in order along the arch, so they can come out from one end
    const bins = 2048, at = new Int32Array(bins + 1), place = new Int32Array(n), bin = i => Math.min(bins - 1, (pos[i * 2] - lo) / Math.max(hi - lo, 1e-9) * bins | 0);
    for (let i = 0; i < n; i++) at[bin(i) + 1]++;
    for (let i = 0; i < bins; i++) at[i + 1] += at[i];
    for (let i = 0; i < n; i++) place[at[bin(i)]++] = i;
    span = [lo, hi]; Z = [lo, hi];
    field = { points, pos, seed, n, lo, hi, place, gone: null, left: n };
    born = swept = flat = wantFlat = wantSweep = 0; shown = true; starDirty = true;
    if (options && options.instant || calm.matches) born = 1;
    return { low: lo, high: hi };
  }
  function keep(bytes) {
    if (!field) return;
    let lo = Infinity, hi = -Infinity, n = 0;
    for (let i = 0; i < field.n; i++) if (!bytes || !bytes[i]) { n++; const h = field.pos[i * 2]; if (h < lo) lo = h; if (h > hi) hi = h; }
    field.gone = bytes || null; field.left = n; born = 1; starDirty = true;
    wantSweep = bytes ? 1 : 0; swept = bytes && !calm.matches ? swept : wantSweep;
    if (!bytes) wantFlat = 0;
    return { n, low: lo, high: hi };
  }

  // Each star adds its light to the pixel it falls on. Only the part of the sky it touches is drawn again
  let box = null, all = null;
  const reach = () => [1e9, 1e9, -1, -1];
  function addStars(from, to, sign, only) {
    // the more stars share a pixel, the less light each one brings
    const room = Math.PI / 2 * A[2] * A[3] * 4 * G[2] * W * H * ratio * ratio / 4, lum = clamp(.62 * room / field.n * (1 + (clamp(Math.sqrt(field.n / (field.left || 1)) * 1.3, 1, 9) - 1) * flat), .012, .8);
    const { place, pos, seed, gone } = field, w = dots.c.width, h = dots.c.height, out = [0, 0], few = gone && field.left < 5000 && wantSweep;
    for (let j = from; j < to; j++) {
      const i = place[j];
      if (only ? !gone || !gone[i] : gone && gone[i] && swept >= 1) continue;
      if (few && !gone[i]) continue;                       // these are drawn large, on top
      spot(pos[i * 2], pos[i * 2 + 1], out);
      const px = (out[0] + 1) / 2 * w | 0, py = (1 - out[1]) / 2 * h | 0;
      if (px < 0 || py < 0 || px >= w || py >= h) continue;
      if (px < box[0]) box[0] = px; if (py < box[1]) box[1] = py; if (px > box[2]) box[2] = px; if (py > box[3]) box[3] = py;
      const s = seed[i], k = (py * w + px) * 3, warm = smooth(0, .75, (pos[i * 2] - span[0]) / (span[1] - span[0] || 1)), v = sign * (.14 + 1.9 * Math.pow(s, 7)) * lum;
      sum[k] += v * mix(.52, 1, warm); sum[k + 1] += v * mix(.70, .68, warm); sum[k + 2] += v * mix(1, .28, warm);
      drawn += sign;
    }
  }
  function paintStars(dt) {
    if (!field || !shown) return false;
    const was = [born, swept, flat];
    born = Math.min(1, born + dt * .42); swept = wantSweep ? Math.min(1, swept + dt * .40) : 0;
    flat = calm.matches ? wantFlat : wantFlat ? Math.min(1, flat + dt * .55) : Math.max(0, flat - dt * .55);
    const upTo = Math.floor(field.n * clamp(born, 0, 1)), cut = Math.floor(field.n * swept);
    if (!starDirty && was[0] === born && was[1] === swept && was[2] === flat) return false;
    const w = dots.c.width, h = dots.c.height, whole = starDirty || was[2] !== flat || wantSweep && field.left < 5000;
    box = reach();
    if (starDirty || was[2] !== flat) {
      if (!sum || sum.length !== w * h * 3) { sum = new Float32Array(w * h * 3); image = dots.x.createImageData(w, h); all = null; } else sum.fill(0);
      drawn = 0; addStars(0, upTo, 1);
      if (wantSweep && swept < 1) addStars(0, cut, -1, true);
    } else {
      if (upTo > paintedBorn) addStars(paintedBorn, upTo, 1);
      if (cut > paintedSweep) addStars(paintedSweep, cut, -1, true);
    }
    paintedBorn = upTo; paintedSweep = cut;
    const was4 = all || [0, 0, w - 1, h - 1], part = whole ? [Math.min(box[0], was4[0]), Math.min(box[1], was4[1]), Math.max(box[2], was4[2]), Math.max(box[3], was4[3])] : box;
    all = starDirty || was[2] !== flat ? box : [Math.min(box[0], was4[0]), Math.min(box[1], was4[1]), Math.max(box[2], was4[2]), Math.max(box[3], was4[3])];
    starDirty = false;
    const d = image.data;
    for (let y = part[1]; y <= part[3]; y++) for (let i = y * w + part[0], e = y * w + part[2], k = i * 3, o = i * 4; i <= e; i++, k += 3, o += 4) {
      if (sum[k + 1] > 1e-4) {                              // film(), without making a list for every pixel
        const R = sum[k] * 1.35, G = sum[k + 1] * 1.35, B = sum[k + 2] * 1.35, m = Math.max(R, G, B) + 1e-5, q = curve(m) / m * .58;
        d[o] = show[(R * q + curve(R) * .42) * 4095 | 0]; d[o + 1] = show[(G * q + curve(G) * .42) * 4095 | 0]; d[o + 2] = show[(B * q + curve(B) * .42) * 4095 | 0]; d[o + 3] = 255;
      } else d[o + 3] = 0;
    }
    if (whole) dots.x.clearRect(0, 0, w, h);
    if (part[2] >= part[0]) dots.x.putImageData(image, 0, 0, part[0], part[1], part[2] - part[0] + 1, part[3] - part[1] + 1);
    if (wantSweep && field.left < 5000) {
      const x = dots.x, out = [0, 0]; x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < field.n; i++) {
        if (field.gone[i]) continue;
        spot(field.pos[i * 2], field.pos[i * 2 + 1], out);
        const px = (out[0] + 1) / 2 * w, py = (1 - out[1]) / 2 * h, r = (3 + 4 * field.seed[i]) * ratio * clamp(Math.sqrt(W * H / 1.3e6), .7, 1.3);
        x.drawImage(spark.gold, px - r * 2, py - r * 2, r * 4, r * 4); x.fillStyle = '#FFE0A6'; x.beginPath(); x.arc(px, py, r * .34, 0, 7); x.fill();
      }
      x.globalCompositeOperation = 'source-over';
      drawn = field.left + (swept < 1 ? drawn : 0);
    }
    return true;
  }
  function starAt(px, py) {
    if (!field) return null;
    let best = -1, bd = .03; const nx = px * 2 - 1, ny = 1 - py * 2, out = [0, 0];
    for (let i = 0; i < field.n; i++) {
      if (field.gone && field.gone[i] && swept > .5) continue;
      spot(field.pos[i * 2], field.pos[i * 2 + 1], out);
      const e = Math.hypot((out[0] - nx) * wide, out[1] - ny); if (e < bd) { bd = e; best = i; }
    }
    const p = field.points;
    return best < 0 ? null : { c: p.c[best], t: p.t[best], nc: p.nc, nt: p.nt, helped: field.pos[best * 2], dev: field.pos[best * 2 + 1] };
  }

  /* ---------- who is lit ---------- */

  const set = (i, g, r, w, l) => { const k = i * 4; light[k] = g; light[k + 1] = r; light[k + 2] = w; light[k + 3] = l; };
  function sign(text) {
    if (!mask || mask.text !== text) {
      const c = document.createElement('canvas'), w = c.width = 1200, h = c.height = Math.round(1200 / wide), x = c.getContext('2d', { willReadFrequently: true }), P = pose('front');
      const y = (v, z) => h / 2 - (v - P.y * plan.tall) * plan.distance / (plan.distance - z) / plan.tall * h;
      x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center';
      x.font = '900 400px "Schibsted Grotesk", "Arial Black", sans-serif';
      x.font = `900 ${Math.min(400 * (wide < .9 ? .88 : .62) * w / x.measureText(text).width, h * (wide < .9 ? .30 : .46))}px "Schibsted Grotesk", "Arial Black", sans-serif`;
      x.fillText(text, w / 2, y(wide < .9 ? 9 : 7.5, -30));
      const d = x.getImageData(0, 0, w, h).data;
      mask = { text, on: made.panes.map(p => { const a = Math.round(w / 2 + p[0] * plan.distance / (plan.distance - p[2]) / plan.width * w), b = Math.round(y(p[1], p[2])); return a >= 0 && b >= 0 && a < w && b < h && d[(b * w + a) * 4] > 120; }) };
    }
    state = { type: 'sign', text }; dirty = true;
    for (let i = 0; i < N; i++) mask.on[i] ? set(i, .12, 0, 1.75, 0) : set(i, 0, 0, 0, .07);
  }
  function people(p) {
    const still = clamp(Math.round(p.still || 0), 0, N), changed = clamp(Math.round(p.changed || 0), 0, N - still), maybe = clamp(Math.round(p.maybe || 0), 0, N - still - changed);
    state = { type: 'people', still, changed, maybe, kind: p.kind || 'helped' }; dirty = true;
    const few = n => 1 + 3.2 * Math.exp(-n / 260), harmed = state.kind === 'harmed', plain = state.kind === 'neutral' || state.kind === 'have', g = 1.05 * few(changed + maybe);
    for (let k = 0; k < N; k++) {
      const i = order[k];
      if (k < changed) harmed ? set(i, 0, 1.5 * few(changed), 0, 0) : plain ? set(i, 0, 0, .9 * few(changed), 0) : set(i, g, 0, 0, 0);
      else if (k < changed + maybe) harmed ? set(i, 0, .32, 0, 0) : plain ? set(i, 0, 0, .22, 0) : set(i, .24, 0, 0, 0);
      else if (k < changed + maybe + still) harmed || state.kind === 'have' ? set(i, .10, .17, 0, 0) : set(i, 0, .62 * few(still), 0, 0);
      else set(i, 0, 0, 0, .085);
    }
  }
  const dark = () => { state = { type: 'dark' }; light.fill(0); dirty = true; };
  const place = k => { if (!places) { places = new Int32Array(N); order.forEach((i, j) => { places[i] = j; }); } return places[k]; };
  let places = null;
  function who(i) {
    if (state.type !== 'people') return 'fine';
    const k = place(i); return k < state.changed + state.maybe ? 'changed' : k < state.changed + state.maybe + state.still ? 'still' : 'fine';
  }
  function find(what) { let best = -1, bd = 1e9; made.panes.forEach((p, i) => { if (who(i) === what) { const d = Math.hypot(p[0], p[1] - plan.tall * .18); if (d < bd) { bd = d; best = i; } } }); return best; }
  function paneAt(px, py) { let best = -1, bd = .022; made.panes.forEach((p, i) => { const q = project(p[0], p[1], p[2]), d = Math.hypot((q[0] - px) * wide, q[1] - py); if (d < bd) { bd = d; best = i; } }); return best; }

  // The woman the page opens on, and lights that have to be found. Same choices as the 3D city.
  let hers = -1, hersIn = null;
  function her() {
    if (hersIn !== made) {
      let bd = 1e9; hersIn = made;
      made.panes.forEach((p, i) => { const s = shapeOf(p[5]), d = Math.hypot(p[0] / plan.width - (wide < .9 ? .0 : .07), (p[1] / plan.tall - .22) * .8) + Math.abs(s[0] / s[1] - .78) * .4 - p[2] * .004; if (d < bd) { bd = d; hers = i; } });
    }
    return hers;
  }
  function closeTo(x, y) { let best = -1, bd = 1e9; made.panes.forEach((p, i) => { const d = Math.hypot(p[0] / plan.width - x, p[1] / plan.tall - y) - p[2] * .004; if (d < bd && i !== hers) { bd = d; best = i; } }); return best; }
  function few(list) { dark(); for (let i = 0; i < N; i++) set(i, 0, 0, 0, .085); state = { type: 'few' }; for (const [i, g, r, w, l] of list) set(i, g || 0, r || 0, w || 0, l || 0); dirty = true; }
  const tipOf = i => { const p = made.panes[i]; return project(p[0], p[1] + shapeOf(p[5])[1] * .5, p[2]); };

  function trials(value, paint) {
    const B = chart.bins, count = new Int32Array(B), slot = new Int32Array(N), bin = new Int16Array(N);
    for (let i = 0; i < N; i++) { const v = value(i); bin[i] = v == null || !isFinite(v) ? -1 : clamp(Math.floor((v - chart.low) / (chart.high - chart.low) * B), 0, B - 1); if (bin[i] >= 0) slot[i] = count[bin[i]]++; }
    const most = Math.max(...count), width = plan.width * .80, each = width / B, high = plan.tall * (wide < .9 ? .24 : .42);
    const across = Math.max(1, Math.min(8, Math.ceil(Math.sqrt(most * each / high / 1.3)))), sx = each / (across + .6), sy = Math.min(high / Math.ceil(most / across), sx * 1.4);
    bars = { bin, slot, across, each, sx, sy }; chart.top = most; chart.width = width; chart.rows = sy * Math.ceil(most / across);
    state = { type: 'trials' }; sunk = true; turnPage();
    for (let i = 0; i < N; i++) { const p = paint ? paint(i) : 0; p === 1 ? set(i, .85, 0, 0, 0) : p === 2 ? set(i, 0, .9, 0, 0) : p === 3 ? set(i, 0, 0, .55, 0) : set(i, 0, 0, 0, .8); }
    return chart;
  }

  /* ---------- putting it on screen ---------- */

  // Keep the last picture and fade from it
  function turnPage() {
    dirty = true;
    if (calm.matches || fade === 1 || !scene.c.width) return;
    old.c.width = scene.c.width; old.c.height = scene.c.height; old.x.drawImage(scene.c, 0, 0); fade = 1;
  }
  function go(name) { Object.assign(cam, typeof name === 'string' ? pose(name) : name); turnPage(); }

  function draw() {
    if (dirty) { const t = performance.now(); paintCity(); painted = performance.now(); took = painted - t; }
    dirty = false;
    const x = ctx, w = canvas.width, h = canvas.height;
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.drawImage(scene.c, 0, 0);
    if (fade > 0) { x.globalAlpha = fade; x.drawImage(old.c, 0, 0); x.globalAlpha = 1; }
    if (shown && field) { x.globalCompositeOperation = 'lighter'; x.drawImage(dots.c, 0, 0); x.globalCompositeOperation = 'source-over'; }
    if (dim < 1) { x.fillStyle = `rgba(3,5,12,${1 - dim})`; x.fillRect(0, 0, w, h); }
  }
  let last = 0, touched = true, took = 0, painted = 0;
  function step(dt) {
    // the city is the slow part. While it keeps changing, the numbers and the slider get the frames in between
    const now = performance.now(), wait = dirty && took > 10 && now - painted < took * 2 + 8;
    const change = dirty && !wait || fade > 0 || touched && !wait; if (!wait) touched = false;
    fade = Math.max(0, fade - dt * 1.8);
    return paintStars(dt) || change;
  }
  function tick(ms) {
    if (!running) return;
    requestAnimationFrame(tick);
    const dt = clamp((ms - last) / 1000, 0, .1); last = ms;
    if (step(dt)) draw();
    for (const f of City.onframe) f(ms / 1000);
  }
  const resume = () => { if (running || City.held) return; running = true; last = performance.now(); requestAnimationFrame(tick); };
  const pause = () => { running = false; };

  function size() {
    W = canvas.clientWidth; H = canvas.clientHeight; ratio = Math.min(2, Math.max(1, root.devicePixelRatio || 1));
    for (const c of [canvas, scene.c, dots.c, copy.c]) { c.width = Math.round(W * ratio); c.height = Math.round(H * ratio); }
    dirty = starDirty = touched = true; fade = 0;
  }
  function build() {
    lay(W, H); wide = clamp(W / H, 0.42, 2.3); made = town(); mask = null; far = shoreline();
    made.sorted = made.list.slice().sort((a, b) => a.z - b.z);
    groups = {}; made.panes.forEach((p, i) => (groups[p[3]] = groups[p[3]] || []).push(i));
    const random = randomFrom(7); seeds = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) seeds[i] = random();
    for (let i = 0; i < N; i++) random();                   // the 3D city draws these too, so the same people are lit
    order = Int32Array.from({ length: N }, (_, i) => i); places = null;
    for (let i = N - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
    arch(); Object.assign(cam, pose('front')); dirty = true;
  }

  function start(c) {
    canvas = c; ctx = c.getContext('2d');
    if (!ctx) {                                             // a 3D context got far enough to claim the canvas
      canvas = c.cloneNode(false); c.replaceWith(canvas); ctx = canvas.getContext('2d');
      if (!ctx) return false;
    }
    Object.assign(City, calls); delete City.visit;
    document.documentElement.classList.add('flat-city');
    scene = layer(); old = layer(); lit = layer(); soft = [0, 1, 2, 3].map(layer); glowed = layer(); dots = layer(); copy = layer();
    size(); build(); dark();
    let w0 = W;
    addEventListener('resize', () => {
      const shape = canvas.clientWidth / canvas.clientHeight;
      if (canvas.clientWidth === w0 && Math.abs(shape - W / H) < .25) { size(); return; }
      w0 = canvas.clientWidth; const was = wide; size();
      if (Math.abs(shape / was - 1) > .12) { const s = state; build(); if (s.type === 'sign') sign(s.text); else if (s.type === 'people') people(s); if (City.onrebuild) City.onrebuild(); }
    });
    document.addEventListener('visibilitychange', () => (document.hidden ? pause() : resume()));
    resume();
    return true;
  }

  const calls = {
    flat: true, field: () => field, go, sign, people, dark, sky: setSky, keep, skyPoint, starAt, trials, her, near: closeTo, few, at: tipOf, arch, project, who, find, paneAt, pause, resume, step, draw,
    home: () => { if (sunk) { sunk = false; turnPage(); } },
    unroll: (a, b) => { Z = [a, b]; wantFlat = 1; starDirty = true; }, roll: () => { wantFlat = 0; }, hideSky: () => { shown = false; touched = true; },
    chartPoint: (share, up) => project((share - chart.low) / (chart.high - chart.low) * chart.width - chart.width / 2, (up || 0) * chart.rows, 0),
    dim: v => { dim = v; touched = true; }, day: v => { if (v !== day) { day = v; turnPage(); } }, glow: () => {}, now: () => state,
    info: () => ({ quality: 'flat', ratio, panes: made.panes.length, signed: mask ? mask.on.filter(Boolean).length : 0, stars: shown && field ? drawn : 0 })
  };
  City.start = (c, options) => (!(options && options.flat) && start3d(c, options)) || start(c);
})(window);
