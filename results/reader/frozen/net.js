/*
 * The reader's network, run in the browser.
 *
 * Six small transformer layers. The first four read the whole summary once. The
 * last two read it again for one result at a time, and point at the numbers that
 * belong to it. The heavy arithmetic is in kernel.c, built as WebAssembly. There
 * is a plain JavaScript version of the same steps for browsers without it.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};
  const bytes = s => { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; };

  // --- plain JavaScript versions of kernel.c ---
  function linear(x, W, b, L, n, m) {
    const out = new Float32Array(L * m);
    for (let l = 0; l < L; l++) for (let o = 0; o < m; o++) {
      let s = b[o]; const p = l * n, q = o * n;
      for (let i = 0; i < n; i++) s += x[p + i] * W[q + i];
      out[l * m + o] = s;
    }
    return out;
  }
  function norm(x, g, b, L, d) {
    const out = new Float32Array(L * d);
    for (let l = 0; l < L; l++) {
      let m = 0, v = 0; const p = l * d;
      for (let i = 0; i < d; i++) m += x[p + i];
      m /= d;
      for (let i = 0; i < d; i++) v += (x[p + i] - m) * (x[p + i] - m);
      v = 1 / Math.sqrt(v / d + 1e-5);
      for (let i = 0; i < d; i++) out[p + i] = (x[p + i] - m) * v * g[i] + b[i];
    }
    return out;
  }
  function plainLayer(x, w, cs, sn, L, d, h, f) {
    const dh = d / h, hh = dh / 2; let at = 0;
    const take = n => w.subarray(at, at += n);
    const g1 = take(d), b1 = take(d), Wq = take(3 * d * d), bq = take(3 * d), Wo = take(d * d), bo = take(d), g2 = take(d), b2 = take(d), Wa = take(f * d), ba = take(f), Wb = take(d * f), bb = take(d);
    const q = linear(norm(x, g1, b1, L, d), Wq, bq, L, d, 3 * d), y = new Float32Array(L * d), a = new Float64Array(L), sc = 1 / Math.sqrt(dh);
    const Q = new Float32Array(L * dh), K = new Float32Array(L * dh);
    for (let k = 0; k < h; k++) {
      for (let l = 0; l < L; l++) for (let i = 0; i < hh; i++) {
        const c = cs[l * hh + i], s = sn[l * hh + i], p = l * 3 * d + k * dh + i, r = p + d;
        Q[l * dh + i] = (q[p] * c - q[p + hh] * s) * sc; Q[l * dh + hh + i] = (q[p] * s + q[p + hh] * c) * sc;
        K[l * dh + i] = q[r] * c - q[r + hh] * s; K[l * dh + hh + i] = q[r] * s + q[r + hh] * c;
      }
      for (let l = 0; l < L; l++) {
        let m = -Infinity, z = 0;
        for (let j = 0; j < L; j++) { let s = 0; for (let i = 0; i < dh; i++) s += Q[l * dh + i] * K[j * dh + i]; a[j] = s; if (s > m) m = s; }
        for (let j = 0; j < L; j++) { a[j] = Math.exp(a[j] - m); z += a[j]; }
        for (let j = 0; j < L; j++) { const e = a[j] / z; if (e < 1e-7) continue; const v = j * 3 * d + 2 * d + k * dh, o = l * d + k * dh; for (let i = 0; i < dh; i++) y[o + i] += e * q[v + i]; }
      }
    }
    const o = linear(y, Wo, bo, L, d, d); for (let i = 0; i < x.length; i++) x[i] += o[i];
    const u = linear(norm(x, g2, b2, L, d), Wa, ba, L, d, f); for (let i = 0; i < u.length; i++) if (u[i] < 0) u[i] = 0;
    const r = linear(u, Wb, bb, L, f, d); for (let i = 0; i < x.length; i++) x[i] += r[i];
  }

  // --- places apart, in 32 steps: exact when near, coarse when far ---
  function bucket(d) {
    const a = Math.abs(d); return (d > 0 ? 16 : 0) + (a < 8 ? a : Math.min(15, 8 + Math.floor(Math.log2(a / 8) * 8 / 6)));
  }

  async function makeNet(W, options) {
    const cfg = W.cfg, { d, h, f, emb } = cfg, buf = bytes(W.data).buffer, T = {};
    for (const [name, shape, at] of W.head) {
      if (shape.length === 1) { T[name] = new Float32Array(buf, at, shape[0]); continue; }
      const [r, c] = shape, s = new Float32Array(buf, at, r), q = new Int8Array(buf, at + 4 * r, r * c), a = new Float32Array(r * c);
      for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) a[i * c + j] = q[i * c + j] * s[i];
      T[name] = a;
    }
    const layers = [];
    for (const [g, n] of [['L', cfg.shared], ['C', cfg.cond]]) for (let i = 0; i < n; i++) {
      const p = g + '.' + i + '.', parts = ['n1.weight', 'n1.bias', 'q.weight', 'q.bias', 'o.weight', 'o.bias', 'n2.weight', 'n2.bias', 'a.weight', 'a.bias', 'b.weight', 'b.bias'].map(k => T[p + k]);
      const all = new Float32Array(parts.reduce((s, a) => s + a.length, 0)); let at = 0;
      for (const a of parts) { all.set(a, at); at += a.length; }
      layers.push(all);
    }
    const size = layers[0].length, MAX = 1024, hh = d / h / 2;
    const cs = new Float32Array(MAX * hh), sn = new Float32Array(MAX * hh);
    for (let l = 0; l < MAX; l++) for (let i = 0; i < hh; i++) { const a = l * Math.pow(1000, -i / hh); cs[l * hh + i] = Math.cos(a); sn[l * hh + i] = Math.sin(a); }
    let run = (x, i, L) => plainLayer(x, layers[i], cs, sn, L, d, h, f), fast = false;
    if (!(options && options.plain) && typeof WebAssembly !== 'undefined') {
      try {
        const scratch = MAX * (5 * d + 3 * (d / h) + d) + MAX, floats = layers.length * size + 2 * cs.length + MAX * d + scratch;
        const memory = new WebAssembly.Memory({ initial: Math.ceil((floats * 4 + 131072) / 65536) });
        const { instance } = await WebAssembly.instantiate(bytes(W.kernel), { env: { memory } });
        const base = (instance.exports.__heap_base ? instance.exports.__heap_base.value : 65536) + 15 & ~15, m = new Float32Array(memory.buffer);
        let at = base / 4; const put = a => { const p = at; m.set(a, p); at += a.length + 3 & ~3; return p; };
        const wp = layers.map(put), cp = put(cs), sp = put(sn), xp = at, tp = at + (MAX * d + 3 & ~3);
        run = (x, i, L) => { m.set(x, xp); instance.exports.layer(xp * 4, wp[i] * 4, cp * 4, sp * 4, tp * 4, L, d, h, f); x.set(m.subarray(xp, xp + L * d)); };
        fast = true;
      } catch (e) { /* no SIMD here: keep the plain version */ }
    }
    const index = new Map(W.words.split(' ').map((w, i) => [w, i + 4 + W.nh]));
    const wordId = t => { // unknown words share a slot by their ending
      const i = index.get(t); if (i !== undefined) return i;
      let k = 7; for (const c of Array.from(t).slice(-3)) k = (k * 31 + c.codePointAt(0)) % 1000003;
      return 4 + k % W.nh;
    };
    const mag = v => v === null ? 0 : v === 0 ? 1 : Math.max(2, Math.min(27, 2 + Math.floor((Math.log10(v) + 2) * 3 + 1e-9)));
    const addRow = (x, l, table, r) => { const e = T[table]; for (let i = 0; i < d; i++) x[l * d + i] += e[r * d + i]; };

    // Read the whole text once. Returns what each token came to mean, and the chance that each number is a result.
    function read(tokens) {
      const L = tokens.length, e = new Float32Array(L * emb), w = T['w.weight'];
      tokens.forEach((k, l) => { const id = k.num !== null ? 2 : wordId(k.t); e.set(w.subarray(id * emb, id * emb + emb), l * emb); });
      const x = linear(e, T['up.weight'], T['up.bias'], L, emb, d);
      tokens.forEach((k, l) => {
        addRow(x, l, 'fm.weight', mag(k.num)); addRow(x, l, 'fd.weight', k.num === null ? 0 : 1 + Math.min(k.dec, 4));
        addRow(x, l, 'fg.weight', k.num !== null ? k.glue : k.up ? 3 : 4);
      });
      for (let i = 0; i < cfg.shared; i++) run(x, i, L);
      const a = linear(norm(x, T['an.weight'], T['an.bias'], L, d), T['anchor.weight'], T['anchor.bias'], L, d, 5), kinds = [];
      for (let l = 0; l < L; l++) kinds.push(softmax(a.subarray(l * 5, l * 5 + 5)));
      return { x, kinds };
    }
    // Read it again for the result at one place. Returns, for each of eight jobs, the chance that each token has it. The last entry is "not printed".
    function again(tokens, seen, at) {
      const L = tokens.length, x = Float32Array.from(seen.x);
      for (let l = 0; l < L; l++) {
        addRow(x, l, 'cr.weight', bucket(l - at)); addRow(x, l, 'cs.weight', Math.max(-3, Math.min(3, tokens[l].sent - tokens[at].sent)) + 3); addRow(x, l, 'cm.weight', l === at ? 1 : 0);
      }
      for (let i = 0; i < cfg.cond; i++) run(x, cfg.shared + i, L);
      const n = norm(x, T['cn.weight'], T['cn.bias'], L, d), s = linear(n, T['role.weight'], T['role.bias'], L, d, 8), z = linear(n.subarray(at * d, at * d + d), T['null.weight'], T['null.bias'], 1, d, 8), out = [];
      for (let r = 0; r < 8; r++) {
        const v = new Float64Array(L + 1); for (let l = 0; l < L; l++) v[l] = tokens[l].num === null ? -1e4 : s[l * 8 + r];
        v[L] = z[r]; out.push(softmax(v));
      }
      return out; // lo, hi, n1, n0, e1, e0, p1, p0
    }
    return { read, again, fast, longest: 1000 };
  }
  function softmax(v) {
    let m = -Infinity, z = 0; for (const a of v) if (a > m) m = a;
    const o = new Float64Array(v.length); for (let i = 0; i < v.length; i++) { o[i] = Math.exp(v[i] - m); z += o[i]; }
    for (let i = 0; i < v.length; i++) o[i] /= z;
    return o;
  }
  B.makeReaderNet = makeNet;
})(typeof window !== 'undefined' ? window : globalThis);
