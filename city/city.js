/*
 * The city. Exactly 10,000 windows, one for each person in 10,000, over dark water,
 * and a sky where every star is one result that fits a headline.
 *
 *   City.start(canvas)                     builds it; gives back false when 3D isn't there or would be drawn in software
 *   City.sign(text)                        the windows spell something
 *   City.people({ still, changed, maybe, kind })   per 10,000: had it even so, helped or harmed, and maybe
 *   City.sky(points), City.keep(bytes)     the results, and the ones a clue leaves
 *   City.trials(set, view)                 each window becomes one made-up trial
 *   City.go(name)                          moves the camera
 */
(function (root) {
  'use strict';
  const T = root.THREE, S = root.CityShaders, N = 10000;
  if (T) T.ColorManagement.enabled = false;

  const CELL = [1, 1.36], PANE = [0.66, 0.86];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t), easeOut = t => 1 - Math.pow(1 - t, 3);
  function randomFrom(seed) {
    let s = seed >>> 0;
    return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  let gl, renderer, camera, main, wide = 1.6, W = 0, H = 0, ratio = 1, canvas;
  let windows, walls, sky, stars, water, far, lights;
  let reflect, film, half = [], full, quality = 2, tired = false, finer = true;
  const u = {
    uTime: { value: 0 }, uMirror: { value: 0 }, uEye: { value: null }, uDay: { value: 0 }, uHorizon: { value: 0 }, uAspect: { value: 1.6 }, uGlow: { value: 1 },
    uMove: { value: 0 }, uSink: { value: 0 }, uBig: { value: 1 }, uCell: { value: null }, uPower: { value: 1 }, uReflect: { value: null }, uTouch: { value: null }, uBoat: { value: null },
    uWide: { value: 1 }, uHigh: { value: 1 }, uSign: { value: null }, uSignOn: { value: 0 }, uPick: { value: -1 }, uPickZ: { value: 0 }, uPickAt: { value: null }, uHer: { value: -1 }, uHerSeed: { value: null }, uFrame: { value: null }
  };
  const su = {
    uBorn: { value: 0 }, uSweep: { value: 0 }, uFlat: { value: 0 }, uShow: { value: 0 }, uPx: { value: 2 }, uFew: { value: 0 }, uLum: { value: 1 },
    uArch: { value: null }, uAngles: { value: null }, uLine: { value: null }, uSpan: { value: null }, uZoom: { value: null }
  };

  /* ---------- the skyline ---------- */

  // Where the camera stands for the first screen. Everything is laid out from here.
  const plan = { cols: 0, width: 0, distance: 0, fov: 24 };
  function lay(w, h) {
    wide = clamp(w / h, 0.42, 2.3);
    plan.cols = Math.round(Math.sqrt(wide / 2.5e-5));
    plan.width = plan.cols * CELL[0];
    const tall = plan.width / wide;                        // world height the camera sees at the front
    plan.distance = tall / 2 / Math.tan(plan.fov * Math.PI / 360);
    plan.tall = tall;
  }

  // Panes come in five shapes, so no two towers read the same from across the water
  const SHAPES = [[.64, .84], [.50, 1.06], [.86, .62], [.74, .74], [.58, .70]];
  const shapeOf = type => SHAPES[Math.min(4, Math.floor(type * 5))];

  function buildings(scale, random) {
    const list = [], half_ = plan.width / 2 * 1.03, base = 10000 / plan.cols * scale;
    const env = x => { const t = Math.abs(x / half_); return mix(1.06, .46, ease(clamp((t - .40) / .6, 0, 1))); };
    const narrow = plan.cols < 170 ? .78 : 1;
    const middle = wide < .9 ? .47 : .345;                  // where the letters go: only low quays in front of them
    const row = (z, wMin, wMax, gapMin, gapMax, lo, hi, layer, skew) => {
      const grow = 1 - z / plan.distance;                   // farther ones are wider, so the row still fills the frame
      let x = -half_ * grow - random() * 4;
      while (x < half_ * grow) {
        let cols = Math.max(5, Math.round((wMin + random() * (wMax - wMin)) * narrow));
        const w = cols * CELL[0], rise = Math.pow(random(), skew);
        const mid = Math.abs(x + w / 2) / grow < middle * plan.width;
        const rows = layer === 0 && mid ? 3 + Math.round(random() * 2) : Math.max(6, Math.round(base * env((x + w / 2) / grow) * mix(mid && gapMax < 2 ? Math.max(lo, 1.04) : lo, mid && gapMax < 2 ? 1.34 : hi, rise)));
        const b = { mid: mid && layer > 0, x, z: z - random() * 6, cols, rows, deep: 8 + random() * 7, layer, type: random(), tone: random(), crown: random(), at: list.length, tiers: [], bevel: gapMax > 2 && random() < .6 ? 1 + .5 * random() : 0, top: Math.floor(random() * 6) };
        // tall ones step in near the top
        let c0 = 0, c1 = cols, r0 = 0;
        const steps = rows > base * .8 && cols > 8 ? (random() < .72 ? 1 + (random() < .45) : 0) : 0;
        for (let i = 0; i < steps; i++) {
          const until = Math.round(rows * (mid && gapMax < 2 ? mix(.90, .96, random()) : steps === 1 ? mix(.74, .9, random()) : i ? mix(.84, .92, random()) : mix(.62, .76, random())));
          if (until - r0 < 3) continue;
          b.tiers.push({ c0, c1, r0, r1: until });
          const cut = 1 + Math.floor(random() * (cols > 13 ? 3 : 2)), lean = random();
          if (lean > .25) c0 += cut; if (lean < .75) c1 -= cut;
          r0 = until;
        }
        b.tiers.push({ c0, c1, r0, r1: rows });
        list.push(b);
        x += w + (mid && gapMax < 2 ? .1 + .35 * random() : mix(gapMin, gapMax, random()));
      }
    };
    row(-66, 7, 12, 3, 13, 1.0, 1.66, 2, 1.5);
    row(-44, 8, 17, .3, 1.5, .86, 1.24, 2, 1.2);
    row(-22, 7, 14, 5, 19, .50, .92, 1, 1);
    row(0, 7, 14, 8, 28, .18, .46, 0, 1);
    return list;
  }

  const FOOT = 3.4;
  const LID = .8;

  // Every window the first camera can really see, so none of the 10,000 hides behind another tower.
  function visible(list, eye) {
    const out = [];
    for (const b of list) {
      const over = list.filter(o => o.z > b.z + .5);
      for (const q of b.tiers) for (let r = q.r0; r < q.r1; r++) for (let c = q.c0; c < q.c1; c++) {
        const x = b.x + (c + .5) * CELL[0], y = FOOT + (r + .5) * CELL[1], z = b.z, s = plan.distance / (eye.z - z);
        if (Math.abs(x * s) > plan.width * .497) continue;
        let seen = true;
        for (const o of over) {
          const t = (o.z - z) / (eye.z - z), px = x + (eye.x - x) * t, py = y + (eye.y - y) * t;
          const e = .4 + o.bevel;
          if (px < o.x - e || px > o.x + o.cols * CELL[0] + e) continue;
          for (const k of o.tiers) if (px > o.x + k.c0 - e && px < o.x + k.c1 + e && py < FOOT + k.r1 * CELL[1] + LID + .45) { seen = false; break; }
          if (!seen) break;
        }
        if (seen) out.push([x, y, z, b.at, r, b.type]);
      }
    }
    return out;
  }

  function town() {
    const eye = { x: 0, y: plan.tall * .16, z: plan.distance };
    let scale = 1.12, list, seen;
    for (let i = 0; i < 14; i++) {
      list = buildings(scale, randomFrom(41));
      seen = visible(list, eye);
      if (seen.length >= N && seen.length < N * 1.012) break;
      scale *= Math.pow(N * 1.005 / seen.length, .95);
    }
    if (seen.length < N) { list = buildings(scale * 1.03, randomFrom(41)); seen = visible(list, eye); }
    // the few left over are lobbies: the lowest windows, which stay out of the count
    seen.sort((a, b) => b[1] - a[1]);
    return { list, panes: seen.slice(0, N), eye };
  }

  let tips = [];
  function wallMesh(list) {
    tips = [];
    const pos = [], nor = [], cell = [], kind = [], sink = [];
    const quad = (a, b, c, d, n, w, h, k, s) => {
      for (const [p, q] of [[a, [0, 0]], [b, [w, 0]], [c, [w, h]], [a, [0, 0]], [c, [w, h]], [d, [0, h]]]) { pos.push(...p); nor.push(...n); cell.push(...q); kind.push(...k); sink.push(s); }
    };
    const box = (x0, x1, y0, y1, z, deep, k, s, fx, fy) => {
      const z1 = z - deep, w = fx || (x1 - x0) / CELL[0], h = fy || (y1 - y0) / CELL[1], d = Math.round(deep / CELL[0]);
      quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], w, h, k, s);
      quad([x1, y0, z], [x1, y0, z1], [x1, y1, z1], [x1, y1, z], [1, 0, 0], d, h, k, s);
      quad([x0, y0, z1], [x0, y0, z], [x0, y1, z], [x0, y1, z1], [-1, 0, 0], d, h, k, s);
      quad([x0, y1, z], [x1, y1, z], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], w, d, k, s);
    };
    const face = (pts, n, cells, k, s) => { for (let i = 1; i < pts.length - 1; i++) for (const j of [0, i, i + 1]) { pos.push(...pts[j]); nor.push(...n); cell.push(...cells[j]); kind.push(...k); sink.push(s); } };
    // a wall cut at an angle on both corners, so each tower shows a side that catches the light
    const bevelled = (x0, x1, y0, y1, z, deep, e, k, s, fx, fy) => {
      const q = Math.SQRT1_2, z1 = z - e, bare = [k[0], k[1], k[2], 2], up = y1 - y0;
      quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], fx, fy, k, s);
      quad([x1, y0, z], [x1 + e, y0, z1], [x1 + e, y1, z1], [x1, y1, z], [q, 0, q], 1, up, bare, s);
      quad([x0 - e, y0, z1], [x0, y0, z], [x0, y1, z], [x0 - e, y1, z1], [-q, 0, q], 1, up, bare, s);
      quad([x1 + e, y0, z1], [x1 + e, y0, z - deep], [x1 + e, y1, z - deep], [x1 + e, y1, z1], [1, 0, 0], deep, fy, k, s);
      quad([x0 - e, y0, z - deep], [x0 - e, y0, z1], [x0 - e, y1, z1], [x0 - e, y1, z - deep], [-1, 0, 0], deep, fy, k, s);
      face([[x0 - e, y1, z1], [x0, y1, z], [x1, y1, z], [x1 + e, y1, z1], [x1 + e, y1, z - deep], [x0 - e, y1, z - deep]], [0, 1, 0], Array(6).fill([0, 0]), bare, s);
    };
    const crown = (b, x0, x1, y, z, deep, k, s) => {
      const w = x1 - x0, m = (x0 + x1) / 2, lit = [k[0], k[1], k[2], 3], bare = [k[0], k[1], k[2], 2];
      const needle = (x, y0, tall, zz) => { if (b.mid) tall *= .62; box(x - .40, x + .40, y0, y0 + tall * .42, zz, .8, bare, s); box(x - .12, x + .12, y0 + tall * .42, y0 + tall, zz, .24, bare, s); tips.push([x, y0 + tall + .3, zz]); };
      const sort = b.layer === 2 ? b.top : b.layer === 1 ? (b.mid ? 7 : [0, 2, 4, 0, 6, 0][b.top]) : 6;
      if (sort === 7) return;                               // in front of the letters, roofs stay flat
      if (sort === 1) {                                     // steps up to a spire
        let yy = y, at = [[.15, .85, 3.2], [.28, .72, 3.6], [.40, .60, 4.2]];
        for (const [p, q, h] of at) { box(x0 + w * p, x0 + w * q, yy, yy + h, z - deep * p * .8, deep * (q - p), lit, s, q - p, h); yy += h; }
        needle(m, yy, 9 + 9 * b.tone, z - deep * .5);
      } else if (sort === 2) {                              // one long slope
        const h = Math.min(w * .75, 11), l = b.tone > .5, a = l ? h : 1, c = l ? 1 : h, z1 = z - deep * .8, n = Math.hypot(w, h - 1), up = [(a > c ? 1 : -1) * (h - 1) / n, w / n, 0];
        const G = [k[0], k[1], k[2], 4];
        face([[x0, y, z], [x1, y, z], [x1, y + c, z], [x0, y + a, z]], [0, 0, 1], [[0, 0], [w, 0], [w, c], [0, a]], G, s);
        face([[x0, y + a, z], [x1, y + c, z], [x1, y + c, z1], [x0, y + a, z1]], up, [[0, 9], [1, 9], [1, 9], [0, 9]], bare, s);
      } else if (sort === 3) {                              // a pyramid
        const h = Math.min(w * .9, 13), z1 = z - deep * .9, top = [m, y + h, (z + z1) / 2], dz = (z - z1) / 2, n = Math.hypot(h, dz), q = Math.hypot(h, w / 2);
        face([[x0, y, z], [x1, y, z], top], [0, dz / n, h / n], [[0, 0], [w, 0], [w / 2, h]], lit, s);
        face([[x1, y, z], [x1, y, z1], top], [h / q, w / 2 / q, 0], [[0, 0], [1, 0], [1, h]], lit, s);
        face([[x0, y, z1], [x0, y, z], top], [-h / q, w / 2 / q, 0], [[0, 0], [1, 0], [1, h]], lit, s);
        needle(m, y + h - .6, 5 + 5 * b.type, top[2]);
      } else if (sort === 4) {                              // blades that run past the roof
        const h = 3.5 + 3.5 * b.tone;
        box(x0 + w * .12, x1 - w * .12, y, y + h * .7, z - deep * .25, deep * .5, lit, s, 1, h);
        for (let x = x0; x <= x1 + .01; x += Math.max(1, w / 10)) box(x - .14, x + .14, y, y + h, z, .5, bare, s);
      } else if (sort === 6) {                              // a water tank on legs
        if (w > 6 && b.crown > .35 && Math.abs(m) > plan.width * .33) {
          const c = x0 + w * (.25 + .5 * b.tone), R = 1.15, yy = y + 1.3;
          for (const d of [-.8, .7]) box(c + d, c + d + .16, y, yy, z - 2, .16, bare, s);
          for (let i = 0; i < 6; i++) { const a = i * Math.PI / 6, e = a + Math.PI / 6, p = t => [c - Math.cos(t) * R, z - 2 + Math.sin(t) * R], A = p(a), E = p(e), n = [-Math.cos(a + .26), 0, Math.sin(a + .26)];
            quad([A[0], yy, A[1]], [E[0], yy, E[1]], [E[0], yy + 2.3, E[1]], [A[0], yy + 2.3, A[1]], n, 1, 2.3, bare, s);
            face([[A[0], yy + 2.3, A[1]], [E[0], yy + 2.3, E[1]], [c, yy + 3.3, z - 2]], [n[0] * .6, .8, n[2] * .6], [[0, 9], [0, 9], [0, 9]], bare, s); }
        }
      } else {                                              // plant rooms, and a mast on some
        const r1 = .16 + .22 * b.crown, r2 = .56 + .3 * b.tone, h = 1.4 + 2.2 * b.tone;
        box(x0 + w * r1, x0 + w * r2, y, y + h, z - deep * .3, deep * .4, bare, s);
        if (sort === 5) needle(x0 + w * (r1 + r2) / 2, y + h, 8 + 13 * b.type, z - deep * .5);
      }
    };
    for (const b of list) {
      const haze = b.haze != null ? b.haze : clamp(-b.z / 66, 0, 1) * .34 + .04 * b.tone, k = [b.type, b.tone, haze, 0], w = b.cols * CELL[0], e = b.bevel || 0;
      const tip = b.tiers[b.tiers.length - 1], sunk = FOOT + b.rows * CELL[1] + 30;
      box(b.x - .22 - e, b.x + w + .22 + e, 0, FOOT, b.z + .25, b.deep + .5, [b.type, b.tone, haze, 2], sunk);
      b.tiers.forEach((q, i) => {
        const x0 = b.x + q.c0, x1 = b.x + q.c1, y0 = FOOT + q.r0 * CELL[1], y1 = FOOT + q.r1 * CELL[1], deep = b.deep - i * 1.6;
        if (e) bevelled(x0, x1, y0, y1, b.z, deep, e, k, sunk, q.c1 - q.c0, q.r1 - q.r0);
        else box(x0, x1, y0, y1, b.z, deep, k, sunk, q.c1 - q.c0, q.r1 - q.r0);
        box(x0 - .12 - e * .8, x1 + .12 + e * .8, y1, y1 + LID, b.z + .12, deep + .24, [b.type, b.tone, haze, 1], sunk);
      });
      if (b.haze == null) crown(b, b.x + tip.c0, b.x + tip.c1, FOOT + b.rows * CELL[1] + LID, b.z, b.deep - (b.tiers.length - 1) * 1.6, k, sunk);
      else if (b.crown > .6) { const x = b.x + w * (.3 + .4 * b.tone), y = FOOT + b.rows * CELL[1]; box(x - 2, x + 2, y, y + 4, b.z, 4, k, sunk); if (b.crown > .8) box(x - .3, x + .3, y, y + 16, b.z, .6, k, sunk); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('aCell', new T.Float32BufferAttribute(cell, 2));
    g.setAttribute('aKind', new T.Float32BufferAttribute(kind, 4));
    g.setAttribute('aSink', new T.Float32BufferAttribute(sink, 1));
    return g;
  }

  // Low buildings far behind, no windows, only haze. They give the night its depth.
  function farMesh(random) {
    const list = [];
    for (let layer = 0; layer < 2; layer++) {
      const z = -120 - layer * 70, grow = 1 - z / plan.distance, span = plan.width * 1.25 * grow;
      for (let x = -span; x < span;) {
        const cols = Math.round(9 + random() * 20);
        const out = clamp(Math.abs(x) / span, 0, 1), rows = Math.round(10000 / plan.cols * (.34 + random() * .62 * (1 - .55 * out)) * (layer ? .80 : .66) * grow * (1 - .5 * out));
        list.push({ x, z, cols, rows, deep: 8, layer: 2, haze: layer ? .93 : .82, type: random(), tone: random(), crown: random(), tiers: [{ c0: 0, c1: cols, r0: 0, r1: rows }] });
        x += cols + random() * 6;
      }
    }
    return wallMesh(list);
  }

  const raw = (s, uniforms, more) => new T.RawShaderMaterial(Object.assign({ glslVersion: T.GLSL3, vertexShader: s.vertex, fragmentShader: s.fragment, uniforms }, more));
  const plane = () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; };

  let living = null, panes, order, second, light, aim, speed, lightAttr, toAttr, crowd = null;

  function build() {
    const made = town(), random = randomFrom(7);
    main = new T.Scene();
    const add = (g, m, order_) => { const x = new T.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order_; main.add(x); return x; };
    sky = add(plane(), raw(S.sky, u, { depthWrite: false, depthTest: false }), 0);
    far = add(farMesh(randomFrom(5)), raw(S.wall, Object.assign({}, u, { uSink: { value: 0 } }), { side: T.DoubleSide }), 1); // the far shore never sinks
    walls = add(wallMesh(made.list), raw(S.wall, u, { side: T.DoubleSide }), 2);
    const masts = tips;

    panes = made.panes; hers = -1;
    const g = new T.InstancedBufferGeometry(), q = [-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, -.5, 0, .5, .5, 0, -.5, .5, 0];
    g.setAttribute('position', new T.Float32BufferAttribute(q, 3));
    const at = new Float32Array(N * 3), seed = new Float32Array(N * 4);
    panes.forEach((p, i) => { at.set([p[0], p[1], p[2] + .07], i * 3); seed.set([random(), random(), random(), random()], i * 4); });
    light = new Float32Array(N * 4); aim = new Float32Array(N * 4); speed = new Float32Array(N);
    for (let i = 0; i < N; i++) { aim[i * 4 + 3] = light[i * 4 + 3] = .10; speed[i] = 2.2 + 5 * random(); }
    g.setAttribute('iPos', new T.InstancedBufferAttribute(at, 3));
    g.setAttribute('iTo', toAttr = new T.InstancedBufferAttribute(new Float32Array(at), 3));
    const shape = new Float32Array(N * 2); panes.forEach((p, i) => shape.set(shapeOf(p[5]), i * 2));
    g.setAttribute('iShape', new T.InstancedBufferAttribute(shape, 2));
    g.setAttribute('iSeed', new T.InstancedBufferAttribute(seed, 4));
    g.setAttribute('iLight', lightAttr = new T.InstancedBufferAttribute(light, 4));
    lightAttr.setUsage(T.DynamicDrawUsage);
    g.instanceCount = N;
    u.uCell.value = new T.Vector2(...PANE);
    windows = add(g, raw(S.pane, u, { side: T.DoubleSide }), 3);

    // who is who: one random order, so nobody can read anything into which window it is
    order = Int32Array.from({ length: N }, (_, i) => i);
    for (let i = N - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }

    // stars
    const sg = new T.BufferGeometry();
    sg.setAttribute('position', new T.BufferAttribute(new Float32Array(2), 2)); sg.boundingSphere = new T.Sphere();
    stars = new T.Points(sg, raw(S.star, Object.assign({}, u, su), { depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor }));
    stars.frustumCulled = false; stars.renderOrder = .5; stars.visible = false;
    main.add(stars);

    const wg = new T.BufferGeometry(), R = plan.width * 3, near = plan.distance * 2.4;
    wg.setAttribute('position', new T.Float32BufferAttribute([-R, 0, near, R, 0, near, R, 0, -900, -R, 0, near, R, 0, -900, -R, 0, -900], 3));
    water = add(wg, raw(S.water, u), 4);
    living = root.CityLife.make(T, plan, u, raw, S, masts, randomFrom(11));
    for (const m of living.all) main.add(m);
    u.uFrame.value.set(pose('front').y * plan.tall, plan.distance, plan.width, plan.tall);
  }

  /* ---------- camera ---------- */

  // shift moves the picture up or down without tilting, so the towers stay straight
  const POSES = {
    front: { x: 0, y: .16, z: 1, shift: .25 },
    low: { x: 0, y: .05, z: 1, shift: .34 },
    story: { x: 0, y: .14, z: 1.04, shift: .46 },
    sky: { x: 0, y: .10, z: 2.05, shift: .84 },
    line: { x: 0, y: .10, z: 1.62, shift: .78 },
    chart: { x: 0, y: .12, z: 1.02, shift: .58 },
    water: { x: 0, y: .05, z: 1.6, shift: .46 },
    wide: { x: 0, y: .12, z: 1.34, shift: .62 },
    billboard: { x: 0, y: .12, z: 1.22, shift: .46, side: .375 },
    own: { x: 0, y: .12, z: 1.62, shift: .74, side: .36 }
  };
  const NARROW = { front: { shift: -.10 }, story: { shift: .30 }, sky: { shift: .70, z: 1.7 }, line: { shift: .55, z: 1.4 }, chart: { shift: .46 }, wide: { shift: .62, z: 1.9 }, water: { shift: .62, z: 1.9 }, own: { shift: -.12, z: 1.5, side: 0 }, billboard: { shift: -.32, z: 1.5, side: 0 } };
  const cam = { x: 0, y: .16, z: 1, shift: .30, side: 0, sway: 1 };
  let letGo = 0, camFrom = null, camTo = null, camT = 1, camFor = 1.8, tiltX = 0, tiltY = 0, aimX = 0, aimY = 0;
  const pose = name => Object.assign({ side: 0, sway: 1 }, POSES[name] || POSES.front, wide < .9 ? NARROW[name] : null);
  function go(name, seconds) {
    if (typeof name === 'string' && u.uPick.value >= 0) letGo = .8;
    const p = typeof name === 'string' ? pose(name) : name;
    camFrom = Object.assign({}, cam); camTo = p; camT = 0; camFor = calm.matches ? .01 : seconds == null ? 2.2 : seconds || .01;
  }
  function place() {
    const e = camera.position;
    e.set((cam.x + tiltX * .018 * cam.sway) * plan.width, Math.max(1.5, (cam.y + tiltY * .012 * cam.sway) * plan.tall), cam.z * plan.distance);
    camera.rotation.set(0, 0, 0);
    camera.aspect = W / H;
    camera.fov = plan.fov * (wide !== W / H ? 1 : 1);
    camera.near = 1; camera.far = 4000;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[9] = cam.shift;      // lens shift
    camera.projectionMatrix.elements[8] = -cam.side;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    u.uEye.value.copy(e);
    u.uHorizon.value = -cam.shift;
  }

  /* ---------- one window ---------- */

  // The window nearest a point on screen, 0 to 1 from the top left
  function paneAt(px, py) {
    let best = -1, bd = .022;
    const v = new T.Vector3();
    for (let i = 0; i < N; i++) { const p = panes[i]; v.set(p[0], p[1], p[2]).project(camera); const d = Math.hypot(((v.x + 1) / 2 - px) * wide, (1 - v.y) / 2 - py); if (d < bd) { bd = d; best = i; } }
    return best;
  }
  // The woman the page opens on: one window in the front row, the same one every time
  let hers = -1;
  function her() {
    if (hers < 0) {
      let bd = 1e9;
      panes.forEach((p, i) => { const s = shapeOf(p[5]), d = Math.hypot(p[0] / plan.width - (wide < .9 ? .0 : .07), (p[1] / plan.tall - .22) * .8) + Math.abs(s[0] / s[1] - .78) * .4 - p[2] * .004; if (d < bd) { bd = d; hers = i; } });
      u.uHer.value = hers; u.uHerSeed.value.set(.62, .28, .34, .4622);
    }
    return hers;
  }
  // Front windows near a place on the first camera's picture, for lights that have to be found
  function closeTo(x, y) { let best = -1, bd = 1e9; panes.forEach((p, i) => { const d = Math.hypot(p[0] / plan.width - x, p[1] / plan.tall - y) - p[2] * .004; if (d < bd && i !== hers) { bd = d; best = i; } }); return best; }
  const tipOf = i => { const p = panes[i]; return project(p[0], p[1] + shapeOf(p[5])[1] * .5, p[2]); };
  // Everyone dark but these: [[window, gold, red, white], ...]
  function few(list) { dark(); state = { type: 'few' }; for (const [i, g, r, w, l] of list) setAim(i, g || 0, r || 0, w || 0, l || 0); }
  // Fly up to a window and look in
  function visit(i, seconds, aside) {
    const p = panes[i], tall = shapeOf(p[5])[1], back = tall / (wide < .9 ? .34 : clamp(.49 + .23 * tall, .6, .74)) / 2 / Math.tan(plan.fov * Math.PI / 360);
    u.uPick.value = i; u.uPickZ.value = p[2]; u.uPickAt.value.set(p[0], p[1], ...shapeOf(p[5]));
    if (who(i) === 'fine') aim[i * 4 + 3] = 1;                 // leave a light on
    go({ x: p[0] / plan.width, y: p[1] / plan.tall, z: (p[2] + back) / plan.distance, shift: wide < .9 ? -.22 : -.02, side: wide < .9 ? 0 : aside || .30, sway: .012, closer: back * .09 / plan.distance, held: 0 }, seconds == null ? 2.6 : seconds);
  }
  // Who lives there: 'changed', 'still' or 'fine'
  function who(i) { const a = i * 4; return aim[a] > .2 || aim[a] < 0 || state.kind === 'harmed' && aim[a + 1] > .5 ? 'changed' : aim[a + 1] > 0 ? 'still' : 'fine'; }

  // One near the middle, for the keyboard
  function find(what) { let best = -1, bd = 1e9; for (let i = 0; i < N; i++) if (who(i) === what) { const d = Math.hypot(panes[i][0], panes[i][1] - plan.tall * .18); if (d < bd) { bd = d; best = i; } } return best; }

  /* ---------- light ---------- */

  let signMask = null, state = { type: 'dark' };
  const setAim = (i, g, r, w, l) => { const k = i * 4; aim[k] = g; aim[k + 1] = r; aim[k + 2] = w; aim[k + 3] = l; };

  // Which windows make the letters, as the first camera sees them
  function spell(text) {
    const c = document.createElement('canvas'), w = c.width = 1200, h = c.height = Math.round(1200 / wide), x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const want = wide < .9 ? .88 : .62;
    x.font = '900 400px "Schibsted Grotesk", "Arial Black", sans-serif';
    const size = Math.min(400 * want * w / x.measureText(text).width, h * (wide < .9 ? .30 : .46));
    x.font = `900 ${size}px "Schibsted Grotesk", "Arial Black", sans-serif`;
    const P = pose('front'), eye = { y: P.y * plan.tall, z: plan.distance };
    const toY = (y, z) => { const s = plan.distance / (eye.z - z); return h / 2 - ((y - eye.y) * s / plan.tall * 2 - 0) * h / 2; };
    const baseY = toY(wide < .9 ? 9 : 7.5, -30);
    x.fillText(text, w / 2, baseY);
    if (u.uSign.value) u.uSign.value.dispose();
    u.uSign.value = new T.CanvasTexture(c); u.uSign.value.generateMipmaps = true; u.uSign.value.minFilter = 1008; // mipmaps: the blurred ones are the glow
    const d = x.getImageData(0, 0, w, h).data, on = new Uint8Array(N);
    panes.forEach((p, i) => {
      const s = plan.distance / (eye.z - p[2]), sx = Math.round(w / 2 + p[0] * s / plan.width * w), sy = Math.round(toY(p[1], p[2]));
      on[i] = sx >= 0 && sy >= 0 && sx < w && sy < h && d[(sy * w + sx) * 4] > 120 ? 1 : 0;
    });
    return { text, on };
  }
  function sign(text) {
    if (!gl) return;
    if (!signMask || signMask.text !== text) signMask = spell(text);
    state = { type: 'sign', text };
    for (let i = 0; i < N; i++) signMask.on[i] ? setAim(i, .12, 0, 1.75, 0) : setAim(i, 0, 0, 0, .07);
  }

  function people(p) {
    if (!gl) return;
    const still = clamp(Math.round(p.still || 0), 0, N), changed = clamp(Math.round(p.changed || 0), 0, N - still), maybe = clamp(Math.round(p.maybe || 0), 0, N - still - changed);
    state = { type: 'people', still, changed, maybe, kind: p.kind || 'helped' };
    // a handful of people has to be findable among 10,000
    const few = n => 1 + 3.2 * Math.exp(-n / 260), harmed = state.kind === 'harmed', plain = state.kind === 'neutral' || state.kind === 'have';
    // and when thousands are lit, the sick step back so the two colors don't run together
    const many = ease(clamp((changed + still - 900) / 5000, 0, 1)), g = 1.2 * few(changed + maybe) * mix(1, .86, many), r = .44 * few(still) * mix(1, .58, many);
    for (let k = 0; k < N; k++) {
      const i = order[k];
      if (k < changed) harmed ? setAim(i, 0, 1.5 * few(changed), 0, 0) : plain ? setAim(i, 0, 0, .9 * few(changed), 0) : setAim(i, g, 0, 0, 0);
      else if (k < changed + maybe) setAim(i, -1, harmed ? 1 : 0, 0, 0); // these flicker: the range says maybe
      else if (k < changed + maybe + still) harmed || state.kind === 'have' ? setAim(i, .10, .17, 0, .02) : setAim(i, 0, r, 0, 0);
      else setAim(i, 0, 0, 0, .085);
    }
  }
  const dark = () => { state = { type: 'dark' }; for (let i = 0; i < N; i++) setAim(i, 0, 0, 0, .085); };

  function shine(dt, now) {
    const f = calm.matches ? 1 : 0;
    const few = state.type === 'people' ? 1 + 3.2 * Math.exp(-(state.changed + state.maybe) / 260) : 1;
    for (let i = 0, k = 0; i < N; i++, k += 4) {
      const a = f || 1 - Math.exp(-dt * speed[i]);
      let g = aim[k], r = aim[k + 1];
      if (g < 0) { const on = Math.sin(now * 1.7 + i * 12.9) > -.1 || f ? 1 : .12; if (r) { g = 0; r = 1.1 * few * on; } else { g = .62 * few * on; } }
      light[k] += (g - light[k]) * a; light[k + 1] += (r - light[k + 1]) * a;
      light[k + 2] += (aim[k + 2] - light[k + 2]) * a; light[k + 3] += (aim[k + 3] - light[k + 3]) * a;
    }
    lightAttr.needsUpdate = true;
  }

  /* ---------- the sky of results ---------- */

  let span = [0, 1], field = null;
  const skyWant = { uShow: 0, uBorn: 0, uSweep: 0, uFlat: 0, uFew: 0 }, skyRate = { uShow: 1.6, uBorn: .42, uSweep: .40, uFlat: .55, uFew: 1.2 };
  const line01 = { uBorn: 1, uSweep: 1, uFlat: 1, uFew: 1, uShow: 1 };
  const flatT = { v: 0 };
  let archAt = '', archLeft = -1;
  // left is where the free part of the screen starts, from -1 to 1, when a card covers the rest
  function archShape(name, left) {
    const tall = wide < .9;
    archAt = name = name == null ? archAt : name;
    if (name === 'own') {                                  // beside the card, or above it on a phone
      archLeft = left == null ? archLeft : Math.min(left, .5);
      const from = Math.max(archLeft, -.205), half = (.925 - from) / 2.26;
      su.uArch.value.set(tall ? 0 : (from + .925) / 2, tall ? .36 : -.34, tall ? .84 : half, tall ? .42 : .98); su.uAngles.value.set(.16, Math.PI - .16, tall ? .15 : .145, 0);
      su.uLine.value.set(tall ? -.84 : from + .045, tall ? .84 : .9, tall ? .64 : .46, tall ? .12 : .2);
      return;
    }
    // On a screen taller than it's wide the words stand above, so the arch takes the room that's left under them
    const top = tall && City.clearTop ? 1 - 2 * City.clearTop : .245, high = clamp((top + .34) / 1.17, .2, .72);
    su.uArch.value.set(0, tall ? -.34 : -.58, tall ? .84 : .87, tall ? high : 1.20);
    su.uAngles.value.set(tall ? .10 : .26, Math.PI - (tall ? .10 : .26), tall ? .17 : .155, 0);
    su.uLine.value.set(tall ? -.84 : -.80, tall ? .84 : .80, tall ? (City.clearTop ? Math.max(-.42, top - (City.lineRoom || .27)) : .02) : -.02, tall ? (H < 720 ? .10 : .13) : .19);
  }
  function setSky(points, options) {
    if (!gl) return;
    const { c, t, nc, nt, n } = points, pos = new Float32Array(n * 2), seed = new Float32Array(n), random = randomFrom(3);
    let lo = Infinity, hi = -Infinity, rl = Infinity, rh = -Infinity;
    const scale = 10000;
    for (let i = 0; i < n; i++) {
      const a = c[i] / nc, b = t[i] / nt, h = Math.abs(a - b) * scale, r = a ? b / a : 1;
      pos[i * 2] = h; pos[i * 2 + 1] = r; seed[i] = random();
      if (h < lo) lo = h; if (h > hi) hi = h; if (r < rl) rl = r; if (r > rh) rh = r;
    }
    const mid = (rl + rh) / 2, hw = Math.max((rh - rl) / 2, 1e-9);
    for (let i = 0; i < n; i++) pos[i * 2 + 1] = -(pos[i * 2 + 1] - mid) / hw;
    span = [lo, hi];
    field = { points, pos, n, lo, hi };
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 2));
    g.setAttribute('aSeed', new T.BufferAttribute(seed, 1));
    g.setAttribute('aGone', new T.BufferAttribute(new Uint8Array(n), 1));
    g.boundingSphere = new T.Sphere();
    stars.geometry.dispose(); stars.geometry = g;
    su.uSpan.value.set(lo, hi); su.uZoom.value.set(lo, hi);
    su.uPx.value = (n > 200000 ? 1.35 : n > 60000 ? 1.7 : 2.4) * ratio * clamp(Math.sqrt(W * H / 1.3e6), .7, 1.3);
    su.uLum.value = clamp(Math.sqrt(60000 / n) * Math.sqrt(W * H / 1.3e6), .16, 1.1);
    for (const k of ['uBorn', 'uSweep', 'uFlat', 'uFew']) su[k].value = skyWant[k] = 0;
    skyWant.uShow = 1; skyWant.uBorn = 1;
    if (options && options.instant || calm.matches) su.uBorn.value = su.uShow.value = 1;
    return { low: lo, high: hi };
  }
  function keep(bytes) {
    if (!gl || !field) return;
    const g = stars.geometry.attributes.aGone;
    let lo = Infinity, hi = -Infinity, n = 0;
    for (let i = 0; i < field.n; i++) { const gone = bytes ? bytes[i] > 0 : false; g.array[i] = gone ? 1 : 0; if (!gone) { n++; const h = field.pos[i * 2]; if (h < lo) lo = h; if (h > hi) hi = h; } }
    g.needsUpdate = true;
    skyWant.uSweep = bytes ? 1 : 0; skyWant.uFew = !bytes || n === field.n ? 0 : n < 5000 ? 1 : .75 * Math.sqrt(5000 / n); // the fewer are left, the brighter each one
    if (!bytes) { su.uSweep.value = 0; skyWant.uFlat = 0; }
    return { n, low: lo, high: hi };
  }
  // Unroll the arch into a straight line between two numbers of people
  function unroll(from, to) { su.uZoom.value.set(from, to); skyWant.uFlat = 1; }
  const roll = () => { skyWant.uFlat = 0; };
  const hideSky = () => { skyWant.uShow = 0; };
  // Where a number of people sits on screen, 0 to 1 from the top left
  function skyPoint(helped, dev) {
    const A = su.uArch.value, G = su.uAngles.value, L = su.uLine.value, Z = su.uZoom.value;
    const s = (helped - span[0]) / Math.max(span[1] - span[0], 1e-3), a = mix(G.x, G.y, s), r = 1 + (dev || 0) * G.z, f = ease(su.uFlat.value);
    const x = mix(A.x - Math.cos(a) * A.z * r, mix(L.x, L.y, (helped - Z.x) / (Z.y - Z.x)), f), y = mix(A.y + Math.sin(a) * A.w * r, L.z + (dev || 0) * L.w, f);
    return [(x + 1) / 2, (1 - y) / 2];
  }
  function starAt(px, py) {
    if (!field) return null;
    let best = null, bd = .03;
    const nx = px * 2 - 1, ny = 1 - py * 2, L = su.uLine.value, A = su.uArch.value, G = su.uAngles.value, Z = su.uZoom.value, f = su.uFlat.value > .5, gone = stars.geometry.attributes.aGone.array;
    for (let i = 0; i < field.n; i++) {
      if (gone[i] && su.uSweep.value > .5) continue;
      const h = field.pos[i * 2], d = field.pos[i * 2 + 1];
      let x, y;
      if (f) { x = mix(L.x, L.y, (h - Z.x) / (Z.y - Z.x)); y = L.z + d * L.w; }
      else { const a = mix(G.x, G.y, (h - span[0]) / (span[1] - span[0])), r = 1 + d * G.z; x = A.x - Math.cos(a) * A.z * r; y = A.y + Math.sin(a) * A.w * r; }
      const e = Math.hypot((x - nx) * wide, y - ny);
      if (e < bd) { bd = e; best = i; }
    }
    return best == null ? null : { c: field.points.c[best], t: field.points.t[best], nc: field.points.nc, nt: field.points.nt, helped: field.pos[best * 2], dev: field.pos[best * 2 + 1] };
  }

  /* ---------- ten thousand trials ---------- */

  // Each window flies to its trial's place in a bar. value(i) is a share of the true number.
  let moveWant = 0, moveRate = .36, sinkWant = 0;
  const chart = { low: .4, high: 1.6, bins: 61, top: 0 };
  function trials(value, paint) {
    const B_ = chart.bins, count = new Int32Array(B_), slot = new Int32Array(N), bin = new Int16Array(N);
    for (let i = 0; i < N; i++) { const v = value(i); bin[i] = v == null || !isFinite(v) ? -1 : clamp(Math.floor((v - chart.low) / (chart.high - chart.low) * B_), 0, B_ - 1); if (bin[i] >= 0) slot[i] = count[bin[i]]++; }
    const most = Math.max(...count), width = plan.width * .80, each = width / B_;
    const high = plan.tall * (wide < .9 ? .24 : .42), across = Math.max(1, Math.min(8, Math.ceil(Math.sqrt(most * each / high / 1.3))));
    const sx = each / (across + .6), sy = Math.min(high / Math.ceil(most / across), sx * 1.4);
    const to = toAttr.array;
    // start the next flight from wherever each window is now
    if (u.uMove.value > .5) { windows.geometry.attributes.iPos.array.set(to); windows.geometry.attributes.iPos.needsUpdate = true; }
    u.uMove.value = 0;
    for (let i = 0; i < N; i++) {
      const k = i * 3;
      if (bin[i] < 0) { to[k] = 0; to[k + 1] = -40; to[k + 2] = 0; continue; }
      to[k] = -width / 2 + bin[i] * each + (slot[i] % across + .8) * sx;
      to[k + 1] = 2 + (Math.floor(slot[i] / across) + .5) * sy; to[k + 2] = 0;
    }
    toAttr.needsUpdate = true;
    u.uBig.value = Math.min(sx * .82 / PANE[0], sy * .86 / PANE[1]);
    chart.top = most; chart.width = width; chart.rows = sy * Math.ceil(most / across);
    moveWant = 1; sinkWant = 1;
    state = { type: 'trials' };
    for (let i = 0; i < N; i++) { const p = paint ? paint(i) : 0; p === 1 ? setAim(i, .85, 0, 0, 0) : p === 2 ? setAim(i, 0, .9, 0, 0) : p === 3 ? setAim(i, 0, 0, .55, 0) : setAim(i, 0, 0, 0, .8); }
    return chart;
  }
  function home() {
    if (state.type !== 'trials' && u.uMove.value === 0) { sinkWant = 0; return; }
    const at = windows.geometry.attributes.iPos;
    if (u.uMove.value > .5) at.array.set(toAttr.array);
    panes.forEach((p, i) => toAttr.array.set([p[0], p[1], p[2] + .07], i * 3));
    at.needsUpdate = toAttr.needsUpdate = true;
    u.uMove.value = 0; moveWant = 1; sinkWant = 0; goingHome = true;
  }
  let goingHome = false;
  const chartPoint = (share, up) => { const x = (share - chart.low) / (chart.high - chart.low) * chart.width - chart.width / 2; return project(x, (up || 0) * chart.rows, 0); };
  function project(x, y, z) { const v = new T.Vector3(x, y, z).project(camera); return [(v.x + 1) / 2, (1 - v.y) / 2]; }

  /* ---------- drawing ---------- */

  let passCam, passScene, passMesh, mats;
  function targets() {
    for (const t of [reflect, film, ...half.flat()]) if (t) t.dispose();
    const w = Math.max(2, Math.round(W * ratio)), h = Math.max(2, Math.round(H * ratio)), o = { type: T.HalfFloatType, depthBuffer: true, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
    const k = quality > 1 ? 2 : 3;
    reflect = new T.WebGLRenderTarget(Math.round(w / k), Math.round(h / k), o);
    film = new T.WebGLRenderTarget(w, h, Object.assign({ samples: quality > 1 ? 4 : 0 }, o));
    half = [];
    let a = w, b = h;
    for (let i = 0; i < (quality ? 6 : 4); i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); const q = Object.assign({}, o, { depthBuffer: false }); half.push([new T.WebGLRenderTarget(a, b, q), new T.WebGLRenderTarget(a, b, q)]); }
    u.uReflect.value = reflect.texture;
  }
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return false;
    W = w; H = h;
    ratio = tired ? .7 : Math.min([1, 1.25, 2][quality], Math.max(1, (root.devicePixelRatio || 1) * (quality > 1 && (root.devicePixelRatio || 1) < 1.5 ? 1.35 : 1)));
    // a big sharp screen has more pixels than the picture needs
    if (!City.fixed && quality > 1) ratio = Math.max(1, Math.min(ratio, Math.sqrt((finer ? 4e6 : 2.2e6) / (W * H))));
    renderer.setPixelRatio(1);
    renderer.setSize(Math.round(W * ratio), Math.round(H * ratio), false);
    u.uAspect.value = W / H; u.uHigh.value = H * ratio;
    targets();
    return true;
  }
  function pass(mat, to) { passMesh.material = mat; renderer.setRenderTarget(to); renderer.render(passScene, passCam); }

  function draw() {
    // the city upside down, for the water to show
    u.uMirror.value = 1; water.visible = false;
    renderer.setRenderTarget(reflect); renderer.render(main, camera);
    u.uMirror.value = 0; water.visible = true;
    renderer.setRenderTarget(film); renderer.render(main, camera);
    let from = film.texture, fw = film.width, fh = film.height;
    half.forEach(([a], i) => { const m = mats.down.uniforms; m.uFrom.value = from; m.uStep.value.set(1 / fw, 1 / fh); m.uFirst.value = i ? 0 : 1; pass(mats.down, a); from = a.texture; fw = a.width; fh = a.height; });
    renderer.autoClear = false;
    for (let i = half.length - 2; i >= 0; i--) {
      const s = half[i + 1][0], m = mats.up.uniforms;
      m.uFrom.value = s.texture; m.uStep.value.set(1 / s.width, 1 / s.height); m.uGain.value = .82;
      pass(mats.up, half[i][0]);
    }
    renderer.autoClear = true;
    const m = mats.film.uniforms;
    m.uFrom.value = film.texture; m.uBloom.value = half[0][0].texture;
    pass(mats.film, null);
  }

  // where the pointer meets the water
  function touchWater(x, y) {
    const v = new T.Vector3(x, y, .5).unproject(camera).sub(camera.position);
    if (v.y > -1e-4) return;
    const t = -camera.position.y / v.y;
    u.uTouch.value.set(camera.position.x + v.x * t, camera.position.z + v.z * t, Math.min(1, u.uTouch.value.z + .12));
  }

  let last = 0, running = false, wantDim = 1, wantDay = 0, wantGlow = 1, frames = 0;
  const near = (v, to, step) => v < to ? Math.min(to, v + step) : Math.max(to, v - step);
  // Keep the picture moving: when frames come slower than about 50 a second, draw a little less. If that doesn't
  // help, the screen itself is slow (a phone saving its battery does that), so put the detail back and leave it
  const levels = [[2, true, false], [2, false, false], [1, false, false], [0, false, false], [0, false, true]];
  let time = 0, count = 0, first = null, settled = false;
  const level = () => levels.findIndex(l => l[0] === quality && l[2] === tired && (quality < 2 || l[1] === finer));
  function setLevel(n) { [quality, finer, tired] = levels[n]; time = count = frames = 0; size(); }
  function pace(dt) {
    time += dt; count++;
    if (settled || count < (time > 1.5 ? 20 : 50)) return;
    const each = time / count, n = level(); time = count = 0;
    if (each < .0205) { first = null; return; }
    if (n < levels.length - 1) { if (!first) first = { n, each }; setLevel(n + 1); return; }
    settled = true;
    if (first && each < .04 && each > first.each * .9) setLevel(first.n);
  }
  function tick(ms) {
    if (!running) return;
    requestAnimationFrame(tick);
    const dtReal = (ms - last) / 1000, dt = clamp(dtReal, 0, .05), now = ms / 1000;
    last = ms;
    // Before drawing: changing the detail resizes the canvas, which clears it, and it has to be filled again in the same frame
    frames++;
    if (!City.fixed && frames > 20 && document.visibilityState === 'visible' && dtReal < .5) pace(dtReal);
    step(dt, now);
    draw();
    for (const f of City.onframe) f(now);
  }
  function step(dt, now) {
    u.uTime.value = now % 1000;
    if (camT < 1) { camT = Math.min(1, camT + dt / camFor); const k = camT < .5 ? 4 * camT ** 3 : 1 - (-2 * camT + 2) ** 3 / 2; for (const a of ['x', 'y', 'z', 'shift', 'side', 'sway']) cam[a] = mix(camFrom[a], camTo[a], k); }
    else if (camTo && camTo.closer && !calm.matches && camTo.held < 12) { camTo.held = Math.min(12, camTo.held + dt); const k = camTo.held / 12; cam.z = camTo.z - camTo.closer * k * k * (3 - 2 * k); } // a slow step closer to a window
    tiltX += (aimX - tiltX) * (1 - Math.exp(-dt * 2)); tiltY += (aimY - tiltY) * (1 - Math.exp(-dt * 2));
    const jump = calm.matches ? 99 : 1;
    for (const k in skyWant) su[k].value = near(su[k].value, skyWant[k], dt * skyRate[k] * jump);
    stars.visible = su.uShow.value > .002 && !!field;
    u.uDay.value = near(u.uDay.value, wantDay, dt * .5 * jump); u.uGlow.value = near(u.uGlow.value, wantGlow, dt * .6 * jump);
    mats.film.uniforms.uDim.value = near(mats.film.uniforms.uDim.value, wantDim, dt * 1.6 * jump);
    mats.film.uniforms.uTime.value = calm.matches ? 0 : now % 10;
    u.uSink.value = ease(clamp(sinkT = near(sinkT, sinkWant, dt * .7 * jump), 0, 1));
    if (moveWant && u.uMove.value < 1) {
      u.uMove.value = Math.min(1, u.uMove.value + dt * moveRate * jump);
      if (u.uMove.value === 1) { moveWant = 0; if (goingHome) { goingHome = false; windows.geometry.attributes.iPos.array.set(toAttr.array); windows.geometry.attributes.iPos.needsUpdate = true; u.uMove.value = 0; u.uBig.value = 1; } }
    }
    u.uSignOn.value = near(u.uSignOn.value, state.type === 'sign' ? 1 : 0, dt * .9 * jump);
    if (letGo > 0 && (letGo -= dt) <= 0) u.uPick.value = -1;
    u.uTouch.value.z = Math.max(0, u.uTouch.value.z - dt * .7);
    living.fleet.forEach((b, i) => { const L = plan.width * 3; u.uBoat.value[i].set(((b.x + u.uTime.value * b.v + L / 2) % L + L) % L - L / 2, b.v, b.z, b.s); });
    shine(dt, now);
    place();
  }
  let sinkT = 0;

  // Without a graphics chip the browser draws 3D in software, a frame every few seconds: those get the flat city.
  function noChip() {
    try {
      const g = document.createElement('canvas').getContext('webgl2'), x = g && g.getExtension('WEBGL_debug_renderer_info'), name = x ? String(g.getParameter(x.UNMASKED_RENDERER_WEBGL)) : '';
      const l = g && g.getExtension('WEBGL_lose_context'); if (l) l.loseContext();
      return !g || /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
    } catch (e) { return true; }
  }
  function start(c, options) {
    canvas = c;
    if (!T || !(options && options.force) && noChip()) return false;
    try {
      renderer = new T.WebGLRenderer({ canvas: c, antialias: false, alpha: false, powerPreference: 'high-performance' });
    } catch (e) { return false; }
    gl = renderer.getContext();
    if (!gl || !(gl instanceof WebGL2RenderingContext) || !gl.getExtension('EXT_color_buffer_half_float') && !gl.getExtension('EXT_color_buffer_float')) { gl = null; return false; }
    renderer.outputColorSpace = T.LinearSRGBColorSpace;
    renderer.toneMapping = 0;
    renderer.setClearColor(0, 1);
    quality = options && options.quality != null ? options.quality : Math.min(innerWidth, innerHeight) < 600 ? 1 : 2; finer = quality > 1;
    City.fixed = options && options.quality != null;
    camera = new T.PerspectiveCamera(plan.fov, 1, 1, 4000);
    u.uEye.value = new T.Vector3(); u.uTouch.value = new T.Vector3(); u.uFrame.value = new T.Vector4(); u.uPickAt.value = new T.Vector4(); u.uHerSeed.value = new T.Vector4(); u.uBoat.value = [0, 1, 2, 3].map(() => new T.Vector4());
    for (const k of ['uArch', 'uAngles', 'uLine']) su[k].value = new T.Vector4();
    su.uSpan.value = new T.Vector2(0, 1); su.uZoom.value = new T.Vector2(0, 1);
    passCam = new T.PerspectiveCamera(); passScene = new T.Scene(); passMesh = new T.Mesh(plane(), null); passMesh.frustumCulled = false; passScene.add(passMesh);
    const flat = { depthTest: false, depthWrite: false };
    mats = {
      down: raw(S.down, { uFrom: { value: null }, uStep: { value: new T.Vector2() }, uFirst: { value: 0 } }, flat),
      up: raw(S.up, { uFrom: { value: null }, uStep: { value: new T.Vector2() }, uGain: { value: 1 } }, Object.assign({ transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor }, flat)),
      film: raw(S.film, { uFrom: { value: null }, uBloom: { value: null }, uTime: { value: 0 }, uBloomGain: { value: .30 }, uDim: { value: 1 }, uAspect: { value: 1 } }, flat)
    };
    lay(c.clientWidth, c.clientHeight);
    Object.assign(cam, pose('front'));
    size(); build(); archShape(); place();
    let w0 = c.clientWidth;
    addEventListener('resize', () => {
      const was = wide, now = c.clientWidth / c.clientHeight;
      if (c.clientWidth === w0 && Math.abs(now - W / H) < .25) { size(); return; }
      w0 = c.clientWidth;
      if (Math.abs(now / was - 1) > .12) { const s = state; lay(c.clientWidth, c.clientHeight); main.clear(); signMask = null; build(); archShape(); Object.assign(cam, pose('front')); if (s.type === 'sign') sign(s.text); else if (s.type === 'people') people(s); if (City.onrebuild) City.onrebuild(); }
      size();
    });
    addEventListener('pointermove', e => { if (e.pointerType === 'touch' || calm.matches) return; aimX = e.clientX / innerWidth * 2 - 1; aimY = 1 - e.clientY / innerHeight * 2; touchWater(aimX, aimY); }, { passive: true });
    document.addEventListener('visibilitychange', () => (document.hidden ? pause() : resume()));
    renderer.compile(main, camera);
    resume();
    return true;
  }
  function resume() { if (running || !gl || City.held) return; running = true; last = performance.now(); requestAnimationFrame(tick); }
  function pause() { running = false; }

  const City = root.City = {
    N, paneAt, visit, her, near: closeTo, few, at: tipOf, who, find, start, pause, resume, go, sign, people, dark, sky: setSky, keep, unroll, roll, hideSky, skyPoint, starAt, trials, home, arch: archShape, chartPoint, project, chart,
    parts: { lay, pose, town, shapeOf, archShape, su, CELL, FOOT, LID },
    onframe: [], onrebuild: null, held: false, fixed: false,
    dim: v => { wantDim = v; }, day: v => { wantDay = v; }, glow: v => { wantGlow = v; },
    now: () => state, field: () => field, plan, cam, step, draw,
    starsInfo: () => ({ count: stars.geometry.attributes.position.count, range: stars.geometry.drawRange.count, pos: field.pos, lum: su.uLum.value }),
    info: () => ({ quality, ratio, panes: panes && panes.length, signed: signMask ? signMask.on.reduce((a, b) => a + b, 0) : 0, calls: renderer && renderer.info.render.calls })
  };
})(window);
