/* The lesson page's three questions, before and after. Scored here, and nothing is sent or kept. */
(function (root) {
  'use strict';
  const mark = (right, picked) => right.map((r, i) => picked[i] === r);
  if (typeof module !== 'undefined') module.exports = { mark };
  if (!root.document) return;
  const print = document.getElementById('print');
  if (print) print.addEventListener('click', () => root.print());
  for (const form of document.querySelectorAll('.quiz')) {
    const sets = [...form.querySelectorAll('fieldset')], says = form.querySelector('.score'), go = form.querySelector('[type=submit]'), again = form.querySelector('[type=reset]'), last = form.id === 'after';
    form.addEventListener('submit', e => {
      e.preventDefault();
      const picked = sets.map(s => { const on = s.querySelector('input:checked'); return on ? +on.value : null; }), open = picked.indexOf(null);
      if (open >= 0) { says.textContent = 'Answer question ' + (open + 1) + ' first.'; sets[open].querySelector('input').focus(); return; }
      const got = mark(sets.map(s => +s.dataset.right), picked), n = got.filter(Boolean).length;
      says.textContent = 'You got ' + n + ' of 3. Write it on your card.' + (last ? '' : ' The answers come after the lesson.');
      sets.forEach((s, i) => {
        s.disabled = true;
        if (!last) return;
        const why = s.querySelector('.why');
        if (!why.dataset.text) why.dataset.text = why.textContent;
        why.textContent = (got[i] ? 'Right. ' : 'Not this time. ') + why.dataset.text; why.hidden = false;
        s.querySelectorAll('label')[+s.dataset.right].classList.add('is-right');
      });
      go.hidden = true; again.hidden = false;
    });
    form.addEventListener('reset', () => {
      for (const s of sets) { s.disabled = false; s.querySelector('.why').hidden = true; s.querySelectorAll('.is-right').forEach(l => l.classList.remove('is-right')); }
      says.textContent = ''; go.hidden = false; again.hidden = true;
      if (ready) requestAnimationFrame(() => { form.scrollIntoView({ block: 'start' }); sets[0].querySelector('input').focus({ preventScroll: true }); });
    });
    let ready = false;
    form.reset();
    ready = true;
  }
})(typeof window !== 'undefined' ? window : globalThis);
