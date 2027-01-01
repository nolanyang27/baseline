/*
 * The story. Each full screen of the page is a scene over the same city. Scrolling
 * picks the scene, and every number on screen comes from the same counting code.
 */
(function () {
  'use strict';
  const B = window.Baseline, City = window.City, $ = id => document.getElementById(id);
  const whole = n => Math.round(n).toLocaleString('en-US');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const later = (ms, f) => { const mine = turn; setTimeout(() => { if (mine === turn) f(); }, calm.matches ? 0 : ms); };
  let turn = 0, at = '';
  const text = (id, s) => { $(id).textContent = s; };
  const fill = r => r.style.setProperty('--fill', `calc(10px + (100% - 20px) * ${(r.value - r.min) / (r.max - r.min)})`);

  /* ---------- marks: words that sit on the picture ---------- */
  const marks = {};
  function mark(key, html, where, cls) {
    let m = marks[key];
    if (!m) { m = marks[key] = document.createElement('div'); m.className = cls || 'mark'; $('marks').append(m); }
    if (html != null) m.innerHTML = html;
    m.where = where;
    requestAnimationFrame(() => m.classList.add('on'));
    return m;
  }
  const unmark = (...keys) => { for (const k of keys.length ? keys : Object.keys(marks)) if (marks[k]) marks[k].classList.remove('on'); };
  function placeMarks() {
    const w = $('city').clientWidth, h = $('city').clientHeight;
    for (const k in marks) { const m = marks[k]; if (m.where && m.classList.contains('on')) m.where(m, w, h); }
  }
  const pinTo = (point, ax, ay, dx, dy) => (m, w, h) => { const p = point(); if (!p) return; const x = p[0] * w + (dx || 0), y = p[1] * h + (dy || 0); m.style.transform = `translate(${Math.min(w - m.offsetWidth - 8, Math.max(8, x - m.offsetWidth * ax))}px, ${y - m.offsetHeight * ay}px)`; };

  // Numbers roll to their new value
  const rolls = new Map();
  function roll(id, to, ms) {
    const el = $(id), from = rolls.has(id) ? rolls.get(id) : 0, t0 = performance.now(), dur = calm.matches ? 1 : ms || 900, mine = Symbol();
    el.rolling = mine;
    (function go(now) { if (el.rolling !== mine) return; const t = Math.min(1, (now - t0) / dur), v = from + (to - from) * (1 - Math.pow(1 - t, 3)); rolls.set(id, v); el.textContent = whole(v); if (t < 1) requestAnimationFrame(go); })(t0);
  }

  /* ---------- 1. the guess ---------- */
  const guess = $('guess-range');
  const guessed = () => Math.round(Math.pow(10, guess.value / 250));
  let touched = false;
  function showGuess() {
    fill(guess); text('guess-out', whole(guessed()));
    guess.setAttribute('aria-valuetext', whole(guessed()) + ' of 10,000 people');
    if (touched) City.people({ changed: guessed(), still: 0 });
  }
  guess.addEventListener('input', () => { touched = true; showGuess(); });
  $('guess-form').addEventListener('submit', e => { e.preventDefault(); touched = true; jump('same'); });

  /* ---------- 2. the same headline, from 12 helped to 5,049 ---------- */
  const made = B.makeClaim({ change: '50', direction: 'lower', people: 20000 }), all = B.count(made);
  const C0 = all.least.c, C1 = all.most.c;
  const same = $('same-range');
  function result(share) {
    // every stop is one of the results that fit
    if (share <= 0) return all.least;
    if (share >= 1) return all.most;
    const c = Math.round(Math.exp(Math.log(C0) + (Math.log(C1) - Math.log(C0)) * share)), t = Math.round(c / 2);
    return { c, t, helped: c - t };
  }
  function showSame(share) {
    const r = result(share), helped = Math.round(r.helped), c = Math.round(r.c / made.nc * 10000), t = Math.round(r.t / made.nt * 10000);
    text('same-n', whole(helped)); rolls.set('same-n', helped);
    text('same-head', share < .02 ? '“Cuts risk by 50%” can mean this.' : share > .98 ? 'And it can mean this.' : 'Or anything in between.');
    text('same-body', share > .98 ? `Without the pill, nearly everyone got sick. With it, about half did. Same headline.` : `Without the pill, ${whole(c)} of 10,000 got sick. With it, ${whole(t)} did.`);
    same.value = share * 1000; fill(same);
    same.setAttribute('aria-valuetext', whole(helped) + ' people helped of 10,000');
    City.people({ changed: helped, still: t });
  }
  let held = -1;
  same.addEventListener('input', () => { held = scrollY; showSame(same.value / 1000); });

  // Fly up to one window and say what the pill did for that person
  const FATE = {
    changed: ['Helped.', 'Without the pill, they’d have gotten sick.'],
    still: ['Got sick anyway.', 'The pill didn’t stop it for them.'],
    fine: ['Fine either way.', 'They took the pill and it changed nothing.']
  };
  let inside = false;
  function meet(i) {
    if (i < 0) return;
    const [a, b] = FATE[City.who(i)];
    held = scrollY; inside = true; document.body.classList.add('is-inside');
    text('meet-who', a); text('meet-why', b);
    $('meet').hidden = false;
    City.visit(i);
  }
  function outside(stay) {
    if (!inside) return;
    inside = false; document.body.classList.remove('is-inside'); $('meet').hidden = true;
    if (!stay) City.go('story', 1.8);
  }
  function pickWindow(e) {
    if (at !== 'same' || inside || e.target.closest('a,button,input,label')) return;
    const r = $('city').getBoundingClientRect();
    meet(City.paneAt(e.clientX / r.width, e.clientY / r.height));
  }
  addEventListener('click', pickWindow);
  $('meet-back').addEventListener('click', () => outside());
  addEventListener('keydown', e => { if (e.key === 'Escape') outside(); });
  $('same-meet').addEventListener('click', () => { const n = City.find('changed'); meet(n); $('meet-back').focus({ preventScroll: true }); });

  /* ---------- 3. the sky ---------- */
  let madeDots = null, real = null;
  const dotsOf = claim => B.points(claim) || B.sample(claim, 600000);

  function arcEnds(low, high, unit) {
    mark('low', `<b>${whole(low)}</b>${unit}`, pinTo(() => City.skyPoint(low, 0), .5, 0, 0, 26));
    mark('high', `<b>${whole(high)}</b>${unit}`, pinTo(() => City.skyPoint(high, 0), .5, 0, 0, 26));
  }
  function pickStar(e) {
    if (at !== 'sky' || e.target.closest('a,button,input')) return;
    const r = $('city').getBoundingClientRect(), s = City.starAt(e.clientX / r.width, e.clientY / r.height);
    if (!s) return;
    const c = s.c / s.nc * 10000, t = s.t / s.nt * 10000;
    City.people({ changed: c - t, still: t });
    mark('star', '', pinTo(() => City.skyPoint(s.helped, s.dev), .5, .5), 'mark ring');
    text('sky-note', `This star: without the pill ${whole(s.c)} of 10,000 got sick, with it ${whole(s.t)} did. ${whole(s.helped)} helped.`);
  }
  addEventListener('click', pickStar);

  /* ---------- 4. a real trial ---------- */
  const sprint = B.makeClaim({ change: '25', direction: 'lower', people: 9361 }), clue = { kind: 'interval', ratio: 0.75, low: 0.64, high: 0.89, decimals: 2 };
  let step = 0;
  function trial() {
    if (!real) {
      const dots = dotsOf(sprint), found = B.workBack({ nc: sprint.nc, nt: sprint.nt }, clue, { measure: null, cluster: false, assumed: true });
      const left = B.count(Object.assign({}, sprint, { significance: 'any' }), [clue]), answer = B.answerParts(sprint, clue, found, left);
      real = { dots, gone: B.ruledOut(sprint, [clue], dots), all: B.count(sprint), left, answer };
    }
    return real;
  }
  function showTrial(to) {
    const r = trial(), [lo, hi] = r.answer.helped, still = (r.answer.parts[0].treated[0] + r.answer.parts[0].treated[1]) * 5000;
    step = to; unmark();
    $('trial').classList.toggle('is-line', to > 0);
    $('trial-clue').hidden = to > 0; $('trial-back').hidden = to < 2; $('trial-go').hidden = to > 1;
    if (to === 0) {
      City.go('sky'); City.dark(); City.sky(r.dots);
      roll('trial-n', r.all.total, 1400);
      text('trial-head', 'A real trial still fits 109,520 results.');
      text('trial-body', 'Stronger blood pressure treatment cut major heart and blood vessel problems by 25%, among 9,361 people over about 3 years.');
      $('trial-note').innerHTML = '<a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC4689591" rel="noopener">SPRINT, 2015</a>';
      text('trial-go', 'Use this clue');
      later(900, () => arcEnds(r.all.least.helped, r.all.most.helped, 'helped'));
    } else if (to === 1) {
      City.keep(r.gone);
      roll('trial-n', r.left.total, 2400);
      text('trial-head', `One clue puts out ${whole(r.all.total - r.left.total)} stars.`);
      text('trial-body', `The interval’s width shows how common the problem was. That leaves ${whole(lo)} to ${whole(hi)} people helped in every 10,000.`);
      text('trial-note', 'The range covers rounding and two formulas, not chance. By the study’s own interval, it could be about 75 to 245.');
      text('trial-go', 'Check it against the study');
      later(2600, () => { City.unroll(135, 211); City.go('line', 1.8); });
      later(4300, () => {
        City.people({ changed: lo, maybe: hi - lo, still });
        const y = () => City.skyPoint(lo, 0)[1] + .115;
        mark('range', '', (m, w, h) => { const a = City.skyPoint(lo, 0)[0] * w, b = City.skyPoint(hi, 0)[0] * w; m.style.cssText = `left:${a}px;width:${b - a}px;top:${y() * h}px`; }, 'range');
        mark('lo', `<b>${whole(lo)}</b>`, pinTo(() => [City.skyPoint(lo, 0)[0], y()], .5, 0, 0, 52));
        mark('hi', `<b>${whole(hi)}</b>`, pinTo(() => [City.skyPoint(hi, 0)[0], y()], .5, 0, 0, 52));
      });
    } else {
      const c = 319 / 4683 * 10000, t = 243 / 4678 * 10000, own = c - t, y = () => City.skyPoint(own, 0)[1] - .125;
      City.keep(r.gone); City.unroll(135, 211); City.go('line', 1);
      const top = () => City.skyPoint(lo, 0)[1] + .115;
      mark('range', '', (m, w, h) => { const a = City.skyPoint(lo, 0)[0] * w, b = City.skyPoint(hi, 0)[0] * w; m.style.cssText = `left:${a}px;width:${b - a}px;top:${top() * h}px`; }, 'range');
      mark('lo', `<b>${whole(lo)}</b>`, pinTo(() => [City.skyPoint(lo, 0)[0], top()], .5, 0, 0, 52));
      mark('hi', `<b>${whole(hi)}</b>`, pinTo(() => [City.skyPoint(hi, 0)[0], top()], .5, 0, 0, 52));
      mark('pin', '', (m, w, h) => { m.style.left = City.skyPoint(own, 0)[0] * w - 1 + 'px'; m.style.top = y() * h + 'px'; m.style.height = (top() - y()) * h + 46 + 'px'; }, 'pinpoint');
      later(700, () => {
        mark('own', `<b>${whole(own)}</b>`, pinTo(() => [City.skyPoint(own, 0)[0], top()], .5, 0, 0, 52));
        City.people({ changed: own, still: t });
      });
      roll('trial-n', own, 900);
      text('trial-head', `The study’s own count: ${whole(own)}. Inside.`);
      text('trial-body', '319 of 4,683 had a problem on standard treatment, 243 of 4,678 on stronger treatment.');
      text('trial-note', '162 isn’t one of the 227 stars. The 25% also counts time, and raw counts give 23.7%.');
    }
  }
  $('trial-go').addEventListener('click', () => showTrial(step + 1));
  $('trial-back').addEventListener('click', () => showTrial(0));

  /* ---------- 5. ten thousand trials ---------- */
  const SPRINT_RISK = 319 / 4683;
  let set = null, seed = 1, view = 'found';
  function runTrials() { set = B.simulate({ nc: 4683, nt: 4678, risk: SPRINT_RISK, ratio: 0.75, seed: seed++ }).run(10000); }
  const middle = (list, a, b) => { const s = Float64Array.from(list).sort(); return [s[Math.round(a * (s.length - 1))], s[Math.round(b * (s.length - 1))]]; };
  function showLuck(v) {
    if (!set) runTrials();
    view = v;
    $('luck-found').setAttribute('aria-pressed', v === 'found'); $('luck-width').setAttribute('aria-pressed', v === 'width');
    const truth = SPRINT_RISK * 2500, chart = City.chart;
    chart.low = 0; chart.high = 2;
    const f = i => set.helped[i] / truth, w = i => set.state[i] ? (set.from[i] + set.to[i]) / 2 / SPRINT_RISK : NaN;
    City.trials(v === 'found' ? f : w, () => 1);
    unmark();
    const list = []; for (let i = 0; i < set.n; i++) { const x = v === 'found' ? set.helped[i] : w(i) * SPRINT_RISK * 100; if (isFinite(x)) list.push(x); }
    const [a, b] = middle(list, .025, .975);
    const fmt = x => v === 'found' ? whole(x) : x.toFixed(1) + '%';
    text('luck-n', v === 'found' ? `${whole(a)} to ${whole(b)}` : `${a.toFixed(1)} to ${b.toFixed(1)}%`);
    text('luck-of', v === 'found' ? 'people helped in every 10,000, in 19 of 20 trials' : 'the starting risk worked out, in 19 of 20 trials');
    later(1400, () => {
      const spots = v === 'found' ? [0, truth, truth * 2] : [0, SPRINT_RISK * 100, SPRINT_RISK * 200];
      spots.forEach((s, i) => mark('x' + i, `<b>${fmt(s)}</b><span>${i === 1 ? 'the truth' : i ? 'double' : 'none'}</span>`, pinTo(() => City.chartPoint(i), .5, 0, 0, 12)));
    });
  }
  $('luck-found').addEventListener('click', () => showLuck('found'));
  $('luck-width').addEventListener('click', () => showLuck('width'));
  $('luck-again').addEventListener('click', () => { runTrials(); showLuck(view); });

  /* ---------- 6. four illnesses in one trial ---------- */
  const ILL = [
    { name: 'Lung clots', more: 113, ratio: 2.13, low: 1.39, high: 3.25, c: 31, t: 70 },
    { name: 'Strokes', more: 41, ratio: 1.41, low: 1.07, high: 1.85, c: 85, t: 127 },
    { name: 'Heart disease', more: 29, ratio: 1.29, low: 1.02, high: 1.63, c: 122, t: 164 },
    { name: 'Breast cancer', more: 26, ratio: 1.26, low: 1.00, high: 1.59, c: 124, t: 166 }
  ];
  let ill = 0, worked = false;
  ILL.forEach((o, i) => {
    const found = B.workBack({ nc: 8304, nt: 8304 }, { kind: 'interval', ratio: o.ratio, low: o.low, high: o.high, decimals: 2 }, { measure: null });
    o.extra = found.change; o.risk = found.risks[0];
    const b = document.createElement('button'); b.type = 'button';
    b.innerHTML = `<span>${o.name}</span><b>up ${o.more}%</b><i>${whole(o.extra[0])}–${whole(o.extra[1])}<small>extra women</small></i>`;
    b.addEventListener('click', () => { ill = i; showFour(true); });
    $('four-list').append(b);
  });
  function showFour(now) {
    const o = ILL[ill], base = (o.risk[0] + o.risk[1]) * 5000;
    [...$('four-list').children].forEach((b, i) => b.setAttribute('aria-pressed', i === ill));
    $('four-list').classList.toggle('is-worked', worked);
    $('four-go').hidden = worked;
    City.people({ kind: 'harmed', still: base, changed: worked ? (o.extra[0] + o.extra[1]) / 2 : 0 });
    if (worked && !now) later(3600, () => { if (ill < 3) { ill++; showFour(); } });
  }
  $('four-go').addEventListener('click', () => { worked = true; ill = 0; showFour(); });

  /* ---------- which scene ---------- */
  const SCENES = {
    guess() { City.day(0); City.hideSky(); City.home(); City.go('front', 1.6); touched ? showGuess() : City.sign('50%'); },
    same() { City.day(1); City.hideSky(); City.home(); City.go('story'); text('same-you', touched ? `You said ${whole(guessed())}.` : ''); onScroll(); },
    sky() {
      City.day(1); City.home(); City.go('sky'); City.dark();
      later(500, () => { madeDots = madeDots || dotsOf(made); City.sky(madeDots); roll('sky-n', all.total, 2200); });
      later(1700, () => arcEnds(all.least.helped, all.most.helped, 'helped'));
    },
    trial() { City.day(1); City.home(); showTrial(0); },
    luck() { City.day(1); City.hideSky(); City.go('chart'); showLuck('found'); later(6500, () => { if (view === 'found') showLuck('width'); }); },
    four() { City.day(1); City.hideSky(); City.home(); City.go('wide'); worked = false; ill = 0; showFour(); },
    own() { City.day(1); City.hideSky(); City.home(); City.go('own'); City.arch('own'); if (window.Own) window.Own.enter(); },
    end() { City.day(2); City.hideSky(); City.home(); City.go('front'); City.sign('50%'); }
  };
  const scenes = [...document.querySelectorAll('[data-scene]')];
  function enter(name) {
    if (name === at) return;
    if (at === 'own') { if (window.Own) window.Own.leave(); City.arch(''); }
    outside(true); at = name; turn++; unmark();
    for (const s of scenes) s.classList.toggle('is-on', s.dataset.scene === name);
    document.body.dataset.at = name;
    if (SCENES[name]) SCENES[name]();
  }
  function onScroll() {
    const h = innerHeight, mid = scrollY + h * .5;
    let now = null, over = false;
    for (const s of scenes) { const t = s.offsetTop, b = t + s.offsetHeight; if (mid >= t && mid < b) now = s; }
    over = !now;
    if (now) enter(now.dataset.scene);
    over ? City.pause() : City.resume();
    if (inside && Math.abs(scrollY - held) > 40) outside();
    if (at === 'same' && !inside && Math.abs(scrollY - held) > 6) {
      held = -1;
      const s = $('same'), p = (scrollY - s.offsetTop) / (s.offsetHeight - h);
      // rest at both ends
      showSame(Math.min(1, Math.max(0, (p - .14) / .66)));
    }
  }
  function jump(id) { $(id).scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); }

  /* ---------- start ---------- */
  fill(guess); text('guess-out', whole(guessed()));
  const font = Promise.race([document.fonts.load('900 40px "Schibsted Grotesk"'), new Promise(r => setTimeout(r, 1500))]);
  font.then(() => {
    const q = new URLSearchParams(location.search).get('quality');
    const ok = City.start($('city'), q == null ? null : { quality: Number(q) });
    document.body.classList.toggle('no-3d', !ok);
    City.onframe.push(placeMarks);
    City.onrebuild = () => { const n = at; at = ''; enter(n); };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    document.body.classList.add('ready');
    window.ready = true;
  });
  window.Story = { enter, jump, meet, get at() { return at; } };
})();
