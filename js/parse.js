/*
 * Reading a headline: how big the change is, which way it points, and how many
 * people. Plain rules, so the same words always give the same reading.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};

  const LOWER = /\b(safer|(?<=(?:%|per ?cent) )lower|cut|cuts|cutting|reduc\w*|lower(?! (?:back|legs?|limbs?|body|respiratory))\w*|less|fewer|decreas\w*|drop\w*|fall|falls|fell|fallen|sank|sunk|slump\w*|prevent\w*|protect\w*|slash\w*|halv\w*|effective|efficacy|down|shrink\w*|curb\w*|declin\w*|trim\w*|smaller|avoid\w*|plung\w*|plummet\w*|tumbl\w*|dipped|knock(?:s|ed)|shav(?:es|ed)|chopped)\b/gi;
  const HIGHER = /\b(rais\w*|increas\w*|higher|more|greater|(?<!-)up(?!-)|jump\w*|(?:doubl|tripl|trebl|quadrupl|quintupl)(?:es|ed|ing)|hikes?|hiked|ups|upped|bump(?:s|ed)|heighten\w*|soar\w*|skyrocket\w*|balloon(?:s|ed)|boost(?!er)\w*|elevat\w*|climb\w*|surg(?:e|es|ed|ing)|spik\w*|grow\w*|rise|rises|risen|rose|extra|worse|likelier|riskier|deadlier)\b/gi;
  const LOOSE = /\b(about|around|nearly|almost|roughly|approximately|approx\.?|some|over|more than|at least|close to|as much as)\s+(a\s+|an\s+)?$/i;
  const PEOPLE = 'people|persons?|adults|women|woman|men|man|patients?|participants?|volunteers?|subjects|students|children|kids|babies|infants|teens|teenagers|adolescents|nurses|workers|americans|britons|individuals|users|smokers|cases|girls|boys|mothers|veterans|residents|seniors|pensioners|toddlers|youngsters|newborns|pupils|schoolchildren|mums|moms|dads|males|females|employees|athletes|twins|volunteers|(?:health|medical|patient|hospital) records|drivers|runners|doctors|health\\s?workers|births|pregnancies|nuns|soldiers|firefighters|pilots|cyclists|teachers|retirees|vegetarians|vegans|diabetics|members|recruits|respondents|survivors|sufferers|swedes|danes|finns|norwegians|germans|canadians|australians|koreans|europeans|asians';

  const PERSON = new RegExp('\\b(?:' + PEOPLE + ')\\b', 'i');

  const SMALL = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const WORDS = Object.keys(SMALL).join('|');

  const NUMBER = '\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?|\\.\\d+';
  const toNumber = s => Number(s.replace(/,/g, ''));

  // A people count such as 20,000 or 20k or 0.5 million
  const scaled = (digits, unit) => {
    const u = (unit || '').toLowerCase();
    const by = u === 'k' || u === 'thousand' ? 1000 : u === 'm' || u === 'million' ? 1000000 : 1;
    return Math.round(toNumber(digits) * by);
  };

  function tidy(text) {
    return String(text)
      .replace(/[\u2010-\u2015\u2212]/g, '-')
      .replace(/(\d)\u00b7(\d)/g, '$1.$2')
      .replace(/[\u00a0\u2009\u202f]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }

  // Curly quotes stop the word patterns: “bad” cholesterol, Parkinson’s
  const unquoted = text => text.replace(/[\u2018\u2019]/g, '\'').replace(/[\u201c\u201d"]/g, ' ').replace(/(\d)-(?=percent\b)/gi, '$1 ');
  // "12pc", "two million", "12,5%" and "20.000 people", as much of Europe writes them, and "20 000 people"
  const american = text => text
    .replace(/(\d)\s?pc\b/gi, '$1%')
    .replace(new RegExp('\\b(an?|' + WORDS + ')\\s+(hundred\\s+)?(thousand|million)\\b', 'gi'), (all, n, hundred, unit, at, s) =>
      /half\s$/i.test(s.slice(0, at)) ? all : (/^an?$/i.test(n) ? 1 : SMALL[n.toLowerCase()]) * (hundred ? 100 : 1) + ' ' + unit)
    .replace(/(?<![\d.,])(\d{1,2}),(\d{1,2})(?=\s?(?:%|per\s?cent))/gi, '$1.$2')
    .replace(new RegExp('(?<!\\b(?:ratio|risk|HR|RR|OR|CI)\\s*(?:of|was|[=:,(])?\\s*|\\d\\s*(?:to|-)\\s*)(?<![\\d.,])[1-9]\\d{0,2}(?:[. ]\\d{3})+(?=\\s+(?:[a-z\'-]+\\s+){0,2}(?:' + PEOPLE + ')\\b)', 'gi'), n => n.replace(/[. ]/g, ','))
    .replace(/(\b(?:study|trial|survey) of )([1-9]\d{0,2}(?:\.\d{3})+)\b/gi, (all, of, n) => of + n.replace(/\./g, ','))
    // "4.678 patients and 4.683 controls": once one size is written with a point, so is the other
    .replace(/(?<=\d,\d{3}\b[^.;]{0,40}\b(?:and|vs|versus|against|or)\s+)[1-9]\d{0,2}\.\d{3}(?![\d.%]|\s?(?:%|to\b))|(?<![\d.,])[1-9]\d{0,2}\.\d{3}(?=\s+(?:[a-z'-]+\s+){0,4}(?:and|vs|versus|against|or)\s+[1-9]\d{0,2},\d{3}\b)/gi, n => n.replace('.', ','));

  // "0.750" and ".75" as people would print them, without losing decimals
  const percentFromRatio = text => {
    const decimals = (text.split('.')[1] || '').length;
    const change = Math.abs(Number(text) - 1) * 100;
    return change.toFixed(Math.max(0, decimals - 2));
  };

  // "more than half" and "less than 10%" say how exact a figure is, not which way it went
  const FIGURE = '(?:a |an |one |two|three|half|\\d|\\.\\d|' + WORDS + ')';
  const THAN = new RegExp('\\b(?:more|less|fewer|greater|higher|lower) than(?=\\s+' + FIGURE + ')', 'gi');
  // Words that end the reach of a verb: "cutting salt is linked to 20% ..."
  const BREAK = /[.;:!?]|\b(?:linked|tied|associated|connected|have|has|had|is|are|was|were|face|faces|faced|see|sees|saw|finds?|found|shows?|leads?|led|than)\b/i;
  // These can describe something else ("people on lower incomes"), so a clearer sign beats them
  const DESCRIBES = /^(?:less|fewer|more|greater|higher|lower|smaller|extra|worse|likelier|riskier|deadlier|effective|efficacy)$/i;

  // "the risk of falls" and "fewer cuts" name what happened, not which way it went
  // "Could lower dementia risk" is a verb. "People on lower incomes" isn't
  const lowers = (text, w) => /^lower$/i.test(w.word) && /\b(?:may|can|could|might|will|would|to|helps?|not)\s+(?:help\s+|also\s+)?$/i.test(text.slice(0, w.start));
  const THINGS = /^(?:falls?|falling|cuts?|drops?|rises?|jumps?|surges?|spikes?|climbs?|growths?)$/i;

  // Every direction word, leaving out those and parts of hyphenated ones such as "check-ups"
  function directionWords(text) {
    const s = text.replace(THAN, m => ' '.repeat(m.length)), found = [];
    for (const [pattern, name] of [[LOWER, 'lower'], [HIGHER, 'higher']]) {
      pattern.lastIndex = 0;
      let m;
      while ((m = pattern.exec(s))) {
        const end = m.index + m[0].length;
        const thing = THINGS.test(m[0]) && /\b(?:of|from|for|fewer|more|less|multiple|repeated|frequent|having|serious|bad|painful|prevent\w*|avoid\w*)\s+$/i.test(s.slice(0, m.index));
        if (s[m.index - 1] !== '-' && s[end] !== '-' && !thing) found.push({ name, word: m[0], start: m.index, end });
      }
    }
    return found.sort((a, b) => a.start - b.start);
  }

  /*
   * Which way a figure points: 'lower', 'higher', 'unsure' or null.
   * The word right after it ("20% lower") and the verb it belongs to ("cuts
   * deaths by 20%") decide. If those two disagree, or there's only a mix of words
   * nearby, it's unsure and the visitor is asked. A flipped answer is worse than none.
   */
  function directionNear(text, at, length) {
    // "up" and "down" count only right beside the figure ("risk up 20%"), not in "going up stairs"
    const beside = (w, gap) => !/^(?:up|down)$/i.test(w.word) || /^\s*(?:(?:by|about|around|nearly|almost|roughly|some|over|more than|less than|as high as|an?|to)\s+)*$/i.test(gap);
    const stop = at + length, words = directionWords(text).filter(w => beside(w, w.start >= stop ? text.slice(stop, w.start) : text.slice(w.end, at)));
    const after = words.find(w => w.start >= stop);
    const near = after && /^\s*(?:(?!(?:in|of|for|among|with|after|compared|when|if|while|as|who|from|and|but|on)\b)[a-z-]+\s+){0,2}$/i.test(text.slice(stop, after.start)) ? after : null;
    const before = words.filter(w => w.end <= at && !BREAK.test(text.slice(w.end, at)) && text.slice(w.end, at).trim().split(/\s+/).length <= 9);
    const verbs = before.filter(w => !DESCRIBES.test(w.word) || lowers(text, w)), main = verbs.filter(w => !/ing$/i.test(w.word)); // "cutting sleep raises ..."
    if (main.some(w => w.name !== main[0].name)) return 'unsure';
    const verb = (main.length ? main : verbs).pop();
    if (near && verb) return near.name === verb.name ? near.name : 'unsure';
    if (near || verb) return (near || verb).name;
    // "reduced the chance of a stroke or of dying early by 23%": the "by" ties it to a verb further back
    if (/\bby\s+(?:about |around |nearly |almost |roughly |some |at least |over |more than |as high as )*$/i.test(text.slice(0, at))) {
      const far = words.filter(w => w.end <= at && (!DESCRIBES.test(w.word) || lowers(text, w)) && !/ing$/i.test(w.word) && !/[.;:!?]/.test(text.slice(w.end, at)));
      if (far.length) return far.every(w => w.name === far[0].name) ? far[0].name : 'unsure';
    }
    const close = words.filter(w => w.start >= stop ? w.start - stop <= 60 : at - w.end <= 60);
    if (!close.length) return null;
    return close.every(w => w.name === close[0].name) ? close[0].name : 'unsure';
  }

  // A change in a measurement ("blood pressure fell 10%") isn't a change in how many people had something.
  const MEASURE = '(?:blood pressure|weight|BMI|body mass index|muscle mass|strength|fitness|stamina|endurance|bone density|stress|loneliness|happiness|acne|pimples|wrinkles|body fat|cholesterol|blood sugar|glucose|scores?|levels?|symptoms?|pain|heart rate|(?:waiting )?times?|waits?|delays?|temperatures?|appetite|intake|melatonin|cortisol|testosterone|(?:o?estrogen|insulin|dopamine|serotonin|hormone) levels?|inflammation|metabolism|(?:liver |belly |visceral )?fat|proteins?|(?:heart|brain|lung|liver|kidney|immune) function|absorption|breathing (?:events|pauses)|(?:insulin|opioid|antibiotic|painkiller|steroid|medication) use|body weight|Lp\\(a\\)|lipoprotein(?: ?\\(a\\))?|triglycerides|LDL(?:-C)?|A1C|HbA1c|uric acid|plaques?|amyloid(?: plaques?)?|viral load|replication|radiation|metabolites?|agitation|aggression|irritability|fatigue|brain fog|calories|income|wages|speed|size|tumou?rs?|volume|memory|brain ?power|focus|concentration|flexibility|(?:reading|math|thinking) skills|mood|performance|sleep|spending|costs?|prices?|sales)';
  const MOVES = '(?:improv|f[ae]ll|drop|r[io]se|risen|s[au]nk|slump|increas|decreas|declin|shr[aiu]nk|went (?:up|down)|c[ul]t|slash|halv|plung|plummet|tumbl|soar|skyrocket|hik(?=es?\\b|ed\\b)|low(?!er (?:back|legs?|limbs?|body|respiratory))|reduc|rais|boost(?!er)|jump|climb)\\w*';
  const AMOUNT = '(?:(?:by\\s+)?(?:about |around |nearly |almost |up to |as high as |more than |over |at least |as much as )?(?:' + NUMBER + ')\\s?(?:%|per\\s?cent)|(?:by|in)\\s+(?:about |nearly |almost |more than )?(?:half\\b|(?:a|one|two)[- ](?:thirds?|quarter|fifth)\\b))';
  const MEASURED = new RegExp('\\b' + MEASURE + '\\s+(?:(?:was|were|had|has|have)\\s+)?' + MOVES + '\\s+' + AMOUNT + '|\\b' + MOVES + '\\s+(?:(?!(?:risks?|chances?|likelihood|odds|in|of|from|for|with|and|or|by|to|on|after)\\b)[a-z\'-]+\\s+){0,3}?' + MEASURE + '(?:\\s+(?:levels?|scores?|size|spikes?|responses?|readings?))?(?:\\s+of(?:\\s+[a-z-]+){1,4}?)?\\s+' + AMOUNT +
    '|(?:' + NUMBER + ')\\s?(?:%|per\\s?cent)\\s+(?:of\\s+(?:(?:their|the|its|your|his|her)\\s+)?)?(?:(?:body|total|average|initial|starting|original|less|more|lower|higher|better|worse)\\s+){0,2}' + MEASURE + '\\b(?![- ](?:loss|risk|gain|drug))' +
    '|\\b(?:halv|doubl|tripl)(?:e|es|ed|ing)\\s+(?:(?!(?:risks?|chances?|odds|in|of|from|for|with|and|or|by|to|on|after)\\b)[a-z\'-]+\\s+){0,3}?' + MEASURE + '(?:\\s+(?:levels?|scores?|size|spikes?|responses?|readings?))?(?=\\s*(?:$|[,.;:!?-]|\\b(?:in|for|among|after|with|by|without|when|during|and|over)\\b))', 'i');
  // "24% less depression", "20% less anxious", "15% more weight loss", "clears 45% more acne": how much, not how many people
  const HOW_MUCH = new RegExp('\\b(?:body weight|weight loss|weight) (?:loss )?of (?:about |around |nearly |up to |as high as |over )?(?:' + NUMBER + ')\\s?(?:%|per\\s?cent)|(?:%|per\\s?cent)\\s+(?:(?:cognitive|memory|brain|mental|muscle|energy|fitness|immune)\\s+(?:boost|gain|decline|loss|drop)|boost|(?:lower|higher|less|more)\\s+(?:[a-z]+\\s+){0,2}(?:costs?|spending|bills))\\b|\\b(?:twice|half|(?:' + NUMBER + ')\\s?(?:times|x))\\s+(?:as\\s+(?:fast|quickly)|faster|quicker|slower|stronger)\\b|(?:%|per\\s?cent)\\s+(?:less|more|lower|higher|greater|fewer)\\s+(?:(?:depress(?:ion|ed)|anxi(?:ety|ous)|stress(?:ed)?|lonel(?:iness|y)|acne|fatigued?|tired(?:ness)?|happ(?:y|iness)|muscle|strength)\\b(?!\\s+(?:risks?|rates?|cases|diagnos\\w*|patients|drugs?))|(?:weight|fat|hair|bone|muscle)[- ](?:loss|gain|growth)\\b(?!\\s+risk))' +
    '|(?:%|per\\s?cent)\\s+(?:cheaper|pricier|costlier|faster|slower|quicker|sooner|longer|shorter|taller|heavier|stronger|smarter|deeper)\\b|\\b(?:weight|fat|hair|bone|muscle)[- ](?:loss|gain|growth)\\s+(?:(?:was|is|were)\\s+)?(?:by\\s+)?(?:about |around |up )?(?:' + NUMBER + ')\\s?(?:%|per\\s?cent)|(?:%|per\\s?cent)\\s+(?:decrease|reduction|drop|decline|fall|increase|rise|jump)\\s+in\\s+(?:(?!(?:risks?|odds|chances?|with|of|who|having|cases|' + PEOPLE + ')\\b)[a-z\'-]+\\s+){0,3}?(?:symptoms?|symptom severity|severity|levels|scores?)\\b(?!\\s+(?:risks?|rates?|cases))|\\b(?:cut|low|reduc|eas|rais|increas|boost)\\w*\\s+(?:anxiety|stress)\\s+(?:levels?\\s+)?(?:by\\s+)?(?:' + NUMBER + ')\\s?(?:%|per\\s?cent)', 'i');
  // "Lost 15% of their weight", "15% weight loss", "cholesterol down 30%", "40% better", "cleared 45% of acne": also how much
  const HOW_FAR = new RegExp('\\b(?:lost|los(?:es?|ing)|shed(?:s|ding)?|(?:re)?gain(?:s|ed|ing)?|put on)\\s+(?:an average (?:of )?)?' + AMOUNT + '(?!\\s+(?:of\\s+)?(?:[a-z-]+\\s+){0,2}(?:' + PEOPLE + '|risks?)\\b)' +
    '|(?:%|per\\s?cent)\\s+(?:(?:body|total|average|mean)\\s+)?(?:weight|fat|hair|bone|muscle)[- ](?:loss|gain|growth)\\b(?!\\s+(?:risk|drug|patients))|\\b' + MEASURE + '\\s+(?:(?:was|is|were|are)\\s+)?(?:up|down|eas(?:ed|es)|lessen(?:ed|s)|worsen(?:ed|s)|gr[eo]ws?|better|worse)\\s+' + AMOUNT +
    '|(?<!\\b(?:survival|chances?|odds|rates?|recovery)\\s(?:(?:has|have)\\s)?)\\bimprov(?:es?|ed|ing)\\s+' + AMOUNT + '(?!\\s+of\\s+(?:[a-z-]+\\s+){0,2}(?:' + PEOPLE + ')\\b)|(?:%|per\\s?cent)\\s+(?:better|worse|improvements?)\\b(?!\\s+(?:in\\s+)?(?:survival|chances?|odds|risks?))|(?:%|per\\s?cent)\\s+of\\s+(?:(?:the|their|its)\\s+)?(?:acne|wrinkles|plaques?|hair|skin|calories|energy|time|day)\\b', 'i');
  // "Migraine days", "days in hospital"
  const DAYS = '(?:(?:migraine|headache|sick|symptom|hospital|pain|drinking|smoking|work|school)[- ](?:days?|nights?|hours?)|(?:days?|nights?|hours?) (?:in|of|with|off|lost|missed) [a-z]+)';
  const FEWER_DAYS = new RegExp('\\b' + MOVES + '\\s+(?:[a-z]+\\s+){0,3}?' + DAYS + '\\b|(?:%|per\\s?cent)\\s+(?:fewer|less|more)\\s+(?:[a-z]+\\s+)?' + DAYS + '\\b|\\b' + DAYS + '\\s+(?:(?:were|was|are)\\s+)?' + MOVES + '\\b(?!\\s+(?:[a-z\'-]+\\s+){0,5}?(?:risks?|odds|chances?|likelihood)\\b)', 'i');
  // "Slows decline by 27%", "disease progression slowed 35%"
  const SLOWS = new RegExp('\\b(?:slow|delay|speed|hasten|accelerat)(?:s|ed|ing|e[sd]?)?\\s+(?:(?!(?:cuts?|rais\\w+|lower\\w*|reduc\\w+|increas\\w+)\\b)[a-z\'-]+\\s+){0,4}?' + AMOUNT, 'i');
  // "Contains 70% more lead", "has 40% more sugar than a donut"
  // "100% fruit juice", "HbA1c over 6%": what something is made of or measures, not a change in a risk
  const MADE_OF = /\b100\s?(?:%|percent)\s+(?:pure |natural |real |organic |fruit |orange |apple |grape )*(?:juices?|cotton|cacao|cocoa|whole[- ](?:grains?|wheat)|natural|organic|plant-based|beef)\b|\b(?:HbA1c|A1C|body fat|ejection fraction|oxygen (?:saturation|levels?))\s+(?:levels? )?(?:over|above|below|under|of|at|at least|greater than|less than|higher than|lower than)\s+\d[\d.]*\s?(?:%|percent)(?=[\s.,;:]|$)/gi;
  const CONTENT = new RegExp('(?:(?:' + NUMBER + ')\\s?(?:%|per\\s?cent)|(?:' + NUMBER + ')\\s?(?:times|x))\\s+(?:more|less|higher|lower|as much)\\s+(?:added |heavy |saturated |trans |vitamin )?(?:lead|arsenic|cadmium|mercury|metals?|sugar|salt|sodium|caffeine|calories|fat|protein|fib(?:er|re)|iron|calcium|nicotine|alcohol|vitamins?(?: [a-z])?|antioxidants?|omega[- ]?[369]s?|nutrients?|additives|pesticides?|microplastics?|plastics?|chemicals?|toxins?|carbs?|potassium|magnesium|bacteria|germs)\\b(?!\\s+(?:poisoning|poisonings|risks?|deaths?|cases|drinkers|users|overdoses?|deficien\\w+|exposure|disease|infections?|dependence))', 'i');
  function content(text) {
    const own = CONTENT.test(text) && findChange(withoutCI(text.replace(CONTENT, m => ' '.repeat(m.length))));
    return CONTENT.test(text) && (!own || own.direction === 'unsure');
  }
  // "Backpacks over 10% of body weight raise back pain risk 50%": the 10% says which backpacks, and the risk is beside it
  const PORTION = new RegExp('(?:\\b(?:over|under|above|below|at least|at most|more than|less than|up to|as high as|about|around|only|just)\\s+)*(?:' + NUMBER + ')\\s?(?:%|per\\s?cent)\\s+of\\s+(?:(?:the|their|your|its|his|her|total|daily|all)\\s+)*(?:body ?weight|weight|calories|energy|diets?|income|daily value)\\b', 'gi');
  function portioned(text) {
    const rest = text.replace(PORTION, m => ' '.repeat(m.length)), own = rest !== text && findChange(withoutCI(rest));
    return own && !own.several && own.direction !== 'unsure' && !anAmount(rest) ? rest : text;
  }
  const isAmount = text => anAmount(portioned(unquoted(text)));
  const anAmount = text => content(text) || SLOWS.test(text) || FEWER_DAYS.test(text) || MEASURED.test(text) || HOW_MUCH.test(text) || HOW_FAR.test(text);
  // "each extra hour", "every additional 10 grams"
  const PER_STEP = /\b(?:each|every|per)\s+(?:additional|extra|added|further|\d+(?:\.\d+)?[- ]?(?:g|mg|grams?|minutes?|hours?|points?|years?|cups?|calories|kcal|units?|steps|servings?|drinks?|kg|pounds?|degrees?)\b|(?:hour|cup|serving|drink|gram|unit|degree) (?:of|a|per)\b)/i;
  // "per 100 mGy", "each 10 mmHg rise", "per standard deviation": any measured step, with or without "extra"
  const PER_UNIT = new RegExp('\\b(?:each|every|per)\\s+(?:(?:' + NUMBER + '|' + WORDS + ')[- ]?(?:[mk]?Gy|[kM]?Bq|becquerels?|pCi|[m\u00b5]?Sv|mm ?Hg|[mn\u00b5]?mol|[mn\u00b5p]g|mcg|kg|g|grams?|m?l|lit(?:er|re)s?|dB|decibels?|km|kilomet\\w+|miles?|ppb|ppm|kcal|calories|kilojoules|kJ|steps|units?|points?|percentage points?|servings?|cups?|drinks?|cigarettes?|pounds?|inch(?:es)?|cm|degrees?|\u00b0C|\u00b0F|SDs?|MET\\w*)\\b|(?:\\d+[- ])?standard deviations?\\b|SD\\b|(?:quartile|quintile|tertile|decade|unit|doubling)\\b)', 'i');
  // "1.5 times more effective than medication": two things people try, not the risk of anything
  const VERSUS = new RegExp('(?:(?:%|per\\s?cent|times|fold|x)\\s+(?:as|more|less)|\\b(?:twice|half)\\s+as|\\b(?:is|are|was|were)\\s+(?:more|less))\\s+effective\\s+(?:than|as)\\b|\\bas effective as\\b|(?:(?:%|per\\s?cent|times|x)|\\bworks?|\\bworked)\\s+better\\s+than\\s+(?!(?:before|average|expected|usual|normal|last|others?|peers|those|people)\\b)', 'i');
  const COMPARED = new RegExp('(?:(?:' + NUMBER + '|\\b(?:' + WORDS + '))[- ]?(?:%|per\\s?cent|times|fold|x)\\s+|\\b(?:twice|half)\\s+)?(?:(?:as|more|less)\\s+effective\\s+(?:than|as)|better\\s+than)\\b[^,;:.]*', 'gi');
  // "Gas stoves linked to 12.7% of asthma cases": worked out from other studies, not counted in anyone
  const PART = '(?:\\d[\\d.]*\\s?(?:%|per\\s?cent)|(?:\\d+|' + WORDS + ')\\s+in\\s+(?:every\\s+)?(?:\\d+|' + WORDS + ')|(?:a|one)[- ](?:third|quarter|fifth|sixth|tenth)|half)', OF_CASES = PART + '\\s+(?:of\\s+)?(?:(?:all|the|us|u\\.s\\.|global)\\s+)*(?:(?!(?:in|on|with|lower|higher|fewer|more|less|risk)\\b)[a-z-]+\\s+){0,3}?(?:cases|deaths|cancers|strokes|heart attacks|infections|conditions|disorders|illness(?:es)?)\\b';
  const BLAMED_FOR = '(?:linked to|tied to|behind|caus(?:es?|ed|ing)|responsible for|account(?:s|ed)? for|(?:to )?blamed? for|explains?|drives?|drove)';
  const BLAMED = new RegExp('\\b' + BLAMED_FOR + '\\s+(?:about |around |nearly |almost |roughly |over |more than |as high as )*' + OF_CASES + '|' + OF_CASES + '\\s+(?:(?:is|are|was|were|may be|could be)\\s+)?(?:linked to|tied to|caused by|due to|blamed on|attribut\\w+ to|down to|explained by|come from|(?:with|to)\\s+(?:just |only )?(?:\\d+|' + WORDS + ')\\s|(?:could |can |may |might )?(?:be )?(?:prevented|avoided|delayed|preventable|avoidable))\\b', 'i');
  // "The real difference is 1%", "2% in absolute terms"
  const REAL = new RegExp('\\b(?:real|actual|true|absolute)\\s+(?:risk\\s+)?(?:difference|change|reduction|drop|decrease|increase|benefit|effect)(?:\\s+(?:in|for)\\s+(?:[a-z]+\\s+){1,3}?(?=(?:is|was|of|by|about|only|just|\\d)))?\\s*(?:(?:is|was|of|only|just|about|around|by|under|[:=(,])\\s*)*(' + NUMBER + ')\\s?(?:%|per\\s?cent)|(' + NUMBER + ')\\s?(?:%|per\\s?cent)\\s+(?:in absolute (?:terms|risk)|absolute\\b)', 'i');
  // "0% increase", "0% change"
  const ZERO = /(?<![\d.,])0(?:\.0+)?\s?(?:%|per\s?cent)\s+(?:[a-z]+\s+)?(?:change|difference|effect|increase|decrease|reduction|rise|drop|higher|lower|more|less|fewer)\b|\bby\s+0(?:\.0+)?\s?(?:%|per\s?cent)/i;
  // "35% of teens say", a share of one group with nobody to compare
  const SHARE = new RegExp('(?:%|per\\s?cent|\\bhalf|\\bthirds?|\\bquarters?|\\bfifths?|\\btenths?)\\s+of\\s+(?:all\\s+|the\\s+)?(?:[a-z-]+\\s+){0,2}(?:' + PEOPLE + ')\\b', 'i');

  // "Coffee drinkers had 14% lower risk", from a trial's data: they chose the coffee, no one gave it to them
  const BY_HABIT = /\b(?:drinkers|eaters|smokers|vapers|users|takers|vegetarians|vegans|runners|walkers|joggers|sleepers|owners)\s+(?:(?:who|with)\s+(?:[a-z]+\s+){1,4})?(?:had|have|were|are|face|faced|saw|see|live|lived|died?|at|(?:about |nearly )?\d[\d.]*\s?(?:%|per\s?cent))/i;
  // Did people get their group by chance? The page only says "helped" if so.
  function isTrial(text) {
    if (/\b(?:not|never|wasn['\u2019]?t|isn['\u2019]?t)\s+(?:a\s+|an\s+)?randomi[sz]|\bnon-?\s?randomi[sz]|\bwithout randomi[sz]|\bno randomi[sz]/i.test(text)) return false;
    if (/target trial|emulat|mendelian/i.test(text)) return false;
    // Said outright, so a mention of older observational studies doesn't matter
    if (/\brandomly (?:assigned|allocated)|\b(?:this|a|our) (?:[a-z-]+,? ){0,4}randomi[sz]ed,? (?:[a-z-]+,? ){0,4}trial|\bunderwent randomi[sz]ation|\bwe randomi[sz]ed|\bwere randomi[sz]ed/i.test(text)) return true;
    if (/observational|cohort|case-control|retrospective/i.test(text)) return false;
    if (BY_HABIT.test(text) && !/randomi[sz]|placebo/i.test(text)) return false;
    return /\b(?:randomi[sz]ed|randomly|trial|placebo)\b/i.test(text) && !/\b(?:not|no)\s+(?:[a-z]+\s+){0,2}trial/i.test(text);
  }

  // Several studies put together. Their interval mixes in how much the studies differ.
  const isPooled = text => /meta-?\s?analy|systematic review|pooled (?:analysis|data|results?|estimates?)|\b(?:\d+|two|three|four|five|six|seven|eight|nine|ten) (?:[a-z-]+ ){0,3}(?:trials|studies)\b/i.test(text);

  // Whole clinics, schools or villages put in groups together, not single people
  const PLACES = '(?:villages?|schools?|clinics?|hospitals?|practices|wards?|communities|classrooms?|classes|households|families|towns|districts|cent(?:er|re)s|clusters|nursing homes|health facilities)';
  const CLUSTER = new RegExp('\\bcluster(?:ed)?[- ]+(?:randomi[sz]\\w*|(?:controlled )?trial|assigned)|\\brandom(?:ly (?:assigned|allocated)|i[sz]ed|i[sz]ing) (?:the |(?:\\d[\\d,]*|' + WORDS + ') )?(?:(?!patients|people|in\\b|at\\b|of\\b|trials?|stud)[a-z-]+ )?' + PLACES + '\\b|\\b(?:assigned|allocated|split|divided) (?:\\d[\\d,]* )?(?:[a-z-]+ )?' + PLACES + ' (?:at random|by (?:chance|lottery))', 'i');
  const PLACED = new RegExp('\\b' + PLACES + ' (?:(?:were|was) )?(?:randomly (?:assigned|allocated|split|divided|put)|randomi[sz]ed|(?:assigned|allocated|split|divided|put in(?:to)? groups) (?:at random|by (?:chance|lottery)))', 'i');
  function isCluster(text) {
    if (CLUSTER.test(text)) return true;
    const m = PLACED.exec(text);
    if (!m) return false;
    // "Patients at 30 hospitals were randomly assigned" and "wards randomly assigned 400 patients" are about people
    const before = text.slice(0, m.index).split(/[.;:!?]/).pop(), people = new RegExp('\\b(?:' + PEOPLE + ')\\b', 'i');
    return !(/\b(?:in|at|from|across|of)\s+(?:[\w,-]+\s+){0,3}$/i.test(before) && people.test(before)) && !/^\s+(?:about |nearly )?\d[\d,]*\s+[a-z]/i.test(text.slice(m.index + m[0].length));
  }

  // "95% CI, 11% to 36%" is about the same change, so its percentages aren't read as others
  const CI = new RegExp('9\\d(?:\\.\\d+)?\\s?(?:%|per\\s?cent)\\s*(?:confidence|credible|CI\\b|C\\.I\\.)[^\\d;)]{0,30}(?:' + NUMBER + ')\\s?%?\\s*(?:to|-|,|and)\\s*(?:' + NUMBER + ')\\s?%?', 'gi');
  const withoutCI = text => text.replace(CI, m => ' '.repeat(m.length));

  // "1 in 100 people" and "3 out of 100" say how common something is, not how many were studied
  const RATE = new RegExp('(?<![\\w.,-]|\\b(?:type|phase|stage|grade|omega|(?:the|an?|this|that) [a-z-]+|old|new|older|newer) )(?:(?:[1-9]|' + WORDS + ')\\s+in|(?:\\d+|' + WORDS + ')\\s+out\\s+of)\\s+(?:every\\s+|about\\s+)?(?:' + NUMBER + ')(?:\\s?(?:k|thousand|million))?\\b', 'gi');
  const ONE_RATE = new RegExp('(?<![\\w.,-])(\\d+|' + WORDS + ')\\s+(?:in|out of)\\s+(?:every\\s+|about\\s+)?(\\d{1,3}(?:,\\d{3})+|\\d+|' + WORDS + ')\\s+(?:[a-z-]+\\s+)?(?:' + PEOPLE + ')\\b', 'i');
  // "5 per 1,000 people a year", "3 fewer for every 1,000 treated"
  const PER_RATE = new RegExp('\\b(?:per|(?:for|of|in|among) every)\\s+(?:' + NUMBER + ')(?:\\s?(?:k|thousand|million))?\\b', 'gi');
  // "At 12 or 13", "8 or 12 weeks", "10 or 20 mg", "March 12 and 13", "2015 and 2019": two numbers, and neither counts people
  const TIME_OR_DOSE = '(?:-?\\s?(?:years?|months?|weeks?|days?|hours?|minutes?|mins?|times|doses|mg|mcg|\\u00b5g|g|kg|ml|iu|units?|percent)\\b)', MONTH = '(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*';
  const TWO_OTHERS = new RegExp('(?<![\\d.,])(?:\\d{1,3}\\s+or\\s+\\d{1,3}(?![\\d,]|\\.\\d)' + TIME_OR_DOSE + '?|\\d{1,3}-?\\s*(?:and|to|-)\\s*\\d{1,3}' + TIME_OR_DOSE + '|(?:19|20)\\d\\d\\s*(?:and|to|or|-)\\s*(?:19|20)\\d\\d(?!\\d|,\\d|\\s+(?:' + PEOPLE + ')\\b))' +
    '|\\bin (?:their|your) \\d0s (?:and|or|to) (?:early |late )?\\d0s\\b|\\b(?:aged?|ages|at|between|' + MONTH + ')\\s+(?:ages?\\s+)?\\d{1,2}\\s*(?:and|or|to|-)\\s*(?:\\d{1,2})(?![\\d,]|\\.\\d|\\s+(?:' + PEOPLE + ')\\b)', 'gi');
  // "7,000 steps", "2,300 mg", "$4,000", "7,000 a day": an amount of something else
  const MONEY = /[$\u00a3\u20ac]\s?\d[\d,.]*(?:\s?(?:k|m|bn|thousand|million|billion)\b)?/gi;
  const OTHER_UNITS = new RegExp('(?<![\\d.,])(?:\\d[\\d,.]*(?:\\s?(?:k|thousand|million))?\\s*(?:to|-|or|and|vs\\.?|versus)\\s*)?\\d(?:[\\d,.]*\\d)?(?:\\s?(?:k|thousand|million))?(?:\\s+or\\s+(?:more|fewer|less)|\\s+(?:extra|daily|weekly|more|fewer|less|additional|brisk|whole))*' +
    '(?:[\\s-]?(?:steps?|k?cal(?:orie)?s?|minutes?|mins?|hours?|hrs?|days?|weeks?|months?|(?:person-)?years?|cups?|glasses|drinks|servings?|portions?|grams?|g|m[cg]?g|\\u00b5g|kg|milligrams?|micrograms?|ml|lit(?:er|re)s?|iu|units?|pounds?|lbs?|ounces?|oz|dollars?|euros?|cents?|met(?:er|re)s?|feet|miles?|km|kilomet(?:er|re)s?|degrees?|words|hospitals|countries|genes?)\\b(?!-)|\\s+(?:a|an|per|each|every)\\s+(?:day|week|month|year|night|hour)\\b)', 'gi');
  // "Type 2 diabetes", "stage 3 or 4", "phase 3", "HPV 16" and "omega 3": the number is part of a name
  const KIND_OF = /\b(?:(?:types?|stages?|grades?|phases?|levels?|class|category|tier|group|step|HPV)[- ]?\d{1,2}(?:(?:\s*(?:,|\/|&|-|and|or|to)\s*)\d{1,2}(?![\d.,]*\d|\s?(?:%|per\s?cent)))*|omega[- ]?[369]|GLP ?- ?1|covid[- ]?19|vitamin [a-z][- ]?\d{1,2})(?![\d.,]*\d|\s?(?:%|per\s?cent))\b/gi;
  const TIMES = /(?<![\d.,])\d[\d,.]*[- ]?(?:fold|times|x)\b/gi; // "11-fold in teens" isn't 11 teens
  // "1 million Americans affected" counts everyone who has it, not the people in a study
  const AFFECTED = new RegExp('(?<![\\d.,])\\d[\\d,.]*(?:\\s?(?:k|thousand|million))?\\s+(?:[a-z.]+\\s+)?(?:' + PEOPLE + ')\\s+(?:affected|at risk|living with|who (?:have|suffer)|suffer)\\b', 'gi');
  // "Dads over 45 have babies with...": 45 is their age
  const OLDER = new RegExp('\\b(?:' + PEOPLE + '|fathers|parents) (?:aged )?(?:over|under|above|below) \\d{1,2}(?![\\d.,]*\\d|\\s?(?:%|per\\s?cent|k\\b|thousand|million)|\\s+(?:' + PEOPLE + ')\\b)', 'gi');
  const withoutAmounts = text => text.replace(OLDER, m => m.replace(/\d/g, ' ')).replace(AFFECTED, m => ' '.repeat(m.length)).replace(KIND_OF, m => m.replace(/\d/g, ' ')).replace(TIMES, m => ' '.repeat(m.length)).replace(MONEY, m => ' '.repeat(m.length)).replace(OTHER_UNITS, m => ' '.repeat(m.length)).replace(NOT_PERSONS, m => PERSON.test(m) ? m : ' '.repeat(m.length));
  // "3,000 counties", "2,000 mice"
  const ANIMALS = '(?:mice|mouse|rats|monkeys|macaques|dogs|cats|pigs|rabbits|hamsters|zebrafish|worms|flies|ferrets|primates|guinea pigs|sheep)';
  const NOT_PERSONS = new RegExp('\\b(?:of|from|in|across|pooled|combined|reviewed) (?:about |over |more than |nearly )?\\d[\\d,]*\\s+(?:[a-z-]+\\s+){0,2}?(?:studies|trials|papers)\\b(?!\\s+(?:of|in|with)\\s+\\d)|(?<![\\d.,])\\d[\\d,]*(?:\\s?(?:k|thousand|million))?\\s+(?:(?!(?:and|or|in|at|of|from|with)\\b)[a-z-]+\\s+){0,2}?(?:count(?:y|ies)|schools|hospitals|clinics|cities|towns|villages|states|districts|neighbou?rhoods|zip codes|countries|regions|cells|' + ANIMALS + ')\\b(?:\\s+and\\s+(?:towns|cities|villages|clinics|hospitals|schools))?(?!\\s+(?:' + PEOPLE + ')\\b)', 'gi');
  const withoutRates = text => withoutAmounts(text).replace(RATE, m => ' '.repeat(m.length)).replace(PER_RATE, m => ' '.repeat(m.length)).replace(TWO_OTHERS, m => ' '.repeat(m.length));
  // "From 309 to 247 per 100,000 person-years", "12 vs 9 per 1,000"
  const EACH_OF = '(?:per|(?:for|of|in|among|out of)(?:\\s+every)?)\\s+', ROUND = '(100|1,?000|10,?000|100,?000)(?![\\d,]*\\d)';
  const TWO_RATES = new RegExp('(?:\\bfrom\\s+)?(?<![\\d.,])(\\d+(?:\\.\\d+)?)(?:\\s+[a-z]+){0,2}?(?:\\s+' + EACH_OF + ROUND + ')?\\s+(?:(?:down\\s+|up\\s+)?to|vs\\.?|versus|against|compared (?:with|to))\\s+(\\d+(?:\\.\\d+)?)(?:\\s+[a-z]+){0,2}?\\s+' + EACH_OF + ROUND + '(\\s+person-years)?', 'i');
  function twoRates(text) {
    const m = TWO_RATES.exec(text), year = s => /^(?:19|20)\d\d$/.test(s);
    if (!m || year(m[1]) || year(m[3]) || m[2] && toNumber(m[2]) !== toNumber(m[4]) || Number(m[1]) >= toNumber(m[4]) || Number(m[3]) >= toNumber(m[4])) return null;
    // "45 vs 64 in 1,000 people" may be a study of 1,000, and "aged 50 to 75" isn't a rate
    if (!m[2] && (/\bin\s+\d[\d,]*(?:\s+person-years)?$/i.test(m[0]) || /\b(?:aged?|ages|by)\s+$/i.test(text.slice(0, m.index)))) return null;
    // "Kills 1 to 3 of every 1,000" is one rate. "Fell 12 to 9 per 1,000" is two
    if (/^\d[\d.]*(?:\s+[a-z]+){0,2}?\s+to\s/i.test(m[0]) && Number(m[1]) < Number(m[3]) && !new RegExp('\\b(?:' + MOVES + '|went|moved|up|down)\\s+$', 'i').test(text.slice(0, m.index))) return { one: m[1] + ' to ' + m[3] + ' in every ' + m[4] };
    return { pair: [m[1], m[3]], per: m[4] + (m[5] ? ' person-years' : '') };
  }
  // "15 fewer heart attacks per 1,000": the difference itself
  const SOME = '(\\d+(?:\\.\\d+)?|\\b(?:' + WORDS + '))', FEWER = new RegExp('(?<![\\d.,])' + SOME + '\\s+(fewer|less|more|extra|additional)\\s+(?!(?:cups?|servings?|drinks?|grams?|minutes?|hours?|days?|weeks?|months?|years?|steps?|pounds?|dollars?|visits?|percent)\\b)(?:[a-z-]+\\s+){0,5}?(?:per|(?:for|in|of|out of)\\s+every)\\s+' + ROUND, 'i');
  const AVOIDED = new RegExp('\\b(?:prevent|avert|avoid|sav)(?:s|es|ed|ing|e)?\\s+(?:about\\s+)?' + SOME + '\\s+()(?:[a-z-]+\\s+){1,4}?(?:per|(?:for|in|of|out of)\\s+every)\\s+' + ROUND, 'i');
  const LABELLED = new RegExp('(?<![\\d.,])' + SOME + '\\s+(?:in|per|out of|for)(?:\\s+every)?\\s+' + ROUND + '(?:\\s+(?:' + PEOPLE + '))?\\s+(fewer|less|lower|reduced|more|extra|additional|added|higher|increased)\\b(?!\\s+than)', 'i');
  const EXTRA = new RegExp('\\b(?:extra|additional|added|excess)\\s+(?:[a-z]+\\s+){0,3}?' + SOME + '(?:\\s+[a-z]+){0,3}?\\s+(?:in|per|for|out of)(?:\\s+every)?\\s+' + ROUND, 'i');
  // "Raises risk by 1 in 10,000". By 1 in 5 is a share of the risk, and nobody would say 1 in 10,000 of it
  const BY_IN = new RegExp('\\bby\\s+(?:about |around |nearly |almost |some |only |just |roughly )?' + SOME + '\\s+(?:in|per|out of|for)\\s+(?:every\\s+)?(\\d{1,3}(?:,\\d{3})+|\\d+)(?![\\d.,]*\\d|\\s?(?:%|per\\s?cent|trials?|studies|years?|months?|weeks?|days?))', 'i');
  function difference(text) {
    const by = BY_IN.exec(text);
    if (by && toNumber(by[2]) >= 50 && !/^(?:19|20)\d\d$/.test(by[2]) && (SMALL[by[1].toLowerCase()] || Number(by[1])) < toNumber(by[2]) / 2) {
      const way = directionNear(text, by.index, by[0].length);
      return (SMALL[by[1].toLowerCase()] || by[1]) + (way === 'higher' ? ' more' : way === 'lower' ? ' fewer' : '') + ' in every ' + by[2];
    }
    const a = FEWER.exec(text) || AVOIDED.exec(text), b = !a && LABELLED.exec(text), c = !a && !b && EXTRA.exec(text);
    const [n, of, word] = a ? [a[1], a[3], a[2]] : b ? [b[1], b[2], b[3]] : c ? [c[1], c[2], 'extra'] : [];
    return n ? (SMALL[n.toLowerCase()] || n) + (/more|extra|addition|added|higher|increas/i.test(word) ? ' more' : ' fewer') + ' in every ' + of : null;
  }

  // "dropped to 2%" says where a rate ended up, not how much it changed
  const LEVEL = new RegExp('\\b' + MOVES + '\\s+(?:[a-z]+\\s+){0,2}?(?:to|below|under|above)\\s+(?:about |around |nearly |almost |just )?(?:' + NUMBER + ')\\s?(?:%|per\\s?cent)(?!\\s+(?:higher|lower|greater|more|less|fewer|increase|rise|drop|cut|reduction|decrease)\\b)', 'i');

  // A percentage tied to the change: "by 30%", "cuts deaths 30%", "30% lower"
  const TIED_BEFORE = new RegExp('(?:\\bby|\\b(?:up|down)|\\b' + MOVES + '(?:\\s+(?!(?:to|from|at|had|in|were|was|below|under|above|between|and)\\b)[a-z-]+){0,5})\\s+(?:about |around |nearly |almost |roughly |some |as high as |at least |more than |over )?$', 'i');
  const TIED_AFTER = /^\s+(?:[a-z]+\s+){0,2}(?:lower|less|fewer|smaller|higher|more|greater|extra|reduction|decrease|increase|reduced|decreased|increased|elevated|raised|rise|drop|cut|fall|decline|jump|likelier|riskier|deadlier|effective|efficacy)\b/i;

  /*
   * Is this percentage a change ("strokes fell 20%", "95% effective") and not a share of people ("to 4%",
   * "in 12% of smokers", "cuts deaths: 4% died")? Two changes side by side still hide both real numbers.
   */
  const EFFECT = /\b(?:efficacy|(?<!cost[- ])effective(?:ness)?)\b/i;
  function isChange(text, at, length) {
    const rest = text.slice(at + length), clause = text.slice(0, at).split(/[.;:,(]\s|\(|\b(?:vs|versus|against|compared|than)\b/i).pop();
    if (TIED_AFTER.test(rest) || /^\s+(?:[a-z]+\s+){0,2}(?:safer|change|difference|gap)\b/i.test(rest) || /\bby\s+(?:[a-z]+\s+){0,2}$/i.test(clause)) return true;
    if (new RegExp('^\\s+of\\s+(?:(?!(?:in|on|with)\\b)[a-z-]+\\s+){0,3}(?:non-?)?(?:' + PEOPLE.replace('|cases|', '|') + ')\\b', 'i').test(rest) || /\b(?:to|from|in|among|for|at|had|below|under|above)\s+(?:(?:about|around|nearly|almost|just|only|roughly|over)\s+)?$/i.test(clause)) return false;
    return EFFECT.test(clause) || /\b(?:changes?|changed|differences?|gap|eas(?:es?|ed)|off|gains?|gained|adds?|added|slic(?:es?|ed)|minus|plus|excess|relative|sav(?:es?|ed))\b|(?:^|\s)[+-]$/i.test(clause) || /\b(?:improv\w*|shr[au]nk\w*)\b/i.test(clause) || directionWords(clause).some(w => !DESCRIBES.test(w.word));
  }

  // "20% and deaths 30%": a second change in the same breath
  // "by 30% in men and 20% in women": the second is a change too
  const AND_IN = /(?:%|per\s?cent)[^.;%]{0,60}?(?:,|\b(?:and|but|while|versus|vs\.?))\s*(?:and\s+|but\s+)?(?:by\s+|about\s+|only\s+|just\s+|nearly\s+)*$/i;
  const rival = (text, p) => AND_IN.test(text.slice(0, p.at)) && /^\s*(?:$|[,.;]|(?:in|for|among|with|on)\s+(?:[a-z]|(?:19|20)\d\d\b))/i.test(text.slice(p.at + p.length));
  const GROUP = /^\s+(?:in|for|among|with|on)\s+(?:(?!and\b|but\b|while\b|versus\b)(?:[a-z-]+|(?:19|20)\d\d(?![\d,]))\s?){1,3}(?=\s*(?:$|[,.;]|and\b|but\b|while\b|versus\b))/i;
  // "Stroke 20%, heart attack 30% lower": the "lower" is for both
  const shares = (text, p) => new RegExp('(?:\\brisks?|' + ILLNESS.source + ')\\s+(?:about |around |nearly |by )?$', 'i').test(text.slice(0, p.at)) &&
    /^\s*(?:,|&|\band\b)\s*(?:and\s+)?(?:[a-z-]+\s+){1,5}\d[\d.]*\s?(?:%|per\s?cent)\s+(?:lower|higher|less|more|fewer|greater)\b/i.test(text.slice(p.at + p.length));
  const TIED_NEXT = /(?:%|per\s?cent)(?:\s+[a-z-]+){0,4}?\s*(?:,|\band\b|\bor\b|\bbut\b)\s*(?:and\s+)?(?:[a-z-]+\s+){1,4}$/i;

  // "OR 0.75", in capitals only, and sayings that have nothing to do with a ratio
  const ODDS = /\ba?OR\b\s*(?:was|of|=|:|,|\()?\s*(\d*\.\d+)/;
  const IDIOM = /\b(?:against|beat\w*|defy\w*|defied|despite) (?:all )?(?:of )?(?:the )?odds\b|\bat odds\b|\bodds and ends\b/gi;

  // "One in five" is a change only beside a word that says so. "1 in 10 fewer people died" could mean 10 in 100, so it isn't read.
  const IN = '\\b([1-9]|' + WORDS + ')\\s+(?:in|out of)\\s+(?:every\\s+)?([2-9]|10|' + WORDS + ')\\b(?![.,]?\\d)', NOT_PEOPLE = '(?!\\s+(?:[a-z-]+\\s+)?(?:' + PEOPLE + ')\\b)';
  const ONE_IN = [
    [new RegExp(IN + '\\s+(fewer|less|lower|more|extra|higher)\\b' + NOT_PEOPLE, 'i')],
    [new RegExp('\\b(?:prevent|avoid|avert)(?:s|ed|ing)?\\s+(?:about |around |nearly |almost |some )?' + IN + NOT_PEOPLE, 'i'), 'lower'],
    [new RegExp('\\bby\\s+(?:about |around |nearly |almost |some |more than )?' + IN, 'i')]
  ];

  // Returns the change, or { several: true } when more than one percentage could be it
  function findChange(text) {
    let m;
    // A printed ratio
    m = /\b(?:relative risk|risk ratio|rate ratio|hazards? ratio|odds ratio|RR|HR)\b(?:\s+(?:for|of)(?:\s+[a-z-]+){1,5}?\s+(?:was|is))?[^\d.]{0,14}(\d*\.\d+|\d+)(?![\d.]*\s?(?:%|per\s?cent))/i.exec(text) || ODDS.exec(text);
    if (m && Number(m[1]) > 0) {
      const r = Number(m[1]);
      return { change: percentFromRatio(m[1]), direction: r < 1 ? 'lower' : 'higher', loose: false, at: m.index, length: m[0].length, ratio: true };
    }
    // Percentages, skipping the one in "95% confidence interval"
    const all = [], values = new Set();
    const pattern = new RegExp('(' + NUMBER + '|\\b(?:' + WORDS + ')(?:-(?:' + WORDS + '))?)\\s?(?:%|per\\s?cent\\b)', 'gi');
    while ((m = pattern.exec(text))) {
      const after = text.slice(m.index + m[0].length);
      if (/^\s*(confidence|credible|CI\b|C\.I\.|interval)/i.test(after)) continue;
      const raw = m[1].toLowerCase();
      const value = /[a-z]/.test(raw) ? String(raw.split('-').reduce((n, w) => n + SMALL[w], 0)) : raw.replace(/,/g, '');
      const near = directionNear(text, m.index, m[0].length) || EFFECTIVE_AT.test(text.slice(0, m.index)) && 'lower';
      values.add(Number(value));
      all.push({ change: value, direction: near || 'unsure', near, loose: LOOSE.test(text.slice(0, m.index)), at: m.index, length: m[0].length });
    }
    const percents = all.filter(p => p.near);
    const span = !percents.length && spanOf(text);
    if (span) return span;
    const found = multiples(text);
    if (percents.length > 1 || percents.length && all.some(p => !p.near && rival(text, p))) {
      const tied = all.filter(p => p.near && (TIED_BEFORE.test(text.slice(0, p.at)) || TIED_NEXT.test(text.slice(0, p.at)) || TIED_AFTER.test(text.slice(p.at + p.length))) || rival(text, p) || shares(text, p));
      tied.forEach((p, i) => { if (i && p.direction === 'unsure' && AND_IN.test(text.slice(0, p.at))) p.direction = tied[i - 1].direction; });
      if (values.size > 1 && new Set(tied.map(p => Number(p.change))).size === 1) return clash(tied[0], found);
      // Each one that has a clear direction, so the visitor can pick
      // "cuts strokes by 20% but raises bleeding by 30%": each one reads from where the last one ended
      tied.forEach((p, i) => {
        const from = i ? tied[i - 1].at + tied[i - 1].length : 0;
        if (p.direction === 'unsure') p.direction = directionNear(text.slice(from), p.at - from, p.length) || 'unsure';
      });
      const words = [];
      tied.forEach((p, i) => {
        // The words that go with this one: what comes after "20% lower", or what led up to "by 38%"
        const last = tied[i - 1], next = tied[i + 1], end = p.at + p.length, before = text.slice(last ? last.at + last.length : 0, p.at), rest = text.slice(end), group = (GROUP.exec(rest) || [''])[0];
        if (TIED_AFTER.test(rest)) {
          const lead = last ? before.split(/,|\b(?:and|but|while)\b/i).pop().trim() : before;
          words.push((lead && lead + (last ? ' ' : '')) + text.slice(p.at, next ? next.at : text.length).replace(next ? /\s*(?:,|\b(?:and|but|while)\b)[^,]*$/i : /$^/, ''));
        } else if (last && rival(text, p)) { // the same outcome in another group
          words.push((words[i - 1].slice(0, words[i - 1].lastIndexOf(last.change)) + text.slice(p.at, end) + group).trim());
        } else words.push(text.slice(last ? last.at + last.length : 0, end).replace(/^\s*(?:[,;.]\s*)?(?:(?:and|but|while)\s+)?/i, '') + group);
      });
      // "by 30% and raises bleeding by 30%": the same number about something else is another change
      const same = (p, q) => Number(p.change) === Number(q.change) && (p.direction === q.direction || [p, q].some(f => f.direction === 'unsure')) && (!p.ill || !q.ill || p.ill === q.ill);
      const each = tied.map((p, i) => ({ change: p.change, direction: p.direction, about: words[i], ill: ((ILLNESS.exec(words[i]) || [''])[0]).toLowerCase().replace(/s$/, '') })).filter((p, i, list) => list.findIndex(q => same(p, q)) === i);
      if (values.size > 1 || each.length > 1) {
        const figures = each.filter(p => p.direction !== 'unsure').map(({ change, direction, about }) => ({ change, direction, about }));
        return { several: true, figures: figures.length === each.length && new Set(figures.map(f => Number(f.change))).size === values.size ? figures : undefined };
      }
    }
    if (percents.length) return clash(percents[0], found);

    // "one in five fewer heart attacks", "prevents 1 in 5 strokes", "cut by one in four"
    for (const [pattern2, fixed] of ONE_IN) {
      m = pattern2.exec(text);
      if (!m) continue;
      const [n, of] = [m[1], m[2]].map(w => SMALL[w.toLowerCase()] || Number(w)), at = m.index, length = m[0].length;
      const direction = fixed || (m[3] ? (/^(?:fewer|less|lower)$/i.test(m[3]) ? 'lower' : 'higher') : directionNear(text, at, length));
      if (n < of && direction) return { change: String(Math.round(100 * n / of)), direction, loose: true, at, length };
    }

    if (!found.length) return null;
    if (new Set(found.map(f => f.change + f.direction)).size > 1) return { several: true };
    // "Lowers" in the same story as "twice": one of them is about something else
    if (found[0].direction === 'higher' && found[0].change >= 100 && directionWords(text).some(w => w.name === 'lower' && !/ing$|^(?:down|avoidable|preventable)$/i.test(w.word) && (!DESCRIBES.test(w.word) || /\b(?:may|can|could|might|will|to)\s+$/i.test(text.slice(0, w.start))))) return { several: true };
    return found[0];
  }
  const RATED = new RegExp('\\b(?:risks?|rates?|prevalence|mortality|' + PEOPLE + ')\\b', 'i');
  const ILLNESS = /\b(?:strokes?|heart attacks?|heart failure|cancers?|dementia|diabetes|asthma|depression|infections?|deaths?|dying|bleeding|blood clots?|fractures?|falls|flu|pneumonia|migraines?|malaria)\b/i;
  // "Cuts cancer risk by 30% but doubles stroke risk" gives two changes. "Halves risk (52% lower)" gives one
  const clash = (p, found) => found.some(f => p.direction !== 'unsure' && f.direction !== p.direction || Math.abs(f.change - p.change) > 10) ? { several: true } : p;

  // "3 times the risk", "doubles", "by a third". Every one that's about the risk, in case two disagree
  const LESS = /^\s+(?:less|fewer|lower|smaller)\b/i;
  // "1.7 times less likely" is 1 in 1.7 of the risk: 41% lower. half is how far the printed number could be off
  const timesLess = (n, half) => { const lower = v => (1 - 1 / v) * 100, change = Math.round(lower(n)); return { change, within: Math.ceil(Math.max(change - lower(n - half), lower(n + half) - change) * 10) / 10 }; };
  // "2-8x higher risk", "2 to 8 times the risk": both ends, and the visitor picks one
  const EFFECTIVE_AT = /\b(?<!cost[- ])(?:effectiveness|efficacy)\s+(?:reach(?:es|ed)|hits?|was|is|of|at|estimated at)\s+(?:about |around |nearly |almost |over |more than |just )?$/i;
  // "By 20-30%", "5% to 10%": one change with two ends, so the visitor picks one
  function percentSpan(text) {
    const values = [...text.matchAll(/(\d+(?:\.\d+)?)\s?(?:%|per\s?cent\b)/gi)].map(m => Number(m[1]));
    const m = /(?<![\d.,])(?:(between)\s+)?(\d+(?:\.\d+)?)\s?(?:%|per\s?cent)?\s*(-|\u2013|to|and)\s*(\d+(?:\.\d+)?)\s?(?:%|per\s?cent\b)/i.exec(text);
    if (!m || /^and$/i.test(m[3]) !== !!m[1] || !(Number(m[2]) > 0 && Number(m[4]) > Number(m[2])) || /\b(?:from|to|aged?|ages)\s+$/i.test(text.slice(0, m.index))) return null;
    const direction = directionNear(text, m.index, m[0].length), both = [m[2], m[4]];
    if (!/^(?:lower|higher)$/.test(direction || '') || values.some(v => !both.map(Number).includes(v)) || !isChange(text, m.index, m[0].length)) return null;
    return { problem: 'two-figures', span: both.map(Number), percent: true, figures: both.map(change => ({ change, direction, about: text })) };
  }
  function spanOf(text) {
    const m = new RegExp('(?<![\\d.,])(\\d+(?:\\.\\d+)?|\\b(?:' + WORDS + '))-?\\s?(?:x|times|fold)?\\s*(?:-|\u2013|to|and|or)\\s*(\\d+(?:\\.\\d+)?|(?:' + WORDS + '))[- ]?(?:times|fold|x)\\b', 'i').exec(text);
    if (!m) return null;
    const ends = [m[1], m[2]].map(w => SMALL[w.toLowerCase()] || Number(w)), rest = text.slice(m.index + m[0].length), less = LESS.test(rest);
    if (!(ends[0] >= 1 && ends[1] > ends[0]) || !less && !timesTheRisk(text, m.index, m[0].length) && !timesAfter(text, m.index, m[0].length) || NOT.test(text.slice(0, m.index))) return null;
    const figures = ends.filter(n => n > 1).map(n => ({ change: less ? String(timesLess(n, .5).change) : String(Math.round((n - 1) * 1000) / 10), direction: less ? 'lower' : 'higher', about: text, times: n + (less ? ' times less' : ' times the risk') }));
    return { several: true, figures: figures.length > 1 ? figures : undefined, span: ends };
  }
  function multiples(text) {
    const found = [];
    for (const m of text.matchAll(new RegExp('(\\d+(?:\\.\\d+)?|\\b(?:' + WORDS + '))[- ]?(?:times|fold|x)\\b', 'gi'))) {
      const raw = m[1].toLowerCase(), times = SMALL[raw] || Number(raw), decimals = (String(times).split('.')[1] || '').length;
      if (times > 1 && LESS.test(text.slice(m.index + m[0].length)) && !NOT.test(text.slice(0, m.index))) {
        const less = timesLess(times, .5 / Math.pow(10, decimals));
        found.push({ change: String(less.change), direction: 'lower', loose: false, within: less.within, at: m.index, length: m[0].length });
        continue;
      }
      if (!(times > 1) || !timesTheRisk(text, m.index, m[0].length) && !(/fold$/i.test(m[0]) && FOLD.test(text.slice(0, m.index))) && !timesAfter(text, m.index, m[0].length)) continue;
      const at = m.index, length = m[0].length;
      if (NOT.test(text.slice(0, at))) continue;
      found.push(times === 2 && !decimals ? { change: '100', direction: 'higher', loose: true, at, length } // the same as "twice"
        : { change: String(Math.round((times - 1) * 1000) / 10), direction: 'higher', loose: false, within: 50 / Math.pow(10, decimals), at, length });
    }
    for (const [pattern2, change, fixed, within] of PHRASES) {
      for (const m of text.matchAll(pattern2)) {
        const at = m.index, length = m[0].length, word = m[0].toLowerCase();
        const about = /^(?:doubl|tripl|trebl|quadrupl|quintupl|halv)\w*(?:es|ed|ing)$|^(?:doubles|triples|trebles|halves)$/.test(word) ? movesTheRisk(text, at, length) : fixed ? PLAIN_VERB.test(word) ? doublesIt(text, at, length) || itDoubles(text, at, length) : timesTheRisk(text, at, length) : partOfTheRisk(text, at, length);
        // "A third as likely" is two-thirds lower
        const left = about && !fixed && LEFT.test(text.slice(at + length)) && !STOPS.test(text.slice(0, at));
        const direction = about && (fixed || left && 'lower' || directionNear(text, at, length));
        if (direction && !NOT.test(text.slice(0, at))) found.push({ change: left ? String(100 - change) : change, direction, loose: !within, within, at, length });
      }
    }
    return found;
  }

  /*
   * "Double-blind", "triple therapy", "twice a day" and "half a cup" aren't about the risk. A word like
   * these counts when it's the verb, or when the risk comes right after it with no other verb between.
   */
  const RISK = '(?:risks?|chances?|odds|likelihood|probability|rates?|incidence|prevalence|number|cases|deaths|strokes|cancers?|infections?|heart attacks?)';
  const NO_VERB = '(?:(?!(?:' + MOVES + '|had|ha[sv]e?|was|were|is|are|with|finds?|found|shows?|may|can|could|who|that|in|on|for|a|an|per)\\b)[a-z\'-]+\\s+)';
  const TIMES_RISK = new RegExp('^\\s+(?:as\\s+(?:likely|high|great|common|many|often|much|prone|deadly|big|large)\\b|(?:the|their|your|a|an|his|her|its)?\\s*' + NO_VERB + '{0,3}?' + RISK + '\\b|(?:more|higher|greater|likelier)\\b|(?:increased?|elevated|rise|jump)\\b)', 'i');
  const ROSE = /\b(?:rose|risen|rises?|rising|increas\w*|rais\w*|jump\w*|grew|up|soar\w*|climb\w*|went up|higher)\s+(?:by\s+)?(?:about |around |nearly |almost |roughly |more than |over )*(?:an?\s+)?$/i;
  // "Clot risk is 1.6 times that of older pills"
  const THAT_OF = /^\s+(?:that|those|the (?:rate|risk|number))\s+(?:of|in|for|among|with)\b/i, NAMED_RISK = new RegExp('\\b' + RISK + '\\b(?!-)', 'i');
  const timesTheRisk = (text, at, length) => THAT_OF.test(text.slice(at + length)) && NAMED_RISK.test(text.slice(0, at)) || TIMES_RISK.test(text.slice(at + length)) && !(/^\s+as\s+(?:much|many|often)\b/i.test(text.slice(at + length)) && SUBJECT.test(text.slice(at + length))) || ROSE.test(text.slice(0, at));
  // "No longer doubled", "does not double", but not "not only doubles" or "not sleeping doubles"
  const NOT = /(?:\b(?:no longer|never|not|cannot|without|fail(?:s|ed|ing)? to)|n['\u2019]t)\s+(?:(?:have|has|had|face|at|an?|the|be|been|being|to|found|shown|seen|even|quite|really|actually|significantly|likely)\s+)*$/i;
  const FOLD = new RegExp('\\b' + RISK + '\\b(?:\\s+(?:of|from|for)(?:\\s+[a-z\'\u2019-]+){1,4}?)?\\s+(?:(?:by|about|around|nearly|almost|roughly|over|more than|at least|as high as|up to|up|rises?|rose|increased)\\s+)*$|\\b' + RISK + '\\b\\s+(?:of|from|for)(?:\\s+[a-z\'\u2019-]+){0,2}?\\s+type [12] diabetes\\s+(?:by\\s+)?$', 'i'); // "raises the risk of death twofold", "risk of Parkinson's threefold"
  const NOT_RAISED = new RegExp('(?:\\b(?:not|never|cannot|fail(?:s|ed)? to)|n[\'\u2019]t)\\s+(?:[a-z]+\\s+)?' + MOVES + '\\s+(?:(?!' + MOVES + ')[a-z-]+\\s+)*$', 'i');
  // "Raises stroke risk 2.4x", but not "5 times a week", "cuts risk 3 times" or "measured risk 3 times"
  const timesAfter = (text, at, length) => !NOT_RAISED.test(text.slice(0, at)) && FOLD.test(text.slice(0, at)) && /^\s*(?:$|[.,;:!?)]|(?:in|for|among|when|if|compared|vs|versus|over|study|finds?)\b)/i.test(text.slice(at + length)) &&
    (directionNear(text, at, length) === 'higher' || new RegExp('^\\W*(?:[a-z-]+\\s+){0,2}' + RISK + '\\s*$', 'i').test(text.slice(0, at)) && /x$/i.test(text.slice(at, at + length)) && !directionNear(text, at, length));
  const AMOUNTS = '(?:doses?|dosage|intake|steps|speed|time|amount|size|servings?|portions?|exercise|sleep|therapy|sugar|salt|fib(?:er|re))';
  // "Doubled dose lowers risk": what was doubled is the subject of another verb
  const SUBJECT = new RegExp('^\\s+(?:(?:the|their|your|a|an|his|her|its)\\s+)?' + NO_VERB + '{0,4}?(?:' + MOVES + ')\\b', 'i'), NOT_RISK = new RegExp('^\\s+' + NO_VERB + '{0,3}?' + AMOUNTS + '\\b', 'i');
  const movesTheRisk = (text, at, length) => { const after = text.slice(at + length); return !/^-/.test(after) && !SUBJECT.test(after) && !NOT_RISK.test(after); };
  const ALMOST = '(?:about |around |nearly |almost |roughly |some |up to |as much as |as high as |more than |over |at least |just |only )*';
  const BY = new RegExp('\\b(?:by|in)\\s+' + ALMOST + '$|\\b' + RISK + '\\s+' + ALMOST + '$', 'i'), STOPS = new RegExp('\\b(?:prevent|avoid|avert|stop|cut|cuts|reduce|eliminate)(?:s|ed|ing|d)?\\s+' + ALMOST + '$', 'i');
  const PART_RISK = new RegExp('^\\s+(?:as\\s+(?:likely|high|great|common|many|often|much)\\b|(?:of\\s+)?(?:the|their|your)\\s+' + NO_VERB + '{0,3}?' + RISK + '\\b|(?:fewer|less|lower|more|higher|greater|reduction|drop|increase|cut|decrease|rise|fall|decline)\\b)', 'i');
  const LEFT = new RegExp('^\\s+(?:as\\s+(?:likely|high|great|common|many|often|much)\\b|(?:of\\s+)?(?:the|their|your)\\s+' + NO_VERB + '{0,3}?(?:risks?|chances?|odds|likelihood|rates?)\\b)', 'i');
  const partOfTheRisk = (text, at, length) => {
    const before = text.slice(0, at), after = text.slice(at + length);
    return BY.test(before) && !/^\s+(?:of\s+)?(?:(?:the|all|our|their|older|younger|these|those)\s+)*(?:patients?|people|adults?|women|men|children|kids|users|cases|time|trials?|studies|participants|volunteers)\b|^\s+(?:an?\s+(?:cup|hour|day|mile)|(?:cup|dose|hour|mile)\b)/i.test(after) || PART_RISK.test(after) || STOPS.test(before) && /^\s+(?:of|the|all)\b/i.test(after);
  };
  // "ER visits by teens double after legalization", "Strokes double in heat waves"
  const PLAIN_VERB = /^(?:double|triple|treble|quadruple)$/;
  const itDoubles = (text, at, length) => new RegExp('^(?:(?!' + MOVES + ')[^.;:,])*\\b(?:strokes|heart attacks|cancers|infections|deaths|cases|visits|overdoses|poisonings|admissions|hospitali[sz]ations|diagnoses|injuries|rates|risks|attacks|fractures|births|crashes|suicides)\\s+(?:(?:in|by|among)\\s+(?:[a-z]+\\s+){1,3})?$', 'i').test(text.slice(0, at)) &&
    /^\s*(?:$|[.,;:]|(?:after|since|in|over|as(?!\s+(?:long|much|many|fast|quick|often|well|big|large|expensive|costly|hard|far|good|effective|slow)\b)|when|if|among|during|with|for|within|on|near)\b)/i.test(text.slice(at + length));
  // "Double the risk", but not "double their steps after strokes"
  const doublesIt = (text, at, length) => {
    const after = text.slice(at + length).replace(/\b(?:after|before|since|when|while|despite|following|during|until)\b.*$/i, '');
    return !NOT_RISK.test(after) && timesTheRisk(text.slice(0, at + length) + after, at, length);
  };
  const PHRASES = [
    [/\b(?:doubl\w*|twice)\b/gi, '100', 'higher'],
    [/\b(?:tripl|trebl)\w*\b(?![- ]negative)/gi, '200', 'higher', 50], [/\bquadrupl\w*\b/gi, '300', 'higher', 50], [/\bquintupl\w*\b/gi, '400', 'higher', 50], // as wide as "three times"
    [/\bhalv\w*\b/gi, '50', 'lower'],
    [/\btwo[- ]thirds\b/gi, '67'], [/\bthree[- ]quarters\b/gi, '75'],
    [/\btwo[- ]fifths\b/gi, '40'], [/\bthree[- ]fifths\b/gi, '60'], [/\bfour[- ]fifths\b/gi, '80'],
    [/\b(?:a|one)[- ]third\b/gi, '33'], [/\b(?:a|one)[- ]quarter\b/gi, '25'],
    [/\b(?:a|one)[- ]fifth\b/gi, '20'], [/\b(?:a|one)[- ]sixth\b/gi, '17'], [/\b(?:a|one)[- ]tenth\b/gi, '10'],
    [/\bhalf\b/gi, '50']
  ];

  const OTHER = /\b(placebo|control|comparison|dummy|didn'?t|did not|untreated|unvaccinated|standard|usual care|without)\b/i;
  function twoCounts(text) {
    const words = "((?:\\s+[a-z'-]+){0,7}?)", one = '(?:^|[^\\d.,-])(' + NUMBER + ')(?:\\s?(k|thousand|million)\\b)?(?!\\s?(?:%|per\\s?cent))';
    const m = new RegExp(one + words + ',?\\s+and\\s+(?:about |another |a further |some )?(' + NUMBER + ")(?:\\s?(k|thousand|million)\\b)?(?!\\s?(?:%|per\\s?cent))((?:\\s+[a-z'-]+){0,4})", 'i').exec(text);
    if (!m) return twoSentences(text, one, words);
    const a = scaled(m[1], m[2]), b = scaled(m[4], m[5]), first = m[3], second = m[6];
    const counted = new RegExp('\\b(?:' + PEOPLE + ')\\b', 'i'), isCase = /^\s+(?:cases|deaths|events|strokes|heart attacks)\b/i;
    if (a < 10 || b < 10 || !(counted.test(first + second) || OTHER.test(first + second)) || isCase.test(first) || isCase.test(second)) return null;
    // The second number says who they were ("on placebo", "who didn't"), so these are the two groups
    if (/^\s+(?:on|in|who|had|got|took|given|receiv\w*|assigned|using|taking|with|without|that|controls?|placebo|non-?\w+)\b/i.test(second) && !/^\s+(?:in|with)\s+\d/i.test(second)) {
      const guess = !OTHER.test(first + second);
      if (guess && (a > 4 * b || b > 4 * a)) return null; // "3,000 adults and 40 had side effects"
      return OTHER.test(first) && !OTHER.test(second) ? { nc: a, nt: b } : { nt: a, nc: b, guess: !OTHER.test(second) };
    }
    const split = twoSentences(text, one, words);
    if (split) return split;
    return new RegExp('^\\s+(?:[a-z-]+\\s+)?(?:' + PEOPLE + ')\\b', 'i').test(second) && counted.test(first) ? { people: a + b } : null;
  }

  const ILL = /\b(?:strokes?|attacks?|cancers?|disease|infections?|died|symptoms|falls?|side effects?)\b/i;
  // "500 adults had the spray; 480 did not", "310 used the cream and 305 were given a placebo"
  function twoSentences(text, one, words) {
    const m = new RegExp(one + words + '(?:[,;.]?\\s+(?:and|while|but|whereas)|[,;.])\\s+(?:about |another |the other )?(' + NUMBER + ')(?:\\s?(k|thousand|million)\\b)?(?!\\s?(?:%|per\\s?cent))((?:\\s+[a-z\'-]+){1,6})', 'i').exec(text);
    if (!m) return null;
    const a = scaled(m[1], m[2]), b = scaled(m[4], m[5]), first = m[3], second = m[6];
    const given = /\b(?:had|got|took|used|tried|received|given|assigned|on) (?:to )?(?:the|an?|real|active)\b/i;
    const not = /^\s+(?:[a-z]+\s+)?(?:did not|didn'?t)(?:\s+(?:get|have|take|use|receive|try)\b|$)/i, dummy = /\b(?:placebos?|dummy|sugar pills?|untreated|usual care|standard care|nothing)\b/i;
    if (a < 10 || b < 10 || a > 4 * b || b > 4 * a || !given.test(first) || OTHER.test(first) || ILL.test(first)) return null;
    return not.test(second) || dummy.test(second) ? { nt: a, nc: b } : null;
  }

  // Is the count that was read only one group, with the other one somewhere else in the story?
  function otherGroup(text, people) {
    const each = new RegExp('(?:^|[^\\d.,-])(' + NUMBER + ')(?:\\s?(k|thousand|million)\\b)?(?!\\s?(?:%|per\\s?cent))(?:\\s+[a-z\'-]+){0,4}?\\s+(?:placebos?|dummy|controls?|comparison group|untreated)\\b', 'gi');
    for (const m of text.matchAll(each)) {
      const n = scaled(m[1], m[2]);
      if (n >= 10 && n !== people && n > 0.6 * people && n < people / 0.6) return true;
    }
    return false;
  }

  function findGroups(text) {
    const n = '(' + NUMBER + ')\\s?(k|thousand|million)?\\b';
    let m = new RegExp(n + '\\s*(?:vs?\\.?|versus|against|compared (?:with|to))\\s*' + n + '(?!\\s*%)', 'i').exec(text);
    if (m) {
      const a = scaled(m[1], m[2]), b = scaled(m[3], m[4]);
      if (a >= 2 && b >= 2 && Number.isInteger(toNumber(m[1])) && !/%/.test(m[0])) return { nt: a, nc: b, guess: true };
    }
    // "2,000 patients on the pill and 1,950 on placebo", or "1,000 men and 2,000 women", who are one study
    const joined = twoCounts(text);
    if (joined) return joined;
    // Each number with the words that follow it, up to the next number
    const parts = [];
    const each = new RegExp(n + '([^\\d%]*)', 'gi');
    while ((m = each.exec(text))) {
      if (text[m.index + m[0].length] === '%' && !m[3].trim()) continue;
      if (/^\s?(?:mg|mcg|\u00b5g|g|kg|ml|iu|units?|mm|doses?|times|(?:hour|day|week|month|year)s?)\b/i.test(m[3])) continue; // a dose or a time, not people
      if (/^\s?per\s?cent/i.test(m[3]) || /[a-z]-$/i.test(text.slice(0, m.index))) continue; // "7 percent", "Covid-19"
      parts.push({ people: scaled(m[1], m[2]), words: m[3].toLowerCase() });
    }
    const got = /\b(got|took(?! part)|receiv\w*|given|assigned|allocated|randomi[sz]ed|treated|treatment|drug|pill|vaccine|vaccinated|on the)\b/;
    const stopped = /\bdid(?: not|n'?t)\s+(?!(?:get|have|take|use|receive|try)\b)[a-z]/; // "900 did not finish"
    const nc = parts.find(p => OTHER.test(p.words) && !stopped.test(p.words)), nt = parts.find(p => p !== nc && got.test(p.words) && !OTHER.test(p.words));
    return nc && nt && nc.people >= 2 && nt.people >= 2 ? { nc: nc.people, nt: nt.people } : null;
  }

  /*
   * Every number in the story that could be how many people were in the study or in a group of it:
   * [{ n, before, after }], with the words on each side up to the next one. Years, ages, doses,
   * places and the people who got sick are left out. list.skipped holds the numbers that count people
   * with the outcome: the 8 in "8 of 145" and the 50 in "50 children (7.7%)".
   */
  // "243 strokes", "243 people had a stroke": how many got sick
  const SICK = '(?:(?!with\\b)[a-z]+\\s+){0,2}(?:events?|deaths?|cases|strokes?|attacks?|infections?|cancers?|problems?|died|falls?|fractures?|tumou?rs?)\\b(?!\\s+(?:patients?|survivors?))|(?:people |patients )?(?:got|fell) (?:sick|ill)|(?:people |patients )?(?:had|got|developed) (?:an? |the )?(?:[a-z]+ )?(?:stroke|attack|problem|infection|cancer|event|disease|fall|fracture)s?';
  const EVENT = new RegExp('^[\\s-]?(?:' + SICK + ')\\b', 'i');
  const NOT_SIZE = new RegExp('^[\\s-]?(?:m?c?g|\\u00b5g|kg|m?l|iu|units?|mm|cm|km|doses?|times|fold|(?:hour|day|week|month|year|minute|decade)s?|hospitals?|clinics?|sites?|cent(?:er|re)s?|countries|schools?|villages?|cities|states|towns|studies|trials|foods?|genes?|calories|kcal|steps|points?|degrees?|pounds?|miles?|' +
    SICK + '|(?:people |patients )?(?:of (?:them|whom) (?:were |are )?|(?:were|are) )(?:women|men|girls|boys|female|male|sick|ill))\\b', 'i');
  const AGES = /\b(?:aged?|ages|over|under|above|below|older than|younger than)\s+\d{1,2}(?:\s*(?:to|-|and|or)\s*\d{1,3})?(?![\d,])|\b\d{1,2}(?:\s*(?:to|-)\s*\d{1,2})?[- ]years?[- ]olds?\b/gi;
  const YEARS = /\b(?:19|20)\d\d\s*(?:to|-)\s*(?:19|20)\d\d\b|\b(?:in|since|from|until|during|before|after|early|late|by|January|February|March|April|May|June|July|August|September|October|November|December)\s+(?:19|20)\d\d\b(?!\s+(?:and\s+\d|people|patients|adults|women|men|children))/gi;
  function countsOfPeople(text) {
    const blank = m => ' '.repeat(m.length), s = withoutCI(text).replace(AGES, blank).replace(YEARS, blank), found = [], skipped = [], events = [], stops = [];
    const slash = (s.match(/\d\s?\/\s?\d/g) || []).length > 1 ? '|\\/' : '', of = '(?:\\s*[(\\[][^)\\]]*[)\\]])?\\s*(?:\\bof' + slash + ')\\s*(?:the\\s+)?';
    const partOf = new RegExp('^' + of + '\\d[\\d,]*(?![\\d.]*%)'), wholeOf = new RegExp('\\d' + of + '$'), share = /^(?:\s+[a-z]+){0,3}\s*[(\[]\s*\d+(?:\.\d+)?\s?(?:%|per\s?cent)?\s*[)\]]/i;
    for (const m of s.matchAll(/(?<![\d.,\w-])(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?:\s?(k|thousand|million)\b)?(?![\d.,]*\d|\s?%|\s?per\s?cent)/gi)) {
      const n = scaled(m[1], m[2]), end = m.index + m[0].length;
      if (!m[2] && /\./.test(m[1])) continue;
      const whole = wholeOf.test(s.slice(0, m.index)), had = found.length;
      if (!whole && (partOf.test(s.slice(end)) || share.test(s.slice(end)))) skipped.push(n);
      else if (n >= 10 && (whole || !NOT_SIZE.test(s.slice(end)))) found.push({ n, start: m.index, end, whole });
      else if (EVENT.test(s.slice(end))) events.push(n);
      if (found.length > had || skipped.includes(n) || events.includes(n)) stops.push(m.index);
    }
    const list = found.map((f, i) => Object.assign(f, { before: s.slice(i ? found[i - 1].end : 0, f.start), after: s.slice(f.end, stops.find(at => at >= f.end)) }));
    return Object.assign(list, { skipped, events });
  }

  const CONTROL = /\b(?:placebos?|controls?|comparison|dummy|sham|sugar pills?|untreated|unvaccinated|usual care|standard (?:care|treatment)|without|nothing|didn['\u2019]?t|did not|(?:were|was) not|weren['\u2019]?t)\b|^[\s,]*(?:people |patients )?(?:who )?not\b/i;
  const TREATED = /\b(?:treated|treatment|drugs?|pills?|vaccines?|vaccinated|intervention|active|given|got|took(?! part)|taking|receiv\w*|using|used|assigned|on (?:the|it))\b/i;
  // "placebo group: 4,683", "drug (n=4,678)": the name comes before the number
  const LABEL = /\b([a-z]+(?: care| pill| treatment)?)(?:\s+(?:group|arm))?\s*[:,=]?\s*\(?(?:n\s*=\s*)?$/i;

  /*
   * Two group sizes, in the ways the patterns above miss: "4,678 people treated and 4,683 not",
   * "n=4678 vs n=4683", "placebo 4,683, drug 4,678". Two numbers are the two groups when they're
   * about the same size, when they add up to a third, or when one is plainly the comparison group.
   */
  // The words that go with one number, up to the next pause
  const clause = f => f.after.split(/[,.;:()]|\b(?:cut|lower|reduc|rais|prevent|against|for|finds?|found|shows?|says?|suggest)/i)[0];
  const GOT_SICK = /\b(?:strokes?|attacks?|cancers?|infections?|died|deaths?|events?|falls?|fractures?|problems?)\b(?!\s+(?:patients?|survivors?))/i;
  const ALL = new RegExp('^\\s*(?:[a-z-]+\\s+)?(?:(?:' + PEOPLE + ')\\s*)?(?:took part|enrol\\w*|in all|in total|randomi[sz]ed|and|with|\\s)*$', 'i'); // "9,361 people", "3,000 adults took part"
  // Two sizes with no labels have to stand side by side: "4,678 and 4,683 people", not "9,361 people, 8,900 after exclusions"
  const BARE = new RegExp('^\\s*(?:(?:' + PEOPLE + ')\\b)?\\s*(?:in (?:the|each|an)?\\s?(?:other|second|group|arm)\\b.*|each)?\\s*$', 'i');
  const DONE = /\b(?:complet|finish|stay(?:ed|ing)|remain|analy[sz]|includ|eligib|drop|withdr|left)\w*/i; // some of the same people
  // "1,319 people with a stroke", when strokes are what the headline is about
  const WITH = /^\s+(?:[a-z]+\s+){0,2}?(?:with|who (?:had|got|suffered))\s+(?:an? |the )?(?:[a-z]+ )?(stroke|attack|infection|cancer|fall|fracture|death|disease|migraine)s?\b/i;
  const sickOnes = (f, text) => { const m = WITH.exec(f.after); return !!m && new RegExp('\\b' + m[1], 'i').test(text.replace(f.after, ' ')); };
  const TITLE = new RegExp('\\b(?:events?|deaths?|cases|strokes?|attacks?|infections?|cancers?|falls?|fractures?)\\s*:\\s*$', 'i'); // "strokes: 243 on the drug"
  const STOPPED = /\b(?:did(?: not|n['\u2019]?t)|(?:were|was) not)\s+(?!(?:get|have|take|use|receive|try|given|treated|vaccinated)\b)[a-z]/i; // "900 did not finish"
  function pairOf(list) {
    const near = (a, b) => Math.max(a, b) <= 1.25 * Math.min(a, b);
    const role = (f, labels) => {
      const words = labels ? LABEL.exec(f.before)[1] : f.after;
      return CONTROL.test(words) ? 'control' : TREATED.test(words) ? 'treated' : null;
    };
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], others = list.filter(f => f !== a && f !== b), total = others.some(f => Math.abs(a.n + b.n - f.n) <= 0.02 * f.n);
      if (others.length && !total || j !== i + 1 || ILL.test(a.after) && !TREATED.test(a.after) || STOPPED.test(b.after) || list.events.includes(a.n + b.n)) continue;
      const named = f => { const m = LABEL.exec(f.before); return !!m && (CONTROL.test(m[1]) || TREATED.test(m[1])); }, labels = named(a) && named(b);
      const ra = role(a, labels), rb = role(b, labels), clear = (ra === 'control') !== (rb === 'control');
      if (!(clear && (ra && rb || near(a.n, b.n)) || near(a.n, b.n) || total && clear)) continue;
      if (!total && !(ra && rb) && DONE.test(clause(b))) continue;
      const sick = !total && !(a.whole && b.whole) && (TITLE.test(a.before) || GOT_SICK.test(clause(a)) || GOT_SICK.test(clause(b))), both = clear && !!ra && !!rb;
      return Object.assign(ra === 'control' && rb !== 'control' ? { nc: a.n, nt: b.n } : { nt: a.n, nc: b.n }, { clear, both, sick, sure: both || !!total || a.whole && b.whole || ra === 'control' || rb === 'control' || BARE.test(clause(b)) });
    }
    // "3,000 adults, 1,500 on placebo" and "9,361 people, 4,678 of them treated": the rest are the other group
    const [whole, part] = list, kind = list.length === 2 && !role(whole) && !ILL.test(whole.after) && !STOPPED.test(part.after) && role(part);
    if (!kind || list.events.length || part.n >= whole.n || whole.n - part.n < 10) return null;
    return Object.assign(kind === 'control' ? { nc: part.n, nt: whole.n - part.n } : { nt: part.n, nc: whole.n - part.n }, { clear: true, sure: part.n >= 0.4 * whole.n && part.n <= 0.6 * whole.n && ALL.test(clause(whole)) });
  }
  // "Two groups of 4,680" and "4,680 in each group"
  const EACH = new RegExp('\\b(?:2|two)\\s+(?:equal\\s+|similar\\s+)?(?:groups|arms)\\s+of\\s+(?:about\\s+)?(' + NUMBER + ')(?!\\s*(?:and|vs|versus|,|\\/)\\s*\\d)|(?<![\\d.,])(' + NUMBER + ')\\s+(?:(?:' + PEOPLE + ')\\s+)?(?:(?:in|to)\\s+(?:each|both)|per)\\s+(?:study\\s+)?(?:groups?|arms?)\\b', 'i');
  const MANY = /\b(?:[3-9]|three|four|five|six|several)\s+(?:equal\s+|similar\s+)?(?:groups|arms)\b/i;
  function eachOf(text) {
    const m = EACH.exec(text), n = m && scaled(m[1] || m[2]);
    return m && !MANY.test(text) && !/\d\s*(?:and|vs\.?|versus|,|\/)\s*$/i.test(text.slice(0, m.index)) ? { nt: n, nc: n, clear: true, sure: true } : null;
  }
  // A number about as big as the study that nothing accounts for
  const leftOver = (list, people, groups) => !(groups && groups.nt) && list.some(f => f.whole && (TREATED.test(f.after) || CONTROL.test(f.after))) || // "3,000 of 9,000 took it"
    list.some(f => f.n > people / 4 && f.n < people * 4 && f.n !== people && !(groups && groups.nt && (f.n === groups.nt || f.n === groups.nc)) &&
    !list.some(g => g !== f && g.n + f.n === people) && !(groups && groups.nt && f.n === people)) ||
    // or what was read as the study is really how many people got sick
    [groups && groups.nt ? groups.nt : people, groups && groups.nt ? groups.nc : people].some(n => list.skipped.includes(n) && !list.some(f => f.n === n));
  /*
   * "4,678 people on the drug", "4,678 vaccinated people", "the drug group (n=4,678)": one group, not
   * the whole study. Returns 'nt', 'nc', or 'unsure' when both groups are named and nothing says "or".
   */
  const IN_ARM = /\b(?:on(?! average)|took(?! part)|tak(?:es?|ing)|given|got|gets?|getting|receiv\w*|us(?:ed|ing|ers?)|dr[aiu]nk\w*|ate|eat\w*|treated|vaccinated|(?:assigned|allocated|randomi[sz]ed) to|drugs?|pills?|vaccines?|group|arm|intervention)\b/i;
  const NAMED = /\b(?:drug|pill|vaccine|treatment|treated|vaccinated|intervention|placebo|control|comparison|gave|giving)(?:\s+(?:group|arm))?(?:\s+of)?\s*[:(]?\s*(?:n\s*=\s*)?$/i;
  const NO_DRUG = /\b(?:placebos?|controls?|dummy|sham|sugar pills?|untreated|unvaccinated|usual care|standard (?:care|treatment)|nothing)\b/i;
  function armOf(f) {
    const words = clause(f).split(/\s+/).slice(0, 10).join(' '), name = NAMED.exec(f.before), none = NO_DRUG.test(words);
    if (/\b(?:or|either|groups|arms)\b/i.test(words)) return null;
    if (none) return IN_ARM.test(words.replace(NO_DRUG, '').replace(/\b(?:on|in|got|took|had|given|receiv\w*|assigned to|group|arm)\b/gi, '')) ? 'unsure' : 'nc';
    if (!name && !IN_ARM.test(words) && /\bwho\s+(?!(?:were|was|are|had|have|joined|enrol|took part|complet|participat|lived?|surviv)\w*)[a-z]/i.test(words)) return 'unsure'; // "who exercised"
    return name ? /placebo|control|comparison/i.test(name[0]) ? 'nc' : 'nt' : IN_ARM.test(words) ? 'nt' : null;
  }
  const UNEVEN = /\d\s+(?:[a-z]+\s+)?(?:couples|pairs|families|households)\b|\b(?:one|two|a|three)[ -](?:third|quarter|fifth)s?\b|\b(?!1:1\b)[1-9]\s?:\s?[1-9]\b(?![:\d])|\b[1-9] (?:in|out of) (?:every )?[2-9]\b[^,.;]{0,20}\b(?:got|given|took|drug|placebo|treated)\b/i;
  const SEXES = /\b(?:women|woman|men|man|girls|boys|males?|females?|children|adults|kids|mothers|babies)\b/i;
  // "4,678 people treated" is one group, unless it's "a trial of 4,678 people treated with ..."
  const ONE_GROUP = new RegExp('(?<!\\b(?:of|in|with|involving|among)\\s+)(?<![\\d.,])(' + NUMBER + ')\\s+(?:(?:' + PEOPLE + ')\\s+)?(?:(?:were|was)\\s+)?treated(?=\\s*(?:$|[,.;]))', 'i');

  // A number with no word for people after it has to stand by itself, or sit where only people can: "in 5,000", "5,000 were randomized"
  const ALONE = new RegExp('(?:(?:^|[,.;:(%]|\\b(?:in|among|(?:study|trial|survey|analysis|review|samples?|total|groups?|cohort) of|involving|enrolled|recruited|followed|tested))\\s*(?:about |some |nearly |more than |over |around )?)(\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?(?=\\s?(?:k|thousand|million)\\b))(?:\\s?(k|thousand|million)\\b)?(?=\\s*(?:$|[,.;:)(]|\\b(?:and|but|finds?|found|shows?|says?|suggests?)\\b))', 'i');
  const JOINED = new RegExp('(?<![\\d.,])(\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?(?=\\s?(?:k|thousand|million)\\b))(?:\\s?(k|thousand|million)\\b)?\\s+(?:were|was|who|had|got|given|took|on|in|enrol\\w*|follow\\w*|randomi[sz]ed|joined|volunteer\\w*|recruited|treated|vaccinated|assigned|completed|studied|tested)\\b', 'i');
  const PEOPLE_OF = /\b(?:in|among|of)\s+(\d{1,3}(?:,\d{3})+)()\s+[A-Z][a-z]+(?:s|ese|ish)\b/; // "in 5,000 Icelanders"
  function findPeople(text) {
    const n = '(' + NUMBER + ')\\s?(k|m|thousand|million)?';
    const tries = [
      new RegExp('\\bn\\s*=\\s*' + n + '\\b', 'i'),
      new RegExp('(?:^|[^\\d.,-])' + n + '(?!\\s?(?:%|per\\s?cent|percentage|times\\b|fold\\b))[- ](?!(?:more|fewer|extra|additional|excess) )(?:[a-z\'-]+ ){0,3}(?:' + PEOPLE + ')\\b', 'i'),
      new RegExp('\\b(?:study|trial|survey|analysis|review) of (?:about |some |nearly |more than |over |around )?' + n + '\\b(?!-year)', 'i'),
      new RegExp('(?:^|[^\\d.,-])()(half a million)()', 'i'),
      // "enrolled 800 tots", whatever they're called
      new RegExp('\\b(?:enrol|recruit|follow|track|involv|includ|survey|studied|examin|analy[sz])\\w*\\s+(?:about |some |nearly |more than |over |around )?' + n + '\\s+(?!(?:%|per\\s?cent|percentage|times|(?:hour|day|week|month|year|decade)s?|hospitals?|countries|studies|trials|sites?|cent(?:er|re)s?|clinics?|cities|states|cases|deaths|foods?|genes?|mg|g|kg|ml)\\b)[a-z]', 'i')
    ];
    for (const t of tries) {
      const m = t.exec(text);
      if (!m || !m[2] && /\.\d/.test(m[1] || '')) continue; // "1.234 in patients" isn't a number of people
      if (/half a million/i.test(m[2] || '')) return 500000;
      const people = scaled(m[1], m[2]);
      if (/^\d+-year/i.test(text.slice(m.index).replace(/^\D+/, ''))) continue;
      return people;
    }
    // Otherwise a large number with a comma or a k, standing by itself
    const m = ALONE.exec(text) || JOINED.exec(text) || PEOPLE_OF.exec(text);
    if (m) return scaled(m[1], (m[2] || '').trim());
    const last = /(?:(?<!\d)[.;:,]\s*|[.;:,]\s+)(\d{2,7})\s*$/.exec(text); // "... by 30%. 160", but not a year
    return last && !/^(?:19|20)\d\d$/.test(last[1]) ? Number(last[1]) : null;
  }

  /*
   * Does the story say nothing clear changed? "Did not cut strokes but lowered heart
   * attacks by 30%" says so about strokes only, so a "but" on the way to the figure
   * ends its reach. The one exception is "30% lower, but not significant".
   */
  // "Does not cut risk by 20%": the 20% didn't happen. "Did not cut strokes, 12% lower" is a real figure that isn't clear
  // "Experts reject claim that the jab triples autism risk", "no evidence aspirin cuts risk by 40%", with the change after it
  const REJECTED = /\b(?:(?:reject|debunk|dismiss|refut|disprov|disput|retract|withdraw|disown)(?:s|es|ed|ing)?|withdr[ae]wn?|(?:casts?|casting|rais(?:es|ing|ed)) (?:serious |fresh |new )?doubts? (?:on|about|over)|(?:no|little|scant|insufficient) (?:good |strong |clear |real )?(?:evidence|proof|sign)|(?:fail(?:s|ed)?|unable) to (?:find|show|prove|confirm|replicate)|(?:false|misleading|bogus|debunked|baseless|unproven) (?:viral )?(?:claims?|posts?|rumou?rs?|stud(?:y|ies)|reports?)|(?:a |the )?myth(?: that)?)\b(?:(?!\b(?:but|however|yet|although|though|while|whereas|instead|finds|found|shows)\b)[^;:.]|\.(?=\d)){0,110}$/i;
  // Withdrawing a drug or turning one down isn't doubting a claim
  const ABOUT_PRODUCT = /\b(?:withdr[ae]wn?|withdraw(?:s|ing|al)?|reject(?:s|ed|ing)?|dismiss(?:es|ed|ing)?|retract(?:s|ed|ing)?)\b(?! that\b)(?=(?:(?!\b(?:claims?|stud(?:y|ies)|papers?|theor(?:y|ies)|reports?|research|link|articles?|ideas?)\b)[^;:.])*$)/i;
  /*
   * A headline about a false claim: "Vaccines doubling autism risk is a myth", "Hoax says 5G doubles cancer risk",
   * "Viral post says garlic halves stroke risk. It doesn't". The doubt can come before the figure or after it, so this
   * reads the whole headline. A doubt about something else is taken out first ("debunking an old myth", "easing doubts").
   */
  const NOT_THIS = /\bfalse[- ](?:positives?|negatives?|alarms?|teeth|starts?|memor(?:y|ies))\b|\b(?:no|without (?:a )?|beyond|self-?|little|leaves? no|despite|eas\w+|end\w*|eras\w+|clear\w*|settl\w+|quell\w*|defy\w*|amid) ?(?:\w+ )?(?:doubts?|sk?c?eptic(?:s|ism))\b|(?:,|\band|\bwhile|\bby) (?:debunk|dispel|bust|overturn|disprov|upend|refut|challeng)\w* (?:an?|the|some)? ?(?:[\w-]+ ){0,2}?(?:myths?|beliefs?|ideas?|claims?|assumptions?|wisdom)\b(?! (?:that|of)\b)|\bfake (?:tan\w*|nails?|meat|sugar|eggs?|pills?|drugs?|medicines?)\b|\bwrong(?:ly)? (?:dose|shoes?|kind|type|diagnos\w+|prescri\w+|blood|drug|way|time|glasses|size)\b|\bwrongly (?:diagnos|prescri|treat)\w+|\bhoax (?:calls?|callers?)\b|\bconspiracy (?:beliefs?|believers?|thinking)\b|\bdoubt(?:s|ed|ing)? (?:themsel|their|your|her|his)\w*|\b(?:sk?c?eptics|doubters|critics) (?:\w+ ){0,2}wrong\b/gi;
  const DOUBT_WORD = /\b(?:myths?|hoax(?:es)?|debunk(?:s|ed|ing)?|misinformation|disinformation|conspirac(?:y|ies)|falsely|wrongly|baseless(?:ly)?|unfounded|groundless|discredited|disproven?|disproved|refut(?:e|es|ed|ing)|untrue|bogus|pseudoscience|misleading(?:ly)?|misled|fact[- ]?check(?:s|ed|ers?|ing)?|fraudulent|fabricated|doubts?|doubted|doubtful|dubious|disputed?|disputes|disputing|sk?c?eptic(?:s|al|ism)?|unconvinced|disagree(?:s|d)?|(?:stud(?:y|ies)|papers?|research|reports?|articles?|claims?|findings?) (?:(?:\S+ ){0,14})?(?:retracted|withdrawn)|retract(?:s|ed|ing)? (?:[\w-]+ ){0,4}(?:stud(?:y|ies)|papers?|research|reports?|articles?|claims?|findings?)|fake (?:news|claims?|stud(?:y|ies)|posts?|videos?|stor(?:y|ies)|reports?|ads?|cures?|experts?)|false(?:hoods?)?|nonsense|lies?(?= (?:that|about)\b)|not (?:actually |really |quite )?true|quack(?:s|ery)?)\b|\b(?:is|are|was|were|isn['\u2019]t|aren['\u2019]t|wasn['\u2019]t|weren['\u2019]t|['\u2019]s)(?: not)? (?:(?:just|all|simply|completely|totally|flat|plain|probably|almost|likely|certainly|an?|the|so|very) ){0,3}(?:wrong|incorrect|inaccurate|a lie|lies|fake|flawed|exaggerated|overblown|overstated|unproven|unsupported|implausible|impossible|made[- ]up)\b|\b(?:isn['\u2019]t|aren['\u2019]t|is not|are not|wasn['\u2019]t|was not) (?:true|real|right|correct|so|supported|backed|proven|what the (?:study|evidence|research))\b|[.!?\u2014-] ?(?:no,? |but |actually,? |in fact,? )?(?:it|they|that|this|he|she) (?:doesn['\u2019]t|does not|don['\u2019]t|do not|didn['\u2019]t|did not|isn['\u2019]t|aren['\u2019]t|won['\u2019]t|can['\u2019]t)\b(?=\s*(?:[.!?]|$))|\bno,? (?:it|they) (?:doesn|don|won|isn|aren|didn)['\u2019]t\b|\b(?:there(?:['\u2019]s| is)|with|has|have|had|offers?|cit(?:es|ing)) (?:no|little|scant) (?:good |real |solid |strong |scientific )?(?:evidence|proof|data)(?= (?:for|behind|to (?:back|support))\b|\s*(?:[.,;!?]|$))|\bwithout (?:any )?(?:evidence|proof)\b(?! of\b)|\b(?:question(?:s|ed|ing)?|challeng(?:es?|ed|ing)|criticiz(?:es?|ed|ing)|warn(?:s|ed)? against) (?:the |a |an |this |new |viral )*(?:claims?|stud(?:y|ies)|findings?|link|research|report|post)\b|\bdon['\u2019]t (?:believe|trust|fall for)\b|\bnot so fast\b/i;
  const doubted = s => DOUBT_WORD.test(s.replace(NOT_THIS, ' '));
  // Large studies have answered this one, and a number here would only repeat the claim
  const VACCINES = /\b(?:vaccin\w*|immuni[sz]ation\w*|inoculat\w*|jabs?|shots?|mmr|thimerosal|thiomersal)\b/i, AUTISM = /\b(?:autis(?:m|tic)|asd|asperger\w*)\b/i;
  const NOT_CAUSE = /^(?!.*\b(?:but|unless|if|however|yet)\b).*\b(?:(?:do|does|did)(?:n['\u2019]t| not)|(?:is|are)(?:n['\u2019]t| not) (?:linked|tied|associated))\b (?:(?:cause|raise|increase|lower|cut|reduce|trigger|lead to|to|with)\b)/i;
  const DENIED = new RegExp('(?:\\b(?:not|never|no longer|cannot|fail(?:s|ed|ing)? to)|n[\'\\u2019]t)\\s+(?:(?:actually|really|even|ever)\\s+)?' + MOVES + '\\s+(?:(?!(?:but|yet|however|although|though|while|whereas|and ' + MOVES + ')\\b)[a-z\'\\u2019-]+\\s+){0,8}?(?:by|in)\\s+(?:[a-z]+\\s+){0,3}$', 'i');
  function saysNoChange(text, figure) {
    const tries = [
      /\b(?:fail(?:s|ed|ing)? to|(?:did|does|do|was|were|is|could)(?:\s+not|n['\u2019]t))\s+(?:[a-z]+ly\s+)?(?:cut|lower|reduc|rais|increas|prevent|chang|protect|help|affect|make|better|different)/gi,
      /\bno\s+(?:clear\s+|real\s+|significant\s+|meaningful\s+)?(?:benefit|effect|difference|link|improvement|reduction|increase)\b/gi,
      /\bno\s+(?:better|more\s+effective)\s+than(?:\s+(?:an?\s+|the\s+)?(?:placebos?|dumm(?:y|ies)|sugar)(?:\s+(?:pills?|drugs?|shots?|treatments?))?)?/gi,
      /\b(?:not|no|without|isn't|wasn't)\s+(?:a\s+)?(?:statistically\s+)?significan\w*|\bnon-?significant/gi
    ];
    const turn = /\b(?:but|yet|however|although|though|while|whereas)\b|\band\s+(?:[a-z]+ly\s+)?(?:cut|lower|reduc|rais|increas)\w*/i;
    for (const [i, pattern] of tries.entries()) for (const m of text.matchAll(pattern)) {
      if (figure == null) return true;
      const end = m.index + m[0].length, before = end <= figure;
      if (!turn.test(before ? text.slice(end, figure) : text.slice(figure, m.index))) return true;
      // After a "but": about the figure itself, unless it goes on to name something else
      if (!before && i > 0 && !/ly$/i.test(m[0]) && !/^\s+(?:on|in|for|to|with|between)\b/i.test(text.slice(end))) return true;
    }
    return false;
  }

  function findSignificance(text, figure) {
    if (saysNoChange(text, figure)) return { value: 'no' };
    const m = /\bp\s*(?:-?value)?\s*(?:of\s*)?([=<>])\s*(\d*\.\d+)/i.exec(text);
    if (m) {
      const p = m[2].startsWith('.') ? '0' + m[2] : m[2];
      if (m[1] === '=') return { value: { p } };
      if (m[1] === '>') return { value: Number(p) >= 0.05 ? 'no' : 'any' };
      return { value: Number(p) === 0.05 ? 'yes' : { below: p } };
    }
    return { value: 'yes', assumed: !/statistically significant|significantly/i.test(text) };
  }

  // "Takes 36 minutes off your life", "adds 7 years to your life", "live 5 years longer"
  const SPELL = '((?:' + NUMBER + '|' + WORDS + '|an?)\\s+(?:extra |more )?(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?))';
  const LIFE = new RegExp('\\b' + SPELL + '\\s+(?:off|from|to|of)\\s+(?:[a-z]+\\s+){0,2}?(?:li(?:fe|ves)|lifespans?|life expectancy)\\b|\\b(?:li(?:fe|ves)|lifespans?|life expectancy)\\s+(?:is |are )?(?:cut |shorter |longer |shortened )?(?:by\\s+)?' + SPELL + '|\\bli(?:ve|ves|ved|ving)\\s+' + SPELL + '\\s+(?:longer|less|more)\\b', 'i');
  // "Causes side effects in 30% of patients", "helps 2%", "56% likely to relapse": one group's number, and nothing to hold it against
  const WHO = '(?:' + PEOPLE.replace('|cases|', '|') + ')', ONLY = '(?:(?:for|in|only|just|about|around|nearly|almost|over|up to|as high as|as many as|more than)\\s+)*', SHARE_OF = '(' + NUMBER + ')\\s?(?:%|per\\s?cent)';
  const SIDES = [[new RegExp('\\b(?:help|work|cure|benefit)(?:s|ed)?\\s+' + ONLY + SHARE_OF + '(?=\\s*(?:$|[.,;:!?]|(?:of|in|for|with|when|after|study|trial)\\b))(?!\\s+of\\s+(?:the )?time)', 'i'), 'helped'],
    [new RegExp('\\b(?:(?:caus|trigger)(?:es?|ed|s)|side effects?)\\b[^%.;]{0,60}?\\s' + SHARE_OF + '\\s+of\\s+(?:[a-z-]+\\s+){0,2}' + WHO + '\\b', 'i'), 'had'],
    [new RegExp(SHARE_OF + '\\s+of\\s+(?:[a-z-]+\\s+){0,2}' + WHO + '\\s+(?:on|taking|given|using|who (?:took|take|got|used|use))\\b', 'i'), 'had'], [new RegExp(SHARE_OF + '\\s+likely\\s+to\\b', 'i'), 'group']];
  function oneSide(text) {
    if ((text.match(/\d\s?(?:%|per\s?cent)/gi) || []).length !== 1) return null;
    for (const [pattern, side] of SIDES) { const m = pattern.exec(text); if (m) return { side, share: m[1] }; }
    return null;
  }
  // "Lowers IQ by 2 points"
  const SCORE = new RegExp('\\bby\\s+(?:about |nearly |almost |around )?((?:' + NUMBER + '|' + WORDS + ')\\s+(?:[a-z]+\\s+)?points?)\\b|((?:' + NUMBER + '|' + WORDS + ')[ -](?:IQ )?points?)\\s+(?:lower|higher|drop|rise|fall|gain|loss|increase|decrease|less|more)\\b', 'i');
  // "Send 100,000 kids to ER every year": how many, and nothing about out of how many
  const HURT = '(?:sent|struck|send|kill|affect|injure|hospitali[sz]e|sicken|strike|infect|harm|claim|hurt|poison)(?:s|ed|d)?', MANY_OF = '(?:about |nearly |almost |around |over |more than |some |up to |an estimated )*\\d[\\d,.]*(?:\\s?(?:k|thousand|million))?\\s+(?:[a-z]+\\s+)?(' + PEOPLE + ')\\b';
  const COUNTED = [new RegExp('\\b' + HURT + '\\s+' + MANY_OF, 'i'), new RegExp('^\\W*' + MANY_OF + '\\s+.*\\b(?:(?:each|every|a|per) year|annually|yearly)\\W*$', 'i')];
  const SAVED = new RegExp('\\b(?:prevent|avert|avoid|sav|caus)(?:es?|ed|s)\\s+' + MANY_OF.replace('(' + PEOPLE + ')', '(deaths|lives|infections|strokes|heart attacks|cancers)'), 'i');
  // "Claim 200,000 U.S. lives a year"
  const LIVES = new RegExp('\\b' + HURT + '\\s+(?:about |nearly |almost |around |over |more than |some |up to |an estimated )*\\d[\\d,.]*(?:\\s?(?:k|thousand|million))?\\s+(?:[a-z.]+\\s+)?lives\\b', 'i');
  function plainCount(text) {
    if (/\b(?:study|trial|survey|review|analysis|poll)\b/i.test(text)) return null;
    const m = COUNTED.map(p => p.exec(text)).find(Boolean);
    const saved = SAVED.exec(text);
    return m ? m[1] : saved ? (/^(?:deaths|lives)$/i.test(saved[1]) ? 'people' : saved[1].toLowerCase()) : LIVES.test(text) ? 'people' : null;
  }

  /*
   * parse(text) returns
   *   change ("50"), direction, people, nc, nt, significance
   *   measure                         'odds' when it compares odds, otherwise null
   *   loose, within, adjusted, upTo   how exactly to read the figure
   *   assumed                         what was filled in rather than read
   *   figures                         the percentages to pick from, when there's more than one
   *   spare                           true when it gives more numbers of people than were understood
   *   problem                         null, or why it can't be counted
   */
  // Spanish, mostly: several of its small words and none of the English ones
  const foreign = s => !/\b(?:the|of|and|with|to|in|for|by|risk|study)\b/i.test(s) && (s.match(/(?<![\p{L}])(?:de|del|los|las|el|la|un|una|que|por|para|con|según|más|en|y|al|se|su)(?![\p{L}])/giu) || []).length >= 3;
  function parse(input) {
    const out = reading(input);
    if (VACCINES.test(out.text) && AUTISM.test(out.text) && !['rejected', 'denied', 'zero', 'no-link'].includes(out.problem))
      Object.assign(out, { problem: 'vaccine-autism', change: null, direction: null, people: null, nc: null, nt: null });
    return out;
  }
  function reading(input) {
    const whole = tidy(input);
    // "Up to", "as much as": the best case, not the usual one
    const best = new RegExp('\\b(?:up to|as (?:much|many|high) as|at most|no more than|a maximum of)(?=\\s+(?:(?:about |around |nearly )?(?:' + NUMBER + '|' + WORDS + ')\\s?(?:%|per\\s?cent|pc\\b|times\\b|fold\\b)|an?\\b|one\\b|half\\b|two[- ]thirds|three[- ]quarters))', 'gi');
    const upTo = best.test(whole);
    let text = american(unquoted(whole).replace(best, 'as high as').replace(new RegExp('\\b(\\d|' + WORDS + ') and a half(?=[- ]times\\b)', 'gi'), (m, n) => (SMALL[n.toLowerCase()] || n) + '.5').replace(/(?<!\b(?:is|are|was|were|be|goes|go|went|gone|speeds?|ends?|signs?|grow|growing|made|backs?|wakes?|stands?|sit|gets?|got|moves?|crops?|creeps?|shoots?|shot|risks?|rates?|cases|deaths?|up|and|jump\w*|climb\w*|push\w*|drive\w*|bring\w*|clean\w*|clear\w*|tak\w*|following|\d|%),?) up (?=(?:your |the )?(?:[\w'\u2019-]+ ){0,3}risks?(?: of (?:[\w'\u2019-]+ ){1,4}?)? ?by (?:about |nearly |almost |up to )?\d)/gi, ' raises ')
      .replace(/\b(?:push|driv|bring)e?s? (up|down)(?= (?:your |the |their |his |her )?(?:risks?|odds|chances?)\b)/gi, (m, way) => /^up$/i.test(way) ? 'raises' : 'lowers')).replace(MADE_OF, m => ' '.repeat(m.length));
    const out = {
      text: whole, change: null, direction: null, people: null, nc: null, nt: null,
      measure: null, significance: 'yes', loose: false, within: null, adjusted: false, upTo,
      assumed: {}, problem: null, points: null
    };
    if (!whole) { out.problem = 'empty'; return out; }
    if (foreign(whole)) { out.problem = 'language'; return out; }
    if (doubted(whole) && (findChange(withoutCI(text)) || /\d\s?%|\b(?:doubl|tripl|quadrupl|halv)(?:e|es|ed|ing)\b/i.test(whole))) { out.problem = 'rejected'; return out; }

    const sig = findSignificance(text);
    out.significance = sig.value;
    out.assumed.significance = !!sig.assumed;
    out.adjusted = /\badjust/i.test(text) || /\bhazards? ratio\b|\bHR\b/i.test(text.replace(/HR(?=[a-z])/g, ''));

    const counts = withoutRates(text), list = countsOfPeople(counts), arms = eachOf(counts) || pairOf(list);
    let groups = findGroups(counts);
    if (arms && (!groups || (groups.people || arms.both) && arms.clear)) groups = arms;
    if (groups && groups.people) { out.people = groups.people; out.assumed.groups = true; } else if (groups) {
      out.nc = groups.nc; out.nt = groups.nt; out.people = groups.nc + groups.nt;
    } else {
      out.people = findPeople(counts);
      if (out.people != null && otherGroup(counts, out.people)) out.people = null; // one of two groups, so ask for both
      out.assumed.groups = true;
    }

    const single = list.length === 1 && !(groups && groups.nc) && ONE_GROUP.exec(counts);
    if (single) { out.people = null; out.nt = list[0].n; } else if (out.people != null && (MANY.test(counts) || leftOver(list, out.people, groups))) {
      out.people = out.nc = out.nt = null;
      out.spare = true;
    }
    /*
     * Only plain sizes are used as they are: two groups that are each described, or one number of people
     * with nothing beside it that says it's one group, and no other number left over. Anything else is a
     * guess (out.unsure), which the page puts in the boxes and asks about.
     */
    if (out.people != null) {
      const two = groups && groups.nt ? [groups.nt, groups.nc] : null, all = two ? two[0] + two[1] : out.people;
      const people = groups && groups.people && list.length === 2 ? list : null, only = !two && !people && list.length === 1 ? armOf(list[0]) : null;
      const extra = list.some(f => !(two && two.includes(f.n)) && !(people && people.includes(f)) && Math.abs(f.n - all) > 0.02 * all);
      out.events = list.events.length === 1 && !list.skipped.length && list.events[0] < out.people ? list.events[0] : null;
      if (groups && groups.sick || list.events.includes(out.people) || list.length && TITLE.test(list[0].before) || list.length === 1 && sickOnes(list[0], counts) || two && list.some(f => f.n > 1.5 * all) || list.events.length && (extra || two && two.some(n => list.events.includes(n)) || !two && list.length > 1 || only)) {
        out.people = out.nc = out.nt = null; // these may be the people who got sick, so the boxes stay empty
        out.spare = true;
      } else if (only === 'nt' || only === 'nc') out.arm = only;
      else if (people && !people.every(f => SEXES.test(f.after))) { out.unsure = true; out.sizes = people.map(f => f.n); }
      else if (extra || only || !two && UNEVEN.test(text) || two && !(arms && arms.sure && arms.nt === two[0] && arms.nc === two[1])) out.unsure = true;
    }

    const points = new RegExp('(' + NUMBER + '|\\b(?:' + WORDS + '))[ -]?(?:percentage|percent|%)[- ]points?', 'i').exec(text);
    const given = difference(text), rates = twoRates(text);
    if (given) { out.problem = 'difference'; out.difference = given; return out; }
    if (rates && rates.one) { out.problem = 'one-rate'; out.rate = rates.one; return out; }
    if (rates) { out.problem = 'absolute'; Object.assign(out, rates); return out; }
    const real = REAL.exec(text);
    // "The real reduction was 30%" may still be a share of the risk. Beside a much larger percentage it isn't
    const larger = n => [...withoutCI(text).matchAll(new RegExp('(' + NUMBER + ')\\s?(?:%|per\\s?cent)', 'gi'))].some(m => Number(m[1]) >= 2 * n);
    if (real && real[1] && !/^absolute/i.test(real[0]) && !(Number(real[1]) <= 10 && larger(Number(real[1])))) { out.problem = 'real'; out.real = real[1]; return out; }
    if (real && Number(real[1] || real[2]) > 0) { out.problem = 'points'; out.points = Number(real[1] || real[2]); return out; }
    if (points) { out.problem = 'points'; out.points = SMALL[points[1].toLowerCase()] || Number(points[1]); return out; }
    if (/\bodds\b/i.test(text.replace(IDIOM, ' ')) || ODDS.test(text)) out.measure = 'odds';
    if (PER_STEP.test(text) || PER_UNIT.test(text)) { out.problem = 'per-step'; return out; }
    if (VERSUS.test(text)) {
      // "As effective as drugs, cuts depression 30%": the second part is a risk of its own
      const rest = text.replace(COMPARED, m => ' '.repeat(m.length)), own = findChange(withoutCI(rest));
      if (!own || own.several || own.direction === 'unsure' || isAmount(rest)) { out.problem = 'versus'; return out; }
      text = rest;
    }
    text = portioned(text);
    // "Lowers cholesterol by 60%, cutting heart attack risk by 20%": the part about a risk is the one to count
    if (isAmount(text)) {
      const parts = text.split(/(?<=[,;]\s)|(?=\s(?:and|while)\s)/), risks = parts.filter(t => /\b(?:risks?|odds|chances?|likely)\b/i.test(t) && !isAmount(t) && findChange(withoutCI(t)));
      if (parts.length > 1 && risks.length === 1) text = parts.map(t => t === risks[0] ? t : ' '.repeat(t.length)).join('');
    }
    if (isAmount(text)) { out.problem = 'not-risk'; return out; }
    if (CONTENT.test(text)) text = text.replace(CONTENT, m => ' '.repeat(m.length)); // "40% more sugar" beside a risk of its own
    if (BLAMED.test(text) && !/\b(?:risk(?! factors?)|likely|chances?)\b/i.test(text)) { out.problem = 'blamed'; return out; }
    // "cuts deaths by 30%, 45% of patients were women" has its own change, so the share doesn't matter
    const changes = /\bby\s+(?:[a-z]+\s+){0,2}\d[\d.,]*\s?(?:%|per\s?cent)|(?:%|per\s?cent)\s+(?:lower|less|fewer|higher|more|greater|reduction|increase|drop|cut|rise)\b/i;
    const clear = withoutCI(text), amount = '(\\d+(?:\\.\\d+)?)\\s?(?:%|per\\s?cent)';
    const pair = /\bfrom\s+(\d+(?:\.\d+)?)\s?(?:%|per\s?cent)?\s+(?:down\s+|up\s+)?to\s+(\d+(?:\.\d+)?)\s?(?:%|per\s?cent)/i.exec(clear) ||
                 new RegExp(amount + '(?:\\s+[a-z\'-]+){0,8}?,?\\s*(?:\\bvs?\\.?|\\bversus|\\bagainst|\\bcompared (?:with|to))\\s*' + amount, 'i').exec(clear);
    const side = !pair && !changes.test(text) && oneSide(clear);
    if (side) { out.problem = 'one-side'; Object.assign(out, side); out.people = out.nt = out.nc = null; return out; }
    if (!pair && SHARE.test(text) && !changes.test(text) && !/\b(?:risk|likely|chance)\b/i.test(text)) {
      const each = [...clear.matchAll(new RegExp(amount, 'gi'))].map(m => Number(m[1]));
      if (each.length === 2) Object.assign(out, { problem: 'absolute', pair: each, bare: true }); else out.problem = 'share';
      return out;
    }
    const back = new RegExp('\\bto\\s+' + amount + ',?\\s+from\\s+' + amount, 'i').exec(clear); // "to 2% from 5%"
    const run = new RegExp('(\\bby\\s+)?' + amount + '\\s+(?:down\\s+|up\\s+)?to\\s+' + amount, 'i').exec(clear); // "fall 5% to 2%", but "by 20% to 30%" is a spread
    if (back) { out.problem = 'absolute'; out.pair = [Number(back[2]), Number(back[1])]; return out; }
    if (run && !pair) {
      const falls = !run[1] && Number(run[3]) < Number(run[2]) && directionNear(clear, run.index, run[0].length) === 'lower';
      out.problem = falls ? 'absolute' : 'two-figures';
      if (falls) out.pair = [Number(run[2]), Number(run[3])];
      else if (run[1] || /^\s*(?:higher|greater|lower|less|more|increased|reduced|increase|reduction)\b/i.test(clear.slice(run.index + run[0].length))) Object.assign(out, percentSpan(clear));
      return out;
    }
    if (pair) {
      const each = [...pair[0].matchAll(new RegExp(amount, 'gi'))], over = /^from\b/i.test(pair[0]);
      const changed = over ? EFFECT.test(clear) : each.some(m => isChange(clear, pair.index + m.index, m[0].length));
      out.problem = changed ? 'two-changes' : 'absolute';
      out.pair = [Number(pair[1]), Number(pair[2])];
      out.bare = !over || !RATED.test(clear) && !ILLNESS.test(clear); // nothing says they're shares of people
      return out;
    }

    // "by 26 to 32%" and "26-32%", with one percent sign for both
    const spread = new RegExp('(?:^|[^\\w.,-])(?:(?:\\d+(?:\\.\\d+)?)\\s?(?:to|-)\\s?|between\\s+(?:\\d+(?:\\.\\d+)?)\\s+and\\s+)' + amount, 'i');
    if (spread.test(clear)) { out.problem = 'two-figures'; Object.assign(out, percentSpan(clear)); return out; }

    const ends = /\bbetween\b/i.test(clear) && percentSpan(clear);
    if (ends) return Object.assign(out, ends);
    if (LEVEL.test(clear)) { out.problem = 'level'; return out; }
    const change = findChange(clear);
    const one = !change && ONE_RATE.exec(clear);
    if (one && !directionWords(clear).length) { out.problem = 'one-rate'; out.rate = (SMALL[one[1].toLowerCase()] || one[1]) + ' in every ' + (SMALL[one[2].toLowerCase()] || one[2]); return out; }
    if ((!change || change.direction === 'unsure' || !(Number(change.change) > 0)) && ZERO.test(clear)) { out.problem = 'zero'; return out; }
    if (!change && !/\d\s?(?:%|per\s?cent)/i.test(clear)) {
      const counted = plainCount(text), life = !/\blives (?:an?|per|each|every) year\b/i.test(text) && LIFE.exec(text), score = SCORE.exec(text);
      if (life) { out.problem = 'life-time'; out.amount = (life[1] || life[2] || life[3]).trim(); }
      else if (score) { out.problem = 'score'; out.amount = (score[1] || score[2]).trim(); }
      else if (counted) { out.problem = 'plain-count'; out.who = counted; }
      else if (out.significance === 'no' || NOT_CAUSE.test(text)) out.problem = 'no-link';
      if (out.problem) { if (out.problem !== 'no-link') out.people = out.nt = out.nc = null; return out; }
    }
    const plainOdds = !change && /\b(?:risks?|chances?|odds)\b[^.;%]{0,60}?\b(?:is|are|was)\s+(?:about |only |just |roughly |around )?(?:1|one) in (?:an? )?(\d[\d,.]*(?: [mb]illion)?|million|billion)\b(?!\s*%)/i.exec(clear);
    if (plainOdds) { out.problem = 'one-rate'; out.rate = '1 in every ' + plainOdds[1]; return out; }
    if (!change) { out.problem = /\d\s?(?:%|per\s?cent)(?!\s*(?:confidence|credible|CI\b))/i.test(clear) ? 'direction' : 'no-change'; return out; }
    if (REJECTED.test(clear.slice(0, change.at + change.length)) && !ABOUT_PRODUCT.test(clear.slice(0, change.at + change.length)) || /\? (?:no|nope|not really)\b/i.test(clear)) { out.problem = 'rejected'; return out; }
    if (change.several) { out.problem = 'two-figures'; if (change.figures) out.figures = change.figures; if (change.span) out.span = change.span; return out; }
    if (DENIED.test(clear.slice(0, change.at))) { out.problem = 'denied'; return out; }
    if (change.direction === 'unsure') { out.problem = 'direction'; return out; }
    out.change = change.change;
    out.direction = change.direction;
    out.loose = change.loose;
    out.within = change.within || null;
    out.at = change.at; out.length = change.length;
    const about = findSignificance(text, change.at); // now that the figure's place is known
    out.significance = about.value;
    out.assumed.significance = !!about.assumed;

    if (Number(out.change) > 100 && out.direction === 'lower') out.problem = 'over-100';
    else if (Number(out.change) <= 0) out.problem = 'no-change';
    else if (out.people == null) {
      const animal = new RegExp('\\b(?:in|of|on) (?:[\\d,]+ )?(?:[a-z]+ )?(' + ANIMALS + ')\\b', 'i').exec(text);
      if (animal && !PERSON.test(text)) out.animal = animal[1].toLowerCase();
      out.problem = out.animal ? 'animals' : out.spare ? 'which-sizes' : 'no-people';
    }
    else if (out.people < 4) out.problem = 'too-few';
    else if (out.people > 1000000) out.problem = 'too-many';
    return out;
  }

  // More of these is good news, so more of them isn't harm and fewer isn't help
  const isGood = text => /\b(?:surviv\w*|recover(?:y|ies|ed|ing)?|remission|quit\w*|cessation|cured?|cures|heal(?:ed|ing|s)?|success\w*|respon(?:se|d|ded|ders?)|live births?|smoke-free|symptom-free|cleared|clearance)\b/i.test(text);

  B.parse = parse;
  B.isGood = isGood;
  B.isTrial = isTrial;
  B.isAmount = isAmount;
  B.isChange = isChange;
  B.PEOPLE = PEOPLE;
  B.isPooled = isPooled;
  B.isCluster = isCluster;
  B.tidy = tidy;
})(typeof window !== 'undefined' ? window : globalThis);
