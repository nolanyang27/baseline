'use strict';
// The front page, run without a browser: the real story.js and the real counting code over
// a stand-in page and city. Every number it shows is worked out here a second way.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const at = f => path.join(__dirname, '..', f), page = fs.readFileSync(at('index.html'), 'utf8');
for (const f of ['parse', 'count', 'recover', 'odds', 'agree', 'printed', 'simulate', 'words', 'own-read']) require(at('js/' + f + '.js'));
const B = globalThis.Baseline, whole = n => Math.round(n).toLocaleString('en-US');

function open() {
  const calls = [], timers = [], ids = {}, scenes = [];
  const make = (tag, id) => {
    const on = new Set(), el = {
      id, tag, textContent: '', innerHTML: '', hidden: false, value: '500', min: '0', max: '1000', offsetTop: 0, offsetHeight: 2000, offsetWidth: 10, clientWidth: 1440, clientHeight: 900,
      dataset: {}, attributes: {}, children: [], heard: {}, style: { setProperty() {} },
      classList: { add: c => on.add(c), remove: c => on.delete(c), contains: c => on.has(c), toggle: (c, v) => (v ? on.add(c) : on.delete(c)) },
      setAttribute(k, v) { el.attributes[k] = String(v); }, addEventListener(k, f) { (el.heard[k] = el.heard[k] || []).push(f); },
      append(x) { el.children.push(x); }, prepend(x) { el.children.unshift(x); }, replaceChildren() { el.children = []; }, remove() {}, get lastChild() { return { remove: () => el.children.pop() }; }, focus() {}, offsetTop: 0, offsetHeight: 0, querySelector: () => el, scrollIntoView() {}, closest: () => null, getBoundingClientRect: () => ({ width: 1440, height: 900 }),
      press(k) { for (const f of el.heard[k || 'click'] || []) f({ preventDefault() {}, target: el }); }
    };
    return el;
  };
  for (const [, tag, id] of page.matchAll(/<(\w+)[^>]*?\sid="([^"]+)"/g)) ids[id] = make(tag, id);
  for (const [, id, scene] of page.matchAll(/id="([^"]+)" data-scene="([^"]+)"/g)) { ids[id].dataset.scene = scene; ids[id].offsetTop = scenes.length * 2000; scenes.push(ids[id]); }
  if (ids['axis-try']) ids['axis-try'].children = [make('b'), make('b')];
  const City = new Proxy({ onframe: [], chart: {}, skyPoint: () => [.5, .5], who: i => ['changed', 'still', 'fine'][i], find: () => 0, her: () => 7, near: () => 5, at: () => [.5, .5] }, {
    get: (t, k) => k in t ? t[k] : (...a) => { calls.push([k, ...a]); return k === 'start' ? true : undefined; }
  });
  const window = { Baseline: B, City, addEventListener() {} };
  const world = {
    window, Map, Set, Promise, Math, Number, Object, Float64Array, Symbol, URLSearchParams, isFinite, NaN, console, scrollY: 0, innerHeight: 900, innerWidth: 1440, location: { search: '' },
    matchMedia: () => ({ matches: true }), addEventListener() {}, performance: { now: () => 0 }, requestAnimationFrame: f => f(1e9), setTimeout: f => { timers.push(f); },
    document: { getElementById: id => ids[id] || assert.fail('the page has no #' + id), createElement: t => make(t), querySelector: () => null, querySelectorAll: s => /^\.low/.test(s) ? [] : scenes, body: make('body'), fonts: { load: () => Promise.resolve() }, addEventListener() {} }
  };
  vm.runInNewContext(fs.readFileSync(at('city/story.js'), 'utf8'), world);
  const settle = () => { while (timers.length) timers.shift()(); };
  const say = id => (ids[id].textContent || ids[id].innerHTML).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const marks = () => ids.marks.children.filter(m => m.classList.contains('on') && m.className !== 'mark tick').map(m => m.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  return { City, ids, calls, settle, say, marks, enter: n => { calls.length = 0; world.scrollY = ids[n].offsetTop; window.Story.enter(n); }, last: k => calls.filter(c => c[0] === k).pop().slice(1), story: window.Story };
}

// Counting the long way: every pair of counts that prints as this percentage and is clear of chance
// (the usual pooled test, p under 0.05)
const clear = (c, nc, t, nt) => { const p = (c + t) / (nc + nt); return (c / nc - t / nt) ** 2 / (p * (1 - p) * (1 / nc + 1 / nt)) >= 3.841458820694124; };
function longWay(nc, nt, change) {
  let n = 0, low = Infinity, high = 0;
  for (let c = 1; c <= nc; c++) for (let t = Math.floor(c / nc * nt * (1 - (change + .5) / 100)) - 1; t <= Math.ceil(c / nc * nt * (1 - (change - .5) / 100)) + 1; t++) {
    const less = (1 - t / nt / (c / nc)) * 100 - change;
    if (t < 0 || t > nt || less < -.5 - 1e-9 || less >= .5 - 1e-9) continue; // 50.5 prints as 51
    if (!clear(c, nc, t, nt)) continue;
    n++; const h = (c / nc - t / nt) * 10000; if (h < low) low = h; if (h > high) high = h;
  }
  return { n, low, high };
}

test('"50%" in 20,000 people: 12 to 5,049 helped, and the city shows those people', () => {
  const p = open(); p.enter('same');
  const made = B.count(B.makeClaim({ change: '50', direction: 'lower', people: 20000 }));
  assert.deepEqual([made.least.helped, made.most.helped].map(Math.round), [12, 5049]);
  const long = longWay(10000, 10000, 50); assert.equal(long.n, 500039); assert.deepEqual([long.low, long.high].map(Math.round), [12, 5049]);
  assert.equal(p.say('same-n'), '12'); assert.match(p.say('same-body'), /Without the drug, 24 of 10,000 got sick\. With it, 12 did/);
  assert.deepEqual([p.last('people')[0].changed, p.last('people')[0].still], [12, 12]);
  p.ids['same-range'].value = '1000'; p.ids['same-range'].press('input');
  assert.equal(p.say('same-n'), '5,049');
  const city = p.last('people')[0], most = made.most;
  assert.equal(city.changed, 5049); assert.equal(city.still, Math.round(most.t / 10000 * 10000));
  assert.ok(city.changed + city.still > 9900, 'nearly everyone got sick without it');
  assert.ok(Math.abs(city.still / 10000 - .5) < .02, 'about half did with it');
});

test('every stop of the slider is a result that prints as 50%', () => {
  const p = open(); p.enter('same');
  for (let v = 0; v <= 1000; v += 7) {
    p.ids['same-range'].value = String(v); p.ids['same-range'].press('input');
    const { changed, still } = p.last('people')[0], percent = changed / (changed + still) * 100;
    assert.ok(changed >= 12 && changed <= 5049 && Math.abs(percent - 50) <= .5, `${v}: ${changed} helped, ${still} still, ${percent}%`);
  }
});

test('500,039 results fit, one star for each', () => {
  const p = open(); p.enter('sky'); p.settle();
  assert.equal(p.say('sky-n'), '500,039'); assert.equal(p.last('sky')[0].n, 500039);
  assert.deepEqual(p.marks(), ['12 helped almost nobody', '5,049 helped about half']);
});

test('SPRINT: 109,520 results fit, one clue leaves 227 and 150 to 196 helped, and the study counted 162', () => {
  const p = open(); p.enter('trial'); p.settle();
  const claim = B.makeClaim({ change: '25', direction: 'lower', people: 9361 }), long = longWay(claim.nc, claim.nt, 25);
  assert.equal(long.n, 109520); assert.deepEqual(p.marks(), [whole(long.low) + ' helped', whole(long.high) + ' helped']);
  assert.equal(p.say('trial-n'), '109,520'); assert.equal(p.last('sky')[0].n, 109520);
  p.enter('left'); p.settle();
  assert.match(p.say('left-body'), /^227 are left/); assert.match(p.say('left-head'), new RegExp(whole(109520 - 227)));
  const dots = p.last('sky')[0], gone = p.last('keep')[0]; assert.equal(gone.reduce((n, g) => n + !g, 0), 227);
  for (let i = 0; i < dots.n; i++) if (!gone[i]) assert.ok(!(Math.abs(dots.c[i] / dots.nc - 319 / 4683) < 1e-4 && Math.abs(dots.t[i] / dots.nt - 243 / 4678) < 1e-4), '162 is not one of the 227');
  assert.equal(p.say('left-n'), '150 to 196'); assert.deepEqual(p.marks(), ['Baseline’s range', '150', '196']);
  const city = p.last('people')[0]; assert.deepEqual([city.changed, city.changed + city.maybe].map(Math.round), [150, 196]);
  p.ids['left-go'].press(); p.settle();
  const own = (319 / 4683 - 243 / 4678) * 10000;
  assert.equal(whole(own), '162'); assert.equal(p.say('left-n'), '162'); assert.match(p.say('left-head'), /land inside/); assert.ok(own > 150 && own < 196);
  assert.match(p.say('left-note'), /plain counts alone give 23\.7%/); assert.equal(((1 - 243 / 4678 / (319 / 4683)) * 100).toFixed(1), '23.7');
});

test('by the study’s own interval, about 75 to 245 helped', () => {
  const p = open(); p.enter('left'); p.settle();
  assert.match(p.say('left-note'), /about 75 to 245/);
  const risk = 319 / 4683 * 10000;
  assert.deepEqual([whole(risk * (1 - .89)), whole(risk * (1 - .64))], ['75', '245']);
});

test('the math run backwards ends at the risks whose interval has the printed width', () => {
  const p = open(); p.enter('back'); p.settle();
  const [lo, hi] = p.say('back-n').match(/[\d.]+/g).map(Number), nc = 4683, nt = 4678;
  // every count, both formulas: could the interval be as wide as one that prints as 0.64 to 0.89?
  const tight = Math.log(.885 / .645), loose = Math.log(.895 / .635);
  const fits = [];
  for (let c = 20; c < 2000; c++) for (const less of [1 / nc + 1 / nt, 0]) for (let r = .745; r <= .7551; r += .0005) {
    const width = 2 * 1.959964 * Math.sqrt(1 / c + 1 / (r * c * nt / nc) - less);
    if (width >= tight && width <= loose) { fits.push(c / nc * 100); break; }
  }
  assert.ok(Math.abs(Math.min(...fits) - lo) < .1 && Math.abs(Math.max(...fits) - hi) < .1, `page ${lo} to ${hi}, here ${Math.min(...fits)} to ${Math.max(...fits)}`);
  assert.ok(319 / 4683 * 100 > lo && 319 / 4683 * 100 < hi);
  // one try by hand: 1,000 people with a problem
  p.ids['back-range'].value = String(Math.log(1000 / 12) / Math.log(4683 / 12) * 1000); p.ids['back-range'].press('input');
  const t = .75 * 1000 * nt / nc, width = 2 * 1.96 * Math.sqrt(1 / 1000 + 1 / t - 1 / nc - 1 / nt), printed = Math.log(.89 / .64);
  assert.ok(p.ids['back-sum'].innerHTML.includes(`<b>${width.toFixed(3)}</b>`) && p.ids['back-sum'].innerHTML.includes(printed.toFixed(3)), p.ids['back-sum'].innerHTML);
  assert.ok(width < printed); assert.match(p.say('back-body'), /Too narrow/);
});

test('10,000 made-up trials: what they found spreads far wider than what the width gives away', () => {
  const p = open(); p.enter('luck');
  const ends = s => s.match(/[\d.,]+/g).map(Number), found = ends(p.say('luck-n')); p.ids['luck-width'].press(); const width = ends(p.say('luck-n'));
  const truth = 319 / 4683;
  assert.ok(found[0] < truth * 2500 && found[1] > truth * 2500 && width[0] < truth * 100 && width[1] > truth * 100);
  assert.ok((found[1] - found[0]) / (truth * 2500) > 3 * (width[1] - width[0]) / (truth * 100), `${found} against ${width}`);
  // chance alone: the spread of the difference between two groups
  const sd = Math.sqrt(truth * (1 - truth) / 4683 + truth * .75 * (1 - truth * .75) / 4678) * 10000;
  for (const [got, want] of [[found[0], truth * 2500 - 1.96 * sd], [found[1], truth * 2500 + 1.96 * sd]]) assert.ok(Math.abs(got - want) < 8, `${got} against ${want}`);
});

test('the hormone trial: four percentages, each about 37 to 46 extra women, each beside the trial’s own count', () => {
  const p = open(); p.enter('four');
  const shown = p.ids['four-list'].children.map(b => b.innerHTML.match(/(\d+)–(\d+)/).slice(1).map(Number)), up = p.ids['four-list'].children.map(b => Number(b.innerHTML.match(/up (\d+)%/)[1]));
  assert.deepEqual(up, [113, 41, 29, 26]);
  const all = shown.flat(); assert.match(page, new RegExp(`about ${Math.min(...all)} to ${Math.max(...all)} extra women`));
  // and the same from "Try your own headline", so no one sees two answers
  for (const [i, s, k] of [[3, 'Hormone pills raise breast cancer risk 26%, trial of 16,608 women', '1.00 to 1.59'], [2, 'Hormone pills raise heart disease risk 29%, trial of 16,608 women', '1.02 to 1.63'], [0, 'Hormone pills raise lung clot risk 113%, trial of 16,608 women', '1.39 to 3.25']]) {
    const read = B.parse(s), own = B.own.interval(k, B.own.check(read, B.own.fields(read)));
    // a headline gives only the total, so its range can sit one lower
    assert.ok([0, 1].every(e => Math.abs(shown[i][e] - [Math.floor(own.helped[0]), Math.ceil(own.helped[1])][e]) <= 1), s);
  }
  // check.html has the same trial, and shows the same numbers
  require(at('js/printed-examples.js'));
  const e = B.printedExamples.find(x => x.label.startsWith('Hormone')), n = s => Number(s.replace(',', ''));
  const rows = B.workOut(e.rows.slice(0, 4).map(([name, ratio, low, high, q]) => Object.assign(B.readRow({ name, ratio, low, high, p: q }), { name })), { nc: n(e.nc), nt: n(e.nt) }, { measure: null });
  assert.deepEqual(shown, rows.map(r => [r.low, r.high]));
  // the paper's counts: 8,506 women on hormones, 8,102 on placebo
  [[70, 31], [127, 85], [164, 122], [166, 124]].forEach(([t, c], i) => { const extra = (t / 8506 - c / 8102) * 10000; assert.ok(Math.abs(extra - (shown[i][0] + shown[i][1]) / 2) < 8, `${shown[i]} against ${extra}`); });
  p.ids['four-go'].press(); p.settle();
  for (const c of p.calls.filter(c => c[0] === 'people')) assert.equal(c[1].kind, 'harmed');
});

test('what someone presses stays, even when a scene was about to move on by itself', () => {
  const p = open(); p.enter('luck'); p.ids['luck-found'].press(); p.settle();
  assert.equal(p.say('luck-head'), 'Luck moves the result.');
  p.enter('four'); p.ids['four-go'].press();
  const list = p.ids['four-list'].children; list[0].press(); p.settle();
  assert.deepEqual(list.map(b => b.attributes['aria-pressed']), ['true', 'false', 'false', 'false']);
});

test('leg clots: 107% and about 71 extra', () => {
  assert.match(page, /went up 107%, and that was more women, about 71 extra/);
  assert.equal(whole((115 / 8506 - 52 / 8102) * 10000), '71'); // 115 women against 52, the paper's Table 2
});

/* ---------- below the city ---------- */

const words = s => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
const second = fs.readFileSync(at('math.html'), 'utf8'); // the curve, the practice trials and version 1's tests
const part = (id, on = page) => { const from = on.indexOf(`id="${id}"`); assert.ok(from > 0, id); return words(on.slice(from, on.indexOf('</section>', from))); };
{
  globalThis.window = { Baseline: B };
  for (const f of ['trials', 'results', 'second', 'page-data']) vm.runInThisContext(fs.readFileSync(at('js/' + f + '.js'), 'utf8').replace(/\}\)\((?:typeof [^)]*|window|this)\);?\s*$/, '})(window);'));
  delete globalThis.window;
}

