/*
 * "How common is it normally?" Many health stories print no interval and no count, so nothing in them
 * says what the percentage is a percentage of. A usual rate from an official source can stand in for it:
 * it shows what the headline would mean at that rate. It isn't the study's own number, so it never
 * touches the range, the stars or the copied sentence.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};
  const whole = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  // One decimal below 100, so 1.5 isn't rounded to 2
  const plain = n => n >= 100 || Math.abs(n - Math.round(n)) < .05 ? whole(n) : n.toFixed(1);
  const span = ([a, b]) => plain(a) === plain(b) ? plain(a) : plain(a) + ' to ' + plain(b);

  // change is a percentage. direction is "lower", "higher", "lower odds" or "higher odds"
  function usually(rate, change, direction) {
    const higher = /^higher/.test(direction), by = Number(String(change).replace(/,/g, '')) / 100;
    if (!(by > 0) || !higher && by > 1) return { problem: 'change' };
    const before = rate.count.map(n => n / rate.per), times = higher ? 1 + by : 1 - by;
    const after = before.map(p => /odds/.test(direction) ? times * p / (1 - p + times * p) : times * p);
    if (Math.max(...after) > 1) return { problem: 'too-common' };
    // The source's own "in every", or a bigger one when the difference would be less than one person
    const gap = before.map((p, i) => Math.abs(after[i] - p));
    let per = rate.per;
    while (gap[0] * per < .95 && per < 1e7) per *= 10;
    const of = list => list.map(p => p * per);
    return { higher, per, before: of(before), after: of(after), gap: of(gap), city: { before: before.map(p => p * 10000), gap: gap.map(p => p * 10000) } };
  }

  // The illnesses a headline names. The 1995 estimate belongs to the 1995 headline and no other.
  const STORY = 'October 1995: newer birth control pills double the risk of blood clots';
  const offered = text => B.usual.filter(r => r.only ? text === STORY : true);
  const named = text => offered(text).filter(r => r.only || r.words.test(text || ''));

  const time = rate => 'in ' + rate.over;

  // For a pharmacist, with the numbers in it
  function question(rate, got, headline) {
    const s = String(headline || '').trim().replace(/[.\s]+$/, '');
    return (s && s.length < 200 ? 'I read \u201c' + s + '.\u201d ' : '') + 'The usual rate I found is ' + span(got.before) + ' in every ' + whole(got.per) + ' people ' + time(rate) +
      ', so that would be ' + span(got.after) + '. What is the risk for someone like me, and what happens if I stop or don\u2019t start?';
  }
  // How much of the city that is. A tenth of a person can't be a window, so it says so.
  function windows(gap) {
    const [a, b] = gap;
    return b < 1 ? 'In this city of 10,000 that\u2019s less than one window.' : Math.floor(a + 1e-9) === Math.ceil(b - 1e-9) ? 'That\u2019s ' + whole(a) + ' of the city\u2019s 10,000 windows.'
      : 'That\u2019s ' + whole(Math.floor(a + 1e-9)) + (Math.ceil(b - 1e-9) - Math.floor(a + 1e-9) === 1 ? ' or ' : ' to ') + whole(Math.ceil(b - 1e-9)) + ' of the city\u2019s 10,000 windows.';
  }
  const api = B.usually = { work: usually, named, offered, question, windows, span, STORY };
  if (typeof document === 'undefined') return;

  /* ---------- the step on the page ---------- */
  const $ = id => document.getElementById(id), text = (id, s) => { $(id).textContent = s; };
  const DARK = { still: 0, changed: 0, maybe: 0, kind: 'neutral' };
  let now = null;

  // now = { change, direction, text, back, ask, people }. ask is missing when there are no group sizes.
  api.open = given => {
    now = given;
    const close = named(now.text), rest = offered(now.text).filter(r => !close.includes(r));
    text('usual-say', 'No interval? See what ' + now.change + '% ' + now.direction + (/odds/.test(now.direction) ? '' : ' risk') + ' would mean at the usual rate. Pick what the headline is about.');
    $('usual-list').replaceChildren(...close.concat(rest).map(r => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = r.name;
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => pick(r, b));
      return b;
    }));
    $('usual-out').hidden = $('usual-other').hidden = true; $('usual-say').hidden = false;
    for (const el of $('usual-out').parentNode.querySelectorAll('.own-row [data-works]')) el.hidden = true;
    $('usual-ask').hidden = !now.ask;
    now.people(DARK);
    if (close[0] && close[0].only && !now.fresh) pick(close[0], $('usual-list').firstChild);
  };
  function pick(rate, button) {
    for (const b of $('usual-list').children) { b.setAttribute('aria-pressed', b === button); b.hidden = b !== button; }
    $('usual-other').hidden = false; $('usual-say').hidden = true;
    const got = usually(rate, now.change, now.direction), bad = !!got.problem;
    $('usual-out').hidden = false;
    for (const el of $('usual-out').parentNode.querySelectorAll('[data-works]')) el.hidden = bad;
    $('usual-not').hidden = !bad;
    if (bad) {
      text('usual-not', got.problem === 'change' ? 'Baseline can\u2019t work with that percentage. Check it in the headline.' : 'At this rate the headline would mean more people than there are, so the study\u2019s rate must be lower.');
      now.people(DARK);
      return;
    }
    text('usual-n', span(got.gap)); text('usual-more', got.higher ? 'more' : 'fewer');
    $('usual-ends').style.setProperty('--n', span(got.gap).length + 4);
    text('usual-unit', 'in every ' + whole(got.per) + ' people, ' + time(rate) + '.');
    text('usual-before', span(got.before)); text('usual-after', span(got.after));
    text('usual-with', 'with ' + now.change + '% ' + (got.higher ? 'more' : 'less'));
    text('usual-city', windows(got.city.gap));
    text('usual-who', rate.who + ' ' + rate.serious);
    text('usual-source', rate.source);
    $('usual-source').href = rate.url;
    text('usual-question', question(rate, got, now.text));
    const [low, high] = got.city.gap, sure = Math.floor(low + 1e-9), top = Math.ceil(high - 1e-9), even = got.higher ? got.city.before[0] : got.city.before[0] - low;
    now.people({ still: Math.round(even), changed: sure, maybe: top - sure, kind: got.higher ? 'harmed' : 'neutral' }, got.higher);
  }
  $('usual-other').addEventListener('click', () => api.open(Object.assign({}, now, { fresh: true })));
  $('usual-back').addEventListener('click', () => now.back());
  $('usual-ask').addEventListener('click', () => now.ask());
})(typeof window !== 'undefined' ? window : globalThis);
