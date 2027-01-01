/*
 * The 3D scene. Every grain is one result that fits the headline.
 *
 * Plain WebGL 2, no library. Positions are sent to the graphics chip once.
 * After that only a few numbers change per frame, and the chip moves the grains.
 * When nothing moves, the picture is refined over a few frames (soft shadows,
 * smooth edges, a little focus blur) and then drawing stops.
 *
 * World units: the ground is z = 0, x runs along the scale, y runs across it.
 */
(function () {
  "use strict";

  // ---------------------------------------------------------------- settings

  var LOOK = {
    ground: [0.925, 0.929, 0.945],      // same as --ground in styles.css
    groundShadow: [0.66, 0.665, 0.81],
    ink: [0.102, 0.106, 0.239],
    // Comparison risk from 0.1% to 100%, as linear light
    ramp: [[0.010, 0.026, 0.19], [0.032, 0.05, 0.70], [0.34, 0.045, 0.70], [0.93, 0.095, 0.34], [1.0, 0.34, 0.04]],
    ruledOut: [0.56, 0.57, 0.68],
    markedOut: [0.57, 0.285, 0.42],     // the same grey where the finale's range crosses it
    person: [0.55, 0.57, 0.68],
    extra: [0.92, 0.12, 0.36],
    fewer: [0.032, 0.05, 0.70],
    unclear: [0.42, 0.44, 0.56],
    light: [-0.62, 0.42, 0.72]
  };

  var TIME = { open: 2600, gather: 2000, sweep: 1700, camera: 1200, land: 700, people: 1500, fall: 1500, next: 900 };

  var FIELD = { perDoubling: 0.39, depth: 1.12, depthUpright: 2.3, rulerGap: 0.15 };
  var NUMBER_WIDTH = 2.5;
  var GRAIN = 0.0088;                   // radius-like size at 500,000 grains
  var SPAN = 4;                         // positions are stored as 16-bit parts of this
  // Frames blended together once nothing moves. Tests can set fewer, and set the clock by hand
  var STILL_FRAMES = window.__sceneStill || 28;

  // Tried in order when frames are slow. Grains are never dropped.
  var QUALITY = [
    { density: 2.0, finer: 1.5, shadowMap: 2048, shadowEvery: 1, taps: 6 },
    { density: 1.5, shadowMap: 1024, shadowEvery: 2, taps: 4 },
    { density: 1.0, shadowMap: 1024, shadowEvery: 4, taps: 3 },
    { density: 1.0, shadowMap: 512, shadowEvery: 8, taps: 1 }
  ];

  // ---------------------------------------------------------------- small maths

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function mix(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  // Falls, then one small bounce
  function landing(t) { var u = (t - 0.72) / 0.28; return t < 0.72 ? t * t / 0.5184 : 1 - 0.16 * u * (1 - u); }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function unit(a) { var l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }

  function multiply(p, v) {
    var out = new Float32Array(16), i, j, k;
    for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) for (k = 0; k < 4; k++) out[i * 4 + j] += p[k * 4 + j] * v[i * 4 + k];
    return out;
  }

  function lookAt(eye, target) {
    var f = unit(sub(target, eye)), r = unit(cross(f, [0, 0, 1])), u = cross(r, f);
    return {
      matrix: [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1],
      right: r, up: u, forward: f
    };
  }

  // The same picture every time: a small seeded random generator
  function seeded(seed) {
    return function () { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  }

  // Long work is written as steps with pauses (yield), so the page can answer a press in between.
  // finish() runs it in one go. inSlices() stops every few milliseconds to give the page a turn
  function finish(work) { var step = work.next(); while (!step.done) step = work.next(); return step.value; }
  function inSlices(work, wanted) {
    return new Promise(function (resolve, reject) {
      var turns = new MessageChannel();   // unlike a timer, it doesn't wait between two turns
      turns.port1.onmessage = go;
      go();
      function go() {
        try {
          var end = performance.now() + 9, step;
          do { if (!wanted()) return resolve(null); step = work.next(); } while (!step.done && performance.now() < end);
          if (step.done) resolve(step.value); else turns.port2.postMessage(0);
        } catch (e) { reject(e); }
      }
    });
  }

  // Order of the items by value, using buckets. Fast enough for 600,000.
  function* orderBy(count, valueOf, buckets) {
    var i, lo = Infinity, hi = -Infinity, values = new Float32Array(count);
    for (i = 0; i < count; i++) { if (!(i & 4095)) yield; values[i] = valueOf(i); if (values[i] < lo) lo = values[i]; if (values[i] > hi) hi = values[i]; }
    var scale = hi > lo ? (buckets - 1) / (hi - lo) : 0, starts = new Uint32Array(buckets + 1), order = new Uint32Array(count);
    for (i = 0; i < count; i++) { if (!(i & 16383)) yield; starts[((values[i] - lo) * scale | 0) + 1]++; }
    for (i = 0; i < buckets; i++) starts[i + 1] += starts[i];
    for (i = 0; i < count; i++) { if (!(i & 16383)) yield; order[starts[(values[i] - lo) * scale | 0]++] = i; }
    return order;
  }

  // ---------------------------------------------------------------- the giant number

  // Draws the text once, flat, and works out how high the surface is at every pixel.
  function* letterform(text) {
    var w = 900, h = 384, canvas = document.createElement("canvas"), i, x, y;
    canvas.width = w; canvas.height = h;
    var ctx = canvas.getContext("2d", { willReadFrequently: true }), size = 366;
    var face = '"Schibsted Grotesk", "Helvetica Neue", Arial, sans-serif';
    ctx.font = "900 " + size + "px " + face;
    if ("letterSpacing" in ctx) ctx.letterSpacing = "-8px";
    var wide = ctx.measureText(text).width;
    if (wide > w - 24) { size *= (w - 24) / wide; ctx.font = "900 " + size + "px " + face; }
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.fillText(text, w / 2, h / 2 + size * 0.36);
    var data = ctx.getImageData(0, 0, w, h).data, ink = [], soft = new Float32Array(w * h);
    for (i = 0; i < w * h; i++) { soft[i] = data[i * 4 + 3] / 255; if (soft[i] > 0.5) ink.push(i); }
    for (i = 0; i < 3; i++) { yield; soft = blurRows(soft, w, h, 6); yield; soft = blurColumns(soft, w, h, 6); }
    yield;
    var left = w, right = 0, top = h, bottom = 0;
    for (i = 0; i < ink.length; i++) {
      x = ink[i] % w; y = ink[i] / w | 0;
      if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y;
    }
    return { w: w, h: h, ink: ink, soft: soft, left: left, right: right, top: top, bottom: bottom };
  }

  function blurRows(src, w, h, r) {
    var out = new Float32Array(src.length), x, y, sum;
    for (y = 0; y < h; y++) {
      sum = 0;
      for (x = -r; x < w; x++) {
        if (x + r < w) sum += src[y * w + x + r];
        if (x - r - 1 >= 0) sum -= src[y * w + x - r - 1];
        if (x >= 0) out[y * w + x] = sum / (2 * r + 1);
      }
    }
    return out;
  }

  function blurColumns(src, w, h, r) {
    var out = new Float32Array(src.length), x, y, sum;
    for (x = 0; x < w; x++) {
      sum = 0;
      for (y = -r; y < h; y++) {
        if (y + r < h) sum += src[(y + r) * w + x];
        if (y - r - 1 >= 0) sum -= src[(y - r - 1) * w + x];
        if (y >= 0) out[y * w + x] = sum / (2 * r + 1);
      }
    }
    return out;
  }

  // Fills the letters with grains. Writes x, y, z and how close to the surface each one is.
  // The seen surface goes first, in order from left to right, so sorted grains show their colors.
  function* pourNumber(text, count, width, thickness, seed, skin) {
    var form = yield* letterform(text), random = seeded(seed), scale = width / (form.right - form.left + 1);
    var cx = (form.left + form.right) / 2, cy = (form.top + form.bottom) / 2, i, n = form.ink.length;
    var xs = new Float32Array(count), ys = new Float32Array(count), zs = new Float32Array(count), near = new Float32Array(count), shell = new Uint8Array(count);
    for (i = 0; i < count; i++) {
      if (!(i & 4095)) yield;
      var p = form.ink[random() * n | 0], edge = clamp((form.soft[p] - 0.42) / 0.5, 0, 1);
      var top = thickness * (0.18 + 0.82 * Math.sqrt(edge)), up = random() < (skin || 0.62) ? 1 - 0.05 * random() : random();
      xs[i] = ((p % form.w) + random() - cx) * scale;
      ys[i] = (cy - (p / form.w | 0) - random()) * scale;
      zs[i] = top * up;
      near[i] = up;
      shell[i] = up > 0.9 || edge < 0.55 ? 1 : 0;
    }
    var order = yield* orderBy(count, function (k) {
      return (shell[k] ? 0 : 100) + xs[k] / width - ys[k] / width * 0.35 + (random() - 0.5) * 0.09;
    }, 65536);
    return { x: xs, y: ys, z: zs, near: near, order: order, height: (form.bottom - form.top + 1) * scale };
  }

  // ---------------------------------------------------------------- clouds of grains

  // A cloud holds a start and an end place for each grain, its color and its state.
  function makeCloud(count) {
    return {
      count: count,
      start: new Int16Array(count * 4),   // x, y, z, nearness to the surface
      end: new Int16Array(count * 4),     // x, y, z, delay
      look: new Uint8Array(count * 4),    // random, random, color, size
      out: new Uint8Array(count * 2),     // ruled out now, ruled out before
      size: GRAIN, colors: "ramp",
      morph: 0, visible: true, sink: 0, fade: 0, move: [0, 0, 0], air: 1
    };
  }

  function put(array, i, x, y, z, w) {
    var k = 32767 / SPAN;
    array[i * 4] = x * k; array[i * 4 + 1] = y * k; array[i * 4 + 2] = z * k; array[i * 4 + 3] = w * 32767;
  }

  function fieldX(logHelped, claim) { return (logHelped - claim.middle) * FIELD.perDoubling; }

  function* claimCloud(points, headline) {
    var n = points.n, cloud = makeCloud(n), random = seeded(7), i, lo = Infinity, hi = -Infinity;
    yield;
    for (i = 0; i < n; i++) { if (points.x[i] < lo) lo = points.x[i]; if (points.x[i] > hi) hi = points.x[i]; }
    var claim = { points: points, cloud: cloud, low: lo, high: hi, middle: (lo + hi) / 2, headline: headline };
    cloud.size = clamp(GRAIN * Math.sqrt(500000 / n), GRAIN * 0.9, 0.034);

    // In the number: lowest comparison risk first, along the visible surface
    var poured = yield* pourNumber(headline, n, NUMBER_WIDTH, 0.2, 9);
    var byRisk = yield* orderBy(n, function (k) { return Math.log(points.risk[k]); }, 65536);
    for (i = 0; i < n; i++) {
      if (!(i & 4095)) yield;
      var s = poured.order[i];
      put(cloud.start, byRisk[i], poured.x[s], poured.y[s], poured.z[s], poured.near[s]);
    }
    claim.numberHeight = poured.height;

    // In the field: its true place. Where results crowd together they pile up, and the pile follows
    // how crowded the area is, not which grains happen to share a spot. That would draw false ripples
    var deep = upright() ? FIELD.depthUpright : FIELD.depth, step = Math.max(0.0065, cloud.size * 0.72), tallest = 0, front = Infinity, back = -Infinity;
    var cell = Math.max(0.03, step * 2), left = fieldX(lo, claim), wide = Math.ceil((fieldX(hi, claim) - left) / cell) + 3, high = Math.ceil(deep / cell) + 3, crowd = new Float32Array(wide * high), room = new Float32Array(wide * high);
    for (i = 0; i < n; i++) {
      if (!(i & 4095)) yield;
      var cx = (fieldX(points.x[i], claim) - left) / cell + 1, cy = points.y[i] * deep / cell + 1, fx = cx - (cx | 0), fy = cy - (cy | 0), c = (cy | 0) * wide + (cx | 0);
      crowd[c] += (1 - fx) * (1 - fy); crowd[c + 1] += fx * (1 - fy); crowd[c + wide] += (1 - fx) * fy; crowd[c + wide + 1] += fx * fy;
    }
    for (i = 0; i < room.length; i++) { var gx = i % wide - 1, gy = (i / wide | 0) - 1; room[i] = gx >= 0 && gy >= 0 && gx * cell <= fieldX(hi, claim) - left && gy * cell <= deep ? 1 : 0; }
    for (i = 0; i < 3; i++) { crowd = blurColumns(blurRows(crowd, wide, high, 1), wide, high, 1); room = blurColumns(blurRows(room, wide, high, 1), wide, high, 1); }
    for (i = 0; i < n; i++) {
      if (!(i & 4095)) yield;
      var x = fieldX(points.x[i], claim), y = (points.y[i] - 0.5) * deep;
      cx = (x - left) / cell + 1; cy = points.y[i] * deep / cell + 1; fx = cx - (cx | 0); fy = cy - (cy | 0); c = (cy | 0) * wide + (cx | 0);
      var at = function (grid) { return (grid[c] * (1 - fx) + grid[c + 1] * fx) * (1 - fy) + (grid[c + wide] * (1 - fx) + grid[c + wide + 1] * fx) * fy; };
      var piled = at(crowd) / Math.max(0.15, at(room)) * (step / cell) * (step / cell);
      var z = cloud.size * ((cloud.size > 0.02 ? 0.95 : 0.55) + 1.05 * Math.pow(Math.max(0, piled - 1) * random(), 0.62));
      if (y < front) front = y; if (y > back) back = y;
      if (z > tallest) tallest = z;
      put(cloud.end, i, x, y, z, 0);
      cloud.look[i * 4] = random() * 255; cloud.look[i * 4 + 1] = random() * 255;
      cloud.look[i * 4 + 2] = clamp((Math.log10(points.risk[i]) + 3) / 3, 0, 1) * 255;
      cloud.look[i * 4 + 3] = random() * 255;
    }
    claim.tallest = tallest; claim.front = front; claim.back = back;
    return claim;
  }

  // On a phone the groups stand one above the other, with room between them for the second one's label
  function groupGap(tall) { return Math.max(0.2, tall * 0.19); }

  // Two groups of people. Each person is two grains, a body and a head.
  function peopleCloud(counts, from) {
    var total = counts.nc + counts.nt, each = Math.max(1, Math.ceil(total / 40000)), random = seeded(21), reach = [0, 0];
    var groups = [[Math.round(counts.nc / each), Math.round(counts.c / each)], [Math.round(counts.nt / each), Math.round(counts.t / each)]];
    var cloud = makeCloud((groups[0][0] + groups[1][0]) * 2), at = 0, step = clamp(1.42 / Math.sqrt(Math.max(groups[0][0], groups[1][0])), 0.0122, 0.09);
    cloud.size = step * 0.62; cloud.colors = "people"; cloud.air = 0.6;
    groups.forEach(function (g, side) {
      var n = g[0], columns = Math.max(1, Math.round(Math.sqrt(n * (stacked() ? 1.25 : 1.9)))), had = new Set(), i;
      while (had.size < g[1]) had.add(random() * n | 0);
      var rows = Math.ceil(n / columns), wide = columns * step, tall = stacked();
      reach = [Math.max(reach[0], wide), Math.max(reach[1], rows * step)];
      for (i = 0; i < n; i++) {
        var x = (tall ? -wide / 2 : side ? 0.07 : -0.07 - wide) + (i % columns + 0.5) * step, y = (tall ? (side ? -groupGap(rows * step) : 0.02 + rows * step) : rows * step / 2) - ((i / columns | 0) + 0.5) * step, sick = had.has(i);
        x += (random() - 0.5) * step * 0.16; y += (random() - 0.5) * step * 0.16;
        for (var part = 0; part < 2; part++) {
          var lift = sick ? 1.45 : 1;
          put(cloud.start, at, from[0] + (random() - 0.5) * 0.03, from[1] + (random() - 0.5) * 0.03, 0.01 + random() * 0.03, 1);
          put(cloud.end, at, x, y, step * (part ? 0.98 : 0.42) * lift, 0);
          cloud.look[at * 4] = random() * 255; cloud.look[at * 4 + 1] = random() * 255;
          cloud.look[at * 4 + 2] = sick ? 255 : 0; cloud.look[at * 4 + 3] = (part ? 96 : 190) * (sick ? 1.25 : 1);
          at++;
        }
      }
    });
    return { cloud: cloud, each: each, step: step, reach: reach, counts: counts };
  }

  // The finale. One outcome: 10,000 women shaped as its percentage, then nearly all lie down pale.
  // The longest row nearly fills the strip. A small row is two balls deep, a long one has more and smaller balls
  var STUDY = { women: 10000, length: 2.15, lane: 0.37, mat: 0.25, first: -0.55 };

  // Fewer goes left of zero. A phone is too narrow for two sides, so there the color and the words say it
  function sideOf(outcome) { return outcome.direction === "fewer" && !stacked() ? -1 : 1; }
  function laneY(lane) { return STUDY.first - lane * STUDY.lane * (stacked() ? 1.35 : 1); }

  function outcomeCloud(outcome, place, lane, unit_) {
    var n = STUDY.women, cloud = makeCloud(n), poured = finish(pourNumber(outcome.headline, n, place.width, 0.12 * place.width, 31 + lane, 0.86));
    var random = seeded(50 + lane), side = sideOf(outcome), i, k;
    var kept = outcome.direction === "unclear" ? 0 : outcome.high, y0 = laneY(lane);
    var length = STUDY.length, deep = clamp(Math.floor(Math.sqrt(0.2 / unit_)), 1, 24), ball = deep * unit_, columns = Math.round(Math.sqrt(n * length / STUDY.mat)), rows = Math.ceil(n / columns), resting = n - kept;
    cloud.size = clamp(place.width * 0.0118, 0.006, 0.019);
    cloud.colors = outcome.direction; cloud.air = 0.55;
    var chosen = new Set();
    while (chosen.size < kept) chosen.add(random() * n | 0);
    var order = 0, rest = 0;
    for (i = 0; i < n; i++) {
      put(cloud.start, i, poured.x[i] + place.x, poured.y[i] + place.y, poured.z[i], poured.near[i]);
      cloud.look[i * 4] = random() * 255; cloud.look[i * 4 + 1] = random() * 255; cloud.look[i * 4 + 3] = random() * 255;
      if (chosen.has(i)) {
        order++;
        put(cloud.end, i, side * (Math.floor((order - 1) / deep) + 0.5) * ball, y0 + 0.043 + ((order - 1) % deep - (deep - 1) / 2) * ball, ball / 2, 0);
        cloud.look[i * 4 + 2] = order <= outcome.low ? 255 : 90; cloud.look[i * 4 + 3] = 128; cloud.look[i * 4 + 1] = 90 + random() * 76;
      } else {
        k = rest++;
var row = Math.floor(k * rows / resting), first = Math.ceil(row * resting / rows), many = Math.ceil((row + 1) * resting / rows) - first;   // full rows, so the strip has straight ends
        put(cloud.end, i, side * (k - first + 0.4 + 0.2 * random()) / many * length, y0 + 0.043 + (row + 0.4 + 0.2 * random() - rows / 2) / rows * STUDY.mat, 0.002, 0);
        cloud.look[i * 4 + 2] = 255;
        cloud.out[i * 2] = 1;
      }
    }
    cloud.numberHeight = poured.height;
    cloud.keptSize = ball * 0.475 / cloud.size;
    return cloud;
  }

  // ---------------------------------------------------------------- shaders

  var VERTEX_COMMON = [
    "#version 300 es",
    "precision highp float; precision highp int; precision highp sampler2D;",
    "in vec4 aStart, aEnd, aLook; in vec2 aOut;",
    "uniform float uMorph, uSweep, uWave, uShowOut, uSink, uSize, uGrow, uAir, uStudy, uSnug, uTear, uPaleSize, uLift; uniform vec3 uMove; uniform vec4 uNear; uniform int uPick;",
    "out vec3 vColor; out float vPale; float crest;",
    "vec3 flow(vec3 p) { return vec3(sin(p.y * 3.1 + p.z * 2.0) + .6 * sin(p.z * 6.3 + 1.0), sin(p.z * 2.7 + p.x * 2.3) + .6 * sin(p.x * 5.9 + 2.0), sin(p.x * 2.9 + p.y * 3.3) + .6 * sin(p.y * 6.1 + 4.0)); }",
    // uNear: around the answer the ruled-out grains stay, and farther away they fade into the ground
    "float away(float x) { return smoothstep(.22, .55, max(uNear.x - x, x - uNear.y)) * uNear.z; }",
    // Where this grain is now, and how far it is ruled out (pale)
    "vec3 place(out float pale, out float scale) {",
    "  vec3 a = aStart.xyz * " + SPAN.toFixed(1) + ", b = aEnd.xyz * " + SPAN.toFixed(1) + ";",
    "  float wait = ((a.x - uMove.x) * uTear + 1.25) * .15 + aLook.x * .24;",
    "  float t = clamp(uMorph * 1.64 - wait, 0., 1.); t = t * t * (3. - 2. * t);",
    "  float air = sin(3.14159 * t) * uAir;",
    "  vec3 p = mix(a, b, t);",
    "  p += flow(p * 1.55 + aLook.y * .22) * air * vec3(.12, .12, .06);",
    "  p.z += air * (.20 + .40 * aLook.y);",
    "  float passed = smoothstep(0., .10, uSweep - b.x);",
    "  float out01 = mix(aOut.y, aOut.x, passed) * uShowOut;",
    "  pale = max(out01 * (1. - uStudy), aOut.x * uStudy * smoothstep(.35, .95, t));",
    "  float wave = exp(-pow((uSweep - b.x + .02) / .06, 2.)) * uWave * abs(aOut.x - aOut.y);",
    "  crest = wave * (1. - pale);",
    "  p.z = mix(p.z, .0016, pale * step(.5, t)) + wave * (.03 + .11 * aLook.y);",
    "  p.z += uSize * max(uGrow, 0.) * .9 * passed * (1. - pale) * (1. - uStudy) * t;",
    "  p.z += uLift * fract(aLook.y * 7.3 + aLook.x) * passed * (1. - pale) * t;",
    "  p.z -= uSink * (.12 + p.z + aLook.y * .2);",
    "  scale = (.86 + .28 * aLook.w) * mix(uSnug, 1., t) * mix(1., uPaleSize, pale) * (1. - .9 * away(b.x) * pale) * (1. + (1. - pale) * uGrow * mix(passed, t, uStudy));",
    "  if (gl_VertexID == uPick) { scale *= 2.6; p.z += uSize * 1.4; }",
    "  return p;",
    "}"
  ].join("\n");

  var SHADOW_LOOKUP = [
    "uniform sampler2D uShadow; uniform mat4 uLight;",
    "float lit(vec3 w, float radius, float bias, int taps, float turn) {",
    "  vec3 q = (uLight * vec4(w, 1.)).xyz * .5 + .5; float s = 0.;",
    "  for (int i = 0; i < taps; i++) { float a = float(i) * 2.39996 + turn, r = sqrt((float(i) + .5) / float(taps)) * radius;",
    "    vec2 at = q.xy + vec2(cos(a), sin(a)) * r, off = abs(at - .5);",   // past the edge of the light's view, nothing is in shadow
    "    s += max(step(q.z - bias, textureLod(uShadow, at, 0.).r), step(.499, max(off.x, off.y))); }",
    "  return s / float(taps);",
    "}"
  ].join("\n");

  var SHADERS = {
    shadow: [VERTEX_COMMON + "\nuniform mat4 uLight; uniform float uPixels;\nvoid main() { float pale, s; vec3 p = place(pale, s); gl_Position = p.z < 0. ? vec4(9., 9., 9., 1.) : uLight * vec4(p, 1.); gl_PointSize = max(1., uSize * s * uPixels) * (1. - .6 * pale); if (away(p.x) * pale > .3) gl_Position = vec4(9., 9., 9., 1.); vColor = vec3(0.); vPale = 0.; }",
      "#version 300 es\nprecision mediump float; in vec3 vColor; in float vPale; void main() { vec2 p = gl_PointCoord * 2. - 1.; if (dot(p, p) > 1.) discard; }"],

    grains: [VERTEX_COMMON + "\n" + SHADOW_LOOKUP + [
      "",
      "uniform mat4 uCamera; uniform float uPixels, uLightSpan, uTurn; uniform int uTaps, uColors; uniform vec3 uRamp[5], uPaleColor, uPlain, uStrong; uniform vec4 uMark;",
      "out float vLit, vOpen;",
      "vec3 ramp(float x) { float f = clamp(x, 0., .9999) * 4.; int i = int(f); return mix(uRamp[i], uRamp[i + 1], fract(f)); }",
      "void main() {",
      "  float pale, s; vec3 p = place(pale, s);",
      "  gl_Position = p.z < -.001 ? vec4(9., 9., 9., 1.) : uCamera * vec4(p, 1.);",
      "  gl_PointSize = max(1.2, uSize * s * uPixels / gl_Position.w);",
      "  vLit = lit(p + vec3(0., 0., uSize * .6), .0125 / uLightSpan, .0022 + pale * .006, uTaps, aLook.x * 6.28 + uTurn);",
      "  float early = 1. - smoothstep(0., .3, uMorph);",
      "  vOpen = mix(.74 + .26 * smoothstep(0., .06, p.z), .42 + .58 * aStart.w, early);",
      "  vec3 c = uColors == 0 ? ramp(aLook.z) : uColors == 1 ? mix(uPlain, uStrong, aLook.z) : mix(mix(uStrong, vec3(1.), .55), uStrong, aLook.z);",
      "  c *= .86 + .28 * aLook.y;",
      "  c = mix(c, c * 1.5 + vec3(.34, .22, .42), min(crest, 1.) * .7);",
      "  vec3 grey = mix(uPaleColor, uPaleColor * vec3(1.02, .50, .62), uMark.z * step(uMark.x, p.x) * step(p.x, uMark.y));",
      "  float far = away(p.x); if (far * pale > .985) gl_Position = vec4(9., 9., 9., 1.);",
      "  grey *= .92 + .16 * aLook.y;",
      "  gl_Position.z -= .0006 * pale / gl_Position.w;",
      "  vColor = mix(c, grey, pale); vPale = pale;",
      "}"].join("\n"),
      ["#version 300 es",
        "precision highp float; uniform vec3 uSun, uRight, uUp, uForward; in vec3 vColor; in float vLit, vOpen, vPale; out vec4 color;",
        "void main() {",
        "  vec2 p = gl_PointCoord * 2. - 1.; p.y = -p.y / mix(1., max(.2, -uForward.z), vPale);",   // ruled-out grains are flat marks on the ground
        "  float d = dot(p, p); if (d > 1.) discard;",
        "  float z = sqrt(1. - d); vec3 n = uRight * p.x + uUp * p.y - uForward * z;",
        "  n = normalize(mix(n, vec3(0., 0., 1.), .88 * vPale));",   // ruled-out grains lie flat and matte
        "  float sky = .5 + .5 * n.z, sun = max(dot(n, uSun), 0.), gloss = pow(max(dot(n, normalize(uSun - uForward)), 0.), 60.);",
        "  vec3 soft = mix(vec3(.31, .28, .38), vec3(.63, .67, .82), sky) * vOpen;",
        "  vec3 c = vColor * (soft * .78 + vec3(1.22, 1.16, 1.06) * sun * vLit) + gloss * vLit * .62 * (1. - vPale) + pow(1. - z, 3.) * sky * vec3(.16, .175, .22) * vOpen;",
        "  color = vec4(c / (1. + c * .13), 1.);",
        "}"].join("\n")],

    // The ground, its shadows, the ruler under the field and the band on it
    ground: ["#version 300 es\nprecision highp float; uniform mat4 uCamera; out vec3 vPlace; void main() { vPlace = vec3(float(gl_VertexID & 1) * 60. - 30., float(gl_VertexID >> 1) * 60. - 30., 0.); gl_Position = uCamera * vec4(vPlace, 1.); }",
      "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n" + SHADOW_LOOKUP + [
        "",
        "uniform float uLightSpan, uTurn, uRuler; uniform int uTaps; uniform vec3 uGround, uShade, uInk; uniform vec4 uRule, uBand, uMark; uniform vec2 uMarkY; uniform vec2 uTicks; uniform vec3 uBandColor; uniform vec4 uGlow, uRipple; uniform float uFine;",
        "in vec3 vPlace; out vec4 color;",
        "float bar(float v, float half_, float soft) { return 1. - smoothstep(half_ - soft, half_ + soft, abs(v)); }",
        "void main() {",
        "  float turn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.28 + uTurn;",
        "  float s = lit(vPlace, .030 / uLightSpan, .0010, uTaps * 3, turn) * .55 + lit(vPlace, .11 / uLightSpan, .0010, uTaps * 3, turn + 1.) * .45;",
        "  vec3 c = pow(mix(uShade, uGround, s), vec3(2.2));",
        // uRule: x from, x to, y of the line, thickness
        "  if (uRuler > 0.) {",
        "    vec2 w = fwidth(vPlace.xy) * .75; float half_ = max(uRule.w, w.y * .9), across = vPlace.y - uRule.z;",
        "    float inside = step(uRule.x, vPlace.x) * step(vPlace.x, mix(uRule.x, uRule.y, uRuler));",
        "    float line = bar(across, half_, w.y) * inside;",
        "    float t = (vPlace.x - uTicks.x) / uTicks.y, near = (fract(t + .5) - .5) * uTicks.y;",
        "    line = max(line, bar(near, max(uRule.w, w.x * .9), w.x) * bar(across + .022, .022, w.y) * inside);",
        // Every tenth between two whole tens, when the scale is seen from near
        "    if (uFine > 0.) { float f = fract(t), m = floor(pow(10., f) * 10. + .5) / 10., close = (log(m) / log(10.) - f) * uTicks.y;",
        "      line = max(line, bar(close, max(uRule.w * .6, w.x * .8), w.x) * bar(across + .011, .011, w.y) * inside * uFine * .6 * smoothstep(4., 9., .0434 / m * uTicks.y / w.x)); }",
        "    c = mix(c, pow(uInk, vec3(2.2)), line * .85);",
        "    float band = bar(vPlace.x - mix(uBand.x, uBand.y, .5), (uBand.y - uBand.x) * .5 * uBand.z, w.x) * bar(across, uBand.w, w.y) * step(.001, uBand.z);",
        "    c = mix(c, uBandColor * mix(.72, 1., s) + vec3(.35) * uRipple.w, band);",
        "  }",
        // uGlow: where the clue is passing, x, from y, to y, strength. uRipple: x, y, radius, strength
        "  if (uGlow.w > 0.) { float g = exp(-pow((vPlace.x - uGlow.x) / .05, 2.)) + .35 * exp(-pow(max(uGlow.x - vPlace.x, 0.) / .22, 2.)) * step(vPlace.x, uGlow.x);",
        "    c = mix(c, c * vec3(.74, .58, 1.02), min(g, 1.) * uGlow.w * smoothstep(uGlow.y - .12, uGlow.y + .06, vPlace.y) * (1. - smoothstep(uGlow.z - .06, uGlow.z + .12, vPlace.y))); }",
        "  if (uRipple.w > 0.) { float away_ = length(vPlace.xy - uRipple.xy), e = fwidth(away_); c = mix(c, uBandColor, uRipple.w * .75 * bar(away_ - uRipple.z, .0035 + e * .6, e)); }",
        // uMark: the finale's shared range, x from, x to, strength
        "  if (uMark.z > 0.) c = mix(c, c * vec3(1., .80, .86), uMark.z * step(uMark.x, vPlace.x) * step(vPlace.x, uMark.y) * step(uMarkY.x, vPlace.y) * step(vPlace.y, uMarkY.y));",
        "  color = vec4(c, 1.);",
        "}"].join("\n")],

    // Single large balls: the visitor's guess and the study's own result
    ball: ["#version 300 es\nprecision highp float; uniform mat4 uCamera; uniform vec3 uAt; uniform float uSize, uPixels; void main() { gl_Position = uCamera * vec4(uAt, 1.); gl_PointSize = uSize * uPixels / gl_Position.w; }",
      ["#version 300 es",
        "precision highp float; uniform vec3 uSun, uRight, uUp, uForward, uInk, uFill; uniform float uFlat; out vec4 color;",
        "void main() {",
        "  vec2 p = gl_PointCoord * 2. - 1.; p.y = -p.y; float d = dot(p, p); if (d > 1.) discard; if (uFlat > .5) { color = vec4(0.); return; }",
        "  float z = sqrt(1. - d); vec3 n = uRight * p.x + uUp * p.y - uForward * z;",
        "  float sun = max(dot(n, uSun), 0.); vec3 c = uFill * (mix(vec3(.58, .58, .68), vec3(.74, .77, .87), .5 + .5 * n.z) * .78 + .7 * sun) + pow(max(dot(n, normalize(uSun - uForward)), 0.), 80.) * .5;",
        "  c = mix(c, pow(uInk, vec3(2.2)), smoothstep(.62, .68, d));",
        "  color = vec4(c / (1. + c * .13), 1.);",
        "}"].join("\n")],

    // Adds up the frames, and puts the average on screen
    copy: ["#version 300 es\nvoid main() { gl_Position = vec4(float(gl_VertexID & 1) * 4. - 1., float(gl_VertexID >> 1) * 4. - 1., 0., 1.); }",
      "#version 300 es\nprecision highp float; precision highp sampler2D; uniform sampler2D uImage; uniform vec2 uView; uniform float uShare; uniform int uFinish; out vec4 color; void main() { vec3 c = texture(uImage, gl_FragCoord.xy / uView).rgb * uShare; color = vec4(uFinish == 1 ? pow(max(c, 0.), vec3(1. / 2.2)) : c, 1.); }"]
  };

  // ---------------------------------------------------------------- state

  var mode = "none", canvas = null, labels = null, frame = null;
  var gl = null, programs = {}, buffers = {}, targets = null, floatTargets = false;
  var width = 0, height = 0, density = 1, level = 0, stillOnly = false, onScreen = true;

  var claim = null, people = null, study = null, stage = "number";
  var camera = null, cameraMove = null;
  // Everything that changes over time and isn't a grain
  var now = { sweep: 99, wave: 0, showOut: 1, grow: 0, lift: 0, near: 0, ruler: 0, band: 0, drop: 1, showPublished: 0, sink: 0, ripple: 0, fine: 0 };
  var moves = [], pickIndex = -1, picked = null, guess = null, band = null, published = null;
  var countListener = null, sweepPlan = null, waiting = [];
  var running = false, forced = false, stillCount = 0, slow = [], lastDraw = 0;

  function clock() { return typeof window.__sceneClock === "number" ? window.__sceneClock : performance.now(); }

  // ---------------------------------------------------------------- moving things

  // Moves target[key] to a value. A newer move of the same key replaces the older one.
  function move(target, key, to, duration, delay, ease) {
    moves = moves.filter(function (m) { return !(m.target === target && m.key === key); });
    if (stillOnly || duration === 0) { target[key] = to; return; }
    moves.push({ target: target, key: key, from: null, to: to, begin: clock() + (delay || 0), duration: duration, ease: ease || easeInOut });
  }

  function advance() {
    var t = clock();
    moves = moves.filter(function (m) {
      if (t < m.begin) return true;
      if (m.from === null) m.from = m.target[m.key];
      var part = clamp((t - m.begin) / m.duration, 0, 1);
      m.target[m.key] = mix(m.from, m.to, m.ease(part));
      return part < 1;
    });
    if (cameraMove) {
      var c = clamp((t - cameraMove.begin) / cameraMove.duration, 0, 1);
      if (c > 0 || cameraMove.duration === 0) camera = blendCamera(cameraMove.from, cameraMove.to, easeInOut(c));
      if (c >= 1) cameraMove = null;
    }
    reportCount();
    if (!moves.length && !cameraMove) settle();
  }

  function settle() {
    var done = waiting; waiting = [];
    done.forEach(function (resolve) { resolve(); });
  }

  // Resolves when everything that is moving now has stopped
  function whenStill() {
    if (mode === "none") { wake(); return Promise.resolve(); }
    var still = new Promise(function (resolve) { waiting.push(resolve); });
    wake();
    return still;
  }

  // ---------------------------------------------------------------- camera

  var LENS = 0.55;                      // field of view, top to bottom

  function blendCamera(a, b, t) {
    var out = {};
    ["tilt", "yaw", "x", "y", "z", "shiftX", "shiftY"].forEach(function (k) { out[k] = mix(a[k], b[k], t); });
    out.distance = Math.exp(mix(Math.log(a.distance), Math.log(b.distance), t));
    return out;
  }

  function eyeOf(c) {
    var s = Math.sin(c.tilt);
    return [c.x - Math.sin(c.yaw) * s * c.distance, c.y - Math.cos(c.yaw) * s * c.distance, c.z + Math.cos(c.tilt) * c.distance];
  }

  function cameraMatrix(c, nudge) {
    var eye = eyeOf(c), at = [c.x, c.y, c.z], view = lookAt(eye, at), k = 1 / Math.tan(LENS / 2), aspect = width / height, near = 0.05, far = 60;
    var sx = c.shiftX, sy = c.shiftY;
    if (nudge) {                        // for soft edges and focus blur while still
      sx += nudge.x / width; sy += nudge.y / height;
      if (nudge.lensX || nudge.lensY) {
        eye = [0, 1, 2].map(function (i) { return eye[i] + view.right[i] * nudge.lensX + view.up[i] * nudge.lensY; });
        view = lookAt(eye, at);
      }
    }
    var p = [k / aspect, 0, 0, 0, 0, k, 0, 0, -sx, -sy, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
    return { matrix: multiply(p, view.matrix), view: view, eye: eye };
  }

  function project(matrix, x, y, z) {
    var w = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15];
    return [(matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12]) / w, (matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13]) / w, w];
  }

  // The part of the scene that text leaves free, set by .scene-frame in the styles
  function freeArea() {
    var box = canvas.getBoundingClientRect(), f = frame ? frame.getBoundingClientRect() : box;
    if (f.width < 40 || f.height < 40) f = box;
    return { left: (f.left - box.left) / width * 2 - 1, right: (f.right - box.left) / width * 2 - 1, top: 1 - (f.top - box.top) / height * 2, bottom: 1 - (f.bottom - box.top) / height * 2 };
  }

  var turnBy = 0;                       // how far the visitor has turned the picture

  // Backs away until the box fits the free area, then slides the picture to its middle
  function frameBox(box, tilt, yaw, headroom) {
    var area = freeArea(), corners = [], i;
    area.top -= (headroom || 0) / height * 2;
    var near = 0.15, far = 60;
    for (i = 0; i < 8; i++) corners.push([box[i & 1 ? 1 : 0], box[i & 2 ? 3 : 2], box[i & 4 ? 5 : 4]]);
    var c = { tilt: tilt, yaw: yaw + turnBy, x: (box[0] + box[1]) / 2, y: (box[2] + box[3]) / 2, z: (box[4] + box[5]) / 2, shiftX: 0, shiftY: 0, distance: 1 }, seen;
    function bounds() {
      var m = cameraMatrix(c).matrix, b = [Infinity, -Infinity, Infinity, -Infinity];
      corners.forEach(function (p) {
        var q = project(m, p[0], p[1], p[2]);
        if (q[2] < 0.06) { b = [-99, 99, -99, 99]; return; }
        b = [Math.min(b[0], q[0]), Math.max(b[1], q[0]), Math.min(b[2], q[1]), Math.max(b[3], q[1])];
      });
      return b;
    }
    for (i = 0; i < 34; i++) {
      c.distance = Math.sqrt(near * far); seen = bounds();
      if (seen[1] - seen[0] <= area.right - area.left && seen[3] - seen[2] <= area.top - area.bottom) far = c.distance; else near = c.distance;
    }
    c.distance = far; seen = bounds();
    c.shiftX = (area.left + area.right - seen[0] - seen[1]) / 2;
    c.shiftY = (area.top + area.bottom - seen[2] - seen[3]) / 2;
    return c;
  }

  // Looks from as high up as it can without making the picture smaller, so spare height is used
  function frameHigh(box, highest, lowest, yaw, headroom) {
    var low = frameBox(box, lowest, yaw, headroom), i, c;
    for (i = 0; i < 6; i++) { c = frameBox(box, mix(highest, lowest, i / 6), yaw, headroom); if (c.distance <= low.distance * 1.03) return c; }
    return low;
  }

  function upright() { return width < 640 && height > width; }           // the field stands up on phones
  function stacked() { return width < 1000 && height > width * 1.1; }    // people and study rows stack on tablets too
  function rulerY() { return claim.front - FIELD.rulerGap; }

  function cameraFor(name) {
    var tall = upright(), w = NUMBER_WIDTH / 2;
    if (name === "people") {
      var s = people.reach;
      return stacked() ? frameBox([-s[0] / 2, s[0] / 2, -s[1] - groupGap(s[1]) - 0.02, s[1] + 0.22, 0, 0.05], 0.5, 0) : frameHigh([-s[0] - 0.07, s[0] + 0.07, -s[1] / 2 - 0.12, s[1] / 2, 0, 0.05], 0.4, 1, 0.1);
    }
    if (name === "study" || name === "landed") return studyCamera(name, stacked());
    if (!claim || name === "number") {
      var h = (claim ? claim.numberHeight : 1) / 2;
      return frameBox([-w, w, -h, h, 0, 0.2], tall ? 0.42 : 0.66, tall ? -0.1 : -0.14);
    }
    var x0 = fieldX(claim.low, claim), x1 = fieldX(claim.high, claim), close = 0;
    if (name === "published" && published !== null && band && frontView()) return landingCamera(tall);
    if ((name === "answer" || name === "published") && band) {
      x0 = Math.max(x0, scaleX(band.low) - 0.36); x1 = Math.min(x1, scaleX(band.high) + 0.26);
      if (name === "published" && published !== null) { x0 = Math.min(x0, scaleX(published) - 0.2); x1 = Math.max(x1, scaleX(published) + 0.2); }
      close = 1 - smooth((x1 - x0 - 1.1) / 0.9);      // a short range is seen from near, and from the side
    }
    var from = Math.max(x0 - mix(0.28, 0, close), fieldX(Math.log2(claim.scale[0]), claim)), to = Math.min(x1 + mix(0.38, 0, close), fieldX(Math.log2(claim.scale[1]), claim));
    if (!turnBy) { move(now, "ruleFrom", from, TIME.camera); move(now, "ruleTo", to, TIME.camera); }
    var spare = Math.max(0, mix(1.9, 0.9, close) - Math.max(x1, to) + Math.min(x0, from)) / 2;   // a handful of results isn't seen from too near
    var box = [Math.min(x0, from) - spare, Math.max(x1, to) + spare, rulerY() - (tall ? 0.42 : 0.12), claim.back, 0, Math.max(mix(claim.tallest, 0.02, close), now.lift)];
    // On a phone a short range lies from corner to corner, where it has the most room
    if (tall && close > 0.5) return frameHigh([box[0], box[1], rulerY() - 0.1, claim.back, 0, box[5]], 0.45, 0.8, 0.72, 30);
    return tall ? frameBox(box, 0.72, Math.PI / 2 - 0.12) : frameHigh(box, 0.72, mix(1.04, 1.12, close), mix(0.2, 0.95, close), close > 0.5 ? 26 : 0);
  }

  // The study's own number lands on the range that was worked out. Seen from the front and low down,
  // so the results that are left stand straight behind the band they make
  function frontView() { return Math.max(scaleX(band.high), scaleX(published)) - Math.min(scaleX(band.low), scaleX(published)) < 0.7; }
  function landingCamera(tall) {
    var low = Math.min(scaleX(band.low), scaleX(published)), high = Math.max(scaleX(band.high), scaleX(published)), room = Math.max(0.12, (high - low) * 0.5);
    if (!turnBy) { move(now, "ruleFrom", Math.max(low - room - 0.5, fieldX(Math.log2(claim.scale[0]), claim)), TIME.camera); move(now, "ruleTo", Math.min(high + room + 0.5, fieldX(Math.log2(claim.scale[1]), claim)), TIME.camera); }
    return frameHigh([low - room, high + room, rulerY() - 0.085, claim.back, 0, Math.max(now.lift, 0.03) + 0.02], tall ? 0.9 : 1.0, tall ? 1.24 : 1.3, 0, 46);
  }
  function landingSize() { return clamp((scaleX(band.high) - scaleX(band.low)) * 0.13, 0.018, 0.05); }

  var closeUp = false;                  // the clue passes over the whole field first, then the camera moves in
  var framed = "";
  function frameSize() { var f = frame ? frame.getBoundingClientRect() : { top: 0, height: 0 }, c = canvas.getBoundingClientRect(); return Math.round(f.top - c.top) + " " + Math.round(f.height) + " " + Math.round(f.width); }

  // Text around the picture changed height. A camera already on its way gets the new place, at the same pace
  function follow() {
    if (mode === "none" || !camera || !width || frameSize() === framed) return;
    if (cameraMove) { framed = frameSize(); cameraMove.to = cameraFor(cameraName()); } else aim(cameraName(), 500);
    wake();
  }

  function aim(name, duration, delay) {
    if (!width) return;
    framed = frameSize(); turnBy = 0;
    var to = cameraFor(name);
    if (!camera || stillOnly || !duration) { camera = to; cameraMove = null; return; }
    cameraMove = { from: camera, to: to, begin: clock() + (delay || 0), duration: duration };
  }

  // ---------------------------------------------------------------- the scale under the field

  function scaleX(helped) { return fieldX(Math.log2(Math.max(helped, 0.5)), claim); }

  // ---------------------------------------------------------------- the clue passing through

  function planSweep() {
    var cloud = claim.cloud, n = cloud.count, bins = 400, change = new Int32Array(bins + 1), x0 = fieldX(claim.low, claim) - 0.02, x1 = fieldX(claim.high, claim) + 0.02, before = 0, i;
    for (i = 0; i < n; i++) {
      if (!cloud.out[i * 2 + 1]) before++;
      var d = cloud.out[i * 2 + 1] - cloud.out[i * 2];
      if (d) change[clamp((fieldX(claim.points.x[i], claim) - x0) / (x1 - x0) * bins | 0, 0, bins)] += d;
    }
    for (i = 1; i <= bins; i++) change[i] += change[i - 1];
    sweepPlan = { x0: x0, x1: x1, bins: bins, before: before, change: change, told: before };
  }

  // Tells the page how many results still fit at this moment of the sweep
  function reportCount() {
    if (!sweepPlan) return;
    var at = clamp((now.sweep - 0.05 - sweepPlan.x0) / (sweepPlan.x1 - sweepPlan.x0), 0, 1), bin = Math.floor(at * sweepPlan.bins);
    var count = sweepPlan.before + (at <= 0 ? 0 : sweepPlan.change[bin]), over = at >= 1;
    if (count !== sweepPlan.told || over) { sweepPlan.told = count; if (countListener) countListener(count, over); }
    if (over) sweepPlan = null;
  }

  function startSweep() {
    fade = true;
    var cloud = claim.cloud, left = 0, i;
    for (i = 0; i < cloud.count; i++) if (!cloud.out[i * 2]) left++;
    planSweep();
    now.sweep = sweepPlan.x0 - 0.1; now.showOut = 1;
    move(now, "sweep", sweepPlan.x1 + 0.2, TIME.sweep, 0, function (t) { return t; });
    move(now, "wave", 1, 200, 0); if (!stillOnly) moves.push({ target: now, key: "wave", from: null, to: 0, begin: clock() + TIME.sweep - 250, duration: 250, ease: easeOut }); else now.wave = 0;
    // What is left rises out of the grey, at different heights so that none hides another.
    // Many are drawn smaller than before, a few are drawn larger, so each can be told apart
    var some = left && left < cloud.count, size = clamp((upright() ? 0.021 : 0.012) * Math.pow(227 / Math.max(1, left), 0.25), 0.0095, 0.05), few = some && left < 3000;
    claim.left = some ? left : 0;
    move(now, "grow", !some ? 0 : few ? size / cloud.size - 1 : 0.1, TIME.sweep * 0.6, TIME.sweep * 0.4);
    move(now, "lift", few ? clamp(left / 227, 0, 1) * (upright() ? 0.2 : 0.12) : 0, TIME.sweep * 0.6, TIME.sweep * 0.5);
    claim.pending = false;
    refreshOut(cloud);
  }

  // ---------------------------------------------------------------- the graphics chip

  // Starts all programs first and asks for results after, so the chip can work on them side by side
  function buildAll() { Object.keys(SHADERS).map(start).forEach(function (ready) { ready(); }); }

  function start(name) {
    var program = gl.createProgram(), shaders = [];
    [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach(function (type, i) {
      var shader = gl.createShader(type);
      gl.shaderSource(shader, SHADERS[name][i]); gl.compileShader(shader);
      gl.attachShader(program, shader); shaders.push(shader);
    });
    ["aStart", "aEnd", "aLook", "aOut"].forEach(function (a, i) { gl.bindAttribLocation(program, i, a); });
    gl.linkProgram(program);
    return function () {
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(name + ": " + gl.getProgramInfoLog(program) + shaders.map(function (x) { return gl.getShaderInfoLog(x); }).join(" "));
      var places = {}, n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS), i;
      for (i = 0; i < n; i++) { var u = gl.getActiveUniform(program, i); places[u.name.replace("[0]", "")] = { at: gl.getUniformLocation(program, u.name), type: u.type }; }
      programs[name] = { program: program, places: places };
    };
  }

  function set(p, values) {
    for (var key in values) {
      var u = p.places[key], v = values[key];
      if (!u) continue;
      if (u.type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u.at, false, v);
      else if (u.type === gl.FLOAT_VEC4) gl.uniform4fv(u.at, v);
      else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.at, v);
      else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.at, v);
      else if (u.type === gl.FLOAT) gl.uniform1f(u.at, v);
      else gl.uniform1i(u.at, v);
    }
  }

  function texture(internal, format, type, w, h, filter) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, null);
    [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]); });
    return t;
  }

  function target(color, depth) {
    var f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    if (color) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
    else { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    return f;
  }

  function makeTargets() {
    if (targets) {
      targets.textures.forEach(function (t) { gl.deleteTexture(t); });
      targets.frames.forEach(function (f) { gl.deleteFramebuffer(f); });
    }
    var w = canvas.width, h = canvas.height, map = QUALITY[level].shadowMap;
    var internal = floatTargets ? gl.RGBA16F : gl.RGBA8, type = floatTargets ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    var shadow = texture(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, map, map, gl.NEAREST);
    var one = texture(internal, gl.RGBA, type, w, h, gl.NEAREST), depth = texture(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, w, h, gl.NEAREST);
    var sum = floatTargets ? texture(internal, gl.RGBA, type, w, h, gl.NEAREST) : null;
    targets = { map: map, shadow: shadow, one: one, sum: sum, shadowFrame: target(null, shadow), oneFrame: target(one, depth), sumFrame: sum ? target(sum, null) : null };
    targets.textures = [shadow, one, depth].concat(sum ? [sum] : []);
    targets.frames = [targets.shadowFrame, targets.oneFrame].concat(sum ? [targets.sumFrame] : []);
  }

  function upload(cloud) {
    cloud.array = gl.createVertexArray();
    gl.bindVertexArray(cloud.array);
    cloud.buffers = [[cloud.start, 4, gl.SHORT], [cloud.end, 4, gl.SHORT], [cloud.look, 4, gl.UNSIGNED_BYTE], [cloud.out, 2, gl.UNSIGNED_BYTE]].map(function (part, i) {
      var b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, part[0], i === 3 ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i);
      // Ruled-out marks are 0 or 1, so they are read as plain numbers. The rest are parts of a range
      gl.vertexAttribPointer(i, part[1], part[2], i !== 3, 0, 0);
      return b;
    });
    gl.bindVertexArray(null);
  }

  function refreshOut(cloud) {
    if (mode !== "webgl" || !cloud.buffers) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, cloud.buffers[3]);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, cloud.out);
  }

  function discard(cloud) {
    if (!cloud || !cloud.buffers || !gl) return;
    cloud.buffers.forEach(function (b) { gl.deleteBuffer(b); });
    gl.deleteVertexArray(cloud.array);
    cloud.buffers = null;
  }

  function clouds() {
    var list = [];
    if (claim && claim.cloud.visible) list.push(claim.cloud);
    if (people && people.cloud.visible) list.push(people.cloud);
    if (study && study.visible) study.parts.forEach(function (p) { list.push(p.cloud); });
    return list;
  }

  function cloudValues(cloud) {
    var inStudy = cloud.colors !== "ramp" && cloud.colors !== "people", isClaim = claim && cloud === claim.cloud;
    return {
      uMorph: cloud.morph, uMove: cloud.move, uSize: cloud.size, uAir: cloud.air, uStudy: inStudy ? 1 : 0, uSnug: isClaim ? 0.8 : 1, uTear: cloud.tear || 1, uSink: cloud.sink,
      uSweep: isClaim ? now.sweep : 99, uWave: isClaim ? now.wave : 0, uShowOut: isClaim ? now.showOut : 1,
      uPaleSize: inStudy ? 0.0056 / cloud.size : 0.5,
      uGrow: isClaim ? now.grow : inStudy ? cloud.keptSize - 1 : 0, uPick: isClaim ? pickIndex : -1, uLift: isClaim ? now.lift : 0
    };
  }

  // How far the light has to reach to cover everything in view
  function lightSpan() {
    if (study && study.visible) {
      var bottom = laneY(study.parts.length - 1) - 0.2, top = study.lift + study.half[1] + 0.2, side = stacked() ? STUDY.length / 2 : 0;
      return { size: Math.max((top - bottom) / 2, study.half[0] + 0.2, STUDY.length * (side ? 0.6 : 1.05)) + 0.3, x: side, y: (top + bottom) / 2 };
    }
    var reach = 1.7;
    if (claim && claim.cloud.visible) reach = Math.max(reach, mix(1.5, (claim.high - claim.low) * FIELD.perDoubling / 2 + 0.35, claim.cloud.morph));
    return { size: reach, x: 0, y: 0 };
  }

  function nearPlace(cloud) { return band && claim && cloud === claim.cloud ? [scaleX(band.low), scaleX(band.high), now.near, 0] : [0, 0, 0, 0]; }

  function glowPlace() { return claim && claim.cloud.visible && sweepPlan && now.wave > 0 ? [now.sweep - 0.03, claim.front, claim.back, now.wave] : [0, 0, 0, 0]; }
  function ripplePlace() { return claim && claim.cloud.visible && published !== null && now.ripple > 0 && now.ripple < 1 ? [scaleX(published), rulerY(), landingSize() * (0.8 + 6 * now.ripple), 1 - now.ripple] : [0, 0, 0, 0]; }

  // Where the finale's harms all end: from the lowest result to the highest
  function markPlace() { return study && study.visible && study.high ? [study.low * study.unit, study.high * study.unit, study.mark, 0] : [0, 0, 0, 0]; }

  function balls() {
    var list = [];
    if (claim && claim.cloud.visible && now.ruler > 0.02 && now.sink < 0.5) {
      if (guess !== null) list.push({ at: [clamp(scaleX(guess), scaleX(1), scaleX(10000)), rulerY(), 0.028], size: 0.028, fill: [0.035, 0.036, 0.09], show: now.ruler });
      if (published !== null && now.showPublished > 0) list.push({ at: [scaleX(published), rulerY(), landingSize() + now.drop * 0.7], size: landingSize(), fill: [1, 1, 1], show: now.showPublished });
    }
    if (study && study.visible) study.parts.forEach(function (p, lane) {
      if (p.ring > 0 && p.outcome.published) list.push({ at: [p.side * p.outcome.published * study.unit, laneY(lane) - 0.09, (stacked() ? 0.034 : 0.04) + (1 - p.ring) * 0.6], size: stacked() ? 0.034 : 0.04, fill: [1, 1, 1], show: 1 });
    });
    return list;
  }

  function drawOnce(nudge) {
    var q = QUALITY[level], still = !!nudge, reach = lightSpan(), span = reach.size, turn = nudge ? nudge.turn : 0;
    var sun = unit([LOOK.light[0] + (nudge ? nudge.sunX : 0), LOOK.light[1] + (nudge ? nudge.sunY : 0), LOOK.light[2]]);
    var lightView = lookAt([reach.x + sun[0] * 6, reach.y + sun[1] * 6, sun[2] * 6], [reach.x, reach.y, 0]).matrix, a = 1, b = 11;
    var light = multiply([1 / span, 0, 0, 0, 0, 1 / span, 0, 0, 0, 0, 2 / (a - b), 0, 0, 0, (a + b) / (a - b), 1], lightView);
    var c = cameraMatrix(camera, nudge), list = clouds(), round = balls(), p, every = still ? 1 : q.shadowEvery;
    var pixels = canvas.height / Math.tan(LENS / 2);

    // 1. What the light can see
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.shadowFrame);
    gl.viewport(0, 0, targets.map, targets.map); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT);
    p = programs.shadow; gl.useProgram(p.program);
    list.forEach(function (cloud) {
      var skip = cloud.count > 60000 ? every : 1;
      set(p, cloudValues(cloud));
      set(p, { uNear: nearPlace(cloud), uLight: light, uPixels: targets.map / span * 1.15 * Math.sqrt(skip) });
      gl.bindVertexArray(cloud.array);
      thin(cloud, skip);
      gl.drawArrays(gl.POINTS, 0, Math.floor(cloud.count / skip));
      if (skip > 1) thin(cloud, 1);
    });
    p = programs.ball; gl.useProgram(p.program); gl.bindVertexArray(null);
    round.forEach(function (r) { set(p, { uCamera: light, uAt: r.at, uSize: r.size * r.show, uPixels: targets.map / span, uFlat: 1 }); gl.drawArrays(gl.POINTS, 0, 1); });

    // 2. The picture
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.oneFrame);
    gl.viewport(0, 0, canvas.width, canvas.height);
    var g = LOOK.ground.map(function (v) { return Math.pow(v, 2.2); });
    gl.clearColor(g[0], g[1], g[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, targets.shadow);
    var shared = { uCamera: c.matrix, uLight: light, uLightSpan: span, uShadow: 0, uTurn: turn, uSun: sun, uRight: c.view.right, uUp: c.view.up, uForward: c.view.forward, uInk: LOOK.ink };

    p = programs.ground; gl.useProgram(p.program); set(p, shared);
    set(p, { uGround: LOOK.ground, uShade: LOOK.groundShadow, uTaps: still ? 6 : q.taps, uRuler: 0, uFine: 0, uGlow: glowPlace(), uRipple: ripplePlace(), uMark: markPlace(), uMarkY: study ? [study.markLow, study.markHigh] : [0, 0] });
    if (claim && claim.cloud.visible && now.ruler > 0) {
      var b0 = band ? scaleX(band.low) : 0, b1 = band ? scaleX(band.high) : 0, slim = 0.035;
      if (b1 - b0 < slim) { b0 = (b0 + b1 - slim) / 2; b1 = b0 + slim; }
      set(p, {
        uRuler: now.ruler, uRule: [now.ruleFrom, now.ruleTo, rulerY(), 0.0035], uTicks: [scaleX(1), Math.log2(10) * FIELD.perDoubling],
        uBand: [b0, b1, band ? now.band : 0, 0.026], uBandColor: rampColor(band && band.risk ? band.risk : 0.07), uFine: now.fine
      });
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    p = programs.grains; gl.useProgram(p.program); set(p, shared);
    if (p.places.uRamp) gl.uniform3fv(p.places.uRamp.at, [].concat.apply([], LOOK.ramp));
    list.forEach(function (cloud) {
      set(p, cloudValues(cloud));
      set(p, {
        uPixels: pixels, uTaps: still ? 6 : q.taps, uPaleColor: LOOK.ruledOut, uPlain: LOOK.person, uMark: cloud.colors === "extra" ? markPlace() : [0, 0, 0, 0], uNear: nearPlace(cloud),
        uColors: cloud.colors === "ramp" ? 0 : cloud.colors === "people" ? 1 : 2,
        uStrong: cloud.colors === "people" || cloud.colors === "ramp" ? LOOK.ramp[4] : LOOK[cloud.colors]
      });
      gl.bindVertexArray(cloud.array); gl.drawArrays(gl.POINTS, 0, cloud.count);
    });
    gl.bindVertexArray(null);
    p = programs.ball; gl.useProgram(p.program); set(p, shared);
    round.forEach(function (r) { set(p, { uAt: r.at, uSize: r.size * r.show, uPixels: pixels, uFill: r.fill, uFlat: 0 }); gl.drawArrays(gl.POINTS, 0, 1); });
    gl.disable(gl.DEPTH_TEST);
  }

  // Reads every nth grain, for lighter shadows while moving
  function thin(cloud, n) {
    [[4, gl.SHORT, 8], [4, gl.SHORT, 8], [4, gl.UNSIGNED_BYTE, 4], [2, gl.UNSIGNED_BYTE, 2]].forEach(function (part, i) {
      gl.bindBuffer(gl.ARRAY_BUFFER, cloud.buffers[i]);
      gl.vertexAttribPointer(i, part[0], part[1], i !== 3, n === 1 ? 0 : part[2] * n, 0);
    });
  }

  function present(image, share) {
    var p = programs.copy;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(p.program);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, image);
    set(p, { uImage: 0, uView: [canvas.width, canvas.height], uShare: share, uFinish: 1 });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);
  }

  function rampColor(risk) {
    var f = clamp((Math.log10(risk) + 3) / 3, 0, 0.9999) * 4, i = Math.floor(f);
    return LOOK.ramp[i].map(function (v, k) { return mix(v, LOOK.ramp[i + 1][k], f - i); });
  }

  // Evenly spread points in a circle, a different one for each still frame
  function spot(i, a, b) {
    var turn = i * 2.39996323 * a + b, r = Math.sqrt(((i * 0.61803399 + b) % 1));
    return [Math.cos(turn) * r, Math.sin(turn) * r];
  }

  function drawStill() {
    var i = stillCount, edge = spot(i, 1, 0.1), sun = spot(i, 1.7, 0.4), lens = spot(i, 2.3, 0.7), blur = 0.0013 * camera.distance;
    drawOnce({ x: edge[0] * 1.2 / density, y: edge[1] * 1.2 / density, sunX: sun[0] * 0.11, sunY: sun[1] * 0.11, lensX: lens[0] * blur, lensY: lens[1] * blur, turn: i * 1.7 });
    var p = programs.copy;
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.sumFrame);
    if (i === 0) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(p.program); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, targets.one);
    set(p, { uImage: 0, uView: [canvas.width, canvas.height], uShare: 1 / STILL_FRAMES, uFinish: 0 });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);
    gl.disable(gl.BLEND);
    stillCount++;
    present(targets.sum, STILL_FRAMES / stillCount);
  }

  // ---------------------------------------------------------------- without a 3D chip

  // Between two steps the old picture fades into the new one
  var fade = false;
  function softCut() {
    var old = document.createElement("canvas");
    old.width = canvas.width; old.height = canvas.height; old.className = "scene-old"; old.setAttribute("aria-hidden", "true");
    old.getContext("2d").drawImage(canvas, 0, 0);
    canvas.after(old);
    requestAnimationFrame(function () { requestAnimationFrame(function () { old.style.opacity = 0; }); });
    setTimeout(function () { old.remove(); }, 700);
  }

  // The same finished pictures, worked out here instead of on a graphics chip.
  // Same grains, places, colors and camera. No movement, only the end of each step.
  function* drawFlat() {
    var mine = claim;
    var w = canvas.width, h = canvas.height, ctx = canvas.getContext("2d"), image = ctx.createImageData(w, h), px = image.data;
    var m = cameraMatrix(camera), k = SPAN / 32767, sun = unit(LOOK.light), pixels = h / Math.tan(LENS / 2);
    var sw = Math.ceil(w / 4), sh = Math.ceil(h / 4), shade = new Float32Array(sw * sh), stamps = {}, ramp = [], list = clouds(), mark = markPlace(), i, x, y, one;
    yield;
    for (i = 0; i < 256; i++) ramp[i] = rampColor(Math.pow(10, i / 85 - 3));
    var depth = new Float32Array(w * h).fill(1e9);
    yield;

    function seen(X, Y, Z) { var q = project(m.matrix, X, Y, Z); q[0] = (q[0] + 1) / 2 * w; q[1] = (1 - q[1]) / 2 * h; return q; }
    function ink(v) { return Math.pow(clamp(v / (1 + v * 0.13), 0, 1), 1 / 2.2) * 255; }

    // Light and gloss for every pixel of a ball with this radius
    function stamp(r) {
      if (stamps[r]) return stamps[r];
      var list_ = [], a, b;
      for (b = -r; b <= r; b++) for (a = -r; a <= r; a++) {
        var u = a / (r + 0.35), v = -b / (r + 0.35), d = u * u + v * v;
        if (d > 1) continue;
        var z = Math.sqrt(1 - d), n = [0, 1, 2].map(function (j) { return m.view.right[j] * u + m.view.up[j] * v - m.view.forward[j] * z; });
        var bright = Math.max(dot(n, sun), 0), sky = 0.5 + 0.5 * n[2], half_ = unit([sun[0] - m.view.forward[0], sun[1] - m.view.forward[1], sun[2] - m.view.forward[2]]);
        list_.push([a, b, sky, bright, r > 1 ? Math.pow(Math.max(dot(n, half_), 0), 60) * 0.6 : 0]);
      }
      return (stamps[r] = list_);
    }

    for (one = 0; one < list.length; one++) {
      var cloud = list[one], v = cloudValues(cloud), landed = cloud.morph > 0.5, nearBy = nearPlace(cloud), from = landed ? cloud.end : cloud.start, study_ = v.uStudy > 0;
      if (cloud.sink > 0.5) continue;
      for (i = 0; i < cloud.count; i++) {
        if (!(i & 2047)) yield;
        var pale = landed && cloud.out[i * 2] && (study_ || v.uShowOut > 0.5), X = from[i * 4] * k, Y = from[i * 4 + 1] * k, Z = pale ? 0.0016 : from[i * 4 + 2] * k + (landed ? v.uLift * ((cloud.look[i * 4 + 1] / 255 * 7.3 + cloud.look[i * 4] / 255) % 1) : 0);
        var size = cloud.size * (0.86 + 0.28 * cloud.look[i * 4 + 3] / 255) * (pale ? v.uPaleSize : landed ? 1 + v.uGrow : v.uSnug) * (i === v.uPick ? 2.6 : 1);
        if (!pale) {
          var g = seen(X - sun[0] / sun[2] * Z, Y - sun[1] / sun[2] * Z, 0), gx = g[0] / 4 | 0, gy = g[1] / 4 | 0;
          var wide = size * pixels / g[2] / 8, reach = Math.min(12, wide | 0);   // a big ball shades more than one spot
          for (y = gy - reach; y <= gy + reach; y++) for (x = gx - reach; x <= gx + reach; x++) {
            if (x < 0 || y < 0 || x >= sw || y >= sh || (x - gx) * (x - gx) + (y - gy) * (y - gy) > wide * wide + 0.2) continue;
            shade[y * sw + x] += reach ? 1 : Math.min(1, size * 14 * (size * pixels / g[2] / 6));
          }
        }
        var q = seen(X, Y, Z), r = clamp(Math.round(size * pixels / q[2] / 2 - 0.35), 0, 24), cx = Math.round(q[0]), cy = Math.round(q[1]);
        if (cx < -r || cy < -r || cx >= w + r || cy >= h + r) continue;
        var tone = cloud.look[i * 4 + 2] / 255, c, open = landed ? 0.74 + 0.26 * smooth(Z / 0.06) : 0.42 + 0.58 * from[i * 4 + 3] / 32767;
        if (pale) c = cloud.colors === "extra" && mark[2] > 0.5 && X >= mark[0] && X <= mark[1] ? LOOK.markedOut : LOOK.ruledOut;
        else if (cloud.colors === "ramp") c = ramp[cloud.look[i * 4 + 2]];
        else if (cloud.colors === "people") c = tone > 0.5 ? LOOK.ramp[4] : LOOK.person;
        else { c = LOOK[cloud.colors]; if (tone < 0.6) c = c.map(function (e) { return mix(e, 1, 0.5); }); }
        if (pale && nearBy[2] > 0.5) { var far = smooth((Math.max(nearBy[0] - X, X - nearBy[1]) - 0.22) / 0.33); if (far > 0.985) continue; c = [mix(c[0], 0.788, far), mix(c[1], 0.79, far), mix(c[2], 0.811, far)]; }
        var own = 0.86 + 0.28 * cloud.look[i * 4 + 1] / 255, dots = stamp(r), flat = pale ? Math.max(0.2, -m.view.forward[2]) * (r + 0.35) : 99;
        for (var j = 0; j < dots.length; j++) {
          var s = dots[j]; if (s[1] > flat || s[1] < -flat) continue; x = cx + s[0]; y = cy + s[1];
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          var at = y * w + x;
          if (depth[at] <= q[2]) continue;
          depth[at] = q[2];
          var sky = pale ? 1 : s[2], light = pale ? 0.7 : s[3], gloss = pale ? 0 : s[4];
          px[at * 4] = ink(c[0] * own * (mix(0.31, 0.63, sky) * open * 0.78 + 1.22 * light) + gloss);
          px[at * 4 + 1] = ink(c[1] * own * (mix(0.28, 0.67, sky) * open * 0.78 + 1.16 * light) + gloss);
          px[at * 4 + 2] = ink(c[2] * own * (mix(0.38, 0.82, sky) * open * 0.78 + 1.06 * light) + gloss);
          px[at * 4 + 3] = 255;
        }
      }
    }

    for (i = 0; i < shade.length; i++) shade[i] = Math.min(1, shade[i]);
    for (i = 0; i < 2; i++) { yield; shade = blurColumns(blurRows(shade, sw, sh, 3), sw, sh, 3); }
    yield;
    // The picture on screen stays until here. If the scene has moved on meanwhile, the next one replaces it
    if (claim !== mine || canvas.width !== w || canvas.height !== h || (again && fade)) return;
    if (fade) { fade = false; softCut(); }
    ctx.fillStyle = "rgb(" + LOOK.ground.map(function (v) { return Math.round(v * 255); }).join(",") + ")"; ctx.fillRect(0, 0, w, h);
    var small = document.createElement("canvas"), soft = new ImageData(sw, sh); small.width = sw; small.height = sh;
    for (i = 0; i < shade.length; i++) { for (x = 0; x < 3; x++) soft.data[i * 4 + x] = LOOK.groundShadow[x] * 255; soft.data[i * 4 + 3] = shade[i] * 255; }
    small.getContext("2d").putImageData(soft, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(small, 0, 0, sw * 4, sh * 4);

    function line(x0, y0, x1, y1, wide, color) {
      var a = seen(x0, y0, 0), b = seen(x1, y1, 0);
      if (a[2] < 0.05 || b[2] < 0.05) return;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineWidth = wide; ctx.strokeStyle = color; ctx.stroke();
    }
    function css(c) { return "rgb(" + c.map(function (v) { return Math.round(Math.pow(v, 1 / 2.2) * 255); }).join(",") + ")"; }
    if (claim && claim.cloud.visible && now.ruler > 0.5) {
      var ry = rulerY(), v;
      line(now.ruleFrom, ry, now.ruleTo, ry, 2 * density, "#40415d");
      for (v = 1; v <= 10000; v *= 10) if (scaleX(v) >= now.ruleFrom && scaleX(v) <= now.ruleTo) line(scaleX(v), ry, scaleX(v), ry - 0.045, 2 * density, "#40415d");
      if (band && now.band > 0.5) line(Math.min(scaleX(band.low), scaleX((band.low + band.high) / 2) - 0.018), ry, Math.max(scaleX(band.high), scaleX((band.low + band.high) / 2) + 0.018), ry, 0.05 * pixels / seen(scaleX(band.low), ry, 0)[2] / 2, css(rampColor(band.risk || 0.07)));
    }
    if (mark[2] > 0.5) {
      ctx.beginPath(); [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(function (p) { var q = seen(mark[p[0]], p[1] ? study.markHigh : study.markLow, 0); ctx.lineTo(q[0], q[1]); });
      ctx.fillStyle = "#ecd8e0"; ctx.fill();
    }
    var grains = document.createElement("canvas"); grains.width = w; grains.height = h; grains.getContext("2d").putImageData(image, 0, 0); ctx.drawImage(grains, 0, 0);
    balls().forEach(function (b) {
      var q = seen(b.at[0], b.at[1], b.at[2]), r = b.size * pixels / q[2] / 2;
      ctx.beginPath(); ctx.arc(q[0], q[1], r * 0.9, 0, 7); ctx.fillStyle = css(b.fill); ctx.fill(); ctx.lineWidth = r * 0.2; ctx.strokeStyle = "#1a1b3d"; ctx.stroke();
    });
  }

  // ---------------------------------------------------------------- the loop

  function wake() {
    stillCount = 0;
    if (mode === "none" || !width) { advance(); return; }
    if (mode === "flat") {   // several changes in one step make one picture
      again = true;
      if (!running) { running = true; requestAnimationFrame(flatTurn); }
      return;
    }
    if (!running) { running = true; lastDraw = 0; requestAnimationFrame(tick); }
  }

  var again = false;
  function flatTurn() {
    again = false;
    if (!camera || !width) { running = false; return; }
    advance();
    inSlices(drawFlat(), function () { return true; }).then(function () {
      drawLabels();
      if (again) requestAnimationFrame(flatTurn); else running = false;
    });
  }

  function tick(time) {
    if (mode !== "webgl" || !width) { running = false; return; }
    var moving = moves.length > 0 || cameraMove !== null || waiting.length > 0;
    if (moving) {
      advance();
      if (onScreen) { drawOnce(null); present(targets.one, 1); drawLabels(); judgeSpeed(time); }
      stillCount = 0;
    } else {
      if (!onScreen) { running = false; return; }
      if (stillCount > 2) { var before = level; judgeSpeed(time); if (level !== before) { requestAnimationFrame(tick); return; } } else { lastDraw = time; slow = []; }
      if (stillCount === 0) drawLabels();
      if (floatTargets) drawStill();
      else { drawOnce(null); present(targets.one, 1); stillCount = STILL_FRAMES; }
      if (stillCount >= STILL_FRAMES) { running = false; return; }
    }
    requestAnimationFrame(tick);
  }

  // Slow frames while moving: step down one level of quality
  function judgeSpeed(time) {
    if (lastDraw && time - lastDraw < 1000) slow.push(time - lastDraw);
    lastDraw = time;
    if (slow.length < 10 || forced) return;
    var middle = slow.slice().sort(function (x, y) { return x - y; })[5];
    slow = [];
    if (window.Scene) window.Scene.frameTime = middle;
    if (middle > 30 && level < QUALITY.length - 1) { level++; resize(true); }
  }

  // ---------------------------------------------------------------- size

  function resize(force) {
    var box = canvas.getBoundingClientRect(), w = Math.round(box.width), h = Math.round(box.height);
    if (!w || !h) { width = 0; return; }
    if (!force && w === width && h === height) return;
    width = w; height = h;
    var screen_ = window.devicePixelRatio || 1;
    density = Math.min(screen_ < 1.5 && !window.__sceneStill ? screen_ * (QUALITY[level].finer || 1) : screen_, QUALITY[level].density);
    canvas.width = Math.round(w * density); canvas.height = Math.round(h * density);
    if (mode === "webgl") makeTargets();
    if (!cameraMove || !force) { cameraMove = null; aim(cameraName(), 0); }
    wake();
  }

  function cameraName() { return stage === "study" && study && study.landed ? "landed" : stage === "answer" && !closeUp ? "field" : stage; }

  // ---------------------------------------------------------------- words on the picture

  var spans = {};

  function label(key, text, x, y, z, className) {
    var s = spans[key];
    if (!s) { s = spans[key] = document.createElement("span"); labels.appendChild(s); }
    s.className = "scene-label " + (className || ""); s.used = true;
    if (s.textContent !== text) s.textContent = text;
    var q = project(cameraMatrix(camera).matrix, x, y, z);
    var left = (q[0] + 1) / 2 * width;
    if (key.indexOf("group") === 0) left = Math.max(8, Math.min(left, width - 12 - s.offsetWidth));
    if (key === "band") left = Math.min(left, width - 26 - s.offsetWidth);
    s.style.transform = "translate(" + left.toFixed(1) + "px," + ((1 - q[1]) / 2 * height).toFixed(1) + "px)";
  }

  function words(n) { return Math.round(n).toLocaleString("en-US"); }

  function drawLabels() {
    if (!labels || !camera) return;
    var key, moving = cameraMove !== null;
    for (key in spans) spans[key].used = false;
    labels.classList.toggle("is-upright", upright() && camera.yaw > 1.2);
    if (claim && claim.cloud.visible && now.ruler > 0.9 && now.sink < 0.1 && !moving) {
      [1, 10, 100, 1000, 10000].forEach(function (v) {
        if (scaleX(v) >= now.ruleFrom && scaleX(v) <= now.ruleTo && inView(scaleX(v), rulerY()) && !tooNear(v)) label("tick" + v, words(v), scaleX(v), rulerY() - 0.065, 0, "is-tick");
      });
      // With no whole ten in view, the claim's own two ends mark the scale
      var low = Math.pow(2, claim.low), high = Math.pow(2, claim.high);
      if (![1, 10, 100, 1000, 10000].some(function (v) { return scaleX(v) >= now.ruleFrom && scaleX(v) <= now.ruleTo; })) [low, high].forEach(function (v, i) {
        if (!tooNear(v)) label("end" + i, words(v), scaleX(v), rulerY() - 0.02, 0, "is-tick");
      });
      if (guess !== null) label("guess", "Your guess", scaleX(guess), rulerY(), 0.028, "is-guess");
      if (published !== null && now.showPublished > 0.9 && now.drop < 0.05 && band && frontView()) [["low", Math.floor(band.low)], ["high", Math.ceil(band.high)]].forEach(function (end) {
        if (Math.abs(screenX(end[1]) - screenX(published)) > 46) label("band" + end[0], words(end[1]), scaleX(end[1]), rulerY() - 0.05, 0, "is-tick is-dark is-range");
      });
      if (published !== null && now.showPublished > 0.9 && now.drop < 0.05) label("published", words(published), scaleX(published), rulerY() - 0.05, 0, "is-published" + (camera.yaw > 0.6 ? " is-beside" : ""));
    }
    // On wide screens the page's buttons name the harms, so only the others need a name here
    if (study && study.visible && !study.landed && !moving && stage === "study") study.parts.forEach(function (p, i) {
      var tall = stacked(), way = p.outcome.direction === "fewer" ? "fewer: " : p.outcome.direction === "extra" ? "more: " : "unclear: ";
      if (tall || way !== "more: ") label("number" + i, way + p.outcome.name.toLowerCase(), study.places[i].x + (tall ? study.places[i].width / 2 + 0.1 : 0), study.places[i].y - (tall ? 0 : p.cloud.numberHeight / 2 + 0.03), 0, tall ? "is-lane is-name" : "is-tick is-dark");
    });
    // Too few results to spell the number in grains, so it's written out
    if (claim && claim.cloud.visible && claim.cloud.count < 900 && stage === "number" && claim.cloud.morph < 0.05) label("number", claim.headline, 0, 0, 0.1, "is-number");
    if (people && stage === "people" && !moving && people.cloud.morph > 0.99) [["c", "nc"], ["t", "nt"]].forEach(function (k, side) {
      var tall = stacked(), n = people.counts, text = words(n[k[0]]) + " of " + words(n[k[1]]) + " " + claim.names[side];
      label("group" + side, text, tall ? -people.reach[0] / 2 : side ? 0.07 : -0.07 - people.reach[0], tall ? (side ? -groupGap(people.reach[1]) : 0.02 + people.reach[1]) + 0.08 : -people.reach[1] / 2 - 0.03, 0, tall ? "is-group is-above" : "is-group");
    });
    if (study && study.visible && study.landed && !moving) study.parts.forEach(function (p, lane) {
      if (p.cloud.morph < 0.99) return;
      var side = p.side, tall = stacked();
      // The name sits on the empty side of zero, level with its row
      label("lane" + lane, p.outcome.text || p.outcome.name + ", " + p.outcome.headline, tall ? 0 : -side * 0.06, laneY(lane) + (tall ? 0.33 : 0.085), 0, side > 0 && !tall ? "is-lane is-left" : "is-lane");
    });
    if (study && study.visible && study.landed && !moving && study.parts.every(function (p) { return p.cloud.morph > 0.99; })) {
      var tall = stacked(), rows = study.parts.length;
      if (study.high && study.mark > 0.9) label("mark", study.low + " to " + study.high + (tall ? "" : " extra"), (study.low + study.high) / 2 * study.unit, tall ? study.markLow - 0.02 : study.markHigh + 0.03, 0, tall ? "is-mark is-below" : "is-mark");
      label("strips", "Each grey strip is 10,000 " + study.who + ". Each ball is one extra case, or one fewer. Paler balls show the range." + (study.parts.some(function (p) { return p.outcome.published; }) ? " White marks the study\u2019s own count." : ""),
0, laneY(rows - 1) - 0.15, 0, tall ? "is-note" : "is-note is-foot");
    }
    // What is left after a clue, counted, and where it lies on the scale
    if (claim && claim.cloud.visible && claim.left && band && now.band > 0.9 && !moving && (stage === "answer" || stage === "published")) {
      var middle = (scaleX(band.low) + scaleX(band.high)) / 2;
      if (claim.each === 1) label("left", words(claim.left) + (claim.left === 1 ? " result left" : " results left"), camera.yaw > 1.2 ? scaleX(band.high) + 0.1 : middle, camera.yaw > 1.2 ? 0 : claim.back, now.lift + 0.05 + claim.cloud.size * (1 + now.grow) * (now.lift > 0.05 ? 0 : 2), "is-count");
      if (published === null) label("band", band.high - band.low < 0.5 ? words(band.low) : words(Math.floor(band.low)) + " to " + words(Math.ceil(band.high)), middle, rulerY() - 0.05, 0, "is-published is-band" + (camera.yaw > 0.6 ? " is-beside" : ""));
    }
    for (key in spans) spans[key].hidden = !spans[key].used;
  }

  // Keeps the scale's own numbers off the larger one beside them
  function tooNear(v) {
    var big = published !== null ? scaleX(published) : band && now.band > 0.1 ? (scaleX(band.low) + scaleX(band.high)) / 2 : null;
    return big !== null && Math.abs(scaleX(v) - big) < (published !== null ? 0.1 : 0.16);
  }

  function screenX(helped) { return (project(cameraMatrix(camera).matrix, scaleX(helped), rulerY(), 0)[0] + 1) / 2 * width; }

  function inView(x, y) { var q = project(cameraMatrix(camera).matrix, x, y, 0); return Math.abs(q[0]) < 0.97 && Math.abs(q[1]) < 0.97; }

  // ---------------------------------------------------------------- the finale

  function layOutStudy(outcomes) {
    var tall = stacked(), biggest = 0, places = [], gap = 0.14, x = 0, y = 0;
    outcomes.forEach(function (o) { biggest = Math.max(biggest, Math.abs(o.percent)); });
    outcomes.forEach(function (o) {
      // Area follows the percentage, so 113% towers over 26%
      var size = Math.max(0.3, Math.sqrt(Math.abs(o.percent) / biggest)), wide = size * (o.headline.length > 3 ? 1.32 : 1.0);
      if (tall) { wide *= 1.5; places.push({ x: wide / 2, y: y - size * 0.36, width: wide }); y -= size * 0.72 + 0.16; }
      else { places.push({ x: x + wide / 2, y: size * 0.2, width: wide }); x += wide + gap; }
    });
    if (tall) {
      places.forEach(function (p) { p.y += -y; });
      return { places: places, half: [2.05, -y / 2], lift: -y / 2 };
    }
    // The harms stand in front. Anything the treatment lowered stands behind them, on the right
    var rows = { extra: 0, fewer: 0 }, wide;
    places.forEach(function (p, i) { p.row = outcomes[i].direction === "fewer" ? "fewer" : "extra"; p.x = rows[p.row] + p.width / 2; rows[p.row] += p.width + gap; });
    wide = Math.max(rows.extra, rows.fewer) - gap;
    places.forEach(function (p) { p.x += p.row === "fewer" ? wide / 2 - rows.fewer + gap : -wide / 2; });
    // Far enough back to clear whatever stands in front of them, and their own labels
    var clear = rows.extra ? 0.52 : 0, start = wide / 2 - rows.fewer + gap;
    places.forEach(function (p) { if (p.row === "extra" && p.x + p.width / 2 > start) clear = Math.max(clear, p.y * 2.1 + 0.24); });
    places.forEach(function (p) { if (p.row === "fewer") p.y += clear; });
    return { places: places, half: [wide / 2, rows.fewer && rows.extra ? 0.34 + clear : 0.42], lift: 0 };
  }

  function studyCamera(name, tall) {
    if (name === "study") { var h = study.half; return tall ? frameBox([0, 2 * h[0], study.lift - h[1], study.lift + h[1], 0, 0.12], 0.45, 0) : frameHigh([-h[0], h[0], -0.06, h[1] + 0.02, 0, 0.12], 0.4, 0.8, -0.08); }
    var last = 0, left = false, falling = study.parts.some(function (p) { return !p.fallen; });
    study.parts.forEach(function (p, i) { if (p.fallen) last = Math.max(last, i); if (p.outcome.direction === "fewer") left = true; });
    var wide = STUDY.length + 0.06, bottom = laneY(Math.max(last, tall ? 3 : 2)) - 0.12;
    // While numbers are still standing they stay in view, above the rows
    if (falling) return tall ? frameBox([0, wide, bottom, study.half[1] + study.lift, 0, 0.12], 0.4, 0) : frameBox([-study.half[0], study.half[0], bottom, study.half[1], 0, 0.12], 0.62, 0);
    return frameBox([tall ? 0 : left ? -wide : -0.7, wide, bottom - (tall ? 0.5 : 0), laneY(0) + (tall ? 0.46 : 0.38), 0, 0.05], tall ? 0.3 : 0.5, 0);
  }

  function dropOutcome(index, duration) {
    var part = study.parts[index];
    fade = true;
    part.fallen = true; study.landed = true;
    aim("landed", duration);
    move(part.cloud, "morph", 1, duration, 0, function (t) { return t; });
    move(part, "ring", part.outcome.published ? 1 : 0, 450, duration, easeOut);
    return whenStill();
  }

  // ---------------------------------------------------------------- what the page calls

  function show(cloud) { if (mode === "webgl" && !cloud.buffers) upload(cloud); }

  function clearPeople() { if (people) { discard(people.cloud); people = null; } }

  function toField(duration, delay) {
    if (!claim) return;
    clearStudy(); claim.cloud.visible = true;
    move(now, "sink", 0, 700, 0); move(claim.cloud, "sink", 0, 700, 0);
    move(claim.cloud, "morph", 1, duration, delay, function (t) { return t; });
    move(now, "ruler", 1, 700, claim.cloud.morph > 0.9 ? 0 : duration - 500, easeOut);
  }

  function stepAside(time) {
    if (stillOnly) return;
    var scene_ = canvas.parentNode;
    scene_.classList.add("is-tearing"); setTimeout(function () { scene_.classList.remove("is-tearing"); }, time);
  }

  function clearStudy() { if (study) { study.parts.forEach(function (p) { discard(p.cloud); }); study = null; } }

  var Scene = {
    frameTime: 0,

    // Starts the drawing. Returns "webgl", "flat" (no 3D chip) or "none"
    init: function (canvasElement, labelsElement) {
      canvas = canvasElement; labels = labelsElement || null;
      stillOnly = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (labels) frame = canvas.parentNode.querySelector(".scene-frame") || labels;
      mode = "none";
      try { mode = startChip() ? "webgl" : "none"; } catch (e) { gl = null; if (window.console) console.warn("3D is off: " + e.message); }
      if (mode === "none") {
        if (canvas.getContext("webgl2")) { var fresh = canvas.cloneNode(false); canvas.replaceWith(fresh); canvas = fresh; }
        mode = canvas.getContext("2d") ? "flat" : "none"; stillOnly = true;
      }
      Scene.mode = mode;
      if (window.ResizeObserver) new ResizeObserver(function () { resize(false); }).observe(canvas);
      if (window.ResizeObserver && frame) new ResizeObserver(follow).observe(frame);
      if (window.IntersectionObserver) new IntersectionObserver(function (e) {
        onScreen = e[e.length - 1].isIntersecting; if (onScreen) wake();
      }).observe(canvas);
      canvas.addEventListener("click", onClick);
      canvas.addEventListener("pointerdown", startTurn);
      canvas.addEventListener("pointermove", turn);
      ["pointerup", "pointercancel"].forEach(function (name) { canvas.addEventListener(name, endTurn); });
      resize(true);
      return mode;
    },

    // points: x, y, risk, c, t (arrays), n, nc, nt. Returns how many results one grain stands for
    // The grains are placed in short slices. Calls made meanwhile wait their turn, see below
    setClaim: function (points, options) {
      options = options || {};
      var turn_ = ++claimTurn;
      building = inSlices(claimCloud(points, options.headline || "50%"), function () { return turn_ === claimTurn; }).then(function (next) {
        if (!next) return undefined;           // a newer claim took over
        building = null;
        if (claim) discard(claim.cloud);
        clearPeople(); clearStudy();
        moves = []; sweepPlan = null; pickIndex = -1; picked = null; band = null; published = null; guess = null;
        now.sweep = 99; now.wave = 0; now.showOut = 1; now.grow = 0; now.lift = 0; now.near = 0; now.ruler = 0; now.band = 0; now.drop = 1; now.showPublished = 0; now.sink = 0; now.ripple = 0; now.fine = 0;
        claim = next; fade = true;
        // The ruler runs a little past the claim on both sides
        claim.scale = [Math.pow(2, claim.low) * 0.62, Math.min(10800, Math.pow(2, claim.high) * 1.9)];
        now.ruleFrom = fieldX(Math.log2(claim.scale[0]), claim); now.ruleTo = fieldX(Math.log2(claim.scale[1]), claim);
        claim.each = options.each || 1; claim.names = [options.comparison || "", options.treated || ""];
        show(claim.cloud);
        stage = "number"; cameraMove = null; aim("number", 0); settle(); wake();
        return { each: claim.each };
      });
      return building;
    },

    // Resolves when the picture is still. Safe to call in the middle of a move
    setStage: function (name, details) {
      var from = stage;
      fade = true;
      if (name === "study") return Scene.openStudy(details);
      if (!claim) return Promise.resolve();
      stage = name;
      if (name !== "people" && people) { var old = people; move(people.cloud, "sink", 1.2, 500); setTimeout(function () { if (people === old && stage !== "people") { clearPeople(); wake(); } }, 700); }
      if (name === "number") {
        clearStudy(); claim.cloud.visible = true; pickIndex = -1;
        move(claim.cloud, "sink", 0, 400); move(now, "ruler", 0, 300); move(now, "band", 0, 300); move(now, "showPublished", 0, 300); move(now, "grow", 0, 500); move(now, "lift", 0, 500); move(now, "near", 0, 300);
        move(now, "showOut", 0, 500); move(claim.cloud, "morph", 0, TIME.gather, 200, function (t) { return t; });
        aim("number", TIME.gather, 200);
        return whenStill();
      }
      if (name === "field") {
        var opening = claim.cloud.morph < 0.5, time = opening ? TIME.open : TIME.camera;
        toField(TIME.open, 0);
        if (opening) stepAside(1700);
        // The tear starts with the camera still. Then the camera swings as grains settle
        aim("field", opening ? TIME.open - 700 : time, opening ? 700 : 0);
        move(now, "band", 0, 300); move(now, "near", 0, 600); move(now, "showPublished", 0, 200); move(now, "fine", 0, 200);
        if (claim.pending) return whenStill().then(function () { startSweep(); return whenStill(); });
        return whenStill();
      }
      if (name === "answer") {
        closeUp = false;
        var ready = Promise.resolve();
        if (claim.cloud.morph < 1 || from === "people") { toField(TIME.open, 0); aim("field", TIME.camera); ready = whenStill(); }
        return ready.then(function () {
          if (stage !== "answer") return;
          if (claim.pending) startSweep();
          return whenStill();
        }).then(function () {
          if (stage !== "answer") return;
          move(now, "fine", 0, 200); move(now, "band", 1, 500, 300, easeOut); move(now, "near", 1, 600, 200); closeUp = true; aim("answer", TIME.camera);
          return whenStill();
        });
      }
      if (name === "published") {
        toField(TIME.open, 0); now.band = 1; move(now, "near", 1, 600); aim("published", TIME.camera);
        now.drop = 1; now.showPublished = 0;
        var first = from === "published" || from === "answer" ? 0 : 500;
        if (band && published !== null && frontView()) { first += 650; move(now, "fine", 1, 500, first); }
        move(now, "showPublished", 1, 120, first); move(now, "drop", 0, TIME.land, first, landing);
        now.ripple = 0; if (!stillOnly) move(now, "ripple", 1, 900, first + TIME.land * 0.72, easeOut);
        return whenStill();
      }
      if (name === "people") {
        clearPeople();
        var at = picked ? picked : published !== null ? [scaleX(published), rulerY()] : [0, 0];
        people = peopleCloud(details, at);
        show(people.cloud);
        move(claim.cloud, "sink", 1.2, 600); move(now, "sink", 1, 600); move(now, "ruler", 0, 300); move(now, "band", 0, 300); move(now, "showPublished", 0, 300);
        move(people.cloud, "morph", 1, TIME.people, 250, function (t) { return t; });
        aim("people", TIME.people, 150);
        var each = people.each;
        return whenStill().then(function () { return { each: each }; });
      }
      return Promise.resolve();
    },

    // One byte per point: 0 fits, anything else is ruled out
    setRuledOut: function (bytes) {
      if (!claim) return Promise.resolve();
      var out = claim.cloud.out, i, changed = false;
      for (i = 0; i < claim.cloud.count; i++) {
        var next = bytes && bytes[i] ? 1 : 0;
        out[i * 2 + 1] = out[i * 2]; out[i * 2] = next;
        if (out[i * 2 + 1] !== next) changed = true;
      }
      claim.pending = changed;
      if (changed && claim.cloud.morph === 1 && stage !== "number" && stage !== "people") { startSweep(); return whenStill(); }
      return Promise.resolve();
    },

    // Call when text around the picture changes height, so the picture fits the space again
    // Holds the picture partway through the burst, for the thumbnail and gallery images
    pose: function (part, tear, view) {
      for (var key in view.look) LOOK[key] = view.look[key];
      moves = []; cameraMove = null; claim.cloud.morph = part; claim.cloud.tear = tear; camera = frameBox(view.box, view.tilt, view.yaw); settle(); wake();
    },

    refit: function () { if (mode !== "none" && camera) { aim(cameraName(), 500); wake(); } },

    onCount: function (listener) { countListener = listener; },
    setGuess: function (n) { guess = n === undefined ? null : n; wake(); },
    setBand: function (low, high, risk) { band = low === null || low === undefined ? null : { low: low, high: high, risk: risk }; wake(); },
    setPublished: function (value) { published = value === undefined ? null : value; if (published === null) now.showPublished = 0; wake(); },

    onPick: function (listener) { Scene.pickListener = listener; },
    pick: function (index) {
      pickIndex = index === null || index === undefined ? -1 : index;
      picked = pickIndex < 0 ? null : [claim.cloud.end[pickIndex * 4] * SPAN / 32767, claim.cloud.end[pickIndex * 4 + 1] * SPAN / 32767];
      wake();
    },

    // outcomes: key, name, headline ("113%"), percent, direction ("extra", "fewer", "unclear"), low, high, published
    // outcomes.who names them in the note: "women", or "people" when it's missing
    openStudy: function (outcomes) {
      clearPeople(); clearStudy(); stage = "study";
      var plan = layOutStudy(outcomes), most = 0;
      outcomes.forEach(function (o) { if (o.direction !== "unclear") most = Math.max(most, o.high); });
      var unit_ = STUDY.length * 0.92 / Math.max(1, most);
      study = { unit: unit_, who: outcomes.who || "people", visible: true, landed: false, places: plan.places, half: plan.half, lift: plan.lift, parts: outcomes.map(function (o, i) { return { outcome: o, cloud: outcomeCloud(o, plan.places[i], i, unit_), fallen: false, ring: 0, side: sideOf(o) }; }) };
      var harms = study.parts.filter(function (p) { return p.outcome.direction === "extra"; });
      study.mark = 0;
      if (harms.length > 1) {   // drawn only when the rows end close together
        study.low = Math.min.apply(null, harms.map(function (p) { return p.outcome.low; })); study.high = Math.max.apply(null, harms.map(function (p) { return p.outcome.high; }));
        if (study.high > study.low * 1.6) study.high = 0;
        study.markHigh = laneY(study.parts.indexOf(harms[0])) + STUDY.mat; study.markLow = laneY(study.parts.indexOf(harms[harms.length - 1])) - STUDY.mat / 2;
      }
      study.parts.forEach(function (p, i) { p.cloud.move = [plan.places[i].x, 0, 0]; show(p.cloud); });
      if (claim) claim.cloud.visible = false;
      now.ruler = 0; now.band = 0; now.showPublished = 0;
      cameraMove = null; aim("study", 0);
      return whenStill();
    },

    // Drops the picked outcome, then the others one at a time
    study: function (key) {
      if (!study) return { first: Promise.resolve(), all: Promise.resolve() };
      var mine = study, order = study.parts.map(function (p, i) { return i; }), chosen = study.parts.findIndex(function (p) { return p.outcome.key === key; });
      if (chosen < 0) chosen = 0;
      order.splice(chosen, 1);
      var first = dropOutcome(chosen, TIME.fall), all = order.reduce(function (chain, i) {
        return chain.then(function () { if (study === mine) return dropOutcome(i, TIME.next); });
      }, first).then(function () { if (study === mine) { aim("landed", TIME.camera); move(study, "mark", 1, 600, TIME.camera - 300); return whenStill(); } });
      return { first: first, all: all };
    }

  };

  // While a claim is being built, these wait for it. If a newer claim replaces it, they're dropped
  var building = null, claimTurn = 0;
  ["setStage", "setRuledOut", "setGuess", "setBand", "setPublished", "pick", "openStudy", "refit"].forEach(function (name) {
    var run = Scene[name];
    Scene[name] = function () {
      var given = arguments, turn_ = claimTurn;
      return building ? building.then(function () { return turn_ === claimTurn ? run.apply(Scene, given) : undefined; }) : run.apply(Scene, given);
    };
  });

  // Dragging sideways turns the picture a little. Up and down still scrolls the page
  var held = null, turned = false;
  function startTurn(event) {
    turned = false;
    if (!camera || cameraMove || moves.length || event.button) return;
    held = { x: event.clientX, from: turnBy };
  }
  function turn(event) {
    if (!held) return;
    if (cameraMove || moves.length) { held = null; return; }
    var by = event.clientX - held.x;
    if (!turned && Math.abs(by) < 8) return;
    if (!turned) { turned = true; try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* the drag still works inside the picture */ } }
    turnBy = clamp(held.from + by / width * 1.3, -0.5, 0.5);
    camera = cameraFor(cameraName());      // keeps the whole picture clear of the words
    wake();
  }
  function endTurn() { held = null; }

  function onClick(event) {
    if (turned) { turned = false; return; }
    if (!Scene.pickListener || !claim || (stage !== "field" && stage !== "answer" && stage !== "published") || moves.length) return;
    var box = canvas.getBoundingClientRect(), px = (event.clientX - box.left) / width * 2 - 1, py = 1 - (event.clientY - box.top) / height * 2;
    var m = cameraMatrix(camera).matrix, end = claim.cloud.end, out = claim.cloud.out, k = SPAN / 32767, best = -1, bestScore = Infinity, i;
    for (i = 0; i < claim.cloud.count; i++) {
      if (out[i * 2]) continue;
      var q = project(m, end[i * 4] * k, end[i * 4 + 1] * k, end[i * 4 + 2] * k), dx = (q[0] - px) * width / 2, dy = (q[1] - py) * height / 2, d = dx * dx + dy * dy;
      if (d > 484) continue;
      var score = Math.sqrt(d) + q[2] * 6;   // near the finger first, then nearest to the eye
      if (score < bestScore) { bestScore = score; best = i; }
    }
    if (best >= 0) { Scene.pick(best); Scene.pickListener(best); }
  }

  function startChip() {
    var wanted = new URLSearchParams(location.search).get("scene");   // ?scene=flat or ?scene=webgl, for testing
    forced = wanted === "webgl";
    if (wanted === "flat") return false;
    gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
    if (!gl) return false;
    var info = gl.getExtension("WEBGL_debug_renderer_info"), name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    // Drawing 3D without a 3D chip takes seconds a frame, so use the flat drawing instead
    if (wanted !== "webgl" && /swiftshader|llvmpipe|software|basic render/i.test(name)) return false;
    floatTargets = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
    buildAll();
    canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); running = false; mode = "none"; });
    canvas.addEventListener("webglcontextrestored", function () {
      targets = null; programs = {}; floatTargets = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
      buildAll(); mode = "webgl"; running = false;
      clouds().forEach(function (c) { c.buffers = null; upload(c); });
      resize(true);
    });
    return true;
  }

  window.Scene = Scene;
})();