test('the locked tests: every count beside the windows is the count of the results', () => {
  const say = part('tests'), before = part('earlier', second), R = B.results, n = (l, f) => l.filter(f).length;
  assert.deepEqual([R.second.length, n(R.second, r => r.inside), n(R.second, r => r.first)], [20, 16, 12]);
  assert.match(say, /20 new trials\. One run\. 16 landed inside/); assert.match(before, /Version 1 gets 12 of those/);
  const two = R.second.filter(r => r.ranges && r.ranges.length > 1), sure = n(R.second, r => r.inside) - n(two, r => r.inside);
  assert.deepEqual([two.length, n(two, r => r.inside), sure], [5, 4, 12]);
  assert.match(say, /Five of the 20 print odds ratios/); assert.match(say, /In four of the 16, the real risk was in one of the two ranges, not both/); assert.match(say, /If all five count as misses, the score is 12/);
  const shut = n(R.second, r => !r.ranges || !r.ranges.length), out = 20 - 16 - shut; assert.deepEqual([out, shut], [3, 1]); assert.match(say, /Three trials landed outside and one was turned down/);
  assert.deepEqual([R.trials.length, n(R.trials, r => r.inside), n(R.trials, r => r.first)], [18, 17, 10]); assert.match(before, /17 of 18 well-known trials, and only 8 of the next 20/); assert.match(before, /With only one formula it was 10/);
  assert.deepEqual([R.extra.length, n(R.extra, r => r.inside), n(R.extra, r => !r.range)], [20, 8, 11]); assert.match(before, /turned down 11 that print odds ratios/);
  assert.equal((page.match(/no person has reviewed the marks/gi) || []).length, 1);
});

