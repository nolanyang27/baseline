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
    if (cls) m.className = cls + (m.classList.contains('on') ? ' on' : ''); else if (/^mark/.test(m.className)) m.className = m.classList.contains('on') ? 'mark on' : 'mark';
    if (html != null) m.innerHTML = html;
    m.where = where; if (where && window.innerWidth) where(m, innerWidth, innerHeight); // in its place before anyone sees it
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
    const el = $(id), from = rolls.has(id) ? rolls.get(id) : 0, t0 = performance.now(), dur = calm.matches ? 1 : ms || 1300, mine = Symbol();
    el.rolling = mine;
    (function go(now) { if (el.rolling !== mine) return; const t = Math.max(0, Math.min(1, (now - t0) / dur)), v = from + (to - from) * (1 - Math.pow(1 - t, 3)); rolls.set(id, v); el.textContent = whole(v); if (t < 1) requestAnimationFrame(go); })(t0);
  }

  /* ---------- 0. one woman, October 1995 ---------- */
  let herStep = -1;
  const clots = () => [City.near(-.15, .30), City.near(.235, .34), City.near(-.005, .44)];
  function showHer(n, fast) {
    if (n === herStep) return;
    const was = herStep; herStep = n; turn++; unmark();
    $('her').dataset.step = n;
    for (let i = 0; i < 3; i++) $('her-' + i).inert = i !== n;
    if (!City.her) return;
    const tall = innerWidth < innerHeight * .9, me = City.her(), home = [me, 0, 0, n ? 3.2 : 1.1, 1], lit = [[-.15, .30], [.235, .34], [-.005, .44], [.34, .18], [-.11, .13], [.13, .50]].map(p => tall ? City.near(p[0] * 1.3, p[1] * (innerHeight < (n > 1 ? 800 : 720) ? .46 : .62)) : City.near(...p));
    const red = (i, k) => [i, 0, 12 * (k || 1), 0, 0], tag = (key, i, words) => { mark(key + 'g', '', pinTo(() => City.at(i), .5, .5, 0, 3), 'mark glow' + (/hers/.test(key) ? ' is-hers' : '')); mark(key, words, pinTo(() => City.at(i), .5, 1, 0, -12), 'mark mid'); };
    // where the city isn't 3D her window is a picture, and it shrinks back into its place
    const spot = City.at(me); $('her-pic').style.setProperty('--x', spot[0] * 100 + '%'); $('her-pic').style.setProperty('--y', spot[1] * 100 + '%');
    $('her-old').classList.toggle('is-now', n > 1); $('her-new').classList.toggle('is-now', n > 1);
    if (n === 0) { City.few([home]); if (City.visit) City.visit(me, fast || was < 0 ? .01 : 2.6, .38); else City.go('story'); return; }
    const from = was === 0 ? 2600 : 300;
    if (was <= 0) City.go('story', fast ? .01 : 3);
    later(from - 300, () => tag('hers', me, '<span>her window</span>'));
    if (n === 1) {
      // a still second on the dark city, then the older pills, then the newer ones
      City.few([home]);
      later(from + 1000, () => { City.few([home, red(lit[0]), red(lit[1], .25)]); tag('c0', lit[0], '<b>1</b>'); tag('c1', lit[1], '<b>or 2</b>'); $('her-old').classList.add('is-now'); });
      later(from + 3400, () => { City.few([home, ...lit.slice(0, 3).map(i => red(i))]); tag('c1', lit[1], '<b>2</b>'); tag('c2', lit[2], '<b>3</b>'); $('her-new').classList.add('is-now'); });
    } else {
      City.few([home]);
      later(from + 900, () => { City.few([home, ...lit.map((i, k) => red(i, k > 4 ? .25 : 1))]); lit.forEach((i, k) => k < 5 && tag('c' + k, i, '')); 
        // on a phone the words go in the water, clear of the button
        const words = '<b>5 or 6 extra clots</b><span>in every 10,000 pregnancies</span>';
        tag('c5', lit[5], tall ? '' : words); if (tall) mark('c5w', words, pinTo(() => [.5, .88], .5, .5, 0, 0), 'mark mid');
      });
    }
  }
  const herTo = n => { const s = $('her'); moveTo(s.offsetTop + (s.offsetHeight - innerHeight) * [0, .5, .97][n]); };
  $('her-what').addEventListener('click', () => herTo(1));
  $('her-then').addEventListener('click', () => herTo(2));
  $('her-guess').addEventListener('click', () => jump('guess'));

  /* ---------- 1. the guess ---------- */
  const guess = $('guess-range');
  const guessed = () => Math.round(Math.pow(10, guess.value / 250));
  let touched = false;
  function showGuess() {
    fill(guess); text('guess-out', whole(guessed()));
    guess.setAttribute('aria-valuetext', whole(guessed()) + ' of 10,000 people');
    if (touched) { City.people({ changed: guessed(), still: 0 }); $('guess-head').innerHTML = 'New drug cuts risk by 50%<span class="vh"> in a study of 20,000 people</span>'; }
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
    const t = Math.round(Math.exp(Math.log(C0) + (Math.log(C1) - Math.log(C0)) * share) / 2), c = 2 * t;  // exactly half
    return { c, t, helped: c - t };
  }
  function showSame(share) {
    const r = result(share), helped = Math.round(r.helped), c = Math.round(r.c / made.nc * 10000), t = Math.round(r.t / made.nt * 10000);
    text('same-n', whole(helped)); rolls.set('same-n', helped);
    text('same-head', share < .02 ? '“Cuts risk by 50%” can mean this.' : share > .98 ? 'And it can mean this.' : 'Or anything in between.');
    text('same-body', share > .98 ? `Without the drug, nearly everyone got sick, and with it about half did. The headline is the same.` : `Without the drug, ${whole(c)} of 10,000 got sick. With it, ${whole(t)} did.`);
    same.value = share * 1000; fill(same);
    same.setAttribute('aria-valuetext', whole(helped) + ' people helped of 10,000');
    City.people({ changed: helped, still: t });
  }
  let held = -1, byHand = false;                             // a number set by hand stays until the page has really moved on
  same.addEventListener('input', () => { held = scrollY; byHand = true; showSame(same.value / 1000); });

  // Fly up to one window and say what the drug did for that person
  const FATE = {
    changed: ['Helped.', 'Without the drug, they’d have gotten sick. They’ll never know it.'],
    still: ['Got sick anyway.', 'The drug didn’t stop it for them.'],
    fine: ['Fine either way.', 'They took the drug and it changed nothing.']
  };
  let inside = false;
  function meet(i) {
    if (i < 0 || !City.visit) return;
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

  // Where the words of a scene end, so the stars start below them
  function clearOf(id, more) {
    const words = $(id).querySelector('.under'), high = $('city').clientHeight || innerHeight;
    City.clearTop = (words.offsetTop + words.offsetHeight + (more || 14)) / high; City.lineRoom = high < 720 ? .2 : .27;
    City.arch('');
  }
  function arcEnds(low, high, unit, ends) {
    mark('low', `<b>${whole(low)}</b>${unit}${ends ? `<span>${ends[0]}</span>` : ''}`, pinTo(() => City.skyPoint(low, 0), .5, 0, 0, 26));
    mark('high', `<b>${whole(high)}</b>${unit}${ends ? `<span>${ends[1]}</span>` : ''}`, pinTo(() => City.skyPoint(high, 0), .5, 0, 0, 26));
    // a few numbers along the outside of the arch, so its shape reads as a scale
    const gap = high - low, each = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].find(s => gap / s < 6);
    for (let v = Math.ceil((low + gap * .05) / each) * each; v < high - gap * .07; v += each) mark('t' + v, whole(v), pinTo(() => City.skyPoint(v, -1.5), (v - low) / gap, .5), 'mark tick');
  }
  function pickStar(e) {
    if (at !== 'sky' || e.target.closest('a,button,input')) return;
    const r = $('city').getBoundingClientRect(), s = City.starAt(e.clientX / r.width, e.clientY / r.height);
    if (!s) return;
    const c = s.c / s.nc * 10000, t = s.t / s.nt * 10000;
    City.people({ changed: c - t, still: t });
    mark('star', '', pinTo(() => City.skyPoint(s.helped, s.dev), .5, .5), 'mark ring');
    text('sky-note', `This star: without the drug ${whole(s.c)} of 10,000 got sick, with it ${whole(s.t)} did. ${whole(s.helped)} helped.`);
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
  function showTrial() {
    const r = trial();
    City.go('sky'); City.dark(); clearOf('trial'); City.sky(r.dots);
    roll('trial-n', r.all.total, 1900);
    later(900, () => arcEnds(r.all.least.helped, r.all.most.helped, 'helped'));
  }
  $('trial-go').addEventListener('click', () => jump('back'));
  // The stars again, and only the ones whose interval has the right width stay lit
  function showLeft(to) {
    turn++;
    const r = trial(), [lo, hi] = r.answer.helped, still = (r.answer.parts[0].treated[0] + r.answer.parts[0].treated[1]) * 5000;
    const floor = () => City.skyPoint(lo, 0)[1] + .115, x = v => City.skyPoint(v, 0)[0];
    const scale = () => {
      mark('range', '', (m, w, h) => { m.style.cssText = `left:${x(lo) * w}px;width:${(x(hi) - x(lo)) * w}px;top:${floor() * h}px`; }, 'range');
      mark('whose', '<span>Baseline’s range</span>', pinTo(() => [x((162 + hi) / 2), floor()], .5, 1, 0, 42), 'mark whose');
      mark('lo', `<b>${whole(lo)}</b>`, pinTo(() => [x(lo), floor()], .5, 0, 0, 52));
      mark('hi', `<b>${whole(hi)}</b>`, pinTo(() => [x(hi), floor()], .5, 0, 0, 52));
    };
    const fresh = !(to && step === 1); step = to ? 2 : 1; unmark();
    $('left-go').hidden = !!to; $('left-again').hidden = !to;
    if (fresh) { City.go('sky', 1); City.dark(); City.sky(r.dots, { instant: true }); rolls.set('left-n', r.all.total); text('left-n', whole(r.all.total)); text('left-of', 'results left'); }
    if (!to) {
      text('left-head', `One clue puts out ${whole(r.all.total - r.left.total)} stars.`);
      text('left-body', `${whole(r.left.total)} are left, and each has an interval as wide as the study’s.`);
      text('left-note', 'These all fit what the study printed. Counts have luck in them too, so the true number could be about 75 to 245.');
      clearOf('left', 76);
      later(700, () => { City.keep(r.gone); roll('left-n', r.left.total, 2400); });
      later(3200, () => { City.unroll(135, 211); City.go('line', 1.8); });
      later(4900, () => { $('left-n').rolling = null; text('left-n', `${whole(lo)} to ${whole(hi)}`); text('left-of', 'people helped in every 10,000, over about 3 years'); City.people({ changed: lo, maybe: hi - lo, still }); scale(); });
    } else {
      const c = 319 / 4683 * 10000, t = 243 / 4678 * 10000, own = c - t, top = () => City.skyPoint(own, 0)[1] - (innerHeight < 720 && innerWidth < innerHeight ? .06 : .102);
      City.keep(r.gone); City.unroll(135, 211); City.go('line', 1); scale();
      mark('pin', '', (m, w, h) => { m.style.left = x(own) * w - 1 + 'px'; m.style.top = top() * h + 'px'; m.style.height = (floor() - top()) * h + 46 + 'px'; }, 'pinpoint');
      later(700, () => { mark('own', `<b>${whole(own)}</b>`, pinTo(() => [x(own), floor()], .5, 0, 0, 52)); City.people({ changed: own, still: t }); });
      $('left-n').rolling = null; text('left-n', whole(own)); text('left-of', 'people helped in every 10,000, by the study’s own counts');
      text('left-head', 'The study’s own counts land inside.');
      text('left-body', 'On standard treatment 319 of 4,683 people had a problem, against 243 of 4,678 on stronger treatment.');
      text('left-note', 'The study’s own counts fall between two stars, because its 25% also counts how soon problems came. The plain counts alone give 23.7%.');
    }
  }
  $('left-go').addEventListener('click', () => showLeft(1));
  $('left-again').addEventListener('click', () => { step = 0; showLeft(0); });

  /* ---------- the math, run backwards ---------- */
  // Guess how many had a problem, work out the interval that guess would print, and compare.
  const NC = 4683, NT = 4678, MID = Math.sqrt(clue.low * clue.high), FAR = NC;
  const countAt = v => Math.max(12, Math.round(12 * Math.pow(FAR / 12, v / 1000))), sliderAt = c => Math.log(c / 12) / Math.log(FAR / 12) * 1000;
  let whole4 = true;                                         // the formula for a risk ratio, or the shorter one for a hazard ratio
  function wouldPrint(c) {
    const t = clue.ratio * c * NT / NC, half = 1.96 * Math.sqrt(1 / c + 1 / t - (whole4 ? 1 / NC + 1 / NT : 0));
    return { c, t, low: MID * Math.exp(-half), high: MID * Math.exp(half), width: 2 * half };
  }
  const printed = Math.log(clue.high / clue.low), axisX = v => (Math.log(v) - Math.log(.45)) / (Math.log(1.3) - Math.log(.45)) * 100;
  const cut = v => v < .995 ? `${Math.round((1 - v) * 100)}%` : v > 1.005 ? `${Math.round((v - 1) * 100)}% more` : 'no change';
  const fit = (() => { const f = B.recover({ nc: NC, nt: NT }, clue); return { low: f.risk[0], high: f.risk[1] }; })();
  const two = v => v.toFixed(2);
  function tryCount(c, keep, quick) {
    const w = wouldPrint(c), lo = cut(w.low), hi = cut(w.high), same = Math.abs(w.width - printed) < .018;
    const el = $('axis-try'), a = Math.max(-4, axisX(w.low)), b = Math.min(104, axisX(w.high));
    el.style.left = a + '%'; el.style.width = b - a + '%';
    el.classList.toggle('is-same', same);
    el.children[0].textContent = lo; el.children[1].textContent = hi;
    if (keep) { const k = document.createElement('i'); k.style.cssText = `left:${a}%;width:${b - a}%`; $('axis-tries').prepend(k); while ($('axis-tries').children.length > 9) $('axis-tries').lastChild.remove(); }
    text('back-n', whole(c)); text('back-of', `of ${whole(NC)} on standard treatment got sick?`);
    text('back-body', same ? 'Same width. This could be it.' : quick ? 'Getting closer to the printed width.' : w.width < printed ? 'Too narrow. Fewer people must have gotten sick.' : 'Too wide. More people must have gotten sick.');
    $('back-sum').innerHTML = `width <b>${w.width.toFixed(3)}</b> = 3.92 × √( 1/<b>${whole(c)}</b> + 1/<b>${whole(w.t)}</b>${whole4 ? ` − 1/${whole(NC)} − 1/${whole(NT)}` : ''} )<span>printed width ${printed.toFixed(3)}</span>`;
    $('back-range').value = sliderAt(c); fill($('back-range'));
    $('back-range').setAttribute('aria-valuetext', `${whole(c)} of ${whole(NC)} people`);
    City.people({ still: Math.round(c / NC * 10000), changed: 0 });
    return w;
  }
  let solving = 0;
  function solve() {
    const mine = ++solving, went = turn;
    $('axis-tries').replaceChildren();
    let lo = 12, hi = FAR, c = FAR, n = 0;
    whole4 = true;
    const go = () => {
      if (mine !== solving || went !== turn) return;
      const w = tryCount(c, true, n > 3); // past the third try the steps are quicker than the words could be read
      if (Math.abs(w.width - printed) < .002 || n++ > 18) {
        if (!whole4) { setTimeout(done, calm.matches ? 0 : 1300); return; }
        setTimeout(() => { if (mine !== solving || went !== turn) return; whole4 = false; lo = c * .7; hi = c * 1.1; n = 8; text('back-body', 'Some studies use a shorter formula. Trying that too.'); setTimeout(go, calm.matches ? 0 : 900); }, calm.matches ? 0 : 1300);
        return;
      }
      w.width < printed ? hi = c : lo = c;
      c = Math.round(n === 1 ? Math.sqrt(lo * hi) : (lo + hi) / 2);
      setTimeout(go, calm.matches ? 0 : Math.max(330, 1250 - n * 130));
    };
    const done = () => {
      if (mine !== solving || went !== turn) return;
      const a = fit.low, b = fit.high;
      text('back-n', `${(a * 100).toFixed(1)} to ${(b * 100).toFixed(1)}%`); text('back-of', 'of people had a problem on standard treatment');
      text('back-body', `Only ${(a * 100).toFixed(1)} to ${(b * 100).toFixed(1)}% gives this width.`);
      City.people({ kind: 'harmed', still: 0, changed: Math.round(a * 10000), maybe: Math.round((b - a) * 10000) });
    };
    go();
  }
  $('back-again').addEventListener('click', solve);
  $('back-show').addEventListener('click', () => { const open = $('back-sum').hidden; $('back-sum').hidden = !open; $('back-show').setAttribute('aria-expanded', open); text('back-show', open ? 'Hide the formula' : 'Show the formula'); });
  $('back-go').addEventListener('click', () => jump('left'));
  $('back-range').addEventListener('input', () => { solving++; whole4 = true; tryCount(countAt($('back-range').value)); });
  for (const v of [.5, .6, .7, .8, .9, 1, 1.2]) { const i = document.createElement('i'); i.style.left = axisX(v) + '%'; i.textContent = v === 1 ? 'no change' : v === .5 ? '50% less risk' : v > 1 ? '20% more' : Math.round((1 - v) * 100) + '%'; $('axis-line').append(i); }
  $('axis-printed').style.left = axisX(clue.low) + '%'; $('axis-printed').style.width = axisX(clue.high) - axisX(clue.low) + '%';

  /* ---------- 5. ten thousand trials ---------- */
  const SPRINT_RISK = 319 / 4683;
  let set = null, seed = 1, view = 'found';
  function runTrials() {
    const t0 = performance.now();
    set = B.simulate({ nc: 4683, nt: 4678, risk: SPRINT_RISK, ratio: 0.75, seed: seed++ }).run(10000);
    text('luck-note', `10,000 trials of 9,361 people, simulated in ${Math.max(1, Math.round(performance.now() - t0))} milliseconds on your device.`);
  }
  const middle = (list, a, b) => { const s = Float64Array.from(list).sort(); return [s[Math.round(a * (s.length - 1))], s[Math.round(b * (s.length - 1))]]; };
  function showLuck(v) {
    if (!set) runTrials();
    view = v;
    $('luck-found').setAttribute('aria-pressed', v === 'found'); $('luck-width').setAttribute('aria-pressed', v === 'width');
    const truth = SPRINT_RISK * 2500, chart = City.chart;
    // What a trial finds moves in steps of one person. Bars that don't line up with the steps look like a comb
    const one = 10000 / 4678 / truth, from = -319 * (1 / 4678 - 1 / 4683) * 10000 / truth - one / 2;
    Object.assign(chart, v === 'found' ? { low: from, high: from + 159 * one, bins: 53 } : { low: 0, high: 2, bins: 61 });
    const f = i => set.helped[i] / truth, w = i => set.state[i] ? (set.from[i] + set.to[i]) / 2 / SPRINT_RISK : NaN;
    City.trials(v === 'found' ? f : w, () => 1);
    unmark();
    const list = []; for (let i = 0; i < set.n; i++) { const x = v === 'found' ? set.helped[i] : w(i) * SPRINT_RISK * 100; if (isFinite(x)) list.push(x); }
    const [a, b] = middle(list, .025, .975);
    const fmt = x => v === 'found' ? whole(x) : x ? x.toFixed(1) + '%' : '0%';
    text('luck-n', v === 'found' ? `${whole(a)} to ${whole(b)}` : `${a.toFixed(1)} to ${b.toFixed(1)}%`);
    text('luck-head', v === 'found' ? 'Luck moves the result.' : 'The starting risk moves far less.');
    text('luck-body', v === 'found' ? 'Each window is now one simulated trial, as big as SPRINT and with the same starting risk, where treatment truly cuts the risk by 25%. Luck alone spreads the results about as far as SPRINT’s own interval does, which is 75 to 245.' : 'These are the same 10,000 simulated trials, now showing the starting risk that each one’s interval gives away. That’s how many people had a problem on standard treatment.');
    text('luck-of', v === 'found' ? 'people helped in every 10,000, in 19 of 20 trials' : 'the middle of each trial’s range, in 19 of 20 trials');
    // the truth as a line from above, and a bracket under the middle 19 of 20
    later(1400, () => {
      const real = v === 'found' ? truth : SPRINT_RISK * 100, at = n => City.chartPoint(n / real)[0], foot = () => City.chartPoint(0)[1];
      mark('range', '', (m, w, h) => { m.style.cssText = `left:${at(a) * w}px;width:${(at(b) - at(a)) * w}px;top:${foot() * h + 6}px;height:14px`; }, 'range');
      mark('lo', `<b>${fmt(a)}</b>`, pinTo(() => [at(a), foot()], .8, 0, 0, 26));
      mark('hi', `<b>${fmt(b)}</b>`, pinTo(() => [at(b), foot()], .2, 0, 0, 26));
      mark('pin', '', (m, w, h) => { const top = City.chartPoint(1, 1.06)[1] * h; m.style.left = at(real) * w - 1 + 'px'; m.style.top = top + 'px'; m.style.height = foot() * h - top + 'px'; }, 'pinpoint');
      mark('own', `<b>${fmt(real)}</b><span>the truth in every trial</span>`, pinTo(() => [at(real), City.chartPoint(1, 1.06)[1]], .5, 1, 0, -6), 'mark mid');
    });
  }
  $('luck-found').addEventListener('click', () => { turn++; showLuck('found'); });
  $('luck-width').addEventListener('click', () => { turn++; showLuck('width'); });
  $('luck-again').addEventListener('click', () => { turn++; runTrials(); showLuck(view); });

  /* ---------- 6. four illnesses in one trial ---------- */
  const ILL = [
    { name: 'Lung clots', more: 113, ratio: 2.13, low: 1.39, high: 3.25, c: 31, t: 70 },
    { name: 'Strokes', more: 41, ratio: 1.41, low: 1.07, high: 1.85, c: 85, t: 127 },
    { name: 'Heart disease', more: 29, ratio: 1.29, low: 1.02, high: 1.63, c: 122, t: 164 },
    { name: 'Breast cancer', more: 26, ratio: 1.26, low: 1.00, high: 1.59, c: 124, t: 166 }
  ];
  let ill = 0, worked = false;
  ILL.forEach((o, i) => {
    const found = B.workBack({ nc: 8102, nt: 8506 }, { kind: 'interval', ratio: o.ratio, low: o.low, high: o.high, decimals: 2 }, { measure: null });
    o.extra = found.change; o.risk = found.risks[0];
    const b = document.createElement('button'); b.type = 'button';
    b.innerHTML = `<span>${o.name}</span><b>up ${o.more}%</b><i>${whole(Math.floor(o.extra[0]))}–${whole(Math.ceil(o.extra[1]))}<small>extra women</small></i>`;
    b.addEventListener('click', () => { turn++; ill = i; showFour(true); }); // and it stops moving on by itself
    $('four-list').append(b);
  });
  function showFour(now) {
    const o = ILL[ill], base = (o.risk[0] + o.risk[1]) * 5000;
    [...$('four-list').children].forEach((b, i) => b.setAttribute('aria-pressed', i === ill));
    $('four-list').classList.toggle('is-worked', worked);
    $('four-go').hidden = worked; $('four-more').hidden = !worked;
    text('four-head', worked ? 'Four scary percentages, about the same number.' : 'Four scary percentages.');
    City.people({ kind: 'harmed', still: base, changed: worked ? (o.extra[0] + o.extra[1]) / 2 : 0 });
    if (worked && !now) later(3600, () => { if (ill < 3) { ill++; showFour(); } });
  }
  $('four-go').addEventListener('click', () => { worked = true; ill = 0; showFour(); });

  /* ---------- which scene ---------- */
  const SCENES = {
    her() { City.day(1); City.hideSky(); City.home(); herStep = -1; onHer(true); },
    guess() { City.day(0); City.hideSky(); City.home(); City.go('front', 1.6); $('guess-head').innerHTML = 'New drug cuts risk by <span class="vh">50% in a study of 20,000 people</span>'; City.sign('50%'); },
    same() { City.day(1); City.hideSky(); City.home(); City.go('story'); text('same-you', !touched ? '' : guessed() < 12 ? `You said ${whole(guessed())}. The headline can’t mean that few.` : guessed() > 5049 ? `You said ${whole(guessed())}. The headline can’t mean that many.` : `You said ${whole(guessed())}. That fits the headline too.`); onScroll(); },
    sky() {
      City.day(1); City.home(); City.go('sky'); City.dark();
      later(500, () => { if (!madeDots) { const t0 = performance.now(); madeDots = dotsOf(made); text('sky-time', `Your browser just found the ${whole(all.total)} that fit “cuts risk by 50%”, in ${Math.max(1, Math.round(performance.now() - t0))} milliseconds.`); } clearOf('sky'); City.sky(madeDots); roll('sky-n', all.total, 2200); });
      later(1700, () => arcEnds(all.least.helped, all.most.helped, 'helped', ['almost nobody', 'about half']));
    },
    trial() { City.day(1); City.home(); showTrial(); },
    left() { City.day(1); City.home(); step = 0; showLeft(0); },
    back() { City.day(1); City.hideSky(); City.home(); City.go('line'); City.dim(.6); solve(); },
    luck() { City.day(1); City.hideSky(); City.go('chart'); showLuck('found'); },
    four() { City.day(1.22); City.hideSky(); City.home(); City.go('water'); worked = false; ill = 0; showFour(); },
    own() { City.day(1); City.hideSky(); City.home(); City.go('own'); City.arch('own'); if (window.Own) window.Own.enter(); },
    end() { City.day(2); City.hideSky(); City.home(); City.go('front'); City.sign('50%'); }
  };
  const scenes = [...document.querySelectorAll('[data-scene]')];
  function enter(name) {
    if (name === at) return;
    if (at === 'own') { if (window.Own) window.Own.leave(); City.arch(''); }
    outside(true); City.dim(1); at = name; turn++; unmark();
    for (const s of scenes) s.classList.toggle('is-on', s.dataset.scene === name);
    document.body.dataset.at = name;
    if (SCENES[name]) SCENES[name]();
  }
  const onHer = fast => { const s = $('her'), p = (scrollY - s.offsetTop) / Math.max(1, s.offsetHeight - innerHeight); showHer(p < .25 ? 0 : p < .75 ? 1 : 2, fast); };
  const lows = [...document.querySelectorAll('.low:not(.foot)')], bar = 64, foot = document.querySelector('.foot');
  const footed = () => document.body.style.setProperty('--foot', foot.offsetHeight + 'px');
  if (foot) { footed(); new ResizeObserver(footed).observe(foot); }
  const dip = $('dip'); let gliding = null, goal = 0;
  function onScroll() {
    const h = innerHeight, mid = scrollY + h * .5;
    let now = null, over = false;
    for (const s of scenes) { const t = s.offsetTop, b = t + s.offsetHeight; if (mid >= t && mid < b) now = s; }
    if (gliding && now && now.dataset.scene !== at && !(goal >= now.offsetTop - h * .5 && goal < now.offsetTop + now.offsetHeight - h * .5)) return; // only passing through
    over = !now;
    if (now) enter(now.dataset.scene);
    over ? City.pause() : City.resume();
    document.body.classList.toggle('is-low', over);
    // the top bar is solid whenever a lower section is passing under it
    document.body.classList.toggle('is-over', !over && lows.some(e => { const r = e.getBoundingClientRect(); return r.top < bar && r.bottom > 0; }));
    if (at === 'her') onHer();
    if (inside && Math.abs(scrollY - held) > 40) outside();
    if (at === 'same' && !inside && Math.abs(scrollY - held) > (byHand ? h * .3 : 6)) {
      held = -1; byHand = false;
      const s = $('same'), p = (scrollY - s.offsetTop) / (s.offsetHeight - h);
      // rest at both ends
      showSame(Math.min(1, Math.max(0, (p - .14) / .66)));
    }
  }
  // The right and left arrows walk through every step, like slides
  const STEPS = [['her', () => herTo(0)], ['her', () => herTo(1)], ['her', () => herTo(2)], ['guess'], ['same', () => rest(0)], ['same', () => rest(1)], ['sky'], ['trial'], ['back'], ['left'], ['left', () => showLeft(1)], ['luck'], ['luck', () => showLuck('width')],
    ['four'], ['four', () => $('four-go').click()], ['own'], ['why'], ['tests'], ['left-out'], ['together'], ['limits'], ['lesson'], ['end']].filter(s => $(s[0]));
  let stepAt = 0, stepped = -1e9;
  // The lower sections aren't scenes, so their step comes from what's at the middle of the screen
  const lower = () => {
    let found = null, best = -1e9;
    for (const [name] of STEPS) { const t = $(name).getBoundingClientRect().top; if (t <= innerHeight / 2 && t > best) { best = t; found = name; } }
    return found && !$(found).classList.contains('scene') ? found : null;
  };
  const topOf = (el, p) => el.offsetTop + (el.offsetHeight - innerHeight) * p;
  function rest(end) { moveTo(topOf($('same'), end ? .9 : .05)); }
  function walk(by) {
    const now = STEPS[stepAt][0], low = lower();
    if (performance.now() - stepped > 1500 && low && low !== now) stepAt = STEPS.findIndex(s => s[0] === low);
    else if (now !== at && !$(now).matches('.page, section:not(.scene), #together, #limits')) stepAt = Math.max(0, STEPS.findIndex(s => s[0] === at));
    stepped = performance.now();
    const to = STEPS[stepAt = Math.min(STEPS.length - 1, Math.max(0, stepAt + by))], moved = to[0] !== at;
    if (moved && to[0] !== 'same' && to[0] !== 'her') { const el = $(to[0]); moveTo(el.classList.contains('scene') ? topOf(el, .5) : el.id === 'together' || el.id === 'limits' ? el.getBoundingClientRect().top + scrollY - innerHeight * .2 : el.offsetTop); }
    if (to[1]) moved && to[0] !== 'same' && to[0] !== 'her' ? whenThere(to[0], to[1]) : to[1]();
  }
  function whenThere(name, f) { const t0 = performance.now(); (function look() { if (at === name) f(); else if (performance.now() - t0 < 3000) requestAnimationFrame(look); })(); }
  addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.key === 'ArrowRight') walk(1); else if (e.key === 'ArrowLeft') walk(-1); else return;
    e.preventDefault();
  });
  function jump(id, then) { const e = $(id); moveTo(id === 'top' ? 0 : e.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(e).scrollMarginTop) || 0), then); }

  /* A button moves the page at a pace the eye can follow. A short way is one slow glide. Anything farther would
     rush past, so the page dims, moves and comes back. A wheel, a touch or a key takes over at once. */
  function moveTo(y, then) {
    y = Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight));
    const from = scrollY, far = Math.abs(y - from), mine = gliding = Symbol(), put = v => scrollTo({ top: v, behavior: 'instant' });
    goal = y; dip.classList.remove('is-on');
    if (calm.matches || far < 2) { gliding = null; put(y); if (then) requestAnimationFrame(then); return; }
    const t0 = performance.now(), leap = far > innerHeight * 3.2, time = leap ? 420 : Math.min(1400, 700 + far * .5);
    if (leap) dip.classList.add('is-on');
    (function go() {
      if (gliding !== mine) return;
      const t = Math.min(1, (performance.now() - t0) / time), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2;
      if (t === 1) gliding = null;
      if (!leap) put(from + (y - from) * e); else if (t === 1) { put(y); dip.classList.remove('is-on'); }
      if (t < 1) requestAnimationFrame(go); else { onScroll(); if (then) then(); }
    })();
  }
  const letGo = () => { if (gliding) { gliding = null; dip.classList.remove('is-on'); onScroll(); } };
  for (const type of ['wheel', 'touchstart']) addEventListener(type, letGo, { passive: true });
  addEventListener('keydown', e => { if (/^(Page|Home|End|Arrow(Up|Down)| )/.test(e.key)) letGo(); });
  addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || !/^#[\w-]+$/.test(a.hash) || a.id === 'own-mark') return;
    const to = $(a.hash.slice(1)); if (!to) return;
    e.preventDefault();
    if (location.hash !== a.hash) history.pushState(null, '', a.hash);
    if (!to.hasAttribute('tabindex')) to.tabIndex = -1;
    jump(to.id, () => to.focus({ preventScroll: true })); // the next Tab starts from there
  });

  /* ---------- start ---------- */
  // A link to one part opens there, without scrolling past the rest
  const part = /^#[\w-]+$/.test(location.hash) && $(location.hash.slice(1));
  if (part) {
    const page = document.documentElement.style, go = () => part.scrollIntoView({ behavior: 'instant' });
    page.scrollBehavior = 'auto'; requestAnimationFrame(go);
    addEventListener('load', () => { go(); setTimeout(() => { page.scrollBehavior = ''; }, 300); });
  }
  fill(guess); text('guess-out', whole(guessed()));
  const font = Promise.race([document.fonts.load('900 40px "Schibsted Grotesk"'), new Promise(r => setTimeout(r, 1500))]);
  font.then(() => {
    // ?scene=3d and ?scene=flat pick one, ?quality=0 to 2 holds the 3D city at one level
    const ask = new URLSearchParams(location.search), q = ask.get('quality'), which = ask.get('scene');
    const ok = City.start($('city'), { quality: q == null ? null : Number(q), force: q != null || which === '3d', flat: which === 'flat' });
    document.body.classList.toggle('no-3d', !ok);
    City.onframe.push(placeMarks);
    const keepOnly = City.keep;
    // In "Try your own" the stars a clue leaves roll out flat over a scale of their own, like the trial's did
    City.keep = bytes => {
      const r = keepOnly(bytes);
      if (at !== 'own' || !r) return r;
      turn++; unmark(); City.roll();
      const all = City.field && City.field();
      if (!all || !r.n) return r;
      if (r.n === all.n) { later(700, () => arcEnds(r.low, r.high, 'of 10,000')); return r; }
      // the answer also covers results between the whole counts the stars stand for, so the scale is the answer's own
      const ends = () => { const said = ($('own-result').textContent.replace(/,/g, '').match(/\d+(\.\d+)?/g) || []).map(Number); return said.length === 2 && said[0] <= r.high && said[1] >= r.low ? said : [r.low, r.high]; };
      later(1500, () => { const [a, b] = ends(), lo = Math.min(a, r.low), hi = Math.max(b, r.high), room = Math.max((hi - lo) * .08, .5); City.unroll(lo - room, hi + room); });
      later(3000, () => {
        const [lo, hi] = ends(), x = v => City.skyPoint(v, 0)[0], y = () => City.skyPoint(lo, -1)[1] - .02;
        mark('range', '', (m, w, h) => { m.style.cssText = `left:${x(lo) * w}px;width:${(x(hi) - x(lo)) * w}px;top:${y() * h}px`; }, 'range');
        mark('low', `<b>${whole(lo)}</b>of 10,000`, pinTo(() => [x(lo), y()], .5, 0, 0, 52));
        mark('high', `<b>${whole(hi)}</b>of 10,000`, pinTo(() => [x(hi), y()], .5, 0, 0, 52));
      });
      return r;
    };
    document.body.classList.toggle('no-visit', !City.visit);
    const sky = City.sky;
    City.sky = (points, options) => {
      const r = sky(points, options);
      if (at === 'own' && r) { turn++; unmark(); later(1200, () => arcEnds(r.low, r.high, 'of 10,000')); }
      return r;
    };
    const hide = City.hideSky;
    City.hideSky = () => { if (at === 'own') { turn++; unmark(); } hide(); };
    // tabbing to something in another scene brings that scene up
    addEventListener('focusin', e => { const s = e.target.closest('.scene'); if (s && s.dataset.scene !== at) scrollTo({ top: s.offsetTop + (s.offsetHeight - innerHeight) * .5, behavior: 'auto' }); });
    City.onrebuild = () => { const n = at; at = ''; enter(n); };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    document.body.classList.add('ready');
    window.ready = true;
    if (City.visit) setTimeout(() => $('her-pic').classList.add('is-done'), 300);
  });
  window.Story = { enter, jump, meet, walk, get at() { return at; } };
})();
