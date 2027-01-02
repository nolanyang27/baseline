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
    if (higher && (before[0] >= .1 && by >= .5 || before[0] >= .5)) return { problem: 'already-common' };
    // Always out of 10,000, unless the difference would be less than 2 people
    const gap = before.map((p, i) => Math.abs(after[i] - p));
    let per = rate.each ? rate.per : 10000;
    while (gap[0] * per < (gap[1] > 1.5 * gap[0] ? .95 : 1.95) && per < 1e7) per *= 10;
    const of = list => list.map(p => p * per);
    return { higher, per, before: of(before), after: of(after), gap: of(gap), city: { before: before.map(p => p * 10000), gap: gap.map(p => p * 10000) } };
  }

  // The illnesses a headline names. The 1995 estimate belongs to the 1995 headline and no other.
  const STORY = 'October 1995: newer birth control pills double the risk of blood clots';
  const offered = text => B.usual.filter(r => r.only ? text === STORY : !r.whenNamed || r.words.test(text || ''));
  // The rates for what a headline names, the closest people first: its ages and sex when it gives them, or else the most people
  const DEATH = 'Death from any cause';
  // Newer pills were compared with older ones. Plain "the pill" is compared with no pill
  const NEWER = /\b(?:newer|new (?:birth control |contraceptive )?pills?|(?:third|fourth)-generation|(?:than|with|to|versus|times|that of|those on|those of) (?:(?:that of|those on|those of|on|women on) )?(?:the )?older|(?:than|versus|compared with|compared to) (?:(?:women|those|people) )?(?:who (?:take|use) |on |taking |using )?(?:the |birth control )?pills?)\b/i;
  // What an illness is doing in the headline. 'changed' is what went up or down, as in "cuts stroke risk". 'who' is the people
  // or the medicine, as in "diabetes drug" or "stroke survivors". 'dead' is deaths from it. '' can't be told.
  const AFTER_WHO = /^(?:['\u2019]s)?(?:-(?:linked|causing|fighting|like|associated)|(?:[\s-]causing)? (?:chemicals?|toxins?|compounds?|substances?)\b|-related (?!deaths?|mortality))\b|^(?:['\u2019]s)?[\s-]*(?:drugs?|inhalers?|injections?|creams?|supplements?|medicines?|medications?|meds?|pills?|shots?|vaccin\w+|jabs?|boosters?|treatments?|therap\w+|patients?|survivors?|sufferers?|screening|tests?|scans?|season|history|clinics?|doctors?|surgery|diagnos\w+|(?:can |may |could |might )?(?:rais|cut|lower|increas|doubl|tripl|reduc|link|tied|leads?|caus)\w*(?=.*\b(?:risks?|odds|chances?|linked|tied|to)\b))\b/i;
  const MOVED = /^ (?:up|down|ris(?:e|es|ing)|rose|fall(?:s|ing)?|fell|drop(?:s|ped)?|climb(?:s|ed)?|jump(?:s|ed)?|doubl(?:e|es|ed)|tripl(?:e|es|ed)|halv(?:e|es|ed)|(?:by )?\d+(?:%| percent) (?:lower|higher|more|less|fewer)|(?:about |nearly )?(?:twice|half|(?:two|three|four|five) times))\b/i;
  const BEFORE_WHO = /\b(?:(?:people|patients?|adults?|wom[ae]n|m[ae]n|boys?|girls?|babies|teenagers?|students?|seniors|workers?|athletes?|parents?|dads?|moms?|those|kids?|children|teens?|anyone|someone|mothers?|survivors?) (?:with|who (?:have|had|get|got|suffer|suffered|survived)|living with|recovering from)|(?:improvements?|boost|gains?|decline|drop|progress|remission|results?|patients?) in(?= (?:\w+ )?)|history of|after|following|treat(?:s|ing|ment for)?|(?:drugs?|pills?|medicines?|shots?|jabs?|vaccines?|screening|tests?) (?:for|against))(?: (?:an?|the|their|type \d|first|early|mild|severe|advanced))* $/i;
  const KIND = '(?: (?:an?|the|new|first|early|serious|severe|major|getting|catching|contracting|having|developing|later|future|childhood|late-life|ischemic|type \\d|cases of|dangerous|deadly|fatal|invasive|advanced))* $';
  const RISK_OF = new RegExp('\\b(?:risks?|odds|chances?|likelihood|danger|threat|rates?|cases|incidence)(?: [\\w%]+){0,3}? (?:of|for|from)' + KIND + '|\\blikely (?:(?:than|as) [\\w ]{2,20} )?to (?:get|have|develop|catch|suffer(?: from)?|be diagnosed with)' + KIND, 'i');
  const VERB = new RegExp('\\b(?:cuts?|cutting|lower(?:s|ed|ing)?|reduc(?:e|es|ed|ing)|slash(?:es|ed)?|halv(?:e|es|ed)|doubl(?:e|es|ed|ing)|tripl(?:e|es|ed|ing)|rais(?:e|es|ed|ing)|increas(?:e|es|ed|ing)|boosts?|prevent(?:s|ed|ing)?|ward(?:s|ed)? off|caus(?:e|es|ed|ing)|trigger(?:s|ed)?|linked (?:to|with)|tied to|associated with|leads? to|against|develop(?:s|ed|ing)?|get|have|suffer(?:ed|ing)?|(?:more|less|as) likely to be|fewer|more|less)' + KIND, 'i');
  const DEAD = /\b(?:deaths?|dying|die[sd]?|killed|mortality|fatalit\w+) (?:from|of|by|due to|caused by)(?: (?:an?|the))* $/i, KILLS = /^(?:[\s-]+(?:now|still))? (?:kills?|killed|killing|claims?|claimed|claiming|takes?|took) (?=.*\b(?:lives|people|adults|women|men|teens|kids|children|smokers|americans|patients|workers|users|drinkers|walkers|fewer|more|less|\d)\b)/i;
  // “More likely to die of diseases like ALS, dementia and Parkinson’s”
  const LISTED = /\b(?:deaths?|dying|die[sd]?|killed|mortality) (?:from|of|by|due to|caused by) (?:(?!\b(?:cuts?|rais\w+|lower\w*|reduc\w+|increas\w+|doubl\w+|risks?|linked|tied|cases|slash\w*|halv\w+)\b)[^.;:]){0,60}$/i;
  // The right word for the wrong thing: an illness that came back or got worse, or another one with the same name
  const LATER = /^(?:['\u2019]s)?[\s-]*(?:(?:risks?|odds|chances?|likelihood|rates?) of )?(?:recurr\w+|relaps\w+|return\w*|com(?:es?|ing) back|complications?|spread\w*|metasta\w+|progress\w*|hospitali[sz]\w+|hospital (?:stays?|visits?|admissions?)|flare\w*|symptoms?|severity|burden|episodes?|(?<!heart )attacks?|days)\b/i;
  const ELSE = /\b(?:rare (?:type of |types of |form of |forms of |kind of |blood |skin |immune )?|(?:recurrence|recurring|recurrent|relapse|return|complications?|spread|progression|symptoms?) (?:of|from) (?:the |an? )?|hemorrhagic |adult |recurrent |second |another |repeat |type 1 |type one |type I |gestational |postpartum |postnatal |perinatal |mini[- ]|heat[- ]?|bird |avian |swine |stomach |keto )$/i;
  const HABIT = /\b(?:cuts?|cutting|lower(?:s|ed)?|reduc(?:e|es|ed|ing)|rais(?:e|es|ed)|increas(?:e|es|ed)|boosts?|prevent(?:s|ed)?|less|more|(?:risk|odds|chances?|likelihood|rates?) of)(?: (?:teens?|teenagers?|youth|student|underage|school|high school|middle school))* $/i;
  const STAYS = /\b(?:cuts?|lowers?|reduces?|prevents?|fewer|less|effective|keep(?:s|ing)?)\b.*\bhospital/i;
  // A seat belt or a helmet only changes deaths in a crash or a fall, which are few of all deaths
  const SAFETY = /\b(?:seat ?belts?|air ?bags?|helmets?|(?:car|booster) seats?|life ?(?:jackets?|vests?)|smoke (?:alarms?|detectors?))\b/i;
  const CAUSE = /\b(?:childbirth|giving birth|pregnan\w+|labou?r|maternal|postpartum|new mothers|surgery|surgical|operations?|suddenly|sudden|in hospitals?|crib|bab(?:y|ies)|infants?|newborns?|child(?:ren)?|kids?|toddlers?|drown\w*|overdos\w+|gun\w*|shooting\w*|heat ?waves?)\b/i;
  const SICK = /\b(?:high-risk|at (?:high|higher|increased) risk|(?:people|adults|patients|wom[ae]n|m[ae]n|those) (?:with|who (?:have|had)|living with)(?! (?:an? |the |more |higher |better |good |strong |low |lower |fewer |two |three |large |big )*(?:[\w-]+ ){0,2}(?:degrees?|education|qualifications|dogs?|cats?|pets?|incomes?|jobs?|friends|partners?|spouses?|children|kids|diets?|sleep|habits?|lifestyles?|bedtimes?|blood|fitness|muscles?|grips?|hobbies|faith|outlook|optimism))|patients|survivors?|family history|phase (?:[23]|I{2,3}))\b/i;
  function role(rate, text) {
    if (rate.only) return 'changed';
    // "44 times higher than that from abortion" compares two causes
    if (/^maternal/.test(rate.id) && /\babortions?\b/i.test(text)) return 'none';
    // Dying in childbirth, or after an operation, isn't dying of any cause
    if (rate.kind === DEATH) return rate.words.test(text) && !CAUSE.test(text) && !SAFETY.test(text) ? 'changed' : 'none';
    if (/^car-crash/.test(rate.id) && SAFETY.test(text) && rate.words.test(text)) return 'changed';
    const words = rate.kind === 'A blood clot' ? /\b(?:(?:blood )?clots?|clotting|thrombosis|DVT)\b/gi : new RegExp(rate.words.source, 'gi'), found = new Set();
    if (!rate.words.test(text)) return 'none';
    // A cancer vaccine treats people who already have it
    if (rate.lifetime && /\b(?:cancer|melanoma|tumou?r|personali[sz]ed(?: mRNA)?) vaccines?\b/i.test(text) && !/\b(?:HPV|cervical)\b/i.test(text)) return 'who';
    // One flu rate counts hospital stays and the other counts children who got ill
    if (/^flu-/.test(rate.id) && /hospital/i.test(text) !== /^flu-hospital/.test(rate.id)) return 'who';
    // "Flu vaccine 40% effective" is about catching flu
    if (rate.id === 'flu-children' && /\b(?:flu|influenza) (?:vaccines?|shots?|jabs?)\b.{0,40}?\d\s?(?:%|percent|per cent) effective\b/i.test(text)) return '';
    for (const m of text.matchAll(words)) {
      const before = text.slice(0, m.index), after = text.slice(m.index + m[0].length);
      if (rate.self) { found.add(/^[\s-]*(?:deaths?|mortality)\b/i.test(after) || KILLS.test(after) ? 'dead' : LATER.test(after) || AFTER_WHO.test(after) || /^ in remission/i.test(after) ? 'who' : 'changed'); continue; }
      if (/^(?:[\s-]related)?[\s-]*(?:deaths?|mortality|fatalit\w+)\b/i.test(after) || KILLS.test(after) || DEAD.test(before) || /\bfatal $/i.test(before) || LISTED.test(before)) found.add('dead');
      // A habit such as vaping is mostly what raises a risk. It's what changed only when the headline says it went up or down
      else if (rate.habit) found.add(MOVED.test(after) && !AFTER_WHO.test(after) || HABIT.test(before) ? 'changed' : 'who');
      else if (/^(?:flu-hospital.*|rsv-babies)$/.test(rate.id) && !ELSE.test(before)) found.add(/^[\s-]*hospital/i.test(after) || /hospitali[sz]\w+ (?:for|from|with)(?: the)? $/i.test(before) ? 'changed' : AFTER_WHO.test(after) && !STAYS.test(after) && !(rate.id === 'rsv-babies' && /\b(?:severe|serious)\b/i.test(after)) ? 'who' : '');
      else if (BEFORE_WHO.test(before) || LATER.test(after) || ELSE.test(before)) found.add('who');
      else if (/^[\s-]+(?:drugs?|medications?|medicines?|meds|treatments?|patients?|survivors?)\b/i.test(after) && RISK_OF.test(before)) found.add('who');
      else if (/^ (?:risks?|rates?|cases|odds|chances?|danger|incidence)\b/i.test(after) || RISK_OF.test(before)) found.add('changed');
      else if (AFTER_WHO.test(after)) found.add('who');
      else if (VERB.test(before) || MOVED.test(after)) found.add('changed');
      else found.add('');
    }
    return found.has('dead') ? 'dead' : found.has('changed') ? 'changed' : found.has('') ? '' : 'who';
  }
  const WOMEN = /\b(?:wom[ae]n|girls?|mothers?|moms?|females?|pregnan\w+)\b/i, MEN = /\b(?:m[ae]n|boys?|fathers?|dads?|males?)\b/i;
  const sexOf = r => /\b(?:women|girls|pregnancies)\b/.test(r.group) ? 'w' : /\b(?:men|boys)\b/.test(r.group) ? 'm' : '';
  // "Than boys" makes boys the starting point. So does "ACL tears are 3 times more common in girls". both: girls against boys
  function against(text) {
    const s = text || '', than = /\b(?:than|compared (?:to|with)|versus|vs\.?|as (?:likely|common|often|frequent)(?: (?:to|in|for) [^,;:]{2,60}?)? as) (?:in |for |among )?(?:\w+ )?(?:(boys|men|males?)|girls|women|females?)\b/i.exec(s);
    const rate = /\b(?:at|have|has|had|faced?) (?:about |nearly |almost |more than |roughly )?(?:twice|double|triple|half|[\w.]+ times) the (?:rate|risk|odds|chances?|likelihood) of (?:(boys|men)|girls|women)\b(?! \w+ing\b|['\u2019])/i.exec(s);
    if (rate && (rate[1] ? WOMEN : MEN).test(s.slice(0, rate.index))) return { from: rate[1] ? 'm' : 'w', both: true };
    if (than) return { from: than[1] ? 'm' : 'w', both: (than[1] ? WOMEN : MEN).test(s.slice(0, than.index) + than[0].replace(/\S+$/, '') + s.slice(than.index + than[0].length)) };
    return /\bACL/i.test(s) && WOMEN.test(s) && !MEN.test(s) && /\b(?:(?:more|less) (?:common|likely|often)|times)\b/i.test(s) && !/\b(?:who|cuts?|lowers?|reduces?|linked)\b/i.test(s) ? { from: 'm', both: true } : null;
  }
  // "Black women are three times more likely to die in childbirth than white women" starts from white women. The rate for
  // Black women already has that difference in it
  const RACE = /^maternal-death-(white|black)$/;
  const RACES = { black: 'Black', 'african american': 'Black', white: 'white', hispanic: 'Hispanic', latina: 'Latina', asian: 'Asian', 'native american': 'Native American', indigenous: 'Indigenous', 'american indian': 'American Indian' };
  const ANY = '(' + Object.keys(RACES).join('|') + ')';
  function race(text) {
    const s = text || '', seen = [...new Set([...s.matchAll(new RegExp('\\b' + ANY + '\\b', 'gi'))].map(m => RACES[m[1].toLowerCase()]))];
    const than = new RegExp('\\b(?:than|versus|vs\\.?|compared (?:with|to)|as|(?:twice|double|triple|half|times) the (?:rate|risk|odds|chances?|likelihood) of)(?: (?:in|for|among|that of|those of))? ' + ANY + '\\b', 'i').exec(s);
    const from = than ? RACES[than[1].toLowerCase()] : seen.includes('Black') && /\b(?:(?:more|less) (?:likely|common)|as likely|times|(?:higher|greater) risk)\b/i.test(s) ? 'white' : '';
    const to = from && seen.find(r => r !== from);
    // Only these two have a rate. Starting another group's headline from one of them would be wrong
    const start = from || (seen.length > 1 ? 'none' : seen[0] || '');
    return { start: /^(?:Black|white|)$/.test(start) ? start.toLowerCase() : 'none', from, to };
  }
  // The two groups, when the headline compares women with men and the rate is for the ones it starts from
  function sides(rate, text) {
    const r = RACE.test(rate.id) && race(text);
    if (r && r.to) return { from: r.from + ' women', to: r.to + ' women' };
    if (r) return null;
    if (rate.sexes) return rate.sexes;
    const than = against(text), young = /\b(?:girls|boys)\b/.test(rate.group), name = { w: young ? 'girls' : 'women', m: young ? 'boys' : 'men' };
    return than && than.both && sexOf(rate) === than.from ? { from: name[than.from], to: name[than.from === 'm' ? 'w' : 'm'] } : null;
  }
  // "Boys are 4 times more likely than girls", and the usual rate counts both together. With as many girls as boys, the
  // average of the two sits halfway between them, so girls get twice the average divided by 1 + 4.
  function split(rate, text, change, direction) {
    const than = against(text), by = Number(String(change).replace(/,/g, '')) / 100;
    if (!than || !than.both || rate.id === 'concussion-teens' || sexOf(rate) || rate.only || /odds/.test(direction) || !(by > 0)) return null;
    const times = /^higher/.test(direction) ? 1 + by : 1 - by, young = /\b(?:girls?|boys?)\b/i.test(text), name = { w: young ? 'girls' : 'women', m: young ? 'boys' : 'men' };
    const from = name[than.from], to = name[than.from === 'm' ? 'w' : 'm'];
    return Object.assign({}, rate, { group: from, count: rate.count.map(n => 2 * n / (1 + times)), whole: rate, sexes: { from, to } });
  }
  // "Black teens twice as likely as white teens": one rate for everyone mixes the two, and there's no telling how
  // "Than younger adults", "than the Japanese": the usual rate may already be the first group's own
  const OTHERS = /\b(?:than|versus|vs\.?|compared (?:with|to)|as (?:likely|common|often)(?: [\w ]{2,50}?)? as)(?: (?:in|for|among|those in))?(?: the)? (?:(?:\w+ )?(?:younger|older|middle-aged) (?:adults|people|children|kids|teens|women|men|patients|age groups|generations|siblings)|(?:adults|children|kids|teens|teenagers|toddlers|babies)|(?:people|adults|women|men|teens|kids|children|those) in (?:the )?(?:[A-Z]\w+|their)|Americans|Britons|Europeans|Canadians|Australians|Japanese|Chinese|French|Italians|Spanish|Germans|Danes|Swedes|(?:British|Canadian|European|Japanese|American|US|UK) (?:\w+ )?(?:people|adults|women|men|teens|kids|children))\b(?! (?:who|that|with|without|on|not|taking|using|eating|getting|given|whose|exposed|living)\b)/;
  function mixed(rate, text) {
    const s = text || '';
    if (!rate.only && !RACE.test(rate.id) && OTHERS.test(s)) return true;
    if (!rate.only && !RACE.test(rate.id) && /\b(?:Black|(?:South |East )?Asian|Hispanic|Latin[oax]|Indigenous|Native American|African American|minority ethnic|M\u0101ori)s? (?:people|adults|men|women|patients|children|teens|Americans|Britons)?\s?(?:(?:is|are|were|may be|have) )?(?:up to |nearly |almost |about |more than )*(?:\d[\d.]*(?:%| percent)|twice|\w+ times|(?:the|double|triple)\b)/i.test(s)) return true;
    return rate.id === 'concussion-teens' && !!(against(s) || {}).both || !RACE.test(rate.id) && !rate.only && (!!race(s).from || /\b(?:than|as|versus|vs\.?|compared (?:with|to))\b.*\b(?:(?:normal|healthy)[- ]weight|thin|slim|rich(?:er|est)?|poor(?:er|est)?|wealth\w*|(?:most|least) deprived|(?:low|high)(?:er)?[- ]income|rural|urban)\b/i.test(s));
  }
  // When there's a usual rate for the other group too, the headline can be checked against it
  function twin(rate, got, text) {
    const own = pair(rate, got, text);
    return !own || Math.abs(own.has[0] - got.after[0]) <= .15 * own.has[0] ? '' : 'Baseline\u2019s own usual rate for ' + own.to + ' is ' + span(own.has) + (rate.each ? '' : ' in every ' + whole(got.per)) + ', so this study may have counted a special group.';
  }
  function pair(rate, got, text) {
    const two = !rate.sexes && sides(rate, text), other = two && B.usual.find(r => r.kind && r.kind === rate.kind && String(r.ages) === String(rate.ages) && sexOf(r) && sexOf(r) !== sexOf(rate));
    return other ? { has: other.count.map(n => n / other.per * got.per), to: two.to, from: two.from } : null;
  }
  // Nearly everyone on birth control is under 50, and most cancers and strokes come later
  const PILL_USERS = /^\W*the pill (?!for\b)(?!.*\b(?:placebo|trial|patients)\b)|\b(?:birth control|contracepti(?:on|ves?)|women (?:who (?:are |were )?)?(?:on|using|use|taking|take) the pill(?!.*\bplacebo)|mini-?pills?|IUDs?|depo(?:-provera)?)\b/i;
  // A rate for other people entirely: 65 and older for a headline about kids, children for one about adults, or a cancer
  // rate for all ages, which is mostly older adults, for one about teenagers
  function apart(rate, text) {
    const who = about(text);
    // Dementia comes decades after what people did in midlife, so its rate still helps, with a caution
    if (/^dementia/.test(rate.id) && who && who[0][0] >= 30 && who[0][1] <= 69) return false;
    const vaccine = /\b(?:vaccin\w*|shots?|jabs?)\b/i.test(text);
    if (rate.only) return false;
    if (/^preterm/.test(rate.id) && /\bborn\b/i.test(text)) return false;
    if (PILL_USERS.test(text) && rate.ages[1] > 19 && overlap(rate.ages, [15, 49]) < .6) return true;
    if (!who) return rate.ages[1] <= 19 && /\badults?\b/i.test(text);
    if (rate.ages[0] >= 18 && who[0][1] <= 19) return true;
    return !overlap(rate.ages, who[0]) && !(rate.young && who[0][1] <= 19) || !!rate.lifetime && who[0][1] <= 19 && !vaccine;
  }
  // "Risk of X", "X risk", "likely to get X": the headline says what changed
  const aim = text => /\b(?:risks?|odds|chances?|likelihood) (?:of|for) (?!(?:the |an? )?(?:\d|people|women|men|teens|kids|adults|those))[a-z]|\blikely to (?:get|develop|have|suffer|be diagnosed)\b|\b(?!(?:an?|the|this|that|no|any|all|its|their|your|my|at|of|health|higher|lower|high|low|greater|big|bigger|less|more|increased|reduced|added|extra|relative|absolute|overall|double|triple|twice|same|cuts?|cutting|lowers?|lowering|reduces?|reducing|raises?|raising|increases?|increasing|doubles|triples|halves|slashes|ups|boosts|hikes|percent|and|or|as|without|with|about|own|future|lifetime|possible|potential|serious|major|minor|small|slight|slightly) )[a-z]+ risks?\b/i.test(text || '');
  // "More likely to have asthma" counts everyone who has it. "Raises the risk of asthma" counts new cases
  const HAS = /\b(?:have|has|had|having|living with|diagnosed with) (?:\w+ ){0,2}?asthma\b/i;
  function named(text) {
    const s = text || '', list = offered(s).filter(r => !/^(?:none|who)$/.test(role(r, s))), who = about(s);
    let women = WOMEN.test(s), men = MEN.test(s);
    const than = against(s);
    if (than) { men = than.from === 'm'; women = !men; }
    const fits = r => {
      const [a, b] = r.ages, sex = sexOf(r);
      return (r.only ? 100 : 0) + (role(r, s) === 'changed' ? 50 : 0) + (r.kind === 'Asthma' ? HAS.test(s) === !r.over ? 20 : -20 : 0) + (r.id === 'clot-older-pill-now' ? NEWER.test(s) ? 20 : -20 : 0) + (women !== men && sex ? sex === (women ? 'w' : 'm') ? (who || b - a >= 30 ? 3 : 0) : -10 : 0) +
        beside(r, s) + (who ? 5 * overlap(r.ages, who[0]) : 0) + (who ? 0 : /^(?:depression|blood-pressure)-60$/.test(r.id) ? 0 : (b - a) / 120);
    };
    // When what changed is named and no rate fits it, the cause or the people studied must not stand in for it
    const only = r => /^(?:changed|dead)$/.test(role(r, s)) || /hospital/.test(r.illness) && /hospital/i.test(s) || !aim(s) && !offered(s).some(x => role(x, s) === 'changed' && apart(x, s));
    const sure = list.some(r => role(r, s) === 'changed' && !apart(r, s));
    return list.filter(r => !(!r.over && role(r, s) === 'dead') && !apart(r, s) && (sure || only(r))).filter(r => !/^maternal/.test(r.id) || ((RACE.exec(r.id) || [])[1] || '') === race(s).start).filter(r => r.kind !== 'Asthma' || !(HAS.test(s) && r.over) && !(who && overlap(who[0], r.ages) < .5)).filter(r => r.only || women === men || !r.both && !sexOf(r) || sexOf(r) === (women ? 'w' : 'm')).map((r, i) => [fits(r), i, r]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(x => x[2]);
  }
  // With several illnesses named, the one beside the size of the change goes first
  const FIGURE = /\d[\d.,]*\s?(?:%|percent|per cent|times|x\b|-?fold)|\b(?:halv\w*|half|doubl\w*|twice|tripl\w*|third|quarter)\b/i;
  function beside(r, s) {
    const at = s.search(FIGURE), all = at < 0 || !r.words ? [] : [...s.matchAll(new RegExp(r.words.source, 'gi'))].map(m => Math.min(Math.abs(at - m.index - m[0].length), Math.abs(at - m.index)));
    return all.length ? 6 / (1 + Math.min(...all) / 40) : 0;
  }
  // How much of the counted ages the headline is about, 0 to 1
  const overlap = ([a, b], [c, d]) => a === b ? Number(c <= a && a <= d) : Math.max(0, Math.min(b, d) - Math.max(a, c)) / (b - a);
  // Most illnesses get far more common late in life, so a rate that starts at 20 can't stand for people over 60
  const sameAges = (rate, [from, to]) => (overlap(rate.ages, [from, to]) >= .6 || from >= 3 && rate.ages[1] <= 19 && rate.ages[0] <= from && to <= rate.ages[1] || from >= 3 && rate.ages[1] <= 17 && overlap([from, to], rate.ages) >= .7) && !(from >= 50 && from - rate.ages[0] > 15);
  // One clear match can be answered at once. A rate for only ten years of life can't stand for everyone.
  const clear = (rate, text) => {
    const who = about(text), kinds = new Set(named(text).map(r => r.kind || r.id));
    return !!rate.only || kinds.size === 1 && role(rate, text) === 'changed' && (who ? sameAges(rate, who[0]) : rate.always || rate.ages[1] - rate.ages[0] >= 30 && !/^(?:depression|blood-pressure)-/.test(rate.id));
  };

  // Who was counted, as ages, and who the headline is about. A usual rate for everyone can be far off for one age group.
  const AGES = [[/\bmid-?life (?:and|or) (?:beyond|older|later|up)\b|\bmiddle age (?:and|or) (?:beyond|older|later|up)\b/i, [45, 120], 'people in midlife and beyond'], [/\bmiddle[- ]aged?\b|\bmidlife\b/i, [45, 64], 'middle-aged people'], [/\byoung(?:er)? (?:adults?|people|men|women)\b|\bcollege students?\b/i, [18, 39], 'young adults'], [/\b(?:teen\w*|adolescen\w+|high school\w*|youth)\b/i, [13, 19], 'teenagers'], [/\b(?:babies|baby|infants?|newborns?|toddlers?)\b/i, [0, 2], 'babies'],
    [/\b(?:(?:school)?(?:child(?:ren|hood)?|kids?)|pa?ediatric|young (?:boys|girls))\b/i, [3, 12], 'children'], [/\b(?:seniors|elderly|older (?:adults?|people|men|women))\b/i, [65, 120], 'older adults'], [/\b(?<!(?:medical|nursing|graduate|law) )students?\b/i, [14, 20], 'students'], [/\b(?:girls|boys)\b/i, [8, 17], 'girls or boys']];
  function about(text) {
    // "Who ate meat as kids" and "mothers of young kids" are about adults
    // and "sunbed use before 35 raises" gives the age someone did it, not the age they got ill
    const s = (text || '').replace(/\b(?:childhood|children|kids|teens|teenagers|child|teen)\b(?!.*\bcancers?\b)(?=.*\b(?:in adulthood|as adults|later in life|(?:in )?later life|decades later)\b)/gi, ' ').replace(/\bchildhood (?=(?:abuse|trauma|neglect|adversity|poverty|bullying)\b)|\bgirls (?=who (?:start|started|get|got) (?:their )?(?:first )?periods?\b)/gi, ' ').replace(/\b(?:(?:breastfed|bottle-fed|formula-fed|c(?:a)?esarean|c-section) babies|babies (?=born (?:by|via|through)|given|fed|who|exposed)|(?:in|as) babies\b)(?=.*\b(?:asthma|allerg\w+|autis\w+|ADHD|diabetes|obes\w+)\b)|(?<=\b(?:asthma|allerg\w+|autis\w+|ADHD|diabetes|obes\w+)\b.*)\b(?:(?:breastfed|bottle-fed|formula-fed|c(?:a)?esarean|c-section) babies|babies (?=born (?:by|via|through)|given|fed|who|exposed)|in babies\b)/gi, 'children ').replace(/\bas an? (?:young |small )?(?:kid|child|teen|teenager|baby|adolescent|young adult)\b|\bbaby (?:aspirin|powder|oil|blues)\b|\b(?:having|have|has|had) (?:an?|their|your|her) (?:first |second )?(?:baby|child)\b|\b(?:before|after|by) (?:the )?(?:age (?:of )?)?\d\d (?=(?:is|are|may|can|could|might|linked|tied|rais|increas|doubl|tripl|cuts?|lower|reduc|halv|boost)\w*\b)/gi, ' ').replace(/\bas (?:kids|children|teens|teenagers|babies)\b|\b(?:mothers|moms|fathers|dads|parents|women|men) (?:of|with) (?:young |small )?(?:kids|children|teens|babies|toddlers)\b|\b(?:youth|high school|college) (?:football|soccer|hockey|rugby|sports?)(?: players?)?\b/gi, ' '), over = /\b(?<!\b(?:under|before|until|by|younger than) (?:the )?)(?:over|aged?|older than|above|after|past)[- ](?:the age of )?(\d\d)s?\b(?! ?(?:%|percent|to\b|years of follow|weeks|days|months))(?: (?:and|or) (?:older|over|up))?/i.exec(s), under = /\b(?:under|younger than|before)[- ]?(?:(?:the )?age (?:of )?)?(\d\d)s?\b(?! ?(?:%|percent|[ap]\.?m|o'clock|years of follow|minutes|hours|weeks|days|months|calories))/i.exec(s), run = /\b(?:aged?|ages) (\d\d?) ?(?:to|-|\u2013|and) ?(\d\d?)\b/i.exec(s), decade = /\bin (?:their|your) (\d)0s(?: (?:and|or|to) (?:early |late )?(\d)0s)?\b/i.exec(s);
    if (/\b(?:pre-?menopausal|before (?:the )?menopause)\b/i.test(s)) return [[18, 50], 'women before menopause'];
    if (/\b(?:post-?menopausal|(?:after|past) (?:the )?menopause|HRT|hormone replacement(?: therapy)?|menopaus(?:al|e) hormones?(?: therapy)?|menopausal women)\b/i.test(s)) return [[50, 120], 'women after menopause'];
    if (run && +run[1] < +run[2]) return [[+run[1], +run[2]], 'people ' + run[1] + ' to ' + run[2]];
    if (decade) return [[decade[1] * 10, (decade[2] || decade[1]) * 10 + 9], 'people in their ' + decade[1] + '0s' + (decade[2] ? ' and ' + decade[2] + '0s' : '')];
    const older = /\b(\d\d) ?(?:\+|(?:and|or) (?:older|over|up|above)\b)/i.exec(s);
    if (older && older[1] >= 40 && older[1] < 100) return [[+older[1], 120], 'people ' + older[1] + ' and older'];
    if (over && over[1] >= 40 && over[1] < 100) return [[+over[1], 120], 'people ' + over[1] + ' and older'];
    if (under && under[1] >= 25 && under[1] <= 80) return [[18, under[1] - 1], 'adults under ' + under[1]];
    const hit = AGES.find(a => a[0].test(s));
    return hit ? [hit[1], hit[2]] : null;
  }
  function otherAge(rate, text) {
    const who = about(text);
    if (!who || rate.only) return '';
    if (rate.young && who[0][1] <= 19) return rate.young;
    return sameAges(rate, who[0]) ? '' : 'The headline is about ' + who[1] + ', and this rate is for ' + rate.group + (rate.ages[0] === 0 && rate.ages[1] === 120 ? ' of all ages' : '') + '. Theirs could be very different.';
  }

  // "Within a week": the usual rate counts a whole year, so this takes an even share of it
  const NUMBERS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], A_YEAR = { hour: 8766, day: 365.25, week: 52.18, month: 12 };
  const SHORT = new RegExp('\\b(?:(?:with)?in|during|over|(?<=\\b(?:risks?|odds|chances?|times|higher|[a-z\\d]+fold|doubled|tripled|percent) |% )for) (?:the |just |about |only )?(?:(?:first|next|following) )?(?:(an?|\\d+|' + NUMBERS.slice(1).join('|') + ')[ -])?(hour|day|week|month)(s?)\\b(?! (?:a|per|each|every) )(?! (?:trial|study))(?! of(?<!\\bwithin [\\w ]{0,40} of))', 'i');
  function brief(rate, text) {
    // "Six times more likely on the day they take it"
    if (rate.over === '1 year' && /\bon the (?:same |very )?day (?:of\b|they\b|you\b|people\b|after\b|it\b|that\b)/i.test(text || '')) return brief(rate, 'within one day');
    const m = SHORT.exec(text || '');
    if (!m || rate.over !== '1 year' || m[3] && !m[1]) return null;
    const unit = m[2].toLowerCase(), n = / or two\b/i.test((text || '').slice(m.index + m[0].length, m.index + m[0].length + 7)) ? 2 : !m[1] || /^an?$/i.test(m[1]) ? 1 : +m[1] || NUMBERS.indexOf(m[1].toLowerCase()), share = n / A_YEAR[unit];
    if (!(share > 0 && share < .9)) return null;
    const over = n + ' ' + unit + (n > 1 ? 's' : '');
    return Object.assign({}, rate, { count: rate.count.map(c => c * share), over, brief: true, lifetime: null, whole: rate, who: rate.who + ' The source counts a whole year. This takes an even share of it for ' + over + '.' });
  }

  const time = rate => !rate.over || /pregnancy/.test(rate.over) ? '' : ', in ' + rate.over;

  // What the number is out of. ACL tears are counted per practice or game, and maternal deaths per birth
  const outOf = (rate, per) => rate.each ? 'for every ' + whole(per) + ' ' + rate.each : 'in every ' + whole(per) + ' ' + rate.group + time(rate);
  const outOfAll = (rate, per) => span(rate.count.map(n => n / rate.per * per)) + ' in every ' + whole(per);
  // For a pharmacist, with the numbers in it
  function question(rate, got, headline) {
    const s = String(headline || '').trim().replace(/[.\s]+$/, '');
    const now = shown(got);
    if (rate.sexes) return said(s) + 'The usual rate I found for ' + rate.illness + ' is ' + outOfAll(rate.whole, got.per) + ' ' + rate.whole.group + time(rate) + ', counting both together. I worked that out as about ' + now.before + ' in ' + rate.sexes.from + ' and ' + now.after + ' in ' + rate.sexes.to + '. What did the study count in each group?';
    const who = otherAge(rate, s) && about(s);
    return said(s) + 'The usual rate I found for ' + rate.illness + ' is ' + now.before + ' ' + outOf(rate, got.per).replace(', in', ' in') +
      ', so that would be ' + now.after + (sides(rate, s) ? ' in ' + sides(rate, s).to : '') + '. ' + (who ? 'But the headline is about ' + who[1] + '. What is the risk for them?' : 'What is the risk for someone like me?') + stop(s);
  }
  const DRUG = /\b(?:drugs?|pills?|medicines?|medications?|meds|statins?|hormones?|hormone therapy|treatments?|tablets?|inhalers?|antidepressants?|antibiotics?|painkillers?|birth control|contracepti\w+|injections?|aspirin|ibuprofen|tylenol|accutane|isotretinoin|ozempic|wegovy|mounjaro|zoloft|prozac|lexapro|ssris?|adderall|ritalin|metformin|prednisone|the patch|\w+(?:mab|tide|pril|statin|sartan|prazole|cycline|oxetine))\b/i;
  const ABUSE = /\b(?:alcohol (?:and|or) (?:other )?|alcohol, |illegal |illicit |street |recreational |other )drugs?(?: (?:use|abuse|misuse|users?|problems?|addiction|overdoses?))?\b|\bdrug (?:abuse|misuse|addiction|overdoses?)\b/gi;
  // A medicine someone had as a small child is long over
  const LONG_AGO = /\b(?:before (?:the )?age (?:of )?(?:\d|one|two|three|four|five)\b|(?:children|kids|babies|infants|toddlers) (?:who were )?exposed)/i;
  const stop = s => DRUG.test((s || '').replace(ABUSE, ' ')) && !LONG_AGO.test(s) ? ' If I take this medicine, what happens if I stop?' : '';
  const said = s => s && s.length < 200 ? 'I read \u201c' + s + '.\u201d ' : '';
  // When there's no percentage, or no rate for the illness, this still gets the number that's missing
  const plainly = headline => (against(headline) || {}).both || race(headline).from ? said(String(headline || '').trim().replace(/[.\s]+$/, '')) + 'Out of every 10,000 people in each group, how many does this happen to? Over how long?' : said(String(headline || '').trim().replace(/[.\s]+$/, '')) +
    'Out of every 10,000 people like me, how many does this happen to normally, and how many with this? Over how long?' + stop(headline);
  // "Depression raises dementia risk": depression is what was studied, so nothing about it is left out
  const TURN = /\b(?:rais(?:es?|ed|ing)|increas\w+|doubl\w+|tripl\w+|linked|tied|associated|(?:more|less|as) likely|(?:higher|lower|greater|increased) (?:risk|odds|chances?)|(?:twice|times) the|cuts?|lowers?|reduces?)\b/i;
  function cause(r, rate, text) {
    const s = text || '', turn = s.search(TURN), at = x => x.words ? [...s.matchAll(new RegExp(x.words.source, 'gi'))].map(m => m.index) : [];
    const first = at(r), main = at(rate);
    return turn > 0 && first.length > 0 && main.length > 0 && Math.max(...first) < turn && Math.min(...main) > turn;
  }
  // Other illnesses the headline names, which this number leaves out
  function also(rate, text) {
    const names = new Set(B.usual.filter(r => !r.only && r.id !== rate.id && (r.kind || r.id) !== (rate.kind || rate.id) && ['changed', ''].includes(role(r, text)) && !cause(r, rate, text))
      .map(r => (r.kind || r.name).replace(/^(?:First|A) /, '').replace(/[,(].*$/, '').trim()).map(n => /^(?:[A-Z]{2}|Parkinson)/.test(n) ? n : n[0].toLowerCase() + n.slice(1)));
    return names.size && !rate.self && !rate.only && 'The headline also names ' + [...names].join(' and ') + ', and this number leaves that out.';
  }
  // "Over half the risk is tied to genetics"
  const SHARE_OF_RISK = /^\W*(?:(?:about|around|over|more than|nearly|almost|up to|roughly|at least) )?(?:half|(?:a|one|two|three)[- ](?:thirds?|quarters?|fifths?)|\d[\d.]*\s?(?:%|percent|per cent)) (?:of )?(?:the |a |all )?(?!(?:[\w-]+ ){0,3}?(?:higher|lower|greater|less|more|fewer|smaller|bigger|increased|reduced|elevated|rise|drop|cut|increase|reduction|decrease)\b)(?:[\w-]+ ){0,3}?risk\b.{0,70}?\b(?:is|are|comes?|may be|could be|can be|was)\b.{0,20}?\b(?:tied|due|explained|down to|linked|from|attribut\w+|genetic|inherited|heritable)\b/i;
  const MOVING = /\b(?:up|down|rose|ris(?:e|es|en|ing)|fell|fall\w*|climb\w*|jump\w*|surg(?:e|es|ed|ing)|soar\w*|drop\w*|plung\w*|doubl\w*|tripl\w*|increas\w*|decreas\w*|declin\w*|grew|grow\w*|shr[aiu]nk\w*|spik\w*|higher|lower|more|fewer|less|halv\w*|half|cut|chang\w*)\b/i;
  const TREND = ['This is a change over time, not a comparison of two groups of people.', 'Out of every 10,000 people, how many was it then, and how many is it now? What else changed in that time?', 'This is a change over time'];
  const SHARED = ['This gives a share of one group, with no other group to compare it with.', 'Who or what was counted, and how many? How many was it before, or in other groups?', 'Ask for the missing number'];
  const AMOUNTS = ['This is a change in an amount, not in how many people get ill.', 'How much is that in real units, and what did it start from? Compared with what? Would someone notice the difference?'];
  const ASK = 'Ask for the missing number';
  const LAB = /\b(?:in (?:the |a )?lab\b|in vitro|(?:lab|petri) dish(?:es)?|in (?:human |cancer |liver |brain )?cells\b)/i, ANIMAL = /\b(?:in|of|on) (?:[\d,]+ )?(?:[a-z]+ )?(mice|mouse|rats|monkeys|macaques|dogs|pigs|rabbits|hamsters|zebrafish|worms|flies|ferrets|primates|guinea pigs|sheep)\b|\b(mice)['\u2019]s?\b/i, HUMAN = new RegExp('\\b(?:' + (B.PEOPLE || 'people') + '|human\\w*)\\b', 'i');
  const TEST = /\b(?:tests?|mammogra\w+|scans?|screening|tools?|algorithms?|swabs?|AI|devices?|apps?|models?|detect(?:s|ed|ing|ion)?|diagnos(?:es?|ing|tic)|identif(?:y|ies|ied)|predict(?:s|ed|ing)?|spot(?:s|ted)?)\b/i;
  const RIGHT = /\b(?:accura(?:te|cy)|sensitivity|specificity)\b|\b(?:detect|catch|spot|identif|find|flag|predict|miss)\w*\s+(?:about |nearly |almost |up to |over |more than )?\d[\d.]*\s?(?:%|percent|per cent) of\b/i;
  // "AI spots 20% more breast cancers" finds more of them. It doesn't cause more
  const FINDER = '(?:AI|artificial intelligence|mammogra\\w+|tests?|testing|scans?|scanners?|screening|tools?|algorithms?|MRIs?|ultrasounds?|swabs?|software|apps?|devices?|technology|radiologists?|doctors|colonoscop\\w+|tomosynthesis)', FINDS = '(?:finds?|found|finding|spot(?:s|ted|ting)?|detect(?:s|ed|ing)?|catch(?:es|ing)?|caught|pick(?:s|ed|ing)? up|identif(?:y|ies|ied|ying)|flag(?:s|ged)?|uncover(?:s|ed)?)';
  const MORE_OF = '(?:\\d[\\d.]*\\s?(?:%|percent|per cent) (?:more|extra)|(?:twice|[\\w.]+ times) (?:as many|more))', MORE_FOUND = new RegExp('\\b' + FINDER + '\\b.{0,60}?\\b' + FINDS + ' (?:about |around |nearly |almost |up to |over |more than )*' + MORE_OF + '\\b|\\b' + MORE_OF + '\\b.{0,40}\\b' + FINDS + ' (?:by|with|using|through|in) (?:[\\w-]+ ){0,2}?' + FINDER + '\\b', 'i');
  // "Jumps 24% on the Monday after clocks change", "during these 3 hours of the day", "on hot days"
  const SOME_DAYS = /\b(?:in|during) the (?:first )?(?:hours|days|weeks|months) (?:just |right |immediately )?(?:after|before|following)\b|\b(?:christmas|new year['\u2019]?s) (?:eve|day)\b|\b(?:hours|time|times) of (?:the )?day\b|\b(?:very |extremely |extreme |really )?(?:hot|cold|hotter|colder|hottest|coldest|humid|smoky|smoggy|polluted|snowy|icy|high-pollution|bad[- ]air|smoke) (?:days?|nights?|weather|spells?|snaps?)\b|\b(?:heat ?waves?|extreme heat|cold snaps?|daylight savings?|full moons?)\b|\bclocks? (?:chang\w*|go(?:es)? (?:forward|back)|spring\w*|f[ae]ll\w*)|\bclock changes?\b|\bspring(?:s|ing)? forward\b|\bon (?:the )?(?:mon|tues|wednes|thurs|fri|satur|sun)day (?:after|before|following)\b|\bon (?:the )?days? (?:just |right )?(?:after|before|following|when|with)\b|\b(?:risks?|attacks?|strokes?|deaths?|crash\w*)\b(?:(?!\b(?:by|with|for|who|if|from|linked|tied)\b(?! \d)).){0,40}\bon (?:mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?|weekends?|weekdays|christmas|thanksgiving|new year\S*|super bowl|holidays)\b|\b(?:risks?|attacks?|strokes?|deaths?|cases)\b(?:(?!\b(?:by|with|for|who|if|when|from|of|after|linked|tied|thanks)\b(?! \d)).){0,40}\b(?:(?:higher|more|rises?|rising|rose|jumps?|spikes?|peaks?|climbs?|up|increases?|surges?|lower|drops?|falls?)\b(?:(?!\b(?:by|with|for|who|if|when|from|of|after)\b(?! \d)).){0,25})(?:in (?:the )?(?:early |late |mid-?)?(?:mornings?|afternoons?|evenings?)|at night(?! shift)|overnight|(?:at|over|around|during) (?:the )?(?:christmas|holidays?|new year\S*|thanksgiving)|(?:in|during) (?:the )?(?:cold(?:er)? |hot(?:ter)? |warm(?:er)? )?(?:winters?|summers?|spring|months))\b|\b(?:winters?|summers?|christmas|(?:the |winter )?holidays) (?:may |can |could )?(?:rais\w+|increas\w+|boosts?|doubles?|cuts?|lowers?)\b/i;
  // "Within a year of Covid" is how long the study followed people, not a change over the years
  const WITHIN = /\bwithin (?:about |just )?(?:an?|one|two|three|five|ten|\d+) (?:years?|decades?)\b(?= (?:of|after|from)\b|[^.]*$(?<=\b(?:likely|risks?|odds)\b.*))/gi;
  const SPELLS = /\b(?:(?:asthma|migraine|panic|gout|epileptic|vertigo) attacks|seizures|flare-?ups|hot flashes|nightmares|exacerbations|outbursts)\b/i;
  // One group's share: "affects 15% of adults", "68% remission rate"
  const ONE_GROUP = /\b(?:affect|hit|strike|impact|plague|afflict)\w*\s+(?:about |around |nearly |almost |up to |over |more than )*\d[\d.]*\s?(?:%|percent|per cent)|\b\d[\d.]*\s?(?:%|percent|per cent)\s+(?:of (?!(?:the |all |its |their )?(?:microplastics|plastics?|bacteria|germs|virus|viruses|waste|water|energy|land|calories))\b|(?:achiev|reach|contain|experienc|suffer|report|develop|surviv|respon|recover)\w*|(?:\w+ )?(?:remission|response|success|cure|recovery|survival)\b)/i;
  const PERSONS = (B.PEOPLE || 'people').replace('|cases', '') + '|gen ?[xz]|millennials|boomers|parents|families|households|hospitals|doctors|clinics|schools|companies|firms|inmates', WITH_IT = '(?: (?:with|who have) (?:[\\w\u2019\'-]+ ){0,6}?[\\w\u2019\'-]+)?', OF_PEOPLE = new RegExp('^\\W*(?:(?:about|around|nearly|almost|up to|over|more than|only|just|some|fewer than|less than) )*(?:\\d[\\d.]*\\s?(?:%|percent|per cent)|half|an? (?:third|quarter)|one[- ]third|two[- ]thirds|three[- ]quarters) of (?:[\\w.-]+ ){0,3}?(?:' + PERSONS + ')(?: (?:and|or) (?:[\\w.-]+ ){0,2}?(?:' + PERSONS + '))?' + WITH_IT + ' (?:sometimes|often|rarely|never|always|regularly|spen[dt]|own|eat|drink|take|took|sleep|skip|received?|feel|think|want|believe|know|meet|fail|lack|still|did\\w*|would|could|can|can\u2019t|have|has|had|are|were|may|report\\w*|say|suffer\\w*|live|don|do|use|get|got)\\b(?! (?:an? )?(?:higher|lower|more|less|greater))', 'i');
  const FOUND_IN = /\b(?:in|inside|for|among)\s+(?:about |around |nearly |almost |up to |over |more than )*\d[\d.]*\s?(?:%|percent|per cent) of (?!(?:the )?(?:time|cases))[a-z]/i;
  const BETTER = /\b(?:remission|respon(?:se|d|ded)|success\w*|cured?|cures|recover\w*)\b/i;
  // Percentages that aren't about how many people get ill, so no usual rate fits them
  function other(text) {
    const s = text || '', risky = /\b(?:risks?|odds|chances?|likely|likelihood)\b/i.test(s.replace(/\b(?:high|low)(?:er)?[- ]risk\b|\brisk factors?\b/gi, ' ')), animal = !HUMAN.test(s) && ANIMAL.exec(s), read = B.parse ? B.parse(s) : {};
    if (animal) return ['This was tested in ' + (animal[1] || animal[2]).toLowerCase() + ', not people. So it can\u2019t say how many people it would help or harm.', 'Has it been tested in people yet? How many people, and what happened?', 'Not tested in people'];
    if (read.problem === 'vaccine-autism') return [B.words.problems['vaccine-autism'], 'Which study does this come from, and how many children were in it? Did larger studies find the same thing?', 'No number for this one'];
    if (read.problem === 'rejected') return [B.words.problems.rejected, 'Who checked the claim, how many people did they study, and what did they find?', 'This claim is in doubt'];
    if (LAB.test(s)) return ['This was tested in a lab, not in people. So it can\u2019t say how many people it would help or harm.', 'Has it been tested in people yet? How many people, and what happened?', 'Not tested in people'];
    if ((TEST.test(s) && RIGHT.test(s) || /\baccuracy\b/i.test(s) && /\d\s?(?:%|percent|per cent)/.test(s)) && !risky) return ['This is about how often a test is right, not about how many people get ill.', 'Out of every 100 people the test says have it, how many really do? And how many people with it does the test miss?', 'This is about a test'];
    if (MORE_FOUND.test(s) && !risky) return ['This is about a test finding more of them, not about more people getting ill.', 'Out of every 10,000 people tested, how many more does it find? How many of those would have caused harm, and how many were false alarms?', 'This is about a test'];
    if (SOME_DAYS.test(s) && read.change && offered(s).some(r => role(r, s) !== 'none' && !/pregnanc|birth/.test(r.group))) return ['This is about certain hours, days or seasons, and the usual rates here count a whole year. So they would give a number that\u2019s far too big.', 'Out of every 100,000 people, how many does this happen to on an ordinary day, and how many at these times?', ASK];
    if (/\bgap\b/i.test(s) && !/\bsince (?:the )?(?:early |mid-?|late )?(?:19|20)\d\d/i.test(s) && !risky && read.change) return ['This is about the size of a gap between two groups, not about how many people get ill.', 'Out of every 10,000 people, how many is it in each group?', ASK];
    if (/\b(?:blamed for|responsible for|behind|caus(?:es?|ed|ing)|accounts? for|to blame for)\s+(?:about |around |nearly |almost |up to |over |more than )*\d[\d.]*\s?(?:%|percent|per cent) of\b/i.test(s) && !risky && offered(s).some(r => !r.habit && role(r, s) !== 'none')) return ['This is an estimate of a share of cases. It doesn\u2019t say how many people get ill.', 'How was that share worked out? Out of every 10,000 people, how many get it with this, and how many without it?', ASK];
    if (OF_PEOPLE.test(s) && (s.match(/\d\s?(?:%|percent|per cent)/gi) || []).length <= 1 || /^\W*(?:\w+ ){0,2}(?:half|\d[\d.]*\s?(?:%|percent|per cent)) of .{3,60} (?:surveyed|polled)\b/i.test(s) && !risky) return SHARED;
    const itself = !read.change && read.problem === 'direction' && /\b(?:an?|have|has|had|the|at|face|about) (\d[\d.]*)\s?(?:%|percent|per cent) (?:lifetime |yearly |annual |overall )?(?:risk|chance) of\b(?!.*\b(?:increase|reduction|drop|rise|higher|lower|more|less)\b)/i.exec(s);
    if (itself) return ['This gives the risk itself, ' + itself[1] + ' in every 100. So the starting number isn\u2019t missing here.', 'Over how long is that, and for which people? What changes it?', 'This gives the risk itself'];
    if (/\b(?:found|discovered|detected|present|lurking|hiding)\b/i.test(s) && FOUND_IN.test(s) && !risky && !/\b(?:higher|lower|fewer)\b/i.test(s)) return SHARED;
    if (/(?:%|percent|per cent) (?:fewer|less|more) (?:[\w-]+ ){0,2}(?:cells|neurons|nerve endings|connections|synapses|markers|receptors)\b/i.test(s) && !risky) return AMOUNTS;
    if (!read.change && /^(?:direction|share|no-change)$/.test(read.problem) && (read.problem === 'share' || ONE_GROUP.test(s) || FOUND_IN.test(s)) && !risky) return BETTER.test(s) ? ['This is the share of one group that got better. It doesn\u2019t say how many would have got better without this.', 'Out of every 100 people who didn\u2019t get it, how many got better? How many people were in the study?', ASK]
      : SHARED;
    if (/\b(?:remov|kill|block|clear|destroy|eliminat|absorb|neutrali[sz])\w*\s+(?:about |nearly |almost |up to |over |more than )?\d[\d.]*\s?(?:%|percent|per cent) of\b/i.test(s) || !risky && /\b(?:doubl|tripl|halv)\w* (?:the |their |your )?(?:\w+ ){0,2}(?:levels?|amounts?)\b/i.test(s)) return AMOUNTS;
    if (/^\W*(?:an? |nearly |almost )?\d[\d.,]*\s?(?:%|percent|per cent) (?:explosion|surge|jump|spike|rise|increase|drop|decline|fall) in\b/i.test(s) && !/\b(?:risks?|odds|linked|tied|study|trial|after|with|for|from|among|thanks|due|who)\b/i.test(s)) return TREND;
    if (/\b(?:uptake|turnout|attendance|coverage|vaccination rates?) (?:has |have |is |are )?(?:falls?|fell|fallen|falling|drops?|dropped|down|up|ris(?:es|en|ing)|rose|plung\w+|slump\w*|slips?|slipped|climb\w*)\b/i.test(s) && !risky) return TREND;
    // "Peanut allergies drop 43% after new feeding advice": before and after, not with and without
    if (read.change && !risky && /^[^:,;]*\b(?:drop(?:s|ped)?|f[ae]ll(?:s|en)?|plunge[sd]?|plummet(?:s|ed)?|decline[sd]?|rise[sn]?|rose|jump(?:s|ed)?|climb(?:s|ed)?|down|up)\b[^:,;]*\bafter (?:the |a |an )?(?:[\w-]+ ){0,3}?(?:rules?|advice|guidance|guidelines?|recommendations?|rollout|lockdowns?|pandemic)\b/i.test(s)) return TREND;
    if (SHARE_OF_RISK.test(s)) return ['This says how much of the risk comes from one cause. It doesn\u2019t say how big the risk is, or that it went up or down.', 'Out of every 10,000 people, how many does this happen to? And how was that share worked out?', 'This is a share of the risk'];
    if (/\bneeds? (?:about |only |just )?(?:half|twice|double|\d+ times) as much\b/i.test(s)) return AMOUNTS;
    if (B.own && read.change && !/\brisks?\b/i.test(s) && !/\bsurviv/i.test(s) && B.own.good(s)) return /\b(?:quit\w*|cessation|smoke-free|stop\w*)\b/i.test(s) ? ['This is about people who quit, and the usual rates here count how many get ill.', 'Out of every 100 people, how many quit with it, and how many quit without it? How long did they stay off?', ASK]
      : ['This is about getting better, and the usual rates here count how many get ill.', 'Out of every 100 people, how many got better with it, and how many got better without it?', ASK];
    const spell = !risky && read.change && SPELLS.exec(s);
    if (spell) return ['This counts ' + spell[0].toLowerCase() + ', and one person can have many. So it isn\u2019t how many people get ill.', 'In a year, how many ' + spell[0].toLowerCase() + ' did people have with it, and how many without it?', ASK];
    if (/\bslow(?:s|ed|er|ing)?\b.{0,60}\b(?:decline|progress\w*|growth|spread|aging|ageing|loss|worsening)\b|\b(?:decline|progress\w*|growth|aging|ageing) (?:is |was )?slow\w*/i.test(s)) return ['This is about how fast something gets worse, not about how many people get it.', 'How much slower is that, in months? Would someone notice the difference?'];
    if (/\b(?:as|after) (?:[\w-]+ ){1,3}(?:cases|rates|deaths|diagnoses) (?:rise|rose|surge|soar|jump|climb|fall|fell|drop)\w* (?:by )?(?:about |nearly |almost |over )?\d/i.test(s) && read.change) return TREND;
    if (MOVING.test(s) && !/\b(?:more|less|as) (?:often|likely|common)\b.*\bthan (?!in\b|ever\b|before\b|it\b|they\b|a )/i.test(s) && /\b(?:since (?:the )?(?:early |mid-?|late )?(?:19|20)\d\ds?|between (?:19|20)\d\d and (?:19|20)\d\d|from (?:19|20)\d\d to (?:19|20)\d\d|(?:over|in) the (?:past|last) (?:\w+ )?(?:years?|decades?|months?)|over (?:two|three|four|five|\d+|several) decades|by 20[2-9]\d|(?:is|are) (?:declining|falling|rising|climbing|dropping|increasing|growing) (?:overall|nationwide|nationally|worldwide|fast|in the US)|in (?:just |only |under |less than |about )?(?:a|one|two|three|five|ten|\d+) (?:years?|decades?|months?)|(?:this|last) year|year over year|(?<!\bfor )(?:a|per|each|every) (?:year|decade)(?! (?:on|later|after|before|from)\b))\b/i.test(s.replace(WITHIN, ' ')) && !/\b(?:cups?|times|servings?|hours?|days?|drinks?|visits?|shots?) (?:a|per|each|every) year\b/i.test(s) && !/\b(?:users|takers|drinkers|eaters|smokers|walkers|runners|sleepers|people who \w+|those who \w+) (?:had|have|saw|were|are|faced?)\b/i.test(s) && !/\b(?:study|trial|linked|cuts?(?! (?:in|by) half)|lowers?|raises?|reduces?|tied)\b|\bwith (?:a |an |the |new |daily )*(?:[a-z]+ ){0,2}?(?:programs?|diets?|drugs?|pills?|vaccines?|shots?|treatment|therapy|screening|exercise|statins?|aspirin)\b/i.test(s)) return TREND;
    if (/\b(?:cases|infections|deaths|rates?|outbreaks?|diagnoses)\b (?:\w+ ){0,2}?(?:doubl\w+|tripl\w+|quadrupl\w+|surg\w+|soar\w*|spik\w+|jump\w*|hit)\b/i.test(s) && /\b(?:in|since|from) (?:19|20)\d\d\b/i.test(s)) return TREND;
    // "Covid cases plummet 83% among staff despite vaccine hesitancy"
    if (read.change && /^[^:,;]*\b(?:cases|infections|deaths|hospitali[sz]ations|diagnoses|rates?) (?:up|down|rose|rise|fell|fall|climb(?:ed)?|jump(?:ed)?|surged?|soar(?:ed)?|drop(?:ped)?|plunged?|plummet(?:ed)?|doubled?|tripled?)\b.*\bdespite\b/i.test(s) && !/\b(?:study|trial|after|with|linked|tied|than|on|taking|using|who|whose|given|getting|from|thanks|treated|vaccinated|users?|takers?|drinkers?|eaters?|patients?)\b/i.test(s)) return TREND;
    // "Deaths up 50% in Texas" and "Skin cancer up 27% in Gen Z" name nothing that did it, and no second group
    const moved = '(?: rates?| numbers| cases| diagnoses)?(?: (?:among|in|for) (?:(?:young|older|US|American|high school) )?[a-z]+)? (?:is |are |has |have )?(?:nearly |almost |more than |about |roughly )?(?:up|down|rose|ris(?:e|es|en|ing)|fell|fall(?:s|en|ing)?|climb(?:s|ed)?|jump(?:s|ed)?|surge[sd]?|soar(?:s|ed)?|drop(?:s|ped)?|plunge[sd]?|doubled?|tripled?)\\b';
    const counted = new RegExp('^[^:,;]*\\b(?:deaths?|mortality|cases(?: of [a-z]+(?: [a-z]+)?)?|infections|hospitali[sz]ations|hospital stays|diagnoses|rates?)' + moved, 'i').test(s) || new RegExp('^(?:[a-z-]+ ){0,3}(?:cancers?|syphilis|measles|gonorrhea|chlamydia|diabetes|obesity|autism|asthma|dementia|strokes|heart attacks|concussions|allergies|anxiety|depression)' + moved, 'i').test(s);
    if (counted && !/\b(?:after|thanks|due|from|linked|tied|with|without|than|versus|vs|who|whose|study|trial|risk|on|when|where|users?|takers?|drinkers?|eaters?|smokers?|vaccinated|treated|patients?|workers?|taking|using|getting|given|eating|drinking|[a-z]+(?:cycline|mab|tide|pril|statin|sartan|prazole|vir|cillin))\b/i.test(s)
      && !/\b(?:in|among) (?!the\b|a\b|\d|[A-Z]|adults?\b|teens?\b|teenagers|children|kids|babies|women|men|girls|boys|young|older|white|millennials|seniors)[a-z]+/.test(s) && !/\b(?:kids|children|babies|teens|teenagers|women|men|girls|boys|adults|people|students) (?:near|of|living|exposed|born|raised|fed|from|by|under (?!\d)|[a-z]+ing)\b/i.test(s)) return TREND;
    // A habit or a count of cases that went up or down, with nothing named that did it
    if (/\b(?:vaping|smoking)\b(?: rates?| use)? (?:is |has |have )?(?:up|down|fall(?:s|en)?|fell|ris(?:es|en|ing)|rose|drop(?:s|ped)?|climb(?:s|ed)?|jump(?:s|ed)?|surg(?:es|ed)|plung(?:es|ed))\b/i.test(s) && !/\b(?:after|ban\w*|law|tax\w*|program|thanks|linked|risk|when|where|with)\b/i.test(s)
      || /\b(?:rates?|cases|deaths?|numbers)\b (?:\w+ ){0,3}?(?:up|down|fell|fall(?:s|en)?|rose|ris(?:es|en)|drop(?:s|ped)?|climb(?:s|ed)?|jump(?:s|ed)?)\b.*\bover (?:\w+ )?(?:years?|decades?)\b/i.test(s) && !/\bwith (?:a |an |the |new |daily )*(?:[a-z]+ ){0,2}?(?:programs?|diets?|drugs?|pills?|vaccines?|shots?|treatment|therapy|screening|exercise|statins?|aspirin)\b/i.test(s)) return TREND;
    if (/\b(?:surviv\w*|liv(?:e|es|ed)|life)\b.{0,30}\blonger\b(?<!\b(?:risk|risks|cases|rates?|odds)\b.*)|(?:%|percent) more years\b|\blonger (?:survival|li(?:fe|ves))\b|\b(?:doubl|tripl|extend|length|increas|boost|rais|add)\w* (?:\w+ ){0,2}?(?:lifespans?|life expectancy)\b|\b(?:lengthens?|extends?|prolongs?) (?:survival|li(?:fe|ves))\b/i.test(s)) return ['This is about how much longer people lived, not how many got ill.', 'How many more months is that, and how long did people live without it?'];
    // "Sepsis twice as deadly as heart attack" compares people who already have them
    if (/\b(?:as (?:deadly|lethal|fatal) as|(?:deadlier|more (?:deadly|lethal)) than)\b/i.test(s) && !risky) return ['This compares how many people die once they have it, not how many people get it.', 'Out of every 100 people with each one, how many die? Over how long?', ASK];
    if (/\bsurviv(?:al|es?|ed|ing)\b/i.test(s) && !/\b(?:cancer|stroke|heart attack|sepsis)? ?survivors?\b/i.test(s) && !/\b(?:risk|odds|chances?) of (?!surviv|dying|death)|\b(?:death|dying|mortality) risk\b/i.test(s)) return ['This is about how many people live, and the usual rates here count how many get ill.', 'Out of every 100 people with it, how many are alive 5 years later? How many is that without this, or before the change?'];
    // "Cuts weight by 15%", "boosts strength 8%"
    if (B.isAmount && !read.change && B.isAmount(s)) return AMOUNTS;
    return null;
  }
  // Deaths among people who are already ill. Everyone's rate is far too low for them
  const ILL_WITH = /^(?:type [12] )?(?:diabetes|cancer|dementia|alzheimer\S*|copd|heart failure|kidney disease|liver disease|hypertension|stroke|ms|hiv|sepsis):|\b(?:contralateral|hospitali[sz]ed)\b|\bin (?:[\w-]+ ){0,4}(?:cirrhosis|carcinoma|myeloma|hepatitis|fibrosis|shock|tuberculosis|dialysis|liver disease|kidney disease|heart failure|sepsis|copd|als)\b|\b(?:patients?|survivors?|diagnosed|relapsed|refractory|metastatic|(?:first|second|third|front)[- ]?line|progression(?:[- ]free)?[- ]or[- ]death)\b|\bphase (?:[123]|I{1,3})\b(?!.*\b(?:vaccin\w*|shots?)\b)|\b(?:people|adults|those|women|men) (?:with|who have|living with) (?:[\w'\u2019-]+ ){0,3}?(?:cancers?|disease|diabetes|dementia|failure|covid\S*|strokes?|asthma|depression|obesity|hiv|aids|conditions?|illness\w*|disorders?|syndrome|arthritis|hypertension|high blood pressure|sepsis|copd|epilepsy|ms|lupus|parkinson\S*|alzheimer\S*|schizophrenia|cirrhosis)\b|\b(?:cancer|tumou?r|leukemia|lymphoma|heart failure|stroke|sepsis|covid\S*|diabetes|dementia|kidney disease) (?:drugs?|pills?|therap\w+|treatments?|chemo\w*|surgery|trial)\b/i;
  // "Blood thinner cuts stroke risk by 64% in people with atrial fibrillation" starts from people with atrial fibrillation,
  // and they have far more strokes than everyone. "Stroke risk is higher in people with it" starts from people without it
  const GROUP_ILL = new RegExp('\\b(?:cut(?:s|ting)?|lower(?:s|ed|ing)?|reduc(?:es?|ed|ing)|slash(?:es|ed)?|halv(?:es?|ed|ing)|prevent(?:s|ed)?|rais(?:es?|ed|ing)|increas(?:es?|ed|ing)|doubl(?:es?|ed|ing)|tripl(?:es?|ed|ing)|boost(?:s|ed)?|ups)\\b(?! (?:by|in|among|for|when|after|to|if|as)\\b| (?:about |around |nearly |almost |up to )?\\d).{3,80}?\\b(?:in|among|for) (?:[\\w-]+ ){0,4}?(?:(?:people|adults|patients|wom[ae]n|m[ae]n|those|children|kids|teens) (?:with|who have|living with) |patients\\b|survivors\\b|(?:high-risk|at-risk) )', 'i');
  const ILL_GIVEN = /\b(?:patients|(?:people|adults|wom[ae]n|m[ae]n|those) with (?:[\w-]+ ){1,4}?)\s*(?:who (?:took|take|got|get|used?|received?|were given)|on|given|taking|treated with|using) /i;
  function worse(rate, text) {
    const s = text || '', m = rate.kind !== DEATH && !rate.self && !rate.only && (GROUP_ILL.test(s) || ILL_GIVEN.test(s));
    return !!m && SICK.test(s) && !COMMON.test(s) && !/\b(?:vaccin\w*|shots?|jabs?)\b/i.test(s);
  }
  // "Cuts heart attack risk by 23% after a heart attack": these people already had one, and the usual rate is for everyone.
  // The illness is named twice, once for who they are and once for what changed
  function again(rate, text) {
    if (!rate.words || rate.only || rate.self || rate.habit || rate.kind === DEATH) return false;
    const s = text || '', source = rate.kind === 'A blood clot' ? '\\b(?:blood )?clots?\\b' : rate.words.source, ill = '(?:' + source + ')', HAD = '(?:an? |the |their |your |his |her |its )?(?:(?:previous|prior|past|recent|first|earlier|initial|recurrent|one|major|mild|suffering|having|surviving) (?:an? )?)*';
    const many = (s.match(new RegExp(source, 'gi')) || []).length;
    if (/\bsecondary prevention\b/i.test(s)) return true;
    if (many < 2 && !/\bwho (?:have |had )?(?:already |previously )?(?:broke|broken|fractured) (?:an? |their )?hips?\b/i.test(s)) return false;
    return new RegExp('(?:\\bafter |\\bfollowing |(?<!family )\\bhistory of |\\b(?:previous|prior|past|earlier|recent|one) |(?<!\\b(?:of|prevents?) (?:an? |the )?)\\bfirst |(?<!\\b(?:linked|associated|tied|parents?|mothers?|moms|fathers?|siblings?|relatives?|family) )\\b(?:with|who|already|previously) (?:(?:have|has|had|already|previously|just|once|ever|survived|suffered) )*|\\b(?:treated|drugs?|pills?|thinners?|medicines?|medications?) for )' + HAD + ill + '(?![\\s-]+(?:genes?|mutations?|risks?|vaccin\\w+|shots?|jabs?|tests?|scans?|screening|drugs?|season|prevention|programs?|education|awareness|warnings?|campaigns?|wards?|units?))|\\bpost[- ]' + ill + '|' + ill + '[\\s-]+(?:survivors?|patients?|sufferers?|remission)\\b|\\bbroken? (?:an? |their )?hips?\\b', 'i').test(s);
  }
  // “ADHD linked to 70% higher risk of death” starts from people without ADHD
  const SUBJECT = /^(?:[\w'\u2019-]+ ){1,4}?(?:(?:is |are |may |can |could |might )?(?:linked|tied|associated|rais\w*|increas\w*|doubl\w*|tripl\w*|boosts?|ups))\b/i;
  const TREATED = /\b(?:drugs?|pills?|treatments?|therap\w+|surgery|transplants?|medicines?|medications?|chemo\w*|trial)\b/i;
  // "Cuts risk of death by 44% in lung cancer trial"
  const studied = (r, s) => !!r.words && [...s.matchAll(new RegExp(r.words.source, 'gi'))].some(m => /\b(?:in|with|among|for|after)\s+(?:[\w-]+\s+){0,3}$/i.test(s.slice(0, m.index)) && !/\b(?:or|and|from|of)\s+(?:[\w-]+\s+){0,1}$/i.test(s.slice(0, m.index)));
  const ill = (rate, s) => rate.kind === DEATH && (ILL_WITH.test(s) || !/\b(?:vaccin\w*|shots?|jabs?|boosters?|screening|tests?|scans?)\b/i.test(s) && B.usual.some(r => !r.habit && r.kind !== DEATH && ((!SUBJECT.test(s) || TREATED.test(s)) && role(r, s) === 'who' || studied(r, s)))) && !/\b(?:with|who have) .{2,40}? (?:have|had|face[sd]?|are|were|at)\b.*\b(?:higher|more|twice|double|times)\b/i.test(s);
  const STEP = /\b(?:each|every|per)\s+(?:(?:extra|additional|daily|weekly|single)\s+)?(?:drinks?|glass|servings?|cups?|slices?|cigarettes?|hours?|cans?|portions?)\b(?! (?:a|per|each|every) (?:day|week))|\bfor every\b(?! \d[\d,]* (?:people|adults|patients|women|men|children))/i;
  const FADING = /\b(?:mild )?cognitive (?:impairment|decline)\b/i;
  // "Almost 5 times", "more than double": the word, when it goes with the size of the change and not with "three times a week"
  const ROUGHLY = /\b(more than|over|at least|almost|nearly|close to|just under|just over)\s+(?:an? |one[ -])?(?:(doubl\w+|twice)|(tripl\w+)|(quadrupl\w+)|(halv\w+|half)|(two[ -]thirds)|(three[ -]quarters)|(third)|(quarter)|(fifth)|(\d[\d.]*)\s?(?:%|percent|per cent)|(\d[\d.]*|two|three|four|five|six|seven|eight|nine|ten)(?:\s|-)?(?:times|x\b|fold))(?! (?:an?|per|each|every|daily|weekly) ?(?:day|week|month|year|night|hour)?\b)/gi, SIZES = [100, 200, 300, 50, 66.7, 75, 33.3, 25, 20];
  function roughly(text, change) {
    for (const m of (text || '').matchAll(ROUGHLY)) {
      const k = m.slice(2, 11).findIndex(Boolean), n = m[12] && (+m[12] || NUMBERS.indexOf(m[12].toLowerCase())), size = k >= 0 ? SIZES[k] : m[11] ? +m[11] : (n - 1) * 100;
      if (Math.abs(size - Number(change)) < 1) return m[1].toLowerCase();
    }
    return '';
  }
  // "In midlife and beyond", "over 50": one age band can't stand for everyone older
  function beyond(rate, text) {
    const who = about(text);
    if (!who || who[0][1] !== 120 || otherAge(rate, text)) return '';
    return rate.kind === DEATH ? rate.ages[1] < 80 && 'The headline covers older people too, and this rate is only for ' + rate.group + '. The risk of dying is much higher at older ages.'
      : rate.ages[0] - who[0][0] >= 10 && 'The headline is about ' + who[1] + ', and this rate is only for ' + rate.group + '. Theirs could be very different.';
  }
  // The usual rate counts people who already have these, and there are a lot of them
  const COMMON = /\b(?:obes(?:e|ity)|overweight|high cholesterol|high blood pressure|hypertension|hearing loss|gum disease|eczema)\b/i;
  // What to know before trusting the number, for this headline and this rate
  function cautions(rate, text, trial, odds) {
    const counted = (rate.sexes ? rate.whole : rate).group, held = COMMON.exec(text || ''), often = held && !DRUG.test(text) && !rate.words?.test(held[0]) && /^higher/.test((B.parse ? B.parse(text) : {}).direction) && held[0].toLowerCase();
    const s = text || '', rough = roughly(s, B.parse ? B.parse(s).change : null);
    return [
      !rate.only && !named(s).includes(rate.whole || rate) && 'The headline doesn\u2019t name this illness, so check that it\u2019s the right one.',
      otherAge(rate, s),
      rate.kind === DEATH && !about(s) && 'The headline gives no ages, and the risk of dying changes a lot with age.',
      ill(rate, s) && 'The headline is about people who are already ill. Their risk of dying is likely higher than this rate.',
      !/\bdeath\b/.test(rate.illness) && /\b(?:deaths?|deadly|dies?|dying|died|fatal|mortality|kills?)\b/i.test(s) && 'The headline mentions deaths. This rate counts people who get it, not people who die.',
      often && 'Many people have ' + (/^(?:obes|overw)/.test(often) ? 'obesity or are overweight' : /chol/.test(often) ? 'high cholesterol' : /hyper/.test(often) ? 'high blood pressure' : often) + ', and the usual rate already counts them, so the real number is probably smaller.',
      !often && rate.kind !== DEATH && (SICK.test(s) || /\b(?:after|following) (?:an? |their |having )*(?:first |recent )?(?:heart attack|stroke|cancer|sepsis|transplant|heart surgery)\b/i.test(s)) && 'The headline is about people who may already be at higher risk, so the real numbers could be larger.',
      against(s) && against(s).both && !sexOf(rate) && 'The headline compares women with men, and this rate counts both.',
      !against(s) && !sexOf(rate) && WOMEN.test(s) !== MEN.test(s) && !/\b(?:child\w*|kids?|bab(?:y|ies)|infants?|newborns?|offspring|birth)\b/i.test(s) && !(rate.ages[1] <= 19 && /\b(?:pregnan\w+|mothers?|moms?)\b/i.test(s)) && /\b(?:people|adults|children|young people|babies|teenagers|8-year-olds)\b/.test(rate.group) && !rate.each && 'The headline is about ' + (WOMEN.test(s) ? 'women or girls' : 'men or boys') + ', and this rate counts everyone.',
      also(rate, s),
      rate.words && !/^(?:flu-hospital|rsv)/.test(rate.id) && new RegExp('\\b(?:severe|advanced|aggressive|fatal|deadly) (?:' + rate.words.source + ')', 'i').test(s) && 'The headline is about the worst cases, and this rate counts every case, so the real number is smaller.',
      /^dementia/.test(rate.id) && /\balzheimer/i.test(s) && !/\bdementias?\b/i.test(s) && 'This rate counts every kind of dementia, not only Alzheimer\u2019s, so the number for Alzheimer\u2019s alone is smaller.',
      /^dementia/.test(rate.id) && FADING.test(s) && 'The headline also names ' + FADING.exec(s)[0].toLowerCase() + ', and this number leaves that out.',
      beyond(rate, s),
      !about(s) && !rate.only && (/^(?:heart-failure-older|dementia|parkinsons-older|hip-fracture|flu-hospital)$/.test(rate.id) ? 'The headline gives no ages, and this rate is only for ' + counted + '. It\u2019s far less common in younger people.' : rate.id === 'heart-disease-death' && 'The headline gives no ages, and this risk climbs steeply with age.'),
      /\bby (?:about |around |nearly |up to )?\d[\d.]*\s?(?:%|percent|per cent) (?:a|per|each|every) year\b(?! (?:on|later|after|before)\b)/i.test(s) && 'The percentage is for each year, so it adds up over several years.',
      STEP.test(s) && 'The percentage is for each step the headline names, not for the whole habit.',
      rough && 'The headline says \u201c' + rough + ',\u201d but this number uses the figure as if it were exact.',
      rate.lifetime && /\b(?:vaccin\w*|shots?|jabs?)\b/i.test(s) && !PILL_USERS.test(s) && !/^higher/.test((B.parse ? B.parse(s) : {}).direction) && 'A vaccine can protect for many years, so one year shows only a small part of it.',
      rate.habit !== 'smoke' && /\bsmok(?:ers?|ing)\b|\b(?:who|you|never|ever|people|women|men|adults|teens|parents|mothers|moms) smoked?\b|\bsecond-?hand smoke\b/i.test(unlike(s)) && !/\b(?:quit\w*|stop\w*|giving up)\b/i.test(s) && (rate.ages[1] <= 19 && !/\b(?:teens?|teenagers|students|youth)\b/i.test(s) ? 'The usual rate already counts children who live with people who smoke, so' : 'The usual rate already counts people who smoke, so') + ' the real numbers could be quite different.',
      rate.habit !== 'smoke' && /\b(?:quit\w*|stop\w*|giv\w+ up) (?:smoking|cigarettes)\b|\bsmokers? who (?:quit|stop\w*|gave up)\b|\bsmoking cessation\b/i.test(s) && 'The headline starts from people who smoke. Their risk is higher than this usual rate, so the real numbers could be larger.',
      /\b(?:since (?:the )?(?:early |mid-?|late )?(?:19|20)\d\d|(?:over|in) the (?:past|last) (?:\w+ )?(?:years|decades?))\b/i.test(s) && 'This looks like a change over the years, which can have many causes.',
      !trial && !rate.sexes && 'The headline doesn\u2019t say it was a randomized trial, so this may be a link, not a cause.',
      !odds && rate.count[1] / rate.per >= .1 && 'If the study measured odds, the real difference is smaller.'
    ].filter(Boolean).join(' ');
  }
  /*
   * Something to send back to whoever shared the headline: the number, whose rate it is, every caution on the page,
   * the source and a link that opens the same headline here.
   */
  function reply(card, rate, text, care, link) {
    return ['\u201c' + String(text).trim().replace(/[.\s]+$/, '') + '\u201d', card.title.replace(/, that means$/, '') + ', that\u2019s ' + card.number + ' ' + card.unit.replace(/\.$/, '') + ' (' + card.pair.replace(/\.$/, '') + '). ' + rate.serious,
      'That\u2019s the usual rate, not this study\u2019s own number.' + (care ? ' ' + care : ''), 'It\u2019s about groups of people, so don\u2019t start or stop a medicine because of it.', 'Source: ' + rate.source + ', ' + rate.url, link && 'Check a headline: ' + link].filter(Boolean).join('\n\n');
  }
  // How much of the city that is. A tenth of a person can't be a window, so it says so.
  function windows(gap) {
    const [a, b] = gap;
    if (Math.abs(a - b) < 1e-9 && a >= 3) return 'That\u2019s about ' + whole(a) + ' of the city\u2019s 10,000 windows.';
    return b < 1 ? 'In this city of 10,000 that\u2019s less than one window.' : Math.floor(a + 1e-9) === Math.ceil(b - 1e-9) ? 'That\u2019s ' + whole(a) + ' of the city\u2019s 10,000 windows.'
      : 'That\u2019s ' + whole(Math.floor(a + 1e-9)) + (Math.ceil(b - 1e-9) - Math.floor(a + 1e-9) === 1 ? ' or ' : ' to ') + whole(Math.ceil(b - 1e-9)) + ' of the city\u2019s 10,000 windows.';
  }
  // Smoking changes these two so much that one rate for everyone can't stand for either group
  // Most people already wear a seat belt, and the crash rate counts everyone
  const belted = (rate, text) => /^car-crash/.test(rate.id) && SAFETY.test(text || '');
  const unlike = text => (text || '').replace(/\b(?:as (?:\w+ )?(?:as|much as)|equal to|equivalent (?:to|of)|like|same as|worse than|on par with|comparable to|similar to) (?:smoking |having )?(?:\w+ |\d+ )?(?:cigarettes?|smoking)\b.*$/i, '');
  const smoked = (rate, text) => (rate.id === 'lung-cancer' || rate.kind === DEATH) && /\b(?:smok\w*|non-?smok\w*|cigarettes?|vap(?:es?|ing|ers?)|tobacco)\b/i.test(unlike(text));
  const api = B.usually = { work: usually, named, offered, question, plainly, cautions, ill, windows, span, shown, about, otherAge, clear, role, again, worse, other, sides, against, twin, pair, split, brief, mixed, alike, dies, apart, reply, STORY };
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
    const one = r => [r.name, b => pick(r, b)], people = r => r.kind === 'Asthma' ? one(r) : [r.group[0].toUpperCase() + r.group.slice(1), b => pick(r, b)];
    // Several rates for one illness share a button, which then asks whose
    const group = kind => show((kind === 'Asthma' && close.some(r => r.kind === kind) ? close : rates).filter(r => r.kind === kind).map(people), kind + '. Pick the people closest to the headline\u2019s.', true, true);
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
      $('usual-list').hidden = false; text('usual-other', 'Pick something else');
      $('usual-other').hidden = !few; $('usual-out').hidden = true; $('usual-say').hidden = false;
      if (pressed) $('usual-list').firstChild.focus({ preventScroll: true });
    }
    const mine = ['Mine isn\u2019t listed', without], change = now.size || now.change + '% ' + now.direction + (/odds/.test(now.direction) ? '' : ' risk');
    show(close.length ? all.slice(0, 1).concat([mine], all.slice(1)) : [mine].concat(all), 'See what ' + change + ' would mean at the usual rate. Pick what the headline is about.');
    text('usual-title', now.change ? 'How common is it normally?' : 'Ask for the missing number');
    
    for (const el of $('usual-out').parentNode.querySelectorAll('[data-works]')) el.hidden = true;
    $('usual-ask').hidden = !now.ask;
    now.people(DARK);
    if (/\bsuicid\w*/i.test(now.text || '') || B.own.crisis(now.text)) {
      without(null);
      for (const el of $('usual-out').parentNode.querySelectorAll('[data-always]')) el.hidden = el.id !== 'usual-med' || !DRUG.test(now.text); // stopping a medicine alone can be dangerous
      text('usual-title', 'No number for this one');
      text('usual-not', B.words.problems.crisis);
      return;
    }
    const not = other(now.text);
    if (not) { without(null); text('usual-title', not[2] || 'This one isn\u2019t a risk'); text('usual-not', not[0]); text('usual-question', said(String(now.text).trim().replace(/[.\s]+$/, '')) + not[1]); return; }
    if (!now.change) { without(null); return; }
    if (now.fresh) return;
    if (!top) { without(null); $('usual-list').hidden = true; $('usual-other').hidden = false; text('usual-other', 'See the illnesses it knows'); text('usual-title', 'Ask for the missing number'); return; }
    // A headline that names its illness gets its answer at once. Other rates for the same illness stay beside it.
    const same = top.only || !top.kind ? [top] : close.filter(r => r.kind === top.kind);
    show(same.map(same.length > 1 ? people : one), same.length > 1 ? (top.kind || top.name) + '. How common it is depends on who you count, so pick the people closest to the headline\u2019s.' : 'Baseline has one rate that might fit. Check who it counts before you use it.', true);
    if (clear(top, now.text) || smoked(top, now.text) || role(top, now.text) === 'dead' || ill(top, now.text)) pick(top, near[0]);
  };
  const SHARE = /(?:^|\b(?:nearly|almost|about|over|more than) )(?:\d+(?:\.\d+)?(?:%| percent)|(?:\d+|one|two|three|half) (?:in|out of) (?:\d+|four|five|ten)|half) (?:of )?[a-z]/i;
  const said2 = s => s[0].toUpperCase() + s.slice(1);
  function only(button) {
    for (const b of $('usual-list').children) { b.setAttribute('aria-pressed', b === button); b.hidden = b !== button && !near.includes(button); }
    $('usual-other').hidden = !button; $('usual-say').hidden = true; $('usual-out').hidden = false;
  }
  // No rate to use. The question is still worth asking, and the medicine is still not one to stop.
  function without(button) {
    only(button);
    for (const el of $('usual-out').parentNode.querySelectorAll('[data-works]')) el.hidden = !el.hasAttribute('data-always');
    $('usual-not').hidden = false;
    const left = !named(now.text).length && offered(now.text).find(r => !/^(?:none|who)$/.test(role(r, now.text || '')) && (role(r, now.text || '') === 'changed' || !offered(now.text).some(x => x.kind === r.kind && !apart(x, now.text || ''))) && apart(r, now.text || ''));
    const listed = !button && !left && !named(now.text).length && offered(now.text).find(r => role(r, now.text || '') === '');
    text('usual-not', now.change ? (/\b(?:whooping cough|pertussis)\b/i.test(now.text || '') ? 'Whooping cough swings too much from year to year to have a usual rate.' : button ? 'Baseline has no usual rate for it.' : left ? 'Baseline\u2019s usual rate for ' + left.illness + ' counts ' + (left.lifetime ? left.group + ' of all ages' : left.group) + ', so it doesn\u2019t fit this headline.' : listed ? 'The list has a usual rate for ' + listed.illness + ', in ' + listed.group + '. Baseline can\u2019t tell if that\u2019s what this percentage is about.' : /\b(?:(?:die[sd]?|dying|deaths?) (?:from|of) cancer|cancer (?:deaths?|mortality))\b/i.test(now.text || '') ? 'Baseline\u2019s usual rate for cancer counts people who get it, not people who die of it.' : 'Baseline couldn\u2019t match this headline to one of its usual rates. Look in the list, in case it\u2019s there by another name.') + (/^higher/.test(now.direction) && (B.isGood(now.text || '') || B.own && B.own.welcome(now.text || '')) ? ' ' + said2(nearly(true)) + (/as many$/.test(nearly(true)) ? ' as what?' : ' than what?') + ' Ask how common it is without this.' : /^higher/.test(now.direction) ? ' If it\u2019s rare, ' + nearly(true) + ' can still be rare, so ask how common it is.' : /\b(?:vaccin\w*|shots?|jabs?|boosters?)\b/i.test((now.text || '').replace(/\bvaccin\w* (?:hesitancy|hesitant|refusal|skeptic\w*|misinformation|doubts?)\b/gi, ' ')) && !/\b(?:return\w*|recur\w*|relaps\w*|com(?:es?|ing) back)\b/i.test(now.text) ? ' ' + said2(nearly(false)) + ' means compared with people who didn\u2019t get the shot. Ask how many of them got sick.' : ' ' + said2(nearly(false)) + ' than what? Ask how common it is without this.') : SHARE.test(now.text || '') ? 'This gives a share of people, not a change, so there\u2019s no starting number missing from it.' : 'This headline gives no percentage that Baseline can work with. You can still ask for the two numbers that matter.');
    text('usual-question', !now.change && SHARE.test(now.text || '') ? said(String(now.text).trim().replace(/[.\s]+$/, '')) + 'Who was asked, and how many people? How many was it before, or in other groups?' : plainly(now.text));
    now.people(DARK);
  }
  // "Up to 71% less". From ten times up, "840 times as many" is easier to picture than "83900% more"
  const nearly = higher => { const w = roughly(now.text, now.change), size = much(higher); return w && !/^up to /.test(size) ? w + ' ' + size : size; };
  const much = higher => (/^up to /.test(now.size || '') ? 'up to ' : '') + (higher && now.change >= 900 ? whole(Math.round(now.change / 10) / 10 + 1) + ' times as many' : now.change + '% ' + (higher ? 'more' : 'less'));
  const byOdds = higher => now.change === '100' && higher ? 'the odds doubled' : now.change === '200' && higher ? 'the odds tripled' : (/^up to /.test(now.size || '') ? 'up to ' : '') + (higher && now.change >= 900 ? whole(Math.round(now.change / 10) / 10 + 1) + ' times the odds' : now.change + '% ' + (higher ? 'higher' : 'lower') + ' odds');
  const by = got => /odds/.test(now.direction) ? byOdds(got.higher) : /^up to /.test(now.size || '') ? much(got.higher) : got.higher && now.change === '100' ? 'the risk doubled' : got.higher && now.change === '200' ? 'the risk tripled' : much(got.higher);
  // "Women who smoke have a higher risk than men who smoke"
  // "Hospitalized with flu have 20% higher risk of death": a rate for getting ill can't stand for dying
  function dies(rate, s) { return rate.kind !== DEATH && !/\bdeaths?\b/.test(rate.illness) && /\b(?:(?:risks?|odds|chances?|likelihood) of (?:early |premature )?(?:death|dying|mortality)|(?:death|mortality) risks?|likely to die)\b(?!,|\s+(?:and|or)\b)/i.test(s || ''); }
  function alike(s) { return !!(against(s) || {}).both && /\bthan (?:women|men|girls|boys) (?:who|with|on|in|from)\b/i.test(s || ''); }
  function pick(rate, button) {
    only(button);
    const dead = role(rate, now.text) === 'dead' || dies(rate, now.text);
    rate = !dead && (split(rate, now.text, now.change, now.direction) || brief(rate, now.text)) || rate;
    let got = dead ? { problem: 'deaths' } : mixed(rate, now.text) ? { problem: 'mixed' } : usually(rate, now.change, now.direction);
    // Half of a rate this common isn't a count of girls or boys, so it can't be shown as one
    if (rate.sexes && got.problem) got = { problem: 'mixed' };
    const own = !got.problem && pair(rate, got, now.text); // both groups' own rates, far from what the headline says
    if (own && !(own.has[0] / got.after[0] < 1.5 && got.after[0] / own.has[0] < 1.5)) got = { problem: 'own-rates', own, got };
    // With the study's size, the headline has a lowest possible answer. A usual rate that gives less is unlikely to have been this study's.
    if (!got.problem && now.least > 1 && got.city.gap[1] < .9 * now.least) got = { problem: 'too-low', gap: got.city.gap };
    if (!got.problem && smoked(rate, now.text)) got = { problem: 'smoking' };
    if (!got.problem && belted(rate, now.text)) got = { problem: 'belts' };
    if (!got.problem && ill(rate, now.text) || dead && /\bprogression(?:[- ]free)?[- ]or[- ]death\b/i.test(now.text)) got = { problem: 'ill' };
    if ((!got.problem || got.problem === 'already-common') && again(rate, now.text)) got = { problem: 'again' };
    if (!got.problem && worse(rate, now.text)) got = { problem: 'worse' };
    if ((!got.problem || got.problem === 'own-rates') && alike(now.text)) got = { problem: 'alike' };
    const bad = !!got.problem;
    for (const el of $('usual-out').parentNode.querySelectorAll('[data-works]')) el.hidden = bad;
    $('usual-not').hidden = !bad;
    if (bad) {
      text('usual-not', got.problem === 'ill' ? 'This is about people who are already ill. Their risk of dying is likely much higher than everyone\u2019s, so the usual rate would give a number that\u2019s far too low.' : got.problem === 'worse' ? 'This is about people who may already be at much higher risk. The usual rate counts everyone, so it could give a number that\u2019s far too low. Ask how many of them this happens to normally.' : got.problem === 'again' ? 'This is about people who have already had it. Baseline\u2019s usual rate isn\u2019t for them, and it\u2019s usually far lower than theirs. So there\u2019s no number to give here. Ask how often it happens again.' : got.problem === 'alike' ? 'This compares women and men who have something else in common, such as smoking or an illness. The usual rate for ' + rate.illness + ' counts people with and without it, so it isn\u2019t the starting number for either group.' : got.problem === 'belts' ? 'About ' + span(rate.count) + ' in every ' + whole(rate.per) + ' ' + rate.group + ' die in a car crash in a year. That counts people who wear a seat belt and people who don\u2019t, so it isn\u2019t the starting number for either one.' : got.problem === 'mixed' ? 'This compares two groups of people, and Baseline has no usual rate for just the one it starts from. So there\u2019s no number to give here.' : got.problem === 'own-rates' ? 'Baseline has a usual rate for each group: ' + span(got.got.before) + ' in ' + got.own.from + ' and ' + span(got.own.has) + ' in ' + got.own.to + ', ' + (rate.each ? 'for every ' + whole(got.got.per) + ' ' + rate.each : 'in every ' + whole(got.got.per)) + '. That\u2019s about ' + plain(Number((got.own.has[0] / got.got.before[0]).toFixed(1))) + ' times, not ' + plain(Number((got.got.after[0] / got.got.before[0]).toFixed(1))) + '. This study may have counted a special group, so ask who was in it. Source: ' + rate.source + '.' : got.problem === 'too-low' ? 'This study probably didn\u2019t have the usual rate. In a study this size, ' + now.change + '% ' + (/^higher/.test(now.direction) ? 'more' : 'less') + ' would need at least ' + whole(now.least) + ' in every 10,000 to pass the usual test for chance. The usual rate would give ' + (got.gap[1] < 1 ? 'less than 1' : 'about ' + span(got.gap.map(n => n >= 10 ? Math.round(n) : n))) + '. So its people were likely at higher risk, or it ran for longer than a year. Ask for its 95% interval, or its count.' : got.problem === 'smoking' ? (rate.kind === DEATH ? 'Early death' : 'Lung cancer') + ' is far more common in people who smoke, and the usual rate counts people who do and people who never did. So it can\u2019t stand in for either group. Ask for the number in people who never smoked, and in people who do.' : got.problem === 'deaths' ? 'The headline is about deaths from it. Baseline\u2019s rate counts people who get it, so it would give a wrong number here. Ask how many die of it, with and without.' : got.problem === 'change' ? 'Baseline can\u2019t work with that percentage. Check it in the headline.' :
        got.problem === 'already-common' ? /pregnancy/.test(rate.over) ? 'About ' + span(rate.count.map(n => n / rate.per * 100)) + ' in every 100 ' + rate.group + ' already end this way. Raising a rate this common could overstate it, so ask for the study\u2019s own two numbers. ' + rate.serious : 'About ' + span(rate.count.map(n => n / rate.per * 100)) + ' in every 100 ' + rate.group + (rate.habit ? ' already ' + rate.habit : ' have this') + (rate.over ? ' in ' + rate.over.replace(/^(1|one|a) year$/, 'any one year') : '') + ', and that counts the people the headline is warning about. Raising a rate this common could overstate it, so ask for the study\u2019s own two numbers. ' + rate.serious : 'At this rate the headline would mean more people than there are, so the study\u2019s rate must be lower.');
      for (const el of $('usual-out').parentNode.querySelectorAll('[data-always]')) el.hidden = false; // the question still helps
      text('usual-question', /^(?:mixed|own-rates|alike)$/.test(got.problem) ? said(String(now.text).trim().replace(/[.\s]+$/, '')) + 'Out of every 10,000 people in each group, how many does this happen to? Over how long?' : plainly(now.text));
      now.people(DARK);
      return;
    }
    const say = shown(got);
    text('usual-n', say.gap); text('usual-more', got.higher ? 'more' : 'fewer');
    $('usual-ends').style.setProperty('--n', say.gap.length + 4);
    const two = sides(rate, now.text), usual = two ? 'in ' + two.from : 'usually', then = two ? 'in ' + two.to + ', ' + (/odds/.test(now.direction) ? byOdds(got.higher) : much(got.higher)) : 'with ' + by(got);
    const unit = !two ? outOf(rate, got.per) : rate.each ? outOf(rate, got.per) + ', in ' + two.to + ' than in ' + two.from : 'in every ' + whole(got.per) + ' ' + two.to + ' than in every ' + whole(got.per) + ' ' + rate.group + time(rate);
    text('usual-if', rate.sexes ? 'At the usual rate for ' + rate.illness : 'If ' + (rate.only ? 'women on older pills had this rate' : (two ? two.from : 'the study\u2019s people') + ' had the usual rate for ' + rate.illness));
    text('usual-unit', unit + '.');
    const care = [rate.sexes && 'The usual rate counts both together, ' + outOfAll(rate.whole, got.per) + '. This splits it, taking as many ' + rate.sexes.from + ' as ' + rate.sexes.to + '.', twin(rate, got, now.text), cautions(rate, now.text, now.trial, /odds/.test(now.direction))].filter(Boolean).join(' ');
    text('usual-care', care); $('usual-care').hidden = !care;
    text('usual-before', say.before); text('usual-after', say.after);
    text('usual-usually', usual); text('usual-with', then);
    const city = rate.each ? 'This counts ' + rate.counts + ', so no windows are lit.' : windows(got.city.gap);
    text('usual-city', city);
    text('usual-life', rate.lifetime ? 'That\u2019s one year. ' + rate.lifetime : ''); $('usual-life').hidden = !rate.lifetime;
    text('usual-who', rate.who);
    text('usual-serious', rate.serious); $('usual-serious').hidden = !rate.serious;
    text('usual-source', rate.source);
    $('usual-source').href = rate.url;
    text('usual-question', question(rate, got, now.text));
    const tiny = !!rate.each || got.city.gap[1] < .95, whose = rate.who.replace(/\. .*$/, '.');
    card = { title: 'At the usual rate for ' + rate.illness + ', that means', number: say.gap + (got.higher ? ' more' : ' fewer'), unit: unit + (rate.only ? ', by the 1995 estimate' : '') + '.', pair: say.before + ' ' + usual + ', ' + say.after + ' ' + then + '.',
      tiny, city: rate.each ? city : 'Each window is one person. ' + (tiny ? 'Here it\u2019s less than one window.' : windows(got.city.gap)),
      small: (rate.lifetime ? rate.lifetime + ' ' : '') + 'Counted: ' + (/^[A-Z]{2}/.test(whose) ? whose : whose[0].toLowerCase() + whose.slice(1)) + ' Source: ' + rate.source + '. ' + care, last: 'The usual rate, not this study\u2019s. About groups of people, not about you.' };
    text('usual-reply', reply(card, rate, now.whole || now.text, care, now.link && now.link()));
    const [low, high] = got.city.gap, one = high - low < 1e-9 && low >= 3, sure = one ? Math.round(low) : Math.floor(low + 1e-9), top = one ? sure : Math.ceil(high - 1e-9), even = got.higher ? got.city.before[0] : got.city.before[0] - low;
    const red = got.higher && !!rate.over; // red is for getting ill. Having autism or ADHD isn't that
    Object.assign(card, { red, still: tiny ? 0 : Math.round(even), changed: tiny ? 0 : sure, maybe: tiny ? 0 : top - sure, higher: got.higher });
    now.people(tiny ? DARK : { still: Math.round(even), changed: sure, maybe: top - sure, kind: red ? 'harmed' : rate.over ? 'neutral' : 'have' }, red);
  }
  $('usual-other').addEventListener('click', () => api.open(Object.assign({}, now, { fresh: true })));
  $('usual-back').addEventListener('click', () => now.back());
  $('usual-ask').addEventListener('click', () => now.ask());
})(typeof window !== 'undefined' ? window : globalThis);