test('31 trials, 20 stories, and what each picture says about them', () => {
  assert.equal(B.trials.length, 31); assert.match(part('run', second), /31 practice trials/);
  const has = w => B.pageData.stories.filter(s => s.has === w).length;
  assert.deepEqual([B.pageData.stories.length, has('no'), has('yes'), has('unknown')], [20, 11, 7, 2]);
  assert.match(part('why'), /At least 11 of 20/); assert.match(part('why'), /Seven stories did give it/); assert.match(part('why'), /two wouldn’t open in full/);
  assert.deepEqual([B.pageData.first.length, B.pageData.extra.length, B.pageData.second.length], [18, 20, 20]);
});

test('treated for each one helped: 2 to 834, or 2 to 715 with Fisher’s exact test', () => {
  const say = part('how', second); assert.match(say, /from 2 to 715 treated for each one helped, instead of 2 to 834/);
  const made = B.count(B.makeClaim({ change: '50', direction: 'lower', people: 20000 }));
  assert.deepEqual([Math.round(10000 / made.most.helped), Math.ceil(10000 / made.least.helped)], [2, 834]);
  const lf = [0]; for (let i = 1; i <= 20000; i++) lf[i] = lf[i - 1] + Math.log(i);
  const choose = (n, k) => lf[n] - lf[k] - lf[n - k], fisher = (c, t) => { const at = k => Math.exp(choose(10000, k) + choose(10000, c + t - k) - choose(20000, c + t)), here = at(c); let p = 0; for (let k = 0; k <= c + t; k++) if (at(k) <= here * (1 + 1e-7)) p += at(k); return p; };
  let least = Infinity; for (let c = 10; c < 60; c++) for (let t = 1; t < c; t++) { const less = (1 - t / c) * 100; if (less >= 49.5 && less < 50.5 && fisher(c, t) < .05) least = Math.min(least, c - t); }
  assert.equal(Math.ceil(10000 / least), 715);
});

