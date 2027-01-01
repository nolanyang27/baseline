/* The 97 real headlines from the one run, one window each. Press one to read it and how its answer was marked. */
(function () {
  'use strict';
  const list = (window.Baseline || {}).headlines, wall = document.getElementById('real-wall'), box = document.getElementById('real-one');
  if (!list || !wall) return;
  const SAY = { people: 'It gave a number of people', question: 'It asked a question that fits', 'no help': 'No help', wrong: 'Wrong' };
  const say = r => r.number ? 'Wrong, and it showed a number' : SAY[r.mark], el = (tag, name, text) => { const e = document.createElement(tag); if (name) e.className = name; if (text) e.textContent = text; return e; };
  const all = list.map((r, i) => {
    const b = el('button', 'is-' + r.mark.replace(' ', '-') + (r.number ? ' is-number' : '')); b.type = 'button'; b.tabIndex = i ? -1 : 0; b.setAttribute('aria-label', r.headline + '. ' + say(r)); b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => show(i)); wall.append(b); return b;
  });
  function show(i) {
    const r = list[i], link = el('a', '', r.headline), why = el('p', 'real-why', r.why); link.href = r.link; link.rel = 'noopener';
    all.forEach((b, k) => { b.setAttribute('aria-pressed', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
    const head = el('p', 'real-head'); head.append(link, ' ', el('span', '', r.site)); box.replaceChildren(el('p', 'real-mark is-' + r.mark.replace(' ', '-'), say(r)), head, why);
  }
  // One stop for the Tab key, then the arrows
  wall.addEventListener('keydown', e => {
    const at = all.indexOf(document.activeElement), wide = getComputedStyle(wall).gridTemplateColumns.split(' ').length, to = { ArrowRight: at + 1, ArrowLeft: at - 1, ArrowDown: at + wide, ArrowUp: at - wide, Home: 0, End: all.length - 1 }[e.key];
    if (at < 0 || to == null) return; e.preventDefault(); e.stopPropagation(); if (all[to]) { all[to].focus(); show(to); }
  });
  show(list.findIndex(r => r.number));
})();
