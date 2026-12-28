/*
 * Thirty-one trials at once, with an off switch.
 * Runs the same recovery rule on every row, live.
 */
(function () {
  'use strict';
  const B = window.Baseline, $ = id => document.getElementById(id);
  const list = $('wall-rows'), rows = [];

  // Position on a 0.3% to 100% scale where each step is the same multiple.
  const place = risk => Math.min(1, Math.max(0, Math.log(risk / 0.003) / Math.log(1 / 0.003)));
  const percent = v => (100 * v).toFixed(v < 0.1 ? 1 : 0);

  for (const t of B.trials) {
    const li = document.createElement('li');
    const name = document.createElement('a');
    name.className = 'wall-name';
    name.href = t.url;
    name.rel = 'noopener';
    name.textContent = t.name;
    const bar = document.createElement('span'), says = document.createElement('span');
    bar.className = 'wall-bar';
    bar.setAttribute('aria-hidden', 'true');
    says.className = 'wall-result';
    li.className = 'wall-row is-waiting';
    li.append(name, bar, says);
    list.append(li);
    rows.push({ t, li, says, truth: t.c / t.nc });
    li.style.setProperty('--true', place(t.c / t.nc));
  }

  // Only the head count goes in, so the groups are taken as equal
  function worked(t, both) {
    const n = t.nc + t.nt;
    return B.recover({ nc: Math.ceil(n / 2), nt: Math.floor(n / 2) }, t, both ? undefined : 'plain');
  }

  // Six to start with, both misses among them. The rest are one press away.
  const miss = r => { const risk = worked(r.t, true).risk; return r.truth < risk[0] || r.truth > risk[1]; };
  let more = 4;
  for (const r of rows) r.li.hidden = !miss(r) && more-- <= 0;
  $('wall-more').addEventListener('click', () => {
    for (const r of rows) r.li.hidden = false;
    $('wall-more').hidden = true;
    $('wall-both').hidden = false;
    rows.find(r => !miss(r)).li.querySelector('a').focus({ preventScroll: true });
  });

  function run(both, i) {
    const { t, li, says, truth } = rows[i], r = worked(t, both);
    const inside = truth >= r.risk[0] && truth <= r.risk[1];
    li.style.setProperty('--low', place(r.risk[0]));
    li.style.setProperty('--high', place(r.risk[1]));
    li.classList.toggle('is-inside', inside);
    li.classList.toggle('is-outside', !inside);
    li.classList.toggle('is-unsure', r.reasons.length > 0);
    li.classList.remove('is-waiting');
    says.textContent = inside ? 'Inside' : 'Outside';
    li.title = 'Worked out: ' + percent(r.risk[0]) + '% to ' + percent(r.risk[1]) + '%. Published: ' + percent(truth) + '%.' + (r.reasons.length ? ' ' + B.words.lessCertain(r.reasons) : '');
    return inside;
  }

  let turn = 0;
  function runAll() {
    const mine = ++turn, both = $('wall-switch').checked;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let i = 0, inside = 0;
    const step = () => {
      if (mine !== turn) return;
      const stop = still ? rows.length : Math.min(rows.length, i + 1);
      while (i < stop) inside += run(both, i++);
      if (i < rows.length) { setTimeout(step, 45); return; }
      $('wall-score').textContent = inside + ' of ' + rows.length + ' inside' + (both ? '.' : ', with only one formula. Turn the second one back on.');
    };
    $('wall-score').textContent = 'Working through ' + rows.length + ' trials.';
    step();
  }
  // Runs by itself the first time it's on screen. The button runs it again.
  new IntersectionObserver((seen, watch) => {
    if (!seen.some(e => e.isIntersecting)) return;
    watch.disconnect();
    if (!turn) runAll();
  }, { threshold: 0.05 }).observe(list);
  $('wall-run').addEventListener('click', runAll);
  $('wall-switch').addEventListener('change', runAll);
})();