test('October 1995: 15 and 30 clots in 100,000 a year is 1 or 2 more in 10,000, and the city lights that many', () => {
  const say = words(page.slice(page.indexOf('id="her-1"'), page.indexOf('id="guess"'))), [, older, newer] = say.match(/(\d+) clots in 100,000 women a year on older pills, and (\d+) on newer/);
  assert.equal((newer - older) / 10, 1.5); assert.match(say, /1 or 2 extra clots a year in every 10,000 women/); assert.match(say, /Older pills: 1 or 2\. Newer pills: 3\./);
  assert.equal(older / 10, 1.5); assert.equal(newer / 10, 3);
  // 55 extra in every 100,000 pregnancies, from the 2002 written answer
  assert.deepEqual([Math.floor(55 / 10), Math.ceil(55 / 10)], [5, 6]);
});

test('no number in the story is missing from these tests', () => {
  const known = new Set(['5', '9', '11', '36', '50', '20,000', '10,000', '24', '12', '5,049', '500,039', '109,520', '109,293', '227', '25', '9,361', '3', '2015', '95', '0.64', '0.89', '10', '100', '1,000', '2002', '37', '46', '5', '107', '71', '2', '150', '196', '1', '1995', '15', '100,000', '30', '7', '6', '2002']);
  for (const n of words(page.slice(page.indexOf('<main'), page.indexOf('data-scene="own"'))).match(/\d[\d,]*(?:\.\d+)?/g)) assert.ok(known.has(n.replace(/,$/, '')), 'the page now says ' + n + ': add a test for it');
});

