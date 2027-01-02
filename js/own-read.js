/*
 * "Try your own headline", without the page: what the boxes mean, what stops them,
 * and what each step hands to the city. The maths is in count.js, recover.js and odds.js.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {}, W = B.words;

  // One plain number, such as "1,000", "0.5" or "7%". Anything else is NaN.
  function plain(s) {
    const found = /^\s*(\d{1,3}(?: \d{3})+|\d[\d,]*(?:\.\d{1,6})?|\.\d{1,6})\s*(?:%|percent|people|patients|women|men)?\s*$/i.exec(s);
    return found ? Number(found[1].replace(/[, ]/g, '')) : NaN;
  }

  /* ---------- the headline and its boxes ---------- */

  /*
   * One total in a study that isn't a trial: of 472,377 people, 8,685 were vegetarians. With an interval the
   * answer hangs on that, so it's asked. Without one, halves give close to the widest range of any split.
   */
  const uneven = r => r.people != null && !!(r.assumed && r.assumed.groups) && !B.isTrial(r.text || '') && !r.said && !!carried(r);
  // A study that watched what people already do, by its own words, so no one could have been put in a group by chance
  const WATCHED = /\b(?:link(?:s|ed)?|tie[sd]|associat(?:ed|ion)|observational|cohort|surveys?|followed|registry|biobank|eaters|drinkers|smokers|vapers|owls|who (?:eat|ate|drink|drank|smoked?|vaped?|slee?pt?|walk(?:ed)?|skip(?:ped)?|have|had))\b/i;
  const couldBeTrial = r => !WATCHED.test(r.text || '');
  // r.said: the visitor says it was a randomized trial. Those nearly always aim for equal groups, so the total is split in half.

  const halved = (r, nt, nc) => r.people != null && !!(r.assumed && r.assumed.groups) && nc + nt === r.people && Math.abs(nc - nt) <= 1;
  /*
   * "Cancer survival rates up 20% in study of 30,000 patients": a rate that moved by itself, with nothing
   * named that moved it and no second group, is a change over time.
   */
  const MOVED = /\b(?:rates?|cases|prevalence|use|numbers?|diagnoses|admissions)\s+(?:(?:is|are|have|has|had)\s+)?(?:up|down|rose|risen|rises?|climb(?:s|ed)?|jump(?:s|ed)?|f[ae]ll(?:s|en)?|drop(?:s|ped)?|declin(?:es?|ed)|soar(?:s|ed)?|surg(?:es?|ed)|gr[eo]wn?|increased|decreased)\s+(?:by\s+)?(?:about |nearly |around |almost )?\d/i;
  // "Depression rose 25% in a study of 10,000 teens": the illness itself moved, in people in general
  const NAMED_ILL = /\b(?:syphilis|chlamydia|gonorrh?ea|measles|mumps|whooping cough|tuberculosis|hiv|rsv|norovirus|salmonella|lyme(?: disease)?|polio|hepatitis(?: [a-e])?|shingles|malaria|autism|myopia|gout)$/i;
  const ALONE = /^\W*(?:(?:new |large |big )*(?:study|survey|report|review|analysis|data)(?: (?:finds|shows|says))?:?\s+)?((?:[a-z\d'\u2019-]+\s+){0,3}?[a-z'\u2019-]+)(?:\s+(?:in|among)\s+(?:[a-z-]+\s+){0,2}(?:people|adults|women|men|teens|teenagers|children|kids|girls|boys|students|seniors|americans|babies))?\s+(?:(?:is|are|has|have)\s+)?(?:up|down|rose|risen|rises?|climb(?:s|ed)?|jump(?:s|ed)?|f[ae]ll(?:s|en)?|drop(?:s|ped)?|declin(?:es?|ed)|soar(?:s|ed)?|surg(?:es?|ed)|gr[eo]wn?|increased|decreased)\s+(?:by\s+)?(?:about |nearly |around |almost )?\d/i;
  const ANYONE = '(?:(?:a|an|the|this|new|large|big|us|u\\.s\\.|american|british|high school|college|young|younger|older|middle-aged|teenage)\\s+)*(?:study|survey|review|analysis|report|poll|\\d[\\d,]*|people|adults|women|men|teens|teenagers|adolescents|children|kids|girls|boys|students|youth|seniors|americans|babies|infants)\\b';
  const SOME = new RegExp('\\b(?:in|among|for)\\s+(?!' + ANYONE + ')', 'i');
  // "In Gen Z", "in Texas": a name for everyone of an age or in a place, when the headline doesn't capitalize every word
  const placed = s => {
    const few = /\s(?!(?:in|of|the|to|and|an?|for|with|by|on|at|from|or|among|after|than)\b)[a-z]+/.test(s);
    return s.replace(/\b(in|among) (?:gen(?:eration)? (?:z|x|alpha)|millennials|boomers)\b/gi, '').replace(few ? /\bin (?:the )?[A-Z][\w.]*(?: [A-Z]\w*)?/g : /$^/, '');
  };
  function byItself(text) {
    const m = ALONE.exec(text), what = m && m[1];
    return !!m && (BAD.test(what) || NAMED_ILL.test(what) || COUNTED.test(what) || /\b(?:vaping|smoking|drinking)$/i.test(what)) && !/\b(?:risks?|odds|dangers?|chances?|likelihood|of|by|for|from|in|and|or)\b/i.test(what) && !SOME.test(placed(text)) &&
      !/\b(?:who|whose|thanks|due|because|during|amid|near|without|if|when|where|from|given|by (?!\w*\s?\d))\b|\bdrugs?\b|\bpills?\b|\bvaccin/i.test(text);
  }
  const passing = r => lapse(r) || overTime(r);
  const overTime = r => (MOVED.test(r.text || '') && !SOME.test(placed(r.text)) || byItself(r.text || '')) && !B.isTrial(r.text) && !carried(r) && !/\b(?:with|on|after|taking|using|than|compared|vs|versus|linked|tied)\b|\b(?:drinkers|eaters|smokers|vapers|users|vegetarians)\b/i.test(r.text);

  /*
   * "Overdoses in kids up 530% over ten years", "Inhaler use down 35% after city bans cars": cases or a habit
   * went up by themselves over years, or after a new law. "Aspirin cuts deaths 20% over ten years" names what did it.
   */
  const PASSING = /\b(?:over|in) (?:the )?(?:(?:past|last) )?(?:\d+|a|one|two|three|four|five|six|seven|eight|nine|ten|few|several|couple of)? ?(?:years?|decades?|months?)\b|\bsince (?:the )?(?:(?:19|20)\d\d|pandemic|covid|lockdowns?)|\bafter\s+(?:[a-z]+\s+){0,3}?(?:bans?|banned|legali[sz]\w*|laws?|tax(?:es)?|polic(?:y|ies)|lockdowns?|pandemic|(?:19|20)\d\d)\b/i;
  const ROSE = '(?:up|down|rose|risen|rises?|climb(?:s|ed)?|jump(?:s|ed)?|f[ae]ll(?:s|en)?|drop(?:s|ped)?|declin(?:es?|ed)|soar(?:s|ed)?|surg(?:es?|ed)|gr[eo]wn?|increased|decreased|doubled?|tripled?|quadrupled?|halved)';
  const WENT = new RegExp('^([^:,;%]*?)\\s+(?:(?:is|are|has|have)\\s+)?' + ROSE + '\\b', 'i');
  const COUNTED = /\b(?:use|usage|visits?|overdoses?|poisonings?|rates?|admissions|diagnoses|numbers|vaping|smoking|drinking)(?:\s+(?:in|by|among)\s+(?:[a-z]+\s*){1,3})?$/i;
  function lapse(r) {
    const s = r.text || '', m = WENT.exec(s);
    return !!m && r.change != null && PASSING.test(s) && (COUNTED.test(m[1]) || BAD.test(m[1])) && !B.isTrial(s) && !carried(r) &&
      !/\b(?:risks?|odds|chances?|with|on|taking|using|than|compared|linked|tied|thanks)\b|\b(?:drinkers|eaters|smokers|vapers|users|takers|vegetarians)\b/i.test(s);
  }

  // What a headline puts in the boxes
  function fields(reading) {
    const r = reading, equal = r.people != null && r.nc == null && !r.arm && !uneven(r), [nt, nc] = r.sizes || [r.nt, r.nc];
    return {
      change: r.change || '',
      direction: (r.direction || 'lower') + (r.measure === 'odds' ? ' odds' : ''),
      nc: r.arm === 'nc' ? W.whole(r.people) : nc != null ? W.whole(nc) : equal ? W.whole(Math.ceil(r.people / 2)) : '',
      nt: r.arm === 'nt' ? W.whole(r.people) : nt != null ? W.whole(nt) : equal ? W.whole(Math.floor(r.people / 2)) : '',
      trial: B.isTrial(r.text || ''), rough: !!(r.loose || r.adjusted && !carried(r)) // an exact ratio printed with its interval isn't rough
    };
  }

  // "Read as 9% lower risk, 10,063 people treated and 10,064 not, in a randomized trial."
  // Nothing when there's nothing to read, or when the headline is one Baseline turns down.
  const TURNED_DOWN = ['points', 'difference', 'absolute', 'two-changes', 'one-rate', 'animals', 'over-time', 'versus', 'blamed', 'zero', 'real', 'plain-count', 'life-time', 'score', 'no-link', 'one-side', 'not-risk', 'per-step', 'share', 'language', 'rejected', 'vaccine-autism'];
  // These end in a question of their own, so the page shows it and no other
  const ASKED = ['versus', 'blamed', 'zero', 'real', 'points', 'plain-count', 'life-time', 'score', 'no-link', 'one-side', 'language'];
  const asked = r => ASKED.includes(r.problem);
  function how(typed, reading) {
    const { change, nt, nc } = typed;
    if (reading && crisis(reading.text)) return '';
    if (reading && (!nt && !nc && (reading.problem === 'animals' || passing(reading)) || halved(reading, plain(nt), plain(nc)) && overTime(reading))) return '';
    if (!change && (!nt && !nc || reading && TURNED_DOWN.includes(reading.problem))) return '';
    const within = reading && reading.change === change ? reading.within : null, reach = typed.rough || within ? reaches(change, within) : '';
    const best = !!(reading && reading.upTo && reading.change === change);
    const start = change ? 'Read as ' + (best || !reach ? '' : 'about ') + size({ change, direction: typed.direction, upTo: best, good: reading && good(reading.text) }) + reach
      : reading && reading.figures ? 'This gives ' + W.figures(reading.figures) : 'No size for the change yet';
    if (!nt && !nc) return start + (reading && reading.people != null && !reading.arm ? '. It gives ' + W.whole(reading.people) + ' people in all, not the size of each group.' : reading && reading.spare ? '. It gives more than one number of people.' : '. It doesn\u2019t say how many people were in the study.');
    if (!nt || !nc) return start + ', ' + (nt || nc) + ' people in one group. It doesn\u2019t say how many were in the other.';
    if (typed.trial && reading && reading.said && halved(reading, plain(nt), plain(nc))) return start + '. It gives ' + W.whole(reading.people) + ' people in all. You said it was a randomized trial, so this assumes two equal groups.';
    if (typed.trial) return start + ', ' + nt + ' people treated and ' + nc + ' not, in a randomized trial.';
    if (reading && halved(reading, plain(nt), plain(nc))) return start + '. It gives ' + W.whole(reading.people) + ' people in all, so this assumes two equal groups. It doesn\u2019t say it was a randomized trial.';
    return start + (nt === nc ? ', in two groups of ' + nt : ', in groups of ' + nt + ' and ' + nc) + ' people. It doesn\u2019t say it was a randomized trial.';
  }

  // "up to 71% lower risk". From ten times up, a percentage is hard to picture: "840 times the risk", not "83900% higher"
  const MANY_TIMES = 900;
  function size(f) {
    const odds = /odds/.test(f.direction), n = plain(f.change), what = f.good ? ' chance' : ' risk', lead = f.upTo ? 'up to ' : '';
    if (/higher/.test(f.direction) && n >= MANY_TIMES) return lead + W.whole(Math.round(n / 10) / 10 + 1) + ' times the' + (odds ? ' odds' : what);
    return lead + f.change + '% ' + f.direction + (odds ? '' : what);
  }

  // "Halves" isn't exactly 50%, so say what counts
  function reaches(change, within) {
    const n = plain(change), c = n > 0 && B.makeClaim({ change: String(n), direction: 'lower', nc: 100, nt: 100, loose: true, within });
    const many = n >= MANY_TIMES && within, ends = c && [Math.max(0, c.lo), c.hi].map(v => v / c.scale * 100);
    return !c ? '' : ', so ' + ends.map(v => +(many ? v / 100 + 1 : v).toFixed(2)).join(' to ') + (many ? ' times fits' : '% fits');
  }

  /*
   * What happened to people, such as "died", when a headline makes that plain: one outcome, and it's
   * what the risk or the verb is about. "Stroke patients" and "diabetes drug" say who or what it was
   * tested on, so they don't count. Anything less clear is null, and the page says "had the outcome".
   */
  const OUTCOMES = [
    [/(?:early|premature) deaths?/, () => 'died early'],
    [/(?:(?:breast|lung|bowel|colon|colorectal|prostate|skin|ovarian|cervical|liver|bladder|kidney) )?(?:cancer )?recurrences?/, () => 'had a recurrence'],
    [/relapses?/, () => 'had a relapse'],
    [/heart failure hospitali[sz]ations?|hospitali[sz]ations? for heart failure/, () => 'were admitted to the hospital for heart failure'],
    [/covid(?:-19)? hospitali[sz]ations?|hospitali[sz]ations? (?:for|from|with) covid(?:-19)?/, () => 'were admitted to the hospital with Covid-19'],
    [/(?:major )?(?:adverse )?(?:cardiovascular|cardiac|heart) events?/, () => 'had a major heart or blood vessel problem'],
    [/(?:(?:breast|lung|bowel|colon|colorectal|prostate|skin|ovarian|cervical|liver|stomach|pancreatic) )?cancer deaths?|deaths? from (?:(?:breast|lung|bowel|colon|colorectal|prostate|skin|ovarian|cervical|liver|stomach|pancreatic) )?cancer/, m => 'died of ' + m.replace(/ deaths?$|^deaths? from /, '')],
    [/heart disease deaths?|deaths? from heart disease/, () => 'died of heart disease'],
    [/stroke deaths?|deaths? from strokes?/, () => 'died of a stroke'],
    [/stillbirths?/, () => 'had a stillbirth'],
    [/miscarriages?/, () => 'had a miscarriage'],
    [/(?:preterm|premature) births?/, () => 'had a preterm birth'],
    [/pre-?eclampsia/, () => 'had preeclampsia'],
    [/shingles/, () => 'got shingles'],
    [/measles/, () => 'got measles'],
    [/kidney failure/, () => 'had kidney failure'],
    [/kidney stones?/, () => 'had a kidney stone'],
    [/(?:peanut|nut|egg|milk|food) allerg(?:y|ies)/, m => 'had ' + (/^egg/.test(m) ? 'an ' : 'a ') + m.replace(/ies$/, 'y')],
    [/seizures?/, () => 'had a seizure'],
    [/concussions?/, () => 'had a concussion'],
    [/(?:(?:serious|ear|respiratory|chest|lung|sinus|skin|wound|blood|urinary tract) )?infections?/, m => 'had ' + (/^(?:ear|inf)/.test(m) ? 'an ' : 'a ') + m.replace(/s$/, '')],
    [/alzheimer(?:['\u2019]?s)?(?: disease)?/, () => 'got Alzheimer\u2019s'],
    [/parkinson(?:['\u2019]?s)?(?: disease)?/, () => 'got Parkinson\u2019s'],
    [/anxiety/, () => 'got anxiety'],
    [/falls/, () => 'had a fall'],
    [/deaths?|die|dies|dying|mortality/, () => 'died'],
    [/heart attacks?/, () => 'had a heart attack'],
    [/strokes?/, () => 'had a stroke'],
    [/(?:breast|lung|bowel|colon|colorectal|prostate|skin|ovarian|cervical|liver|stomach|pancreatic|bladder|kidney) cancer/, m => 'got ' + m],
    [/cancers?/, () => 'got cancer'],
    [/dementia/, () => 'got dementia'],
    [/(?:type[- ]2 )?diabetes/, m => 'got ' + m.replace('-', ' ')],
    [/asthma attacks?/, () => 'had an asthma attack'],
    [/asthma/, () => 'got asthma'],
    [/depression/, () => 'got depression'],
    [/malaria/, () => 'got malaria'],
    [/(?:major |serious |internal )?bleeding/, m => 'had ' + m],
    [/emergency (?:room |department )?visits?/, () => 'had an emergency visit'],
    [/hospital admissions?|hospitali[sz]ations?/, () => 'were admitted to the hospital'],
    [/blood clots?/, () => 'had a blood clot'],
    [/(?:the )?flu/, () => 'got the flu'],
    [/colds?/, () => 'got a cold'],
    [/migraines?/, () => 'had a migraine'],
    [/pneumonia/, () => 'got pneumonia'],
    [/covid(?:-19)?/, () => 'got Covid-19'],
    [/(hip |spine |bone )?fractures?/, m => 'had a ' + m.replace(/s$/, '')],
    [/brain tumou?rs?/, () => 'got a brain tumor'],
    [/heart disease/, () => 'got heart disease'],
    [/heart failure/, () => 'got heart failure']
  ];
  const ANY = new RegExp('\\b(?:' + OUTCOMES.map(o => o[0].source).join('|') + ')\\b', 'g');
  const TESTED_ON = /^(?:[- ](?!(?:with|on|by|after|in)\b)\w+)?[- ](?:patients?|survivors?|drugs?|pills?|medicines?|medications?|treatments?|jabs?|vaccines?|shots?|boosters?|screening|tests?|sufferers?|care|program(?:me)?s?|classes|clinics?|nurses?)\b/;
  const ABOUT = /(?:\b(?:risks?|chances?|odds|likelihood|rates?|cases) of(?: an?| having an?| getting| developing)?|\blikely to(?: (?:have|get|develop|suffer)(?: an?)?)?|\b(?:cut|reduc|lower|slash|halv|prevent|rais|increas|doubl|tripl)(?:e|es|s|ed|d|ing)?|\b(?:fewer|more)|\beffective (?:against|at stopping)) $/;
  // After the outcome's name, anything but these could change what it means: "cancer spreading", "depression relapse"
  const ENDS = /^(?:$|[^\w\s-]| [^\w\s]| (?:risks?|rates?|cases|chances?|odds|in|by|among|amongst|for|from|of|due|with|within|after|over|during|when|than|at|per|with (?:the |a |an |this |new |daily )*(?:pills?|drugs?|vaccines?|shots?|jabs?|treatment|therapy|exercise|diet|aspirin|statins?)|vs|versus|compared|on|to|while|but|if|and|or|stud(?:y|ies)|trials?|fall|falls|fell|falling|drop\w*|cut|halved|down|up|rise|rises|rose|rising|early|earlier|sooner|young|prematurely|(?:hits?|strikes?|affects?) \d+|\d)\b)/;
  const THEN = /^ (?:(?:risks?|rates?|cases|chances?|odds)\b|(?:hits?|strikes?|affects?) \d|by \d|fall|fell|drop|down|up \d|rise|rose|\d[\d,]* in \d)/;
  // "In people with diabetes" says who was studied
  const HAD_ALREADY = /\b(?:people|patients|adults|women|men|children|kids|teens|those)\s+(?:with|who (?:have|had))\s+(?:[a-z0-9-]+\s+)?$/;
  // "Risk of heart attack, stroke or death": one count of people who had any of them. "Cuts heart attacks and strokes by 25%" may be
  // two results, unless it prints one interval for both
  function several(s, found, words) {
    if (found.length < 2 || found.length > 3) return null;
    const first = found[0], last = found[found.length - 1], after = s.slice(last.index + last[0].length);
    for (let i = 1; i < found.length; i++) {
      const gap = s.slice(found[i - 1].index + found[i - 1][0].length, found[i].index);
      if (!(i === found.length - 1 ? (ENDS_OF.test(s) ? /^,? (?:and|or) $/ : /^,? or $/) : /^, $/).test(gap)) return null;
    }
    if (!ABOUT.test(s.slice(0, first.index)) || !ENDS.test(after) || !/^ (?:by|\d)|^(?: risks?)? (?:by )?(?:about )?\d/.test(after)) return null;
    const list = found.map(words);
    if (new Set(list).size < list.length) return null;
    return list.length === 2 ? list[0] + ' or ' + (/^had /.test(list[0]) ? list[1].replace(/^had /, '') : list[1]) : list[0] + ', ' + list[1] + ' or ' + list[2];
  }
  function happened(text) {
    const s = B.tidy(text).toLowerCase(), found = [...s.matchAll(ANY)].filter(m => !TESTED_ON.test(s.slice(m.index + m[0].length)) && !(m[0] === 'falls' && !ABOUT.test(s.slice(0, m.index))) && !HAD_ALREADY.test(s.slice(0, m.index)));
    const words = m => { const o = OUTCOMES.find(([p]) => new RegExp('^(?:' + p.source + ')$').test(m[0])); return o[1](m[0]); };
    const listed = several(s, found, words);
    if (listed) return listed;
    if (!found.length || new Set(found.map(words)).size > 1) return null;
    for (const m of found) {
      const before = s.slice(0, m.index), after = s.slice(m.index + m[0].length);
      if (!ENDS.test(after)) return null;
      if (/^ (?:from|of|due to) (?!any cause)|^ risks?,? (?:and|or) |^ (?:and|or|&) /.test(after)) return null;
      if (ABOUT.test(before) || !before && THEN.test(after)) return words(m);
    }
    return null;
  }
  /*
   * Is the change itself in something good, such as quitting or surviving? "Cancer survivors" and
   * "quitting smoking cuts ..." only say who or what, and a headline about a risk or an illness isn't.
   */
  const GOOD_TOO = /\b(?:stay(?:ed|ing|s)? (?:healthy|sober|well|free)|(?:stop|give|gave)(?:ped|ping|ing|s)? (?:up )?smoking|liv(?:e|es|ed|ing) longer)\b/i;
  const WHO_DID = /\b(?:survivors?|first responders?|who (?:have |had |has )?(?:quit|recovered|survived|responded)|(?:after|since|from|by) (?:quitting|recovering|surviving|recovery)|success\w*)\b|^\W*(?:quitting|stopping|giving up|surviving|recovering)\b/gi;
  function good(text) {
    const s = B.tidy(String(text || '')).replace(WHO_DID, ' ');
    return (B.isGood(s) || GOOD_TOO.test(s)) && !/\brisks?\b/i.test(s) && !happened(text);
  }
  // More of something is harm only when it's plain that something bad happened: a risk, an illness, a side effect
  const BAD = /\b(?:risks?|odds|dangers?|harm\w*|injur\w*|side effects?|adverse|headaches?|nausea|rash\w*|bleed\w*|faint\w*|vomit\w*|dizz\w*|seizures?|ill|illness\w*|sick\w*|disease|disorders?|symptoms?|infections?|complications?|problems?|events?|attacks?|failure|injury|overdoses?|suicid\w*|hospital\w*|falls?|fractures?|tumou?rs?|cancers?|strokes?|deaths?|die[sd]?|dying|obes\w*|addict\w*|allerg\w*|pain|worse|suffer\w*|cases|dementia|diabetes|depress\w*|anxi\w*|asthma|autis\w*|adhd|clots?|miscarriages?|stillbirths?|preterm|defects?|flu|covid\S*|colds?|insomnia|blind\w*|deaf\w*|crash\w*|accidents?)\b/i;
  const LIKELY_TO = /\blikely to (?!(?:exercise|walk|run|sleep|stay|keep|stick|follow|finish|graduate|eat|live|pass|read|return|work|vote|take|get (?:better|well|vaccinated|screened|tested|a job)|be (?:active|healthy|happy|alive|employed)|have (?:a job|healthy))\b)/i;
  // "Likely to respond", and the illness people already had ("teens with depression", "asthma drug"), don't make more of something bad
  const GOOD_TO = /\b(?:likely|chances?) (?:to|of) (?:help|work|respond|benefit|improve|recover|heal|quit|survive|feel better|get better|lose weight)\w*\b/i;
  const HAD_IT = new RegExp('\\b(?:' + B.PEOPLE + '|those)\\s+with\\s+(?:[a-z0-9-]+\\s+){0,2}?' + BAD.source, 'gi');
  const FOR_IT = new RegExp(BAD.source + '\\s+(?:drugs?|pills?|medicines?|medications?|treatments?|therapy|shots?|jabs?|vaccines?|sprays?|creams?|patients?)\\b', 'gi');
  const welcome = text => { const s = text.replace(HAD_IT, ' ').replace(FOR_IT, ' '); return GOOD_TO.test(s) || !BAD.test(s) && !LIKELY_TO.test(s); };
  // With two percentages, only the words that go with the one picked
  function about(reading, picked) {
    const fits = (reading.figures || []).filter(f => f.change === picked.change && f.direction === picked.direction.split(' ')[0]);
    const f = fits.includes(reading.picked) ? reading.picked : fits.length === 1 && fits[0]; // "strokes by 30% and dementia by 30%": the one whose button was pressed
    return f ? f.about : reading.text || '';
  }
  // "47% lower, early death"
  function label(f) {
    const s = B.tidy(f.about).toLowerCase(), kind = /\b(?:all|heart|cancer|cardiovascular|infant|covid) deaths?\b/.exec(s); // not all deaths are the same
    if (kind) return f.change + '% ' + f.direction + ', ' + kind[0];
    const found = [...new Set([...s.matchAll(ANY)].filter(m => !TESTED_ON.test(s.slice(m.index + m[0].length))).map(m => m[0]))];
    const group = (/\d\s?(?:%|per\s?cent)( (?:in|for|among) [a-z0-9 -]+)$/.exec(s) || ['', ''])[1];
    return (f.times || f.change + '% ' + f.direction) + (found.length === 1 ? ', ' + found[0] + group : group && ',' + group);
  }
  // The same for an outcome given as a name, such as "Breast cancer"
  function happenedTo(name) {
    const s = String(name || '').trim().toLowerCase().replace(/^(?:death from any cause|all-cause (?:mortality|death)|any death)$/, 'death');
    const o = OUTCOMES.find(([p]) => new RegExp('^(?:' + p.source + ')$').test(s));
    return o ? o[1](s) : null;
  }

  const STUDY = /9\d(?:\.\d+)?\s?(?:%|per\s?cent)\s*(?:CI\b|confidence|credible)/i;
  const isStudy = text => STUDY.test(text) || text.length > 600;

  /*
   * A reporter's sentence can carry one result with its 95% interval: "lowered visits by 32% (risk
   * ratio 0.68, 95% CI 0.52 to 0.89)". That's still a headline. Returns the interval as printed, or ''
   * for anything with a second result, another kind of interval, or numbers that don't belong together.
   */
  const ANY_CI = /\b\d\d(?:\.\d+)?\s?(?:%|per\s?cent)\s*(?:CI\b|C\.I\.|confidence|credible)/gi;
  const RATIO = /\b(?:relative risk|(?:risk|rate|hazards?|odds) ratio|a?[RHO]R)\b[^\d.;]{0,24}\d*\.\d+/gi;
  const ENDS_OF = /\b95\s?(?:%|per\s?cent)\s*(?:CI\b|C\.I\.|confidence intervals?|credible intervals?)[^\d.;]{0,12}(\d*\.?\d+\s?%?)\s*(?:to|-|,|and)\s*(\d*\.?\d+\s?%?)(?![\d.]*\d)/i;
  function carried(reading) {
    const one = printed(reading), k = one && one.k;
    return k && k.ratio >= k.low && k.ratio <= k.high ? one.text : '';
  }
  // The one interval a headline prints, whether or not its percentage sits inside
  // "Odds ratio 0.99 (0.89 to 1.10)" doesn't say it's a 95% interval, so it's used only to say there's no clear difference
  const NO_LABEL = /\b(?:relative risk|(?:risk|rate|hazards?|odds) ratio|a?[RHO]R)\b[^\d.;]{0,24}\d*\.\d+\s*[,;]?\s*[(\[]\s*(\d*\.\d+)\s*(?:to|-|\u2013|,)\s*(\d*\.\d+)\s*[)\]]/i;
  function printed(reading) {
    const s = reading.text || '', bare = !ENDS_OF.test(s) && NO_LABEL.exec(s), m = bare || ENDS_OF.exec(s), ratios = s.match(RATIO) || [];
    if (bare && !(bare[1] < 1 && bare[2] > 1)) return null;
    if (!m || s.length > 400 || (s.match(ANY_CI) || []).length !== (bare ? 0 : 1) || ratios.length > 1 || !reading.change) return null;
    // The sentence without them has to say the same thing
    const rest = B.parse(s.replace(m[0], ' ').replace(RATIO, ' '));
    if (rest.figures || rest.problem === 'two-figures' || rest.change && ratios.length && Math.abs(rest.change - reading.change) > (rest.loose ? 5 : 1)) return null;
    const sign = reading.direction === 'higher' ? 1 : -1, k = B.readInterval(m[1] + ' to ' + m[2], { sign, change: Number(reading.change), direction: reading.direction });
    return k && k.low < k.high ? { k, text: m[1].trim() + ' to ' + m[2].trim() } : null;
  }
  /*
   * Suicide and self-harm never get a number, whatever else the headline gives. The page goes straight to
   * the step that says who to call.
   */
  const MYSELF = '(?:him|her|them|my|your|our|one)sel(?:f|ves)', WENT_UP = '(?:rises?|rose|risen|rising|jump(?:s|ed)?|climb(?:s|ed)?|soar(?:s|ed)?|surg(?:es?|ed)|spik(?:es?|ed)|grow(?:s|n)?|grew|doubl(?:es?|ed)|tripl(?:es?|ed)|(?:up|down|falls?|fell|drop(?:s|ped)?|increase[sd]?|decrease[sd]?)\\s+(?:by\\s+)?(?:about |nearly |almost )?\\d+(?:\\.\\d+)?\\s?(?:%|per\\s?cent))';
  const CRISIS = [
    /\bsad(?:ness)? (?:or|and) hopeless|\b(?:para)?suicid|\bunaliv|\bself[- ]?(?:harm|injur|inflict|mutilat|poison|cutting)/i,
    new RegExp('\\b(?:hurt|harm|injur|cut|kill|hang|poison|starv|burn)[a-z]*\\s+' + MYSELF + '\\b', 'i'),
    /\b(?:took|take[sn]?|taking|end(?:s|ed|ing)?)\s+(?:(?:his|her|their|my|your|our)\s+(?:own\s+)?|own\s+)(?:life|lives)\b/i,
    /\b(?:want|wish|hop)(?:s|es|ed|ing)?\s+(?:to\s+(?:die|be dead)|(?:they|she|he|i) (?:was|were) dead)\b|\b(?:thoughts? (?:of|about)|think(?:s|ing)? (?:of|about)|thought about)\s+(?:dying|death|ending)\b|(?:\bnot|n['\u2019]t)\s+want(?:ing)?\s+to\s+(?:live|be alive)\b|\bbetter off dead\b|\blife (?:is|was)(?: not|n['\u2019]t) worth\b|\bnot worth living\b|\bby (?:(?:his|her|their) )?own hands?\b/i,
    /\b(?:intentional|deliberate|purposeful)(?:ly)?\s+(?:[a-z-]+\s+){0,2}?(?:overdos|poison|injur|harm|hurt)|\b(?:overdos|poison|injur|hurt|harm)[a-z]*\s+(?:[a-z]+\s+){0,2}?(?:on purpose|deliberately|intentionally)\b/i,
    // "Cutting among teens", "Teen cutting jumped 30%", but not "cutting salt" or "cutting falls in older adults"
    new RegExp('(?:^|[:;.]|\\b(?:teens?|teenage|youth|adolescents?|girls?|boys?|students?|kids?)[\'\\u2019]?s?)\\s*cutting\\s+(?:(?:rates?\\s+)?(?:among\\b|' + WENT_UP + '(?![a-z]))|behaviou?rs?\\b|in\\s+(?:teens|teenagers|girls|boys|kids|students)\\b|(?:is|was|has|have)\\b)', 'i'),
    /\bwho\s+cut\s+(?:are|were|have|had|face|often|also)\b|\b(?:teens?|teenagers?|youths?|adolescents?|girls?|boys?|students?|kids?|children|women|men|people)\b.*\blikely to cut(?=\s*(?:$|[,.;:(]))/i
  ];
  const crisis = text => { const s = B.tidy(String(text || '')); return CRISIS.some(p => p.test(s)); };
  const NO_NUMBER = ['points', 'difference', 'absolute', 'two-changes', 'versus', 'blamed', 'plain-count'], CHANGE = ['change', 'direction'];

  /*
   * Returns { problem, words, box, opens } or { claim, names, kind, text, adjusted }.
   *   box    the field to fix, when there is one
   *   opens  the fields to show, and no others
   *   kind   'helped' or 'harmed' for a randomized trial, 'neutral' for anything else
   */
  function check(reading, typed) {
    const r = reading, story = r.text || '';
    if (crisis(story)) return { problem: 'crisis', words: W.problems.crisis };
    if (B.counts && B.counts.read(story)) return { problem: 'both', words: 'This headline already gives both numbers.' };
    const one = printed(r), ratio = one && one.k.ratio, slack = r.loose ? 0.05 : 0.005;
    if (one && !r.problem && (ratio < one.k.low - slack || ratio > one.k.high + slack)) {
      return { problem: 'ratio-outside', words: r.change + '% ' + r.direction + ' is a ratio of ' + ratio.toFixed(2) + ', and that can\u2019t sit inside the printed interval, ' + one.text + '. They may belong to different results, or one may be a misprint.' };
    }
    if (isStudy(story) && !carried(r)) {
      return { problem: 'study', words: 'This looks like part of a study, not a headline. Check its printed numbers instead, so nothing gets misread.' };
    }
    const change = plain(typed.change) >= 0 ? typed.change.replace(/[^\d.]/g, '') : '';
    const nc = Math.round(plain(typed.nc)), nt = Math.round(plain(typed.nt)), given = v => v > 0;
    const [direction, odds] = typed.direction.split(' ');
    let problem = r.problem;
    if (change && given(nc) && given(nt) && !NO_NUMBER.includes(r.problem)) {
      problem = Number(change) <= 0 ? 'zero' : Number(change) > 100 && direction === 'lower' ? 'over-100'
        : nc + nt < 4 || nc < 2 || nt < 2 ? 'too-few' : nc + nt > B.MAX_PEOPLE ? 'too-many' : null;
    } else if (typed.change.trim() && !change) {
      return { problem: 'not-a-number', words: W.problems['not-a-number'], box: 'change', opens: CHANGE };
    } else if (change && ['no-people', 'which-sizes', 'two-figures', 'direction', 'level', 'denied', 'real', null].includes(problem)) problem = given(nc) || given(nt) ? 'one-group' : r.spare ? 'which-sizes' : 'no-people';
    else if (!problem) problem = 'no-change';
    const clue = carried(r) && B.readInterval(carried(r), { sign: direction === 'higher' ? 1 : -1, change: Number(change), direction }), level = !!clue && clue.low < 1 && clue.high > 1;
    if (!problem && halved(r, nt, nc) && overTime(r)) problem = 'over-time';
    if (problem === 'no-people' && !given(nc) && !given(nt) && passing(r)) problem = 'over-time';
    if (problem === 'no-people' && level) problem = 'no-difference';
    if (problem === 'no-people' && uneven(r)) problem = 'uneven';
    if (problem === 'no-people' && good(about(r, { change, direction }))) problem = 'good';
    if (problem) {
      const box = ['two-figures', 'direction', 'level', 'denied', 'real'].includes(problem) ? 'change' : ['no-people', 'which-sizes', 'good', 'uneven'].includes(problem) ? 'nt' : problem === 'one-group' ? (given(nt) ? 'nc' : 'nt') : undefined;
      const words = problem === 'one-group' && r.arm && (nt || nc) === r.people ? W.everyone(r.people) : problem === 'direction' && good(story) ? W.problems.direction.replace('the risk', 'this') : W.problem(Object.assign({}, r, { problem }));
      return { problem, words, box, opens: box === 'change' ? CHANGE : box ? ['nt', 'nc'] : [] };
    }

    const claim = B.makeClaim({
      change: change.replace(/^0+(?=\d)/, '').replace(/^\./, '0.'), direction, measure: odds || null, nc, nt,
      loose: typed.rough, within: change === r.change ? r.within : null, significance: level ? 'no' : r.significance
    });
    claim.passAssumed = !!(r.assumed && r.assumed.significance);
    claim.equalAssumed = !uneven(r) && halved(r, nt, nc);
    if (!B.count(claim).total) return { problem: 'no-fit', words: W.problems['no-fit'] };
    const nice = B.isGood(story) || good(story) || direction === 'higher' && welcome(story), names = Object.assign({}, B.groupNames[typed.trial ? 'own' : 'other'], nice ? { neutral: true } : {});
    names.had = happened(about(r, { change, direction })) || names.had;
    return { claim, names, text: story, adjusted: !!r.adjusted, rough: !!typed.rough, kind: !typed.trial || nice ? 'neutral' : direction === 'higher' ? 'harmed' : 'helped' };
  }

  /*
   * A headline that also prints how many people got sick. Nothing says whether that covers only these
   * two groups, so it never sets the answer. It can show that the answer and the headline disagree.
   */
  function eventsNote(reading, read, got) {
    if (!reading.events || !got || !got.parts || got.none) return '';
    const { nc, nt } = read.claim, totals = got.parts.map(p => [p.risk[0] * nc + p.treated[0] * nt, p.risk[1] * nc + p.treated[1] * nt]);
    if (totals.some(([low, high]) => reading.events >= low * 0.97 && reading.events <= high * 1.03)) return '';
    return 'The headline counts ' + W.whole(reading.events) + ' events, but these group sizes and this interval would give about ' + totals.map(t => t.map(v => W.whole(Math.round(v))).join(' to ')).join(' or ') + '. The study may have more than two groups.';
  }
  function eventsMean(reading, read) {
    if (!reading.events || read.claim.measure === 'odds') return '';
    const all = B.count(Object.assign({}, read.claim, { significance: 'any' }), [{ kind: 'total', low: reading.events, high: reading.events }]);
    if (!all.total) return '';
    const list = ends([all.least.helped, all.most.helped]).map(v => few(v));
    return 'The headline also counts ' + W.whole(reading.events) + ' events. If that\u2019s both groups together, it\u2019s about ' + (list[1] && list[1] !== list[0] ? list.join(' to ') : list[0]) + (read.claim.direction === 'higher' ? ' more' : ' fewer') + ' of every 10,000.';
  }

  /*
   * Were the group sizes a guess? Then the page shows them in the boxes and asks, before it answers.
   * One more sign: the narrower an interval, the more people had the outcome. When these groups could
   * only give it if most of them did, the sizes may be something else, such as the number of strokes.
   */
  function unsure(reading, checked) {
    if (reading.unsure) return true;
    const k = carried(reading) && B.readInterval(carried(reading), { sign: checked.claim.sign, change: Number(reading.change), direction: reading.direction });
    if (!k) return false;
    const spread = Math.pow(Math.log(k.high / k.low) / 3.92, 2), { nt, nc } = checked.claim;
    return (1 / (nt * k.ratio) + 1 / nc) / (spread + 1 / nt + 1 / nc) > 0.5;
  }

  /* ---------- the slider ---------- */

  /*
   * One real result for each stop, evenly spaced by how many times bigger the number gets.
   * points is what the sky draws, all is B.count(claim).
   */
  function stops(points, all, n) {
    const { nc, nt } = points, low = Math.log2(all.least.helped), high = Math.log2(all.most.helped), step = (high - low) / (n - 1) || 1;
    const best = new Int32Array(n).fill(-1), off = new Float64Array(n).fill(Infinity);
    for (let i = 0; i < points.n; i++) {
      const at = (points.x[i] - low) / step, k = Math.min(n - 1, Math.max(0, Math.round(at))), d = Math.abs(at - k);
      if (d < off[k]) { off[k] = d; best[k] = i; }
    }
    const list = [];
    for (let k = 0; k < n; k++) {
      const i = best[k], last = list[k - 1];
      const r = k === 0 ? all.least : k === n - 1 ? all.most : i < 0 ? last : { c: points.c[i], t: points.t[i] };
      const helped = B.per10k(r.c, nc, r.t, nt);
      list.push(last && helped < last.helped ? last : { c: r.c, t: r.t, helped });
    }
    return list;
  }

  /* ---------- what the city shows ---------- */

  // One number when both ends round to it. Otherwise never narrower than it was worked out.
  const ends = ([low, high]) => Math.round(low) === Math.round(high) ? [Math.round(low)] : [Math.floor(low + 1e-9), Math.ceil(high - 1e-9)];
  const few = (v, first) => v < 1 ? (first ? 'Under 1' : 'under 1') : W.whole(v);

  // A rough range, widened to round numbers that suit its width: 1,155 to 2,004 is 1,100 to 2,100
  function rough([low, high]) {
    const by = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, high - low))))), a = Math.floor(low / by) * by, b = Math.ceil(high / by) * by;
    return Math.round(low) === Math.round(high) ? W.whole(low) : few(a) + ' to ' + W.whole(b);
  }

  /*
   * The colors: gold is people helped, red is extra harm. A study that only watched people can't say
   * "harmed", so its words stay neutral, but more of something bad still looks like more of something bad.
   * Having autism or ADHD isn't a harm, so more of it is never red.
   */
  const look = read => /\b(?:autis\w+|adhd)\b/i.test(read.text || '') ? 'have' : read.kind === 'neutral' && read.claim.direction === 'higher' && !read.names.neutral ? 'harmed' : read.kind;

  // For one result { c, t }, or for a range { risk, treated, helped }. Out of 10,000 people treated.
  function people(read, r) {
    const { nc, nt, direction } = read.claim, more = direction === 'higher', middle = s => (s[0] + s[1]) / 2;
    const even = more ? (r.risk ? middle(r.risk) : r.c / nc) : (r.treated ? middle(r.treated) : r.t / nt);
    const [low, high] = r.helped && r.helped.length ? r.helped : Array(2).fill(B.per10k(r.c, nc, r.t, nt));
    const [changed, top = changed] = ends([low, high]), maybe = top - changed;
    return { still: Math.max(0, Math.min(Math.round(even * 10000), 10000 - changed - maybe)), changed, maybe, kind: look(read) };
  }

  // Past 1,000 in 10,000 the top of the range can frighten, so say what would have to be true for it
  function topEnd(read, all) {
    if (!(all.most.helped > 1000)) return '';
    const risk = all.most.c / read.claim.nc;
    return 'The top end is arithmetic, not what\u2019s likely. It would mean ' + (risk > 0.95 ? 'nearly everyone' : 'about ' + Math.round(risk * 100) + ' in every 100 people') +
      ' in the comparison group ' + read.names.had + '.';
  }

  /* ---------- the interval ---------- */

  const no = (problem, ask) => ({ problem, words: W.problems[problem], ask: !!ask });
  // The interval stands in for "p is below 0.05", so a result that only just misses that still counts.
  const fitting = (claim, clues) => B.count(Object.assign({}, claim, { significance: 'any' }), clues);

  /*
   * Returns one of
   *   { problem, words, ask }        refused. ask is true when the count would still settle it
   *   { none, parts }                the interval includes no change, so no one is called helped
   *   { k, found, parts, helped, left }
   */
  function interval(text, read) {
    const { claim } = read, k = B.readInterval(text, claim);
    if (!k) return no('not-an-interval');
    const higher = claim.direction === 'higher', spare = k.rough ? 0.05 : 0; // "0.6" could be 0.65
    if (higher ? k.high < 1 : k.low > 1) return { problem: 'other-way', words: W.problems[higher ? 'below-1' : 'above-1'], ask: false };
    if (k.rough && (k.ratio < k.low - spare || k.ratio > k.high + spare)) return no('ratio-outside');
    if (k.rough) return no('too-coarse', true);
    if (B.isPooled(read.text)) return no('pooled');
    if (claim.equalAssumed && !read.names.trial) return no('uneven', true);
    if (read.adjusted) k.adjusted = true;
    return solve(k, read);
  }
  function solve(k, read) {
    const { claim } = read, found = B.workBack(claim, k, { measure: claim.measure === 'odds' ? 'odds' : null, cluster: B.isCluster(read.text), assumed: claim.equalAssumed });
    if (found.problem) return no(found.problem, ['cluster', 'wrong-method'].includes(found.problem));
    if (found.crosses) return { none: true, k, found, parts: found.risks.map(risk => ({ risk })) };
    const left = fitting(claim, [k]), answer = B.answerParts(claim, k, found, left);
    return { k, found, left, parts: answer.parts, helped: answer.helped };
  }

  /*
   * One total, halved because the story didn't say how it was divided. Returns what that assumes, and the
   * lowest and highest answer if either group was twice the other. '' when the sizes weren't a guess.
   */
  function splitEnds(read, text) {
    const { claim } = read, all = claim.nc + claim.nt;
    if (!claim.equalAssumed) return null;
    const got = [1, 2].map(n => Math.round(all * n / 3)).map(nc => interval(text, Object.assign({}, read, { claim: Object.assign({}, claim, { nc, nt: all - nc }) })));
    if (got.some(g => g.problem || g.none)) return [];
    return ends([Math.min(...got.map(g => g.helped[0])), Math.max(...got.map(g => g.helped[1]))]).map(v => few(v));
  }
  function split(read, text) {
    const list = splitEnds(read, text);
    return list ? 'This assumes two equal groups. ' + (list.length ? 'If one group was twice the other, it could be ' + list.join(' to ') + '.' : 'If they weren\u2019t equal, the answer could be different.') : '';
  }

  // The range leaves out results that could be chance. Says so, and where it would start without that
  function luck(read, all) {
    const c = read.claim, start = 'This counts only results that pass the usual test for chance';
    if (c.significance !== 'yes') return '';
    if (!c.passAssumed) return start + ', as the headline says it did.';
    const any = B.count(Object.assign({}, c, { significance: 'any' })), low = v => few(ends([v, v])[0] && v);
    return start + '.' + (any.total && low(any.least.helped) !== low(all.least.helped) ? ' If this one didn\u2019t, it could be as low as ' + few(any.least.helped < 1 ? any.least.helped : Math.round(any.least.helped)) + '.' : '');
  }

  /*
   * Every result in a pasted text that prints its ratio and 95% interval, for the boxes on check.html:
   * [{ ratio, low, high }], as printed. A percentage gives the ratio when no ratio is printed.
   */
  function printedRows(text) {
    const s = String(text || ''), out = [];
    let from = 0;
    for (const m of s.matchAll(new RegExp(ENDS_OF.source.replace('(?:to|-|,|and)', '(?:to|-|\u2013|,|and)'), 'gi'))) {
      const before = s.slice(from, m.index), ratios = [...before.matchAll(RATIO)], low = m[1].trim(), high = m[2].trim();
      from = m.index + m[0].length;
      if (/%/.test(low + high)) continue;
      const r = !ratios.length && B.parse(before.replace(/[(,;\s]+$/, ''));
      const ratio = ratios.length ? /\d*\.\d+$/.exec(ratios.pop()[0])[0] : r.change ? String(+(1 + (r.direction === 'higher' ? 1 : -1) * r.change / 100).toFixed(4)) : '';
      if (ratio) out.push({ ratio, low, high });
    }
    return out;
  }

  // The text cut at every number, [{ text, number }], so each one can be a button on check.html
  function cut(text) {
    const out = [];
    let from = 0;
    for (const m of text.matchAll(/\d+(?:[,\u202f\u00a0]\d{3})+(?:\.\d+)?|\d+(?:[.\u00b7]\d+)?|[.\u00b7]\d+/g)) {
      if (m.index > from) out.push({ text: text.slice(from, m.index) });
      out.push({ text: m[0], number: true });
      from = m.index + m[0].length;
    }
    if (from < text.length) out.push({ text: text.slice(from) });
    return out;
  }

  // What to doubt, in the order a careful reader would ask
  // said is true when the sentence beside it already gives the chance range
  function doubts(read, got, said) {
    const why = got.found.reasons.length || got.left.total ? got.found.reasons : ['no-pair'];
    return [said ? '' : chance(read, got), !why.includes('adjusted') ? 'If the study adjusted its ' + read.claim.change + '%, its plain counts can give a different number.' : '', read.rough ? 'The range is wider because the headline\u2019s figure is treated as rough.' : '', why.length ? W.lessCertain(why) : '', why.includes('no-pair') ? W.say.noPair : '', read.names.trial ? '' : W.say.notTrial].filter(Boolean).join(' ');
  }

  // Chance is the bigger doubt, and the range doesn't cover it. Same numbers as W.say.chance, in fewer words.
  function chance(read, got) {
    const [low, high] = reach(read, got);
    return 'This range doesn\u2019t count luck. By the study\u2019s own interval, the true number could be anywhere from ' + low + ' to ' + high + ' ' + word(read) + '.';
  }
  function reach(read, got) {
    const found = Object.assign({}, got.found, { risks: got.parts.map(p => p.risk) }); // the starting risks on the page
    const m = /from (.+?) to (.+?) in every/.exec(W.say.chance(found, got.k, read.claim, got.helped));
    return [m[1], m[2]];
  }
  const word = read => ({ helped: 'helped', harmed: 'harmed' })[read.kind] || (read.claim.direction === 'higher' ? 'more' : 'fewer');

  // "people helped, of every 10,000 treated", with what happened when it's known
  const unit = read => W.say.endLabel(read.claim, read.names).replace('with the outcome', read.names.had === 'had the outcome' ? 'with the outcome' : read.names.had);

  /*
   * The key to the city, for what people() gave. r is the same range it was given, if it was one,
   * because the windows can only show its middle. Returns [{ part, text }].
   * Only a randomized trial can say who was helped or harmed.
   */
  function key(read, p, r) {
    const more = read.claim.direction === 'higher', had = read.names.had, even = r && (more ? r.risk : r.treated), about = even && rough(even.map(v => v * 10000));
    const rows = [{ part: 'changed', text: few(p.changed, true) + ' ' + word(read) }];
    if (p.maybe && read.kind === 'neutral') rows.push({ part: 'maybe', text: more ? 'Up to ' + W.whole(p.maybe) + ' more' : 'Up to ' + W.whole(p.changed + p.maybe) + ' in all' });
    else if (p.maybe) rows.push({ part: 'maybe', text: 'Up to ' + W.whole(p.maybe) + ' more ' + word(read) });
    if (p.still != null) rows.push({ part: 'still', text: (about && about.includes(' to ') ? 'About ' + about : W.whole(p.still)) + ' ' + had + (read.kind === 'neutral' ? ' either way' : more ? ' anyway' : ' even so') });
    return rows;
  }

  // When no one sends the count: the same headline at both ends of what fits
  function last(read, all) {
    const { change, direction, measure } = read.claim, end = r => W.people(r.helped);
    return 'No answer? Then \u201c' + change + '% ' + direction + (measure === 'odds' ? ' odds' : '') + '\u201d is half a fact. It fits ' + end(all.least).replace('Under', 'under') + ' ' +
      (read.kind === 'helped' ? 'people helped' : word(read)) + ' in every 10,000, and it fits ' + end(all.most) + '.';
  }

  // What the headline could have said
  function sentence(read, got, exact) {
    const { claim, names } = read, had = names.had + (read.outcome ? ' (' + W.soft(read.outcome) + ')' : ''), about = exact ? '' : 'about ', list = ends(got.helped);
    // "107 to 209 of every 10,000 treated were helped"
    const band = list.map(v => few(v)).join(' to ') + W.say.band({ helped: got.helped }, claim, names).replace(/^.+? to [\d,]+/, '').replace('had the outcome', names.had);
    const start = 'In a study of ' + W.whole(claim.people) + ' people, ', [one] = got.parts;
    const luck = got.found && got.k ? ' Counting chance, it could be anywhere from ' + reach(read, got).join(' to ') + '.' : got.clue ? ' Chance could move that either way.' : '';
    if (got.parts.length > 1) {
      return start + 'either ' + W.eitherShare(got.parts.map(p => p.risk)) + ' ' + names.comparison + ' ' + had + '. Whichever it was, ' + band + '.' + luck;
    }
    const base = W.baseForTwo(one.risk, one.treated);
    return start + about + W.share(one.risk[0], one.risk[1], base) + ' ' + names.comparison + ' ' + had + ', and ' + about + W.share(one.treated[0], one.treated[1], base) + ' ' + names.treated + ' did. So ' + band + '.' + luck;
  }

  /* ---------- the count someone sent back ---------- */

  function answer(typed, typedOf, read) {
    const { claim } = read;
    let text = String(typed).trim(), of = plain(typedOf);
    const pair = /^(.+?)\s*(?:\/|\bout of\b|\bof\b|\bin\b)(?:\s+every)?\s*(.+)$/i.exec(text); // "100 of 10,000" in one box
    if (pair && plain(pair[1]) >= 0 && plain(pair[2]) > 0) { text = pair[1].trim(); of = plain(pair[2]); }
    const percent = /%|percent/i.test(text), n = plain(text);
    if (!(n >= 0) || (percent ? n > 100 : !(of > 0) || n > of)) return { problem: 'count', words: 'Type how many people had the outcome, such as 100 of ' + W.whole(claim.nc) + '.' };
    let low, high;
    if (percent) {
      const half = 0.5 * Math.pow(10, -(text.replace(/[^\d.]/g, '').split('.')[1] || '').length);
      low = Math.max(1, Math.ceil((n - half) / 100 * claim.nc)); high = Math.ceil((n + half) / 100 * claim.nc) - 1;
    } else {
      low = Math.floor(n / of * claim.nc + 1e-9); high = Math.ceil(n / of * claim.nc - 1e-9);
    }
    const clue = { kind: 'comparison', low, high }, left = B.count(claim, [clue]);
    if (!left.total) {
      return { problem: 'no-match', words: W.whole(n) + (percent ? '%' : ' of ' + W.whole(of)) + ' doesn\u2019t fit this headline. The study may have adjusted its figure, or the count may be for a different outcome.' };
    }
    return { clue, left, helped: [left.least.helped, left.most.helped], parts: [{ risk: left.risk, treated: left.treated }] };
  }

  // A count that fits, to show what an answer does
  function sampleAnswer(read, all) {
    const { claim } = read, aim = Math.max(1, Math.round(claim.nc / 100));
    return B.count(claim, [{ kind: 'comparison', low: aim, high: aim }]).total ? aim : B.nearest(claim, Math.sqrt(all.least.helped * all.most.helped)).c;
  }

  /*
   * What the paper counted, against the one range on screen. e is a trial from real.js.
   * Baseline never used c or t, so this is a check, and a miss is said as plainly as a hit.
   */
  function counted(e, read, got) {
    const share = e.c / e.nc, [low, high] = got.parts[0].risk, per = Math.abs(share - e.t / e.nt) * 10000, among = (v, r) => v >= r[0] && v <= r[1];
    const inside = among(share, [low, high]), also = got.helped && among(per, got.helped), many = W.whole(per) + ' ' + word(read);
    return {
      inside, share, low, high,
      words: W.whole(e.c) + ' of ' + W.whole(e.nc) + ' in the comparison group ' + read.names.had + ', or ' + (share * 100).toFixed(1) + '%. That\u2019s ' + (inside ? 'inside' : 'outside') + ' the range, ' +
        (also === inside ? 'and so are the ' + many + '.' : 'but the ' + many + ' are ' + (also ? 'inside.' : 'outside.'))
    };
  }

  B.own = { crisis, size, passing, asked, counted, plain, fields, how, happened, happenedTo, unit, isStudy, carried, good, bad: text => BAD.test(text), welcome, split, uneven, couldBeTrial, luck, printedRows, cut, about, label, check, unsure, eventsNote, eventsMean, look, topEnd, stops, ends, people, interval, solve, fitting, doubts, chance, key, last, sentence, answer, sampleAnswer };
})(typeof window !== 'undefined' ? window : globalThis);
