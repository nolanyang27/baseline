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
    // A big change to something many already have. The usual rate counts people who vape, say, as well as those
    // who don't, so raising it by a change between those two groups could overstate it a lot.
    if (higher && before[0] >= .1 && by >= .5) return { problem: 'already-common' };
    // Always out of 10,000, unless the difference would be less than 2 people
    const gap = before.map((p, i) => Math.abs(after[i] - p));
    let per = 10000;
    while (gap[0] * per < 1.95 && per < 1e7) per *= 10;
    const of = list => list.map(p => p * per);
    return { higher, per, before: of(before), after: of(after), gap: of(gap), city: { before: before.map(p => p * 10000), gap: gap.map(p => p * 10000) } };
  }

  // The illnesses a headline names. The 1995 estimate belongs to the 1995 headline and no other.
  const STORY = 'October 1995: newer birth control pills double the risk of blood clots';
  const offered = text => B.usual.filter(r => r.only ? text === STORY : true);
  const named = text => { // the pill's own clot rate comes first when the headline is about the pill
    const list = offered(text).filter(r => r.only || r.words.test(text || '')), pill = list.findIndex(r => r.id === 'clot-older-pill-now');
    if (pill > 0 && !list[0].only) list.unshift(list.splice(pill, 1)[0]);
    const young = /\b(?:teen\w*|students?|school\w*|child(?:ren)?|kids?|young|youth|adolescen\w+|girls?|boys?)\b/i.test(text || '');
    return list.filter(r => !r.teen === !young).concat(list.filter(r => !r.teen === young));
  };

  const time = rate => 'in ' + rate.over;

  // For a pharmacist, with the numbers in it
  function question(rate, got, headline) {
    const s = String(headline || '').trim().replace(/[.\s]+$/, '');
    return said(s) + 'The usual rate I found for ' + rate.illness + ' is ' + span(got.before) + ' in every ' + whole(got.per) + ' ' + rate.group + ' ' + time(rate) +
      ', so that would be ' + span(got.after) + '. What is the risk for someone like me? If it\u2019s about a medicine I take, what happens if I stop?';
  }
  const said = s => s && s.length < 200 ? 'I read \u201c' + s + '.\u201d ' : '';
  // When there's no percentage, or no rate for the illness, this still gets the number that's missing
  const plainly = headline => said(String(headline || '').trim().replace(/[.\s]+$/, '')) +
    'Out of every 10,000 people like me, how many does this happen to normally, and how many with this? Over how long? If it\u2019s about a medicine I take, what happens if I stop?';
  // What to know before trusting the number, for this headline and this rate
  function cautions(rate, text, trial, odds) {
    const s = text || '';
    return [
      !rate.only && !named(s).includes(rate) && 'The headline doesn\u2019t name this illness, so check that it\u2019s the right one.',
      /\b(?:deaths?|deadly|dies?|dying|died|fatal|mortality|kills?)\b/i.test(s) && 'The headline is about deaths. This rate counts people who get it, not people who die.',
      !trial && 'The headline doesn\u2019t say it was a randomized trial, so this may be a link, not a cause.',
      !odds && rate.count[1] / rate.per >= .1 && 'If the study measured odds, the real difference is smaller.'
    ].filter(Boolean).join(' ');
  }
  // How much of the city that is. A tenth of a person can't be a window, so it says so.
  function windows(gap) {
    const [a, b] = gap;
    if (Math.abs(a - b) < 1e-9 && a >= 10) return 'That\u2019s about ' + whole(a) + ' of the city\u2019s 10,000 windows.';
    return b < 1 ? 'In this city of 10,000 that\u2019s less than one window.' : Math.floor(a + 1e-9) === Math.ceil(b - 1e-9) ? 'That\u2019s ' + whole(a) + ' of the city\u2019s 10,000 windows.'
      : 'That\u2019s ' + whole(Math.floor(a + 1e-9)) + (Math.ceil(b - 1e-9) - Math.floor(a + 1e-9) === 1 ? ' or ' : ' to ') + whole(Math.ceil(b - 1e-9)) + ' of the city\u2019s 10,000 windows.';
  }
  const api = B.usually = { work: usually, named, offered, question, plainly, cautions, windows, span, STORY };
  if (typeof document === 'undefined') return;

  /* ---------- the step on the page ---------- */
  const $ = id => document.getElementById(id), text = (id, s) => { $(id).textContent = s; };
  const DARK = { still: 0, changed: 0, maybe: 0, kind: 'neutral' };
  let now = null;

  // now = { change, direction, text, back, ask, people }. ask is missing when there are no group sizes.
  api.open = given => {
    now = given;
    const close = named(now.text), left = offered(now.text).filter(r => !close.includes(r)), rest = left.filter(r => r.teen).concat(left.filter(r => !r.teen));
    text('usual-say', 'No interval? See what ' + now.change + '% ' + now.direction + (/odds/.test(now.direction) ? '' : ' risk') + ' would mean at the usual rate. Pick what the headline is about.');
    $('usual-list').replaceChildren(...close.concat(rest).map(r => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = r.name;
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => pick(r, b));
      return b;
    }));
    const none = document.createElement('button');
    none.type = 'button';
    none.textContent = 'Mine isn\u2019t listed';
    none.setAttribute('aria-pressed', 'false');
    none.addEventListener('click', () => without(none));
    if (close.length) $('usual-list').append(none); else $('usual-list').prepend(none);
    text('usual-title', now.change ? 'How common is it normally?' : 'Ask for the missing number');
    $('usual-out').hidden = $('usual-other').hidden = true; $('usual-say').hidden = false;
    for (const el of $('usual-out').parentNode.querySelectorAll('.own-row [data-works]')) el.hidden = true;
    $('usual-ask').hidden = !now.ask;
    now.people(DARK);
    if (!now.change) { without(null); return; }
    if (close[0] && close[0].only && !now.fresh) pick(close[0], $('usual-list').firstChild);
  };
  function only(button) {
    for (const b of $('usual-list').children) { b.setAttribute('aria-pressed', b === button); b.hidden = b !== button; }
    $('usual-other').hidden = !button; $('usual-say').hidden = true; $('usual-out').hidden = false;
  }
  // No rate to use. The question is still worth asking, and the medicine is still not one to stop.
  function without(button) {
    only(button);
    for (const el of $('usual-out').parentNode.querySelectorAll('[data-works]')) el.hidden = !el.hasAttribute('data-always');
    $('usual-not').hidden = false;
    text('usual-not', now.change ? 'Baseline has no usual rate for it. If it\u2019s rare, ' + now.change + '% ' + (/^higher/.test(now.direction) ? 'more' : 'less') + ' can still be rare, so ask how common it is.' : 'This headline gives no percentage that Baseline can work with. You can still ask for the two numbers that matter.');
    text('usual-question', plainly(now.text));
    now.people(DARK);
  }
  function pick(rate, button) {
    only(button);
    const got = usually(rate, now.change, now.direction), bad = !!got.problem;
    for (const el of $('usual-out').parentNode.querySelectorAll('[data-works]')) el.hidden = bad;
    $('usual-not').hidden = !bad;
    if (bad) {
      text('usual-not', got.problem === 'change' ? 'Baseline can\u2019t work with that percentage. Check it in the headline.' :
        got.problem === 'already-common' ? 'About ' + span(rate.count.map(n => n / rate.per * 100)) + ' in every 100 ' + rate.group + ' have this in ' + rate.over.replace(/^(1|one|a) year$/, 'any one year') + ', and that counts the people the headline is warning about. Raising a rate this common could overstate it, so ask for the study\u2019s own two numbers. ' + rate.serious : 'At this rate the headline would mean more people than there are, so the study\u2019s rate must be lower.');
      for (const el of $('usual-out').parentNode.querySelectorAll('[data-always]')) el.hidden = false; // the question still helps
      text('usual-question', plainly(now.text));
      now.people(DARK);
      return;
    }
    text('usual-n', span(got.gap)); text('usual-more', got.higher ? 'more' : 'fewer');
    $('usual-ends').style.setProperty('--n', span(got.gap).length + 4);
    text('usual-unit', 'in every ' + whole(got.per) + ' ' + rate.group + ', ' + time(rate) + '.');
    text('usual-if', 'If ' + (rate.only ? 'women on older pills had this rate' : 'the study\u2019s people had the usual rate'));
    const care = cautions(rate, now.text, now.trial, /odds/.test(now.direction));
    text('usual-care', care); $('usual-care').hidden = !care;
    text('usual-before', span(got.before)); text('usual-after', span(got.after));
    text('usual-with', 'with ' + now.change + '% ' + (got.higher ? 'more' : 'less'));
    text('usual-city', windows(got.city.gap));
    text('usual-who', rate.who);
    text('usual-serious', rate.serious);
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
