/*
 * Reading a pasted study summary.
 *
 *   const found = await Baseline.readStudy(text)
 *
 * A small neural network (net.js) marks the numbers that matter: each ratio, its
 * 95% interval, and the sizes and counts of the two groups it compares. Then
 * plain arithmetic checks them. If a study's printed counts give back its printed
 * ratio and interval, the reading is right. If they don't, or the network isn't
 * sure, the field goes in `ask`, and the page asks for it.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};
  const SP = '[ \\u00a0\\u2009\\u202f]';
  const TOKEN = new RegExp('[0-9]{1,3}(?:,[0-9]{3})+(?![0-9])(?:\\.[0-9]+)?|[0-9]{1,3}(?:' + SP + '[0-9]{3})+(?![0-9.,])|[0-9]+(?:\\.[0-9]+)?|\\.[0-9]+|[A-Za-z\\u00c0-\\u024f\\u0370-\\u03ff]+|[^\\s]', 'gu');
  const UNITS = new Map('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ').map((w, i) => [w, i]));
  const TENS = new Map('twenty thirty forty fifty sixty seventy eighty ninety'.split(' ').map((w, i) => [w, 10 * (i + 2)]));
  // One character for one character, so places in the text stay the same
  const tidy = s => s.replace(/[\u00b7\u2219\u22c5]/g, '.').replace(/[\u2010-\u2014\u2212\ufe63\uff0d]/g, '-').replace(/\u2019/g, "'");

  function tokenize(text) {
    const s = tidy(text), out = [];
    for (const m of s.matchAll(TOKEN)) {
      const t = m[0], at = m.index, end = at + t.length;
      if (/^\.?[0-9]/.test(t)) {
        const v = t.replace(/[, \u00a0\u2009\u202f]/g, '');
        out.push({ t: v, s: at, e: end, num: Number(v), dec: (v.split('.')[1] || '').length, glue: at && /[A-Za-z]/.test(s[at - 1]) ? 1 : 0, up: false });
      } else {
        const raw = text.slice(at, end); let ups = 0;
        for (const c of raw) if (c !== c.toLowerCase() && c === c.toUpperCase()) ups++;
        out.push({ t: t.toLowerCase(), s: at, e: end, num: null, dec: 0, glue: 0, up: ups >= 2 });
      }
    }
    // "fifty-two" and "twenty" become numbers; "one" to "nine" stay words
    const small = k => { const u = k && k.num === null ? UNITS.get(k.t) : undefined; return u > 0 && u < 10 ? u : 0; };
    const res = [];
    for (let i = 0; i < out.length;) {
      const k = out[i];
      if (k.num === null && TENS.has(k.t)) {
        let v = TENS.get(k.t), e = k.e, j = i + 1;
        if (j + 1 < out.length && out[j].t === '-' && small(out[j + 1])) { v += small(out[j + 1]); e = out[j + 1].e; j += 2; }
        else if (j < out.length && small(out[j])) { v += small(out[j]); e = out[j].e; j++; }
        res.push({ t: String(v), s: k.s, e, num: v, dec: 0, glue: 2, up: false }); i = j;
      } else if (k.num === null && UNITS.get(k.t) >= 10) { const v = UNITS.get(k.t); res.push({ t: String(v), s: k.s, e: k.e, num: v, dec: 0, glue: 2, up: false }); i++; }
      else { res.push(k); i++; }
    }
    let n = 0; const keep = new Set(['vs', 'p', 'al', 'e', 'g', 'i']);
    res.forEach((k, i) => {
      k.sent = n; const next = res[i + 1];
      if (/^[.?!]$/.test(k.t) && next && next.s > k.e && !(i && keep.has(res[i - 1].t))) n++;
    });
    return res;
  }

  // --- the arithmetic ---
  const TYPES = ['odds', 'risk', 'hazard', 'rate'];
  // The ratio and the spread of its log that these counts give
  function fromCounts(type, e1, n1, e0, n0) {
    if (!(e1 > 0 && e0 > 0 && e1 <= n1 && e0 <= n0)) return null;
    const p1 = e1 / n1, p0 = e0 / n0;
    if (type === 'odds') return p1 < 1 && p0 < 1 ? [p1 / (1 - p1) / (p0 / (1 - p0)), Math.sqrt(1 / e1 + 1 / (n1 - e1) + 1 / e0 + 1 / (n0 - e0))] : null;
    if (type === 'risk') return [p1 / p0, Math.sqrt(Math.max(1 / e1 - 1 / n1 + 1 / e0 - 1 / n0, 1e-12))];
    if (type === 'rate') return [p1 / p0, Math.sqrt(1 / e1 + 1 / e0)];
    return p1 < 1 && p0 < 1 ? [Math.log(1 - p1) / Math.log(1 - p0), Math.sqrt(1 / e1 + 1 / e0)] : null;
  }
  const Z = { 90: 3.29, 95: 3.92, 99: 5.152 };
  // How far the printed ratio and interval are from what the counts give: 0 is exact, above 1 doesn't fit
  function misfit(type, k, e1, n1, e0, n0, loose) {
    const m = fromCounts(type, e1, n1, e0, n0); if (!m) return null;
    const u = 0.5 * Math.pow(10, -Math.max(1, k.dec)), se = Math.log(k.high / k.low) / Z[k.level];
    const slack = u / k.ratio + (loose || 0), wide = (u / k.low + u / k.high) / Z[k.level] / se;
    return Math.max(Math.max(0, Math.abs(Math.log(m[0] / k.ratio)) - slack) / 0.15, Math.max(0, Math.abs(m[1] - se) / se - wide) / 0.15);
  }

  // Could this many people give an interval this narrow? Odds ratios are tightest at a risk of one half, hazards when everyone has the outcome.
  function tooNarrow(type, k, n1, n0) {
    if (type === 'risk') return false;
    const se = Math.log((k.high + 0.5 * Math.pow(10, -k.dec)) / Math.max(k.low - 0.5 * Math.pow(10, -k.dec), 1e-6)) / Z[k.level];
    return se * se < 0.9 * (type === 'odds' ? 4 : 1) * (1 / n1 + 1 / n0);
  }

  // Numbers that can't be a count of people: years, doses, ages, "per 100", percents
  const UNIT = new Set('months month weeks week days day years year mg hours hour h minutes min g kg ml mm cm μg mcg iu th yr y ° ± centers centres sites hospitals countries ng mmol kcal mmhg items item points point py % person pys'.split(' '));
  const THINGS = /^(?:clinics?|practices?|clusters?|schools?|villages?|households?|wards?|centers?|centres?|sites?|hospitals?|countries|units?|facilities|cases|events|deaths|episodes|studies|trials|rcts)$/;
  function canBeSize(tokens, i) {
    const k = tokens[i], next = tokens[i + 1], last = tokens[i - 1];
    if (k.num === null || k.dec || k.num < 2 || k.glue === 1) return false;
    if (next && (UNIT.has(next.t) || next.t === '-' && tokens[i + 2] && UNIT.has(tokens[i + 2].t))) return false;
    // "42 intervention clinics", "2313 incident malaria cases": places and events, not people
    for (let j = i + 1; j < i + 4 && tokens[j] && /^[a-z]/.test(tokens[j].t); j++) if (THINGS.test(tokens[j].t)) return false; else if (/^(?:of|in|patients|participants|people|with|were|to|and|had|children|women|men)$/.test(tokens[j].t)) break;
    if (last && (last.t === '/' || last.t === 'per') && /^10+$/.test(k.t) && next && /^(?:live|person|patient|child|births?|women|people|population|admissions)$/.test(next.t)) return false;
    if (last && (/^(?:±|<|>|≥|≤|aged|age|week|month|day|per)$/.test(last.t))) return false;
    return !(next && /^(?:patient|person|child|woman)$/.test(next.t) && tokens[i + 2] && tokens[i + 2].t === '-');
  }

  // Adds up the chances of places that print the same number. null is "not printed".
  function values(tokens, p, top, can) {
    const c = new Map([[null, { v: null, p: p[tokens.length], at: -1, best: 0 }]]);
    for (let i = 0; i < tokens.length; i++) if (p[i] > 1e-3 && (!can || can(tokens, i))) {
      const v = tokens[i].num, o = c.get(v) || { v, p: 0, at: i, best: 0 };
      o.p += p[i]; if (p[i] > o.best) { o.best = p[i]; o.at = i; } c.set(v, o);
    }
    return [...c.values()].sort((a, b) => b.p - a.p).slice(0, top);
  }

  // The network finds the results. Plain words can only take one back: "mean difference 1.83" or "C-statistic 0.59" isn't a ratio of risks.
  const RATIO = /^(?:ratios?|rr|hr|or|irr|prr|apr|arr|ahr|aor|airr|shr|ors|rrs|hrs|aors|ahrs)$/, OTHER = /^(?:differences?|md|adjmd|smd|wmd|statistic|index|auc|auroc|coefficients?|beta|β|mean|means|median|kappa|d|win|slope|correlation|sensitivity|specificity)$/;
  function otherMeasure(tokens, at, end) {
    for (let j = at - 1; j >= 0 && j > at - 16 && tokens[j].sent === tokens[at].sent; j--) {
      const t = tokens[j].t;
      if (RATIO.test(t) && !(t === 'or' && !tokens[j].up)) { if (t !== 'ratio' || !/^(?:mean|means|geometric|win|time|likelihood)$/.test(tokens[j - 1] ? tokens[j - 1].t : '')) return false; return true; }
      if (t === 'risk' && tokens[j - 1] && tokens[j - 1].t === 'relative') return false;
      if (OTHER.test(t) && (t !== 'd' || tokens[j + 1].t === '=')) return true;
    }
    const after = tokens.slice(end + 1, end + 4).map(k => k.t).filter(t => !/^[)\],;]$/.test(t));
    return /^(?:percentage|hours|days|months|minutes|weeks|years)$/.test(after[0] || '');
  }

  // A result about a subgroup or a risk factor rarely compares the two whole arms, so sizes from elsewhere in the text are asked for
  const PEOPLE = /^(?:patients?|participants|children|women|men|people|individuals|adults|infants|those|subjects|persons)$/;
  const PART = /^(?:protocol|subgroups?|subset|matched|matching|stratum|strata|sensitivity|younger|older|without|compliance|adherence|tertile|quartile|quintile|predictors?|predicted|independent|independently|multivariable|multivariate|factors?|increment|those|extension)$/;
  function partOnly(tokens, at, end, places) {
    for (let j = at; j >= 0 && tokens[j].sent === tokens[at].sent; j--) if (PART.test(tokens[j].t)) return places.every(p => tokens[at].sent !== tokens[p].sent);
    // "16% in patients with respiratory symptoms (RR 0.84": only some of the people
    for (let j = at - 1; j > at - 22 && j > 1 && tokens[j].sent === tokens[at].sent; j--) if (PEOPLE.test(tokens[j].t) && tokens[j + 1] && (tokens[j + 1].num !== null && !/^(?:of|in)$/.test(tokens[j + 1].t) || /^(?:with|without|aged|who|whose|over|under|overdue|older|younger)$/.test(tokens[j + 1].t)) && (/^(?:in|among|for|the)$/.test(tokens[j - 1].t) || /^(?:in|among|for)$/.test(tokens[j - 2].t))) return places.every(p => tokens[at].sent !== tokens[p].sent);
    if (places.some(p => tokens.some(t => t.sent === tokens[p].sent && /^(?:stratum|strata)$/.test(t.t)))) return true;
    for (let j = end; j < tokens.length && tokens[j].sent === tokens[at].sent && j < end + 20; j++) if (/^(?:predictors?|independent|independently)$/.test(tokens[j].t)) return true;
    return false;
  }

  // Set on practice summaries, before the final test
  const LIMITS = B.readerLimits = { result: 0.5, interval: 0.3, sizes: 0.8, sizesFit: 0.05, sizesOdd: 0.4, odd: 4, counts: 0.6 };

  function decide(tokens, kinds, at, jobs, options) {
    const ln = x => Math.log(Math.max(x, 1e-6)), text = i => tokens[i].t, useMath = !(options && options.noMath);
    let kind = 1; for (let i = 2; i < 5; i++) if (kinds[at][i] > kinds[at][kind]) kind = i;
    const sure = 1 - kinds[at][0], type = TYPES[kind - 1], r = { type, at, confidence: { ratio: sure, type: kinds[at][kind] / sure }, ask: [], places: { ratio: at } };
    // The interval: the likeliest pair that could be one
    let best = null; const los = values(tokens, jobs[0], 5), his = values(tokens, jobs[1], 5), ratio = tokens[at].num;
    for (const a of los) for (const b of his) {
      if (a.v === null || b.v === null) continue;
      if (useMath && !(a.v > 0 && a.v < b.v && a.v <= ratio && ratio <= b.v && Math.abs(Math.log(Math.sqrt(a.v * b.v) / ratio)) < 0.35)) continue;
      const s = a.p * b.p; if (!best || s > best.s) best = { a, b, s };
    }
    if (!best || best.s < LIMITS.interval) return null;
    const lo = best.a, hi = best.b; r.places.low = lo.at; r.places.high = hi.at; r.confidence.low = lo.p; r.confidence.high = hi.p;
    // "90% CI" beside the interval. Only 95% intervals can be worked back, so others are listed as left out.
    r.level = 95; for (let i = at + 1; i < lo.at; i++) if ((tokens[i].num === 90 || tokens[i].num === 99) && tokens[i].dec === 0 && /^(?:%|ci|per|percent)$/.test(tokens[i + 1].t)) r.level = tokens[i].num;
    const k = { ratio, low: lo.v, high: hi.v, dec: Math.max(tokens[at].dec, 1), level: r.level };
    // The groups: weigh what the network thinks against whether the numbers add up
    const n1 = values(tokens, jobs[2], 4, useMath && canBeSize), n0 = values(tokens, jobs[3], 4, useMath && canBeSize), e1 = values(tokens, jobs[4], 3), e0 = values(tokens, jobs[5], 3), p1 = values(tokens, jobs[6], 3), p0 = values(tokens, jobs[7], 3);
    const arm = (N, E, P) => {
      const out = [];
      for (const n of N) for (const e of E) for (const p of P) {
        if (e.v !== null && n.v !== null && e.v > n.v) continue;
        let ok = null; if (useMath && e.v !== null && n.v !== null && p.v !== null) ok = Math.abs(e.v / n.v * 100 - p.v) <= 0.55 * Math.pow(10, -tokens[p.at].dec) + 1e-6;
        out.push({ n, e, p, s: ln(n.p) + ln(e.p) + ln(p.p) + (ok === true ? 1.5 : ok === false ? -2 : 0), ok, events: e.v !== null ? e.v : p.v !== null && n.v !== null ? p.v * n.v / 100 : null });
      }
      return out.sort((a, b) => b.s - a.s).slice(0, 12);
    };
    // One printed number can stand for both groups only beside a word such as "each"
    const shared = i => { for (let j = Math.max(0, i - 7); j < Math.min(tokens.length, i + 8); j++) if (/^(?:each|per|both|equal|equally|every)$/.test(tokens[j].t)) return true; return false; };
    const pairsUp = (a, c) => a.n.v === null || c.n.v === null || a.n.at !== c.n.at || tokens.filter((t, i) => t.num === a.n.v && canBeSize(tokens, i)).length > 1 || shared(a.n.at);
    // "391 patients, of whom 162 took part and 229 did not": 391 is everyone, not a group
    const everyone = (a, c) => { const d = Math.abs(a.n.v - c.n.v), big = a.n.v > c.n.v ? a.n.at : c.n.at; if (d < 8 || d === Math.min(a.n.v, c.n.v) || d < 0.2 * Math.max(a.n.v, c.n.v)) return false; for (let j = Math.max(0, big - 30); j < Math.min(tokens.length, big + 40); j++) if (tokens[j].num === d && canBeSize(tokens, j)) return true; return false; };
    const A = arm(n1, e1, p1), C = arm(n0, e0, p0), both = []; for (const a of A) for (const c of C) if (!useMath || pairsUp(a, c) && !(a.n.v && c.n.v && everyone(a, c))) { both.push([a, c, 0]); if (useMath) both.push([c, a, -3.5]); }
    let pick = null, sum = 0; const sizes = new Map();
    for (const [a, c, turned] of both) {
      let fit = null;
      // "38 of 69 in one group and 31 of 69 in the other": 69 is everyone who had the outcome
      if (useMath && a.n.v && a.n.v === c.n.v && a.e.v !== null && c.e.v !== null && a.e.v + c.e.v === a.n.v) continue;
      if (useMath && a.events !== null && c.events !== null && a.n.v && c.n.v) {
        const loose = (a.e.v === null ? 0.5 * Math.pow(10, -tokens[a.p.at].dec) / Math.max(a.p.v, 1e-3) : 0) + (c.e.v === null ? 0.5 * Math.pow(10, -tokens[c.p.at].dec) / Math.max(c.p.v, 1e-3) : 0);
        fit = misfit(type, k, a.events, a.n.v, c.events, c.n.v, loose); if (fit === null) fit = 9;
      }
      const s = a.s + c.s + turned + (useMath && a.n.v && c.n.v && tooNarrow(type, k, a.n.v, c.n.v) ? -3 : 0) + (fit === null ? 0 : fit < 0.15 ? 4 : fit <= 1 ? 2 - fit : -Math.min(4, fit)), w = Math.exp(s);
      sum += w; const id = a.n.v + '/' + c.n.v; sizes.set(id, (sizes.get(id) || 0) + w);
      if (!pick || s > pick.s) pick = { a, c, s, fit, turned };
    }
    if (!pick) return null;
    const share = sizes.get(pick.a.n.v + '/' + pick.c.n.v) / sum, alone = pick.a.n.p * pick.c.n.p;
    r.fits = pick.fit === null ? null : pick.fit <= 1; r.misfit = pick.fit;
    const got = pick.a.n.v !== null && pick.c.n.v !== null && !(useMath && partOnly(tokens, at, hi.at, [pick.a.n.at, pick.c.n.at]));
    const enough = r.fits === true ? share >= LIMITS.sizes && alone >= LIMITS.sizesFit : r.fits === false ? share >= LIMITS.sizes && alone >= LIMITS.sizesOdd && pick.fit < LIMITS.odd && !pick.turned : share >= LIMITS.sizes && alone >= LIMITS.sizes;
    r.sizes = { share, alone, turned: !!pick.turned, n1: pick.a.n.v, n0: pick.c.n.v };
    for (const [name, job, x] of [['nt', 'n', pick.a], ['nc', 'n', pick.c], ['et', 'e', pick.a], ['ec', 'e', pick.c]]) {
      const o = x[job]; r.confidence[name] = o.v === null ? 0 : o.p;
      if (got && enough && o.v !== null && (job === 'n' || o.p >= LIMITS.counts || r.fits)) { r[name] = o.v; r.places[name] = o.at; }
      else { r[name] = null; if (job === 'n') r.ask.push(name); }
    }
    // Not sure enough to fill in, but close: the page may offer these for a yes or no
    if (r.ask.length && got && alone >= 0.5) r.guess = { nt: pick.a.n.v, nc: pick.c.n.v };
    r.percents = got && enough ? [pick.a.p, pick.c.p].map(o => o.v === null ? null : o.at) : [null, null];
    r.ratio = text(at); r.low = text(lo.at); r.high = text(hi.at);
    return r;
  }

  // The p-value printed right after an interval, if there is one
  function pValue(tokens, from, stop) {
    for (let i = from + 1; i < Math.min(tokens.length - 2, from + 14, stop); i++) if (tokens[i].t === 'p' && !(tokens[i + 1].num !== null)) {
      for (let j = i + 1; j < i + 5 && j < tokens.length - 1; j++) if (/^[<>=≤]$/.test(tokens[j].t) && tokens[j + 1].num !== null && tokens[j + 1].num <= 1)
        return { text: (tokens[j].t === '=' ? '' : tokens[j].t) + tokens[j + 1].t, span: [tokens[j].t === '=' ? tokens[j + 1].s : tokens[j].s, tokens[j + 1].e] };
      return null;
    }
    return null;
  }

  function randomized(text) {
    if (/\b(?:meta-?analys|systematic review|cohort|case-control|cross-sectional|retrospective|observational)/i.test(text)) return /\brandomi[sz]ed\b/i.test(text) ? null : false;
    return /\brandomi[sz](?:ed|ation)\b|\brandomly (?:assigned|allocated)\b/i.test(text) ? true : null;
  }

  function readWith(net, text, options) {
    const tokens = tokenize(text), out = { results: [], skipped: [], randomized: randomized(text), problem: null };
    if (tokens.length > net.longest) { out.problem = 'too-long'; return out; }
    if (!tokens.some(k => k.num !== null)) { out.problem = 'no-results'; return out; }
    const seen = net.read(tokens), places = [];
    tokens.forEach((k, i) => { if (k.num !== null && k.num > 0 && 1 - seen.kinds[i][0] >= LIMITS.result) places.push(i); });
    if (places.length > 40) places.length = 40;
    for (const at of places) {
      const r = decide(tokens, seen.kinds, at, net.again(tokens, seen, at), options); if (!r || otherMeasure(tokens, at, r.places.high)) continue;
      if (r.level !== 95) { out.skipped.push({ reason: 'level', level: r.level, ratio: r.ratio, low: r.low, high: r.high, spans: { ratio: [tokens[at].s, tokens[at].e] } }); continue; }
      const next = places.find(p => p > at), p = pValue(tokens, r.places.high, next || Infinity), span = i => [tokens[i].s, tokens[i].e];
      r.p = p ? p.text : null; r.outcome = ''; r.spans = {};
      for (const n of Object.keys(r.places)) r.spans[n] = span(r.places[n]);
      if (p) r.spans.p = p.span;
      r.percents.forEach((i, j) => { if (i !== null) r.spans[j ? 'pc' : 'pt'] = span(i); });
      let a = at, b = at; while (a && tokens[a - 1].sent === tokens[at].sent) a--; while (b + 1 < tokens.length && tokens[b + 1].sent === tokens[at].sent) b++;
      r.spans.sentence = [tokens[a].s, tokens[b].e];
      out.results.push(r);
    }
    if (!out.results.length) out.problem = 'no-results';
    return out;
  }

  let ready = null; const here = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src.replace(/[^/]*$/, '') : '';
  const load = name => new Promise((yes, no) => { const s = document.createElement('script'); s.src = here + name; s.onload = yes; s.onerror = () => no(new Error('The reader did not load.')); document.head.appendChild(s); });
  function start() {
    if (!ready) ready = (async () => { if (!B.makeReaderNet) await load('net.js'); if (!B.readerWeights) await load('weights.js'); return B.makeReaderNet(B.readerWeights); })().catch(e => { ready = null; throw e; });
    return ready;
  }
  B.readStudy = async text => readWith(await start(), String(text || ''));
  Object.assign(B.readStudy, { start, tokenize, readWith, decide, fromCounts });
})(typeof window !== 'undefined' ? window : globalThis);
