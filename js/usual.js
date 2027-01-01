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

  // The three numbers as they're shown. Each end has to add up on the page: 13 usually and 4 more is 17
  function shown(got) {
    const sign = got.higher ? 1 : -1;
    for (const d of [0, 1]) {
      const to = n => Number(n.toFixed(d)), before = got.before.map(to), gap = got.gap.map(to), after = before.map((b, i) => to(b + sign * gap[i]));
      const close = (a, b) => a.every((n, i) => Math.abs(n - b[i]) <= .03 * b[i]);
      if (d || close(before, got.before) && close(gap, got.gap) && close(after, got.after)) return { before: join(before), after: join(after), gap: join(gap) };
    }
  }
  const join = pair => { const [a, b] = pair.map(n => n % 1 ? String(n) : whole(n)); return a === b ? a : a + ' to ' + b; };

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
  const offered = text => B.usual.filter(r => r.only ? text === STORY : !r.whenNamed || r.words.test(text || ''));
  // The rates for what a headline names, the closest people first: its ages and sex when it gives them, or else the most people
  const DEATH = 'Death from any cause';
  function named(text) {
    const s = text || '', list = offered(s).filter(r => r.only || r.words.test(s)), who = about(s);
    const women = /\b(?:wom[ae]n|girls?|mothers?|moms?|female|pregnan\w+)\b/i.test(s), men = /\b(?:m[ae]n|boys?|fathers?|dads?|male)\b/i.test(s);
    const fits = r => {
      const [a, b] = r.ages, sex = /\b(?:women|girls)\b/.test(r.group) ? 'w' : /\b(?:men|boys)\b/.test(r.group) ? 'm' : '';
      return (r.only ? 100 : 0) + (r.kind === DEATH ? 50 : 0) + (r.id === 'clot-older-pill-now' ? 20 : 0) + (women !== men && sex ? sex === (women ? 'w' : 'm') ? 3 : -10 : 0) +
        (who ? 5 * overlap(r.ages, who[0]) : 0) + (who ? 0 : (b - a) / 120);
    };
    return list.map((r, i) => [fits(r), i, r]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(x => x[2]);
  }
  // How much of the counted ages the headline is about, 0 to 1
  const overlap = ([a, b], [c, d]) => Math.max(0, Math.min(b, d) - Math.max(a, c)) / (b - a);
  // One clear match can be answered at once. A rate for only ten years of life can't stand for everyone.
  const clear = (rate, text) => { const who = about(text); return !!rate.only || (who ? overlap(rate.ages, who[0]) >= .6 : rate.ages[1] - rate.ages[0] >= 30); };

  // Who was counted, as ages, and who the headline is about. A usual rate for everyone can be far off for one age group.
  const AGES = [[/\bmiddle[- ]aged?\b|\bmidlife\b/i, [45, 64], 'middle-aged people'], [/\byoung(?:er)? (?:adults?|people|men|women)\b|\bcollege students?\b/i, [18, 39], 'young adults'], [/\b(?:teen\w*|adolescen\w+|high school\w*|youth)\b/i, [13, 19], 'teenagers'], [/\b(?:babies|baby|infants?|newborns?|toddlers?)\b/i, [0, 2], 'babies'],
    [/\b(?:child(?:ren)?|kids?)\b/i, [3, 12], 'children'], [/\b(?:seniors|elderly|older (?:adults?|people|men|women))\b/i, [65, 120], 'older adults']];
  function about(text) {
    const s = text || '', over = /\b(?:over|aged?|older than|above) (?:the age of )?(\d\d)\b(?! ?(?:%|percent|to\b|years of follow|weeks|days|months))(?: (?:and|or) (?:older|over|up))?/i.exec(s), run = /\b(?:aged?|ages) (\d\d?) ?(?:to|-|\u2013|and) ?(\d\d?)\b/i.exec(s), decade = /\bin their (\d)0s\b/i.exec(s);
    if (run && +run[1] < +run[2]) return [[+run[1], +run[2]], 'people ' + run[1] + ' to ' + run[2]];
    if (decade) return [[decade[1] * 10, decade[1] * 10 + 9], 'people in their ' + decade[1] + '0s'];
    if (over && over[1] >= 40 && over[1] < 100) return [[+over[1], 120], 'people ' + over[1] + ' and older'];
    const hit = AGES.find(a => a[0].test(s));
    return hit ? [hit[1], hit[2]] : null;
  }
  function otherAge(rate, text) {
    const who = about(text);
    if (!who || rate.only) return '';
    if (rate.young && who[0][0] < 40) return rate.young;
    return overlap(rate.ages, who[0]) >= .6 ? '' : 'The headline is about ' + who[1] + ', and this rate is for ' + rate.group + (rate.ages[0] === 0 && rate.ages[1] === 120 ? ' of all ages' : '') + '. Theirs could be very different.';
  }

  const time = rate => /pregnancy/.test(rate.over) ? '' : ', in ' + rate.over;

  // For a pharmacist, with the numbers in it
  function question(rate, got, headline) {
    const s = String(headline || '').trim().replace(/[.\s]+$/, '');
    const now = shown(got);
    return said(s) + 'The usual rate I found for ' + rate.illness + ' is ' + now.before + ' in every ' + whole(got.per) + ' ' + rate.group + time(rate).replace(',', '') +
      ', so that would be ' + now.after + '. What is the risk for someone like me? If it\u2019s about a medicine I take, what happens if I stop?';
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
      otherAge(rate, s),
      rate.kind === DEATH && /\b(?:patients?|survivors?|diagnosed|(?:people|adults|those|women|men) (?:with|who have|living with))\b/i.test(s) && 'The headline is about people who are already ill. Their risk of dying is higher than this rate.',
      rate.kind !== DEATH && /\b(?:deaths?|deadly|dies?|dying|died|fatal|mortality|kills?)\b/i.test(s) && 'The headline is about deaths. This rate counts people who get it, not people who die.',
      !trial && 'The headline doesn\u2019t say it was a randomized trial, so this may be a link, not a cause.',
      !odds && rate.count[1] / rate.per >= .1 && 'If the study measured odds, the real difference is smaller.'
    ].filter(Boolean).join(' ');
  }
  // How much of the city that is. A tenth of a person can't be a window, so it says so.
  function windows(gap) {
    const [a, b] = gap;
    if (Math.abs(a - b) < 1e-9 && a >= 3) return 'That\u2019s about ' + whole(a) + ' of the city\u2019s 10,000 windows.';
    return b < 1 ? 'In this city of 10,000 that\u2019s less than one window.' : Math.floor(a + 1e-9) === Math.ceil(b - 1e-9) ? 'That\u2019s ' + whole(a) + ' of the city\u2019s 10,000 windows.'
      : 'That\u2019s ' + whole(Math.floor(a + 1e-9)) + (Math.ceil(b - 1e-9) - Math.floor(a + 1e-9) === 1 ? ' or ' : ' to ') + whole(Math.ceil(b - 1e-9)) + ' of the city\u2019s 10,000 windows.';
  }
  const api = B.usually = { work: usually, named, offered, question, plainly, cautions, windows, span, shown, about, otherAge, clear, STORY };
  if (typeof document === 'undefined') return;

  /* ---------- the step on the page ---------- */
  const $ = id => document.getElementById(id), text = (id, s) => { $(id).textContent = s; };
  const DARK = { still: 0, changed: 0, maybe: 0, kind: 'neutral' };
  let now = null, near = [], card = null;
  api.card = () => card; // for the picture, in card.js

  // now = { change, direction, text, back, ask, people }. ask is missing when there are no group sizes.
  api.open = given => {
    now = given;
    const close = named(now.text), top = close[0], chips = list => list.map(([label, go]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => go(b));
      return b;
    });
    const one = r => [r.name, b => pick(r, b)], people = r => [r.group[0].toUpperCase() + r.group.slice(1), b => pick(r, b)];
    // Several rates for one illness share a button, which then asks whose
    const group = kind => show(rates.filter(r => r.kind === kind).map(people), kind + '. Pick the people closest to the headline\u2019s.', true, true);
    const rates = offered(now.text), seen = new Set(), all = [];
    for (const r of close.concat(rates.filter(r => r.teen), rates)) {
      const key = r.kind || r.id;
      if (seen.has(key)) continue;
      seen.add(key);
      all.push(r.kind && rates.filter(q => q.kind === r.kind).length > 1 ? [r.kind, () => group(r.kind)] : one(r));
    }
    function show(list, say, few, pressed) {
      $('usual-list').replaceChildren(...chips(list));
      near = few ? [...$('usual-list').children] : [];
      text('usual-say', say);
      $('usual-other').hidden = !few; $('usual-out').hidden = true; $('usual-say').hidden = false;
      if (pressed) $('usual-list').firstChild.focus({ preventScroll: true });
    }
    const mine = ['Mine isn\u2019t listed', without], change = now.change + '% ' + now.direction + (/odds/.test(now.direction) ? '' : ' risk');
    show(close.length ? all.slice(0, 1).concat([mine], all.slice(1)) : [mine].concat(all), 'See what ' + change + ' would mean at the usual rate. Pick what the headline is about.');
    text('usual-title', now.change ? 'How common is it normally?' : 'Ask for the missing number');
    
    for (const el of $('usual-out').parentNode.querySelectorAll('.own-row [data-works]')) el.hidden = true;
    $('usual-ask').hidden = !now.ask;
    now.people(DARK);
    if (!now.change) { without(null); return; }
    if (!top || now.fresh) return;
    // A headline that names its illness gets its answer at once. Other rates for the same illness stay beside it.
    const same = top.only || !top.kind ? [top] : close.filter(r => r.kind === top.kind);
    show(same.map(same.length > 1 ? people : one), (top.kind || top.name) + '. How common it is depends on who you count, so pick the people closest to the headline\u2019s.', true);
    if (clear(top, now.text)) pick(top, near[0]);
  };
  function only(button) {
    for (const b of $('usual-list').children) { b.setAttribute('aria-pressed', b === button); b.hidden = b !== button && !near.includes(button); }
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
  const by = got => got.higher && now.change === '100' ? 'the risk doubled' : got.higher && now.change === '200' ? 'the risk tripled' : now.change + '% ' + (got.higher ? 'more' : 'less');
  function pick(rate, button) {
    only(button);
    const got = usually(rate, now.change, now.direction), bad = !!got.problem;
    for (const el of $('usual-out').parentNode.querySelectorAll('[data-works]')) el.hidden = bad;
    $('usual-not').hidden = !bad;
    if (bad) {
      text('usual-not', got.problem === 'change' ? 'Baseline can\u2019t work with that percentage. Check it in the headline.' :
        got.problem === 'already-common' ? /pregnancy/.test(rate.over) ? 'About ' + span(rate.count.map(n => n / rate.per * 100)) + ' in every 100 pregnancies already end this way. Raising a rate this common could overstate it, so ask for the study\u2019s own two numbers. ' + rate.serious : 'About ' + span(rate.count.map(n => n / rate.per * 100)) + ' in every 100 ' + rate.group + ' have this in ' + rate.over.replace(/^(1|one|a) year$/, 'any one year') + ', and that counts the people the headline is warning about. Raising a rate this common could overstate it, so ask for the study\u2019s own two numbers. ' + rate.serious : 'At this rate the headline would mean more people than there are, so the study\u2019s rate must be lower.');
      for (const el of $('usual-out').parentNode.querySelectorAll('[data-always]')) el.hidden = false; // the question still helps
      text('usual-question', plainly(now.text));
      now.people(DARK);
      return;
    }
    const say = shown(got);
    text('usual-n', say.gap); text('usual-more', got.higher ? 'more' : 'fewer');
    $('usual-ends').style.setProperty('--n', say.gap.length + 4);
    text('usual-unit', 'in every ' + whole(got.per) + ' ' + rate.group + time(rate) + '.');
    text('usual-if', 'If ' + (rate.only ? 'women on older pills had this rate' : 'the study\u2019s people had the usual rate'));
    const care = cautions(rate, now.text, now.trial, /odds/.test(now.direction));
    text('usual-care', care); $('usual-care').hidden = !care;
    text('usual-before', say.before); text('usual-after', say.after);
    text('usual-with', 'with ' + by(got));
    text('usual-city', windows(got.city.gap));
    text('usual-who', rate.who);
    text('usual-serious', rate.serious); $('usual-serious').hidden = !rate.serious;
    text('usual-source', rate.source);
    $('usual-source').href = rate.url;
    text('usual-question', question(rate, got, now.text));
    card = { number: say.gap + (got.higher ? ' more' : ' fewer'), unit: 'in every ' + whole(got.per) + ' ' + rate.group + time(rate) + '.', pair: say.before + ' usually, ' + say.after + ' with ' + by(got) + '.',
      small: 'This uses the usual rate, not the study\u2019s own. ' + (care ? care + ' ' : '') + 'Source: ' + rate.source + '. About groups, not about you.' };
    const [low, high] = got.city.gap, one = high - low < 1e-9 && low >= 3, sure = one ? Math.round(low) : Math.floor(low + 1e-9), top = one ? sure : Math.ceil(high - 1e-9), even = got.higher ? got.city.before[0] : got.city.before[0] - low;
    Object.assign(card, { still: Math.round(even), changed: top, higher: got.higher });
    now.people({ still: Math.round(even), changed: sure, maybe: top - sure, kind: got.higher ? 'harmed' : 'neutral' }, got.higher);
  }
  $('usual-other').addEventListener('click', () => api.open(Object.assign({}, now, { fresh: true })));
  $('usual-back').addEventListener('click', () => now.back());
  $('usual-ask').addEventListener('click', () => now.ask());
})(typeof window !== 'undefined' ? window : globalThis);