test('the city has exactly 10,000 windows at every shape of screen, and none hides another', () => {
  const window = {}, world = { window, matchMedia: () => ({ matches: false }), Math, Object, Array, Float32Array, Int32Array, console };
  vm.runInNewContext(fs.readFileSync(at('city/city.js'), 'utf8').replace('const S = root.CityShaders', 'const S = {}'), world);
  const { lay, town } = window.City.parts;
  for (const [w, h] of [[1366, 768], [1440, 900], [1920, 1080], [820, 1180], [390, 844], [320, 640], [2560, 1080]]) {
    lay(w, h); const { panes } = town();
    assert.equal(panes.length, 10000, `${w} by ${h}`); assert.equal(new Set(panes.map(p => p[0] + ',' + p[1] + ',' + p[2])).size, 10000);
  }
});

test('every bar of the luck chart covers the same number of possible results', () => {
  const s = open(); s.enter('luck');
  const { low, high, bins } = s.City.chart, truth = 319 / 4683 * 2500, held = Array.from({ length: bins }, () => new Set());
  for (let c = 319 - 50; c <= 319 + 50; c++) for (let t = c - 250; t <= c + 30; t++) {
    const k = Math.floor(((c / 4683 - t / 4678) * 10000 / truth - low) / (high - low) * bins);
    if (k >= 0 && k < bins) held[k].add(c - t);
  }
  const sizes = new Set(held.slice(0, -1).map(x => x.size)); // uneven bars would look like a comb
  assert.deepEqual([...sizes], [3]);
});

test('every way of saying suicide or self-harm reaches the 988 line, on both pages', () => {
  const usual = fs.readFileSync(at('js/usual.js'), 'utf8'), check = fs.readFileSync(at('js/check.js'), 'utf8');
  assert.match(usual, /B\.own\.crisis\(now\.text\)[\s\S]{0,400}problems\.crisis/);
  assert.match(check, /O\.crisis\(typed\.name\)\) \{ message\(W\.problems\.crisis\)/);
});

test('more people having autism or ADHD is never drawn in red', () => {
  const read = text => ({ kind: 'neutral', text, names: {}, claim: { direction: 'higher' } });
  assert.equal(B.own.look(read('1 in 36 children has autism, up from 1 in 44')), 'have');
  assert.equal(B.own.look(read('1 in 36 children has asthma, up from 1 in 44')), 'harmed');
});
