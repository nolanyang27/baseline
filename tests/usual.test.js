'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
for (const f of ['parse', 'usual-rates', 'usual']) require(path.join(__dirname, '../js', f + '.js'));
const B = globalThis.Baseline, U = B.usually, rate = id => B.usual.find(r => r.id === id);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' is not ' + b);

test('her 1995 headline: 15 in 100,000 doubled is 15 more, which is 1 or 2 windows', () => {
  assert.deepEqual(U.named(U.STORY).map(r => r.id)[0], 'clot-older-pill-1995');
  const g = U.work(rate('clot-older-pill-1995'), '100', 'higher');
  assert.equal(g.per, 100000); near(g.before[0], 15); near(g.after[0], 30); near(g.gap[0], 15);
  assert.equal(U.windows(g.city.gap), 'That\u2019s 1 or 2 of the city\u2019s 10,000 windows.');
});
test('the 1995 rate is offered with no other headline', () => {
  for (const s of ['', 'New pill doubles risk of blood clots', U.STORY + '!']) assert.ok(!U.offered(s).some(r => r.only), s);
});
test('a range keeps both ends', () => {
  const g = U.work(rate('clot-older-pill-now'), '100', 'higher');
  assert.equal(U.span(g.before), '5 to 7'); assert.equal(U.span(g.after), '10 to 14'); assert.equal(U.span(g.gap), '5 to 7');
  assert.equal(U.windows(g.city.gap), 'That\u2019s 5 to 7 of the city\u2019s 10,000 windows.');
});
test('less than one window says so, and the count is given in enough people to have one', () => {
  const g = U.work(rate('brain-cancer'), '50', 'higher');
  assert.equal(U.span(g.gap), '3.1'); assert.match(U.windows(g.city.gap), /less than one window/);
  assert.equal(U.work(rate('brain-cancer'), '1', 'higher').per, 10000000);
});
test('lower, and odds, go the right way', () => {
  const r = { count: [20, 20], per: 100 };
  near(U.work(r, '50', 'lower').after[0], 1000);
  const p = U.work(r, '50', 'lower odds').after[0] / 10000; near(p / (1 - p), .5 * .2 / .8);
  const q = U.work(r, '40', 'higher odds').after[0] / 10000; near(q / (1 - q), 1.4 * .2 / .8);
  assert.equal(U.work(r, '100', 'lower').after[0], 0);
});
test('it refuses what can\u2019t be', () => {
  const r = { count: [60, 60], per: 100 };
  assert.equal(U.work(r, '100', 'higher').problem, 'too-common');
  for (const c of ['0', '', 'x', '-5']) assert.equal(U.work(r, c, 'higher').problem, 'change');
  assert.equal(U.work(r, '120', 'lower').problem, 'change');
});
test('a big rise in something already common is not multiplied', () => {
  const d = rate('depression-teens');
  for (const c of ['50', '100', '200']) assert.equal(U.work(d, c, 'higher').problem, 'already-common', c);
  for (const [c, w] of [['20', 'higher'], ['50', 'lower']]) assert.equal(U.work(d, c, w).problem, undefined);
  assert.equal(U.work(rate('asthma-teens'), '200', 'higher').problem, undefined); // 1.3 in 100 is rare enough
});
test('a headline finds its illness, and the rest stay on offer', () => {
  const ids = s => U.named(s).map(r => r.id);
  assert.deepEqual(ids('Bacon raises bowel cancer risk 18%'), ['bowel-cancer']);
  assert.deepEqual(ids('Pill cuts stroke risk by 28%'), ['stroke-adults', 'stroke-women', 'stroke-men']);
  assert.deepEqual(ids('Shot linked to 50% higher risk of brain tumor'), ['brain-cancer']);
  assert.deepEqual(ids('Sleeping pills linked to dementia, up 35%'), ['dementia']);
  for (const s of ['Something fluent about 20%', 'Broken bones up 20%']) assert.deepEqual(ids(s), [], s);
  assert.deepEqual(ids('Cuts heart disease risk 20%'), ['heart-disease-have']);
  assert.deepEqual(ids('Soda raises diabetes risk 20%'), ['diabetes', 'type-2-diabetes-teens']);
  assert.deepEqual(ids('Soda raises diabetes risk 20% in teens'), ['type-2-diabetes-teens']);
  assert.deepEqual(ids('Energy drinks double the risk of kidney stones in teenagers'), ['kidney-stones-15-19', 'kidney-stones-girls', 'kidney-stones-boys']);
  assert.deepEqual(ids('Long flights double the risk of blood clots'), ['clot-no-pill']);
  for (const s of ['Painkiller pills raise blood clot risk 20%', 'Morning-after pill linked to clots']) assert.equal(ids(s)[0], 'clot-no-pill', s);
  for (const s of ['The pill doubles the risk of blood clots', 'Blood clots twice as likely on birth control']) assert.deepEqual(ids(s), ['clot-no-pill', 'clot-older-pill-now'], s);
  for (const s of ['Newer birth control pills double the risk of blood clots', 'Third-generation birth control pills double clot risk', 'Newer pills double the risk of blood clots', 'Clot risk is 1.6 times that of older pills', 'Blood clots 60% more likely than older pills', 'New pill doubles clot risk compared with older pills']) assert.equal(ids(s)[0], 'clot-older-pill-now', s);
});
test('deaths, heart attacks and miscarriage find the right people', () => {
  const ids = s => U.named(s).map(r => r.id), first = s => ids(s)[0], clear = s => U.clear(U.named(s)[0], s);
  assert.equal(first('Sitting all day raises the risk of early death by 20% in people over 65'), 'death-65-74');
  assert.equal(first('Nuts cut the risk of dying by 20% for people in their 40s'), 'death-35-44');
  assert.equal(clear('Ultra-processed food raises the risk of early death by 15%'), false); // ten years of life can't stand for everyone
  for (const s of ['Heart attack deaths up 20%', 'Screening cuts cancer deaths by 20%', 'Aspirin cuts risk of death from bowel cancer 20%', 'Risk of dying from flu up 30%']) assert.ok(!ids(s).some(i => /^death/.test(i)), s);
  assert.match(U.cautions(rate('death-65-74'), 'Drug cuts risk of death by 20% in patients with heart failure', true), /already ill/);
  assert.doesNotMatch(U.cautions(rate('death-65-74'), 'Walking cuts risk of early death by 20%', true), /people who get it/);
  assert.equal(first('Energy drinks double heart attack risk'), 'heart-attack');
  assert.ok(clear('Energy drinks double heart attack risk'));
  assert.equal(first('Energy drinks double the risk of heart attack in young men'), 'heart-attack-men-18-44');
  assert.equal(first('Stress raises heart attack risk 30% in women over 45'), 'heart-attack-women-45-59');
  assert.match(U.cautions(rate('heart-attack'), 'Energy drinks double the risk of heart attack in young adults', true), /about young adults.*adults 30 and older/);
  assert.match(U.cautions(rate('lung-cancer'), 'Vaping triples lung cancer risk in teens', true), /one rate for all ages, and much lower in teens/);
  assert.equal(ids('Coffee linked to 20% higher miscarriage risk')[0], 'miscarriage');
  assert.ok(!U.offered('Coffee cuts stroke risk 20%').some(r => r.id === 'miscarriage'));
  const r = rate('miscarriage'), q = U.question(r, U.work(r, '20', 'higher'), 'x');
  assert.match(q, /1,280 in every 10,000 pregnancies, so/);
});
test('the illness that changed is told from who took part and what a drug treats', () => {
  const at = s => { const n = U.named(s)[0]; return n ? [n.id, U.role(n, s), U.clear(n, s)].join(' ') : 'none'; };
  for (const [s, want] of [
    ['Diabetes drug cuts stroke risk 17%', 'stroke-adults changed true'], ['Flu shot cuts dementia risk 40%', 'dementia changed true'],
    ['Breast cancer drug raises risk of blood clots 50%', 'clot-no-pill changed true'], ['Diabetes drug cuts risk of kidney failure by 24% in 3,500 patients', 'none'],
    ['Stroke survivors: exercise cuts falls 20%', 'none'], ['People with diabetes have double the risk of dementia', 'dementia changed true'],
    ['Breast cancer deaths down 44% since 1989', 'breast-cancer dead false'], ['Coffee drinkers have a 20% lower risk of dying from stroke', 'stroke-adults dead false'],
    ['Weight loss drug cuts heart attacks and strokes by 20%', 'heart-attack changed false'], ['Kidney stones double in teens who drink soda', 'kidney-stones-15-19 changed true'],
    ['Concussions up 40% among high school athletes', 'concussion-teens changed true'], ['A stroke doubles the risk of dementia', 'dementia changed true'],
    ['Asthma inhaler halves risk of severe attacks', 'none'], ['The pill doubles the risk of blood clots', 'clot-no-pill changed true']
  ]) assert.equal(at(s), want, s);
  for (const s of ['Exercise cuts risk of breast cancer recurrence by 30%', 'Aspirin cuts stroke recurrence 20%', 'Diet cuts diabetes complications by 30%', 'New drug slows melanoma spread by 40%', 'Walking cuts dementia progression by 20%', 'Drug cuts heart failure hospitalization by 30%', 'Inhaler cuts asthma attacks by 40%', 'Pill cuts migraine days by 50%', 'Shot halves migraine attacks',
    'Gestational diabetes risk up 30%', 'Pill cuts risk of a mini-stroke by 20%', 'Heat stroke risk doubles', 'Bird flu risk doubles', 'Stomach flu cases up 50%', 'Sunscreen cuts skin cancer risk by 40%', 'Breast cancer risk 20% lower in men'])
    assert.equal(at(s), 'none', s);
  assert.equal(at('Zinc cuts flu risk by 20%'), 'flu-children changed false');
  assert.equal(at('Shot cuts flu hospitalizations by 40%'), 'flu-hospital changed true');
  assert.match(U.cautions(rate('heart-attack'), 'New pill cuts heart attack risk by 20% in people with diabetes', true), /already be at higher risk/);
  assert.match(U.cautions(rate('death-65-74'), 'Heart failure drug cuts risk of death by 20%', true), /already ill.*likely higher/);
  assert.match(U.cautions(rate('lung-cancer'), 'Lung cancer risk 20 times higher in smokers', true), /already counts people who smoke/);
  assert.doesNotMatch(U.cautions(rate('breast-cancer'), 'Breast cancer up 20% in young women', true), /teens/);
});
test('the newest rates answer only the headlines they fit', () => {
  const at = s => { const n = U.named(s)[0]; return n ? [n.id, U.role(n, s), U.clear(n, s)].join(' ') : 'none'; };
  for (const [s, want] of [
    ['Alcohol raises cancer risk by 20%', 'any-cancer changed true'], ['Olive oil cuts risk of cancer by 10%', 'any-cancer changed true'], ['Soda raises pancreatic cancer risk by 20%', 'pancreatic-cancer changed true'], ['Soda raises gallbladder cancer risk by 20%', 'none'], ['Coffee cuts liver cancer risk by 40%', 'liver-cancer changed true'], ['Tattoos raise lymphoma risk by 21%', 'lymphoma changed true'], ['Talc raises ovarian cancer risk by 30%', 'ovarian-cancer changed true'], ['Pill raises risk of Hodgkin lymphoma by 20%', 'none'], ['Pill raises risk of non-Hodgkin lymphoma by 20%', 'lymphoma changed true'], ['Drug shrinks tumors in leukemia patients', 'none'], ['Walking cuts death risk 26%', 'death-15-24 changed false'],
    ['Aspirin cuts cancer deaths by 20%', 'any-cancer dead false'], ['Cancer patients live 20% longer with exercise', 'none'], ['Soda raises prostate cancer risk 20%', 'prostate-cancer changed true'],
    ['Salt raises heart disease deaths by 30%', 'heart-disease-death changed true'], ['Nuts cut risk of heart disease by 20%', 'heart-disease-have changed true'], ['Seat belts cut risk of death by 45%', 'car-crash-death changed true'], ['Heart disease kills 20% fewer walkers', 'heart-disease-death changed true'], ['Heart disease claims 20% more lives in smokers', 'heart-disease-death changed true'], ['High blood pressure in teens up 20% with energy drinks', 'none'], ['Heart disease risk 20% higher in teens who vape', 'none'], ['Cancer kills 20% more smokers', 'any-cancer dead false'], ['Motorcycle helmets cut risk of death by 37%', 'none'], ['Plastic bottles raise high blood pressure risk 20%', 'blood-pressure-18-39 changed false'], ['Exercise cuts depression risk 26% in adults', 'depression-20-39 changed false'], ['Night owls 30% more likely to be obese', 'obesity-adults changed true'], ['Older women 20% more likely to get depression', 'depression-60 changed true'], ['Tylenol in pregnancy linked to 30% higher autism risk', 'autism changed true'],
    ['Aspirin raises risk of stomach bleeding by 50%', 'stomach-bleed changed true'], ['Blood thinner doubles risk of brain bleeds', 'brain-bleed changed true'], ['Risk of dementia falls in adults who walk, down 20%', 'dementia changed true'],
    ['Tai chi cuts risk of falling by 30% in older adults', 'fall-older changed true'], ['Screens raise insomnia risk 50%', 'none'], ['Blood cancer risk up 20%', 'none'], ['Stimulants raise adult ADHD risk 20%', 'none'], ['Heart attack deaths up 20%', 'heart-attack dead false'], ['Binge drinking raises risk of atrial fibrillation by 30%', 'atrial-fibrillation changed true']
  ]) assert.equal(at(s), want, s);
  assert.doesNotMatch(U.cautions(rate('dementia'), 'Common heartburn pills linked to 44% higher risk of dementia', true), /higher risk/);
  assert.match(U.question(rate('autism'), U.work(rate('autism'), '30', 'higher'), 'x'), /322 in every 10,000 8-year-olds, so/);
});
test('a percentage that isn’t a risk gets no usual rate, and the question only mentions stopping a medicine', () => {
  for (const s of ['New Alzheimer’s drug slows decline by 35%', 'Breast cancer deaths have fallen 44% since 1989', 'Gun deaths among children up 50% between 2019 and 2021', 'Cases of whooping cough jump 400% in a year', 'Teen vaping falls 10% this year']) assert.ok(U.other(s), s);
  for (const s of ['Bacon raises bowel cancer risk 18%', 'Walking cuts dementia risk by 30% in 10 years, study finds', 'Drug cuts stroke risk 20% in a year-long trial']) assert.equal(U.other(s), null, s);
  assert.doesNotMatch(U.plainly('Bacon raises bowel cancer risk 18%'), /stop/); assert.match(U.plainly('Heartburn pills linked to dementia'), /what happens if I stop/);
  assert.match(U.cautions(rate('heart-attack'), 'Ozempic cuts risk of heart attack and stroke by 20%', true), /also names stroke, and this number leaves that out/);
  assert.match(U.cautions(rate('cervical-cancer'), 'HPV vaccine cuts cervical cancer by 87%', true), /protect for many years/);
  assert.doesNotMatch(U.cautions(rate('stroke-men'), 'Diabetes drug cuts stroke risk 17%', true), /also names/);
});
test('the three numbers shown always add up', () => {
  const n = s => s.split(' to ').map(x => Number(x.replace(/,/g, '')));
  for (const r of B.usual) for (const c of ['7', '13', '28', '44', '50', '100', '300']) for (const d of ['higher', 'lower']) {
    const g = U.work(r, c, d);
    if (g.problem) continue;
    const s = U.shown(g), [b, a, x] = [s.before, s.after, s.gap].map(n);
    b.forEach((v, i) => assert.ok(Math.abs(v + (g.higher ? 1 : -1) * (x[i] ?? x[0]) - (a[i] ?? a[0])) < 1e-6 && x[0] > 0, r.id + ' ' + c + ' ' + d + JSON.stringify(s)));
  }
});
test('every rate has a source, a link, a group, a time and how serious it is', () => {
  assert.equal(new Set(B.usual.map(r => r.id)).size, B.usual.length); assert.equal(B.usual.length, 102);
  for (const r of B.usual) {
    for (const k of ['name', 'who', 'source'].concat(/^(?:death|having a|trouble|vaping|smoking|sleeping|a sports|maternal)/.test(r.illness) && !r.serious ? [] : 'serious', /^(?:autism|adhd|trouble|anxiety|obesity|eczema|food-allergy|peanut|asthma-have|heart-disease-have|depression-\d|blood-pressure|hay-fever|vaping|smoking|short-sleep)/.test(r.id) ? [] : 'over')) assert.ok(r[k], r.id + ' ' + k);
    assert.ok(r.group && r.illness, r.id + ' needs its group and illness for the question');
    assert.match(r.url, /^https:\/\//); assert.ok(r.count.length === 2 && r.count[0] > 0 && r.count[0] <= r.count[1] && r.count[1] < r.per, r.id);
    assert.ok(r.only || r.words, r.id);
  }
});
test('the question for a pharmacist carries the numbers and never says helped or harmed', () => {
  const r = rate('brain-cancer'), q = U.question(r, U.work(r, '50', 'higher'), 'Shot linked to 50% higher risk of brain tumor.');
  assert.match(q, /for brain cancer is 6 in every 100,000 people in 1 year, so that would be 9/); assert.match(q, /someone like me/);
  assert.doesNotMatch(q + fs.readFileSync(path.join(__dirname, '../js/usual.js'), 'utf8').replace(/\/\*[\s\S]*?\*\/|kind: [^}]*/g, ''), /\bhelped\b(?!')|\bwere harmed/);
});
test('what to be careful about, for each headline and rate', () => {
  const c = (id, s, trial) => U.cautions(rate(id), s, trial);
  assert.equal(c('brain-cancer', 'Brain cancer up 50% in randomized trial', true), '');
  assert.match(c('brain-cancer', 'Coffee linked to brain cancer', false), /a link, not a cause/);
  assert.match(c('diabetes', 'Energy drinks double the risk of kidney stones', true), /doesn\u2019t name this illness/);
  const mood = 'Phones double depression in teens, randomized trial';
  assert.match(c('depression-teens', mood, true), /measured odds/); assert.equal(U.cautions(rate('depression-teens'), mood, true, true), '');
  const o = U.work(rate('depression-teens'), '40', 'higher odds').gap[0], k = U.work(rate('depression-teens'), '40', 'higher').gap[0]; assert.ok(o < k && o > 0); // smaller, as it says
  assert.match(c('dementia', 'Allergy pill raises dementia death risk by 54%', true), /mentions deaths/);
});
test('with no percentage, or no rate, there is still a question to ask', () => {
  assert.match(U.plainly('Patients warned over deadly heart danger.'), /^I read \u201cPatients warned over deadly heart danger\.\u201d Out of every 10,000 people like me/);
  assert.doesNotMatch(U.plainly(''), /I read/);
});
test('the teen rates match what changed, not the habit behind it', () => {
  const top = s => { const n = U.named(s); return [n[0] && n[0].id, !!n[0] && U.clear(n[0], s)]; };
  for (const [s, id, at] of [['Social media doubles teen anxiety risk', 'anxiety-teens', true], ['Sugary drinks raise risk of obesity in teens 20%', 'obesity-teens', true],
    ['Flavor ban cuts teen vaping 20%', 'vaping-high-school', true], ['Vaping doubles the risk of asthma', 'asthma-teens', false],
    ['Higher risk of stroke linked to vaping', 'stroke-adults', true], ['RSV shot cuts RSV hospital stays in babies 80%', 'rsv-babies', true], ['RSV shot cuts baby hospital stays 80%', 'rsv-babies', false],
    ['New vaccine cuts whooping cough 80% in teens', undefined, false], ['Cannabis triples the risk of psychosis in young adults', 'psychosis-young', true], ['Cannabis doubles schizophrenia risk', undefined, false],
    ['Virus raises risk of type 1 diabetes 50% in children', 'type-1-diabetes-young', true], ['Texting raises the risk of dying in a car crash 50%', 'car-crash-death', true], ['Cannabis raises car crash risk 30%', undefined, false],
    ['Warm-ups cut ACL injuries 50% in teen girls', 'acl-girls', true], ['Plain packs cut teen smoking 20%', 'smoking-high-school', true], ['Less sleep raises depression risk 40% in teens', 'depression-teens', true], ['Flu shot cuts hospital stays 40%', 'flu-hospital', false],
    ['New pill cuts chlamydia 60% in young women', 'chlamydia-women-young', true]]) assert.deepEqual(top(s), [id, at], s);
  for (const s of ['Vaping doubles the risk of asthma', 'Asthma 50% more likely among teens who vape']) assert.ok(!U.named(s).some(r => r.habit), s);
});
test('a habit going up or down is a trend, unless the headline names what did it', () => {
  for (const s of ['Teen vaping falls 20%', 'Vaping up 20% among teens', 'Dementia rates fell 20% over 20 years']) assert.ok(U.other(s), s);
  for (const s of ['Flavor ban cuts teen vaping 30%', 'Teen vaping falls 20% after flavor ban', 'Vaping doubles the risk of asthma', 'Cuts dementia risk 20% over 20 years']) assert.equal(U.other(s), null, s);
});
test('under-50s and pill users get the rate for their own group', () => {
  const ids = s => U.named(s).map(r => r.id);
  assert.match(ids('Marijuana triples heart attack risk in under-50s')[0], /18-44/); assert.match(ids('Marijuana triples heart attack risk in adults under 50')[0], /18-44/);
  assert.equal(ids('Birth control patch users have 60% greater clot risk than pill users')[0], 'clot-older-pill-now');
  assert.deepEqual(U.about('Walking cuts stroke risk 20% in over-60s'), [[60, 120], 'people 60 and older']); assert.equal(U.about('Under 50% of people sleep enough'), null);
});
test('a rate that starts at 20 or 30 warns when the headline is about people over 50', () => {
  for (const s of ['Coffee cuts stroke risk 20% in over-60s', 'Heart attack risk 20% higher in over-60s', 'Aspirin cuts stroke risk 20% in adults over 70']) { const r = U.named(s)[0]; assert.match(U.otherAge(r, s), /very different/, s); assert.ok(!U.clear(r, s), s); }
  assert.equal(U.otherAge(rate('dementia'), 'Walking cuts dementia risk 20% in over-60s'), '');
});
test('ACL tears are counted per practice or game, never as people', () => {
  for (const s of ['ACL tears 3 times more common in girls', 'Girls tear ACLs 4 times more often than boys', 'Girls 3 times more likely to tear an ACL']) assert.equal(U.named(s)[0].id, 'acl-boys', s);
  assert.equal(U.named('Women have 20% lower stroke risk than men')[0].id, 'stroke-men');
  const r = rate('acl-girls'), q = U.question(r, U.work(r, '200', 'higher'), 'Girls who play year-round have 200% higher risk of ACL tear');
  assert.match(q, /is 9 for every 100,000 times a player practices or plays a game, so that would be 27/); assert.doesNotMatch(q, /in every/);
});
test('women against men starts from men, and says so', () => {
  const s = 'Women have 50% higher risk of stroke than men', r = U.named(s)[0];
  assert.equal(r.id, 'stroke-men'); assert.deepEqual(U.sides(r, s), { from: 'men', to: 'women' });
  assert.match(U.question(r, U.work(r, '50', 'higher'), s), /in women\. What/);
  assert.match(U.twin(r, U.work(r, '50', 'higher'), s), /rate for women is 17\.4 in every 10,000, so this study may have counted a special group/);
  assert.equal(U.twin(rate('acl-boys'), U.work(rate('acl-boys'), '240', 'higher'), 'Girls have 240% more ACL tears than boys'), '');
  for (const t of ['Women 2x as likely as men to have a stroke', 'Stroke twice as common in women as men', 'Stroke twice as common in women as in men']) assert.equal(U.named(t)[0].id, 'stroke-men', t);
  assert.equal(U.sides(rate('stroke-men'), 'Tall men have 20% higher stroke risk than short men'), null);
  assert.deepEqual(U.sides(rate('acl-boys'), 'ACL tears 3 times more common in girls'), { from: 'boys', to: 'girls' });
  const d = 'Women 30% more likely to get dementia than men'; assert.match(U.cautions(U.named(d)[0], d, false, false), /compares women with men, and this rate counts both/);
});
test('a named way of dying never gets the any-cause rate, and a yearly rise is a trend', () => {
  for (const s of ['Black women are three times more likely to die in childbirth than white women', 'Risk of dying during pregnancy tripled', 'Weekend surgery raises risk of death 20%']) assert.ok(!U.named(s).some(r => /^death-/.test(r.id)), s);
  assert.ok(U.named('Walking cuts risk of dying early by 20%').some(r => /^death-/.test(r.id)));
  for (const s of ['Breast cancer up 1.4% a year in women under 50', 'Measles cases triple in 2025', 'Colon cancer in young adults rising 2% per year', 'Maternal deaths up 50% in Texas', 'Chlamydia rates among teens jumped 25%', 'Flu hospitalizations among kids jump 60%', 'Skin cancer up 27% in Gen Z', 'Colon cancer up 50% in millennials', 'Asthma rates in children fell 10%', 'Deaths up 30% since 2010 in people with diabetes', 'Gonorrhea rates drop 10% for second year in a row', 'Cases of syphilis fell 22% among adults, CDC says', 'Heart attack deaths down 20%', 'Teen vaping cut in half since 2019']) assert.ok(U.other(s), s);
  for (const s of ['Flu shot every year cuts heart attack risk 20%', 'Walking cuts dementia risk 20%', 'Two CT scans a year raise cancer risk 10%', 'Heart attack deaths up 20% in people who vape', 'Maternal mortality up 40% after cuts', 'Heart attack rates rose 24% in night workers', 'Heart attacks up 24% in shift workers', 'Strokes down 20% with new drug', 'Asthma fell 20% in kids near closed coal plant', 'Autism up 30% in kids of older dads', 'Depression up 30% among heavy gamers', 'Syphilis cases fell 22% in men taking doxycycline', 'Diabetes cases fell 30% over ten years with diet program', 'Strokes fell 20% since 2010 with new drug', 'Cancer rates fell 20% in people who walk daily', 'Statins: deaths down 13%']) assert.equal(U.other(s), null, s);
  const q = 'Quitting smoking before 40 cuts risk of dying early by 90%'; assert.doesNotMatch(U.cautions(U.named(q)[0], q, false, false), /already ill/);
});
test('maternal deaths start from the right women and count births', () => {
  const s = 'Black women are three times more likely to die in childbirth than white women', r = U.named(s)[0], g = U.work(r, '200', 'higher');
  assert.deepEqual(U.named(s).map(r => r.id), ['maternal-death-white']); assert.ok(U.clear(r, s));
  assert.match(U.question(r, g, s), /is 14 for every 100,000 babies born alive, so that would be 42 in Black women/); assert.doesNotMatch(U.question(r, g, s), /in every/);
  const back = 'White women are 66% less likely to die in childbirth than Black women', b = U.named(back)[0];
  assert.equal(b.id, 'maternal-death-black'); assert.deepEqual(U.sides(b, back), { from: 'Black women', to: 'white women' }); assert.match(U.question(b, U.work(b, '66', 'lower'), back), /45 for every 100,000 babies born alive, so that would be 15 in white women/);
  const h = 'Hispanic women half as likely as Black women to die in pregnancy'; assert.equal(U.named(h)[0].id, 'maternal-death-black'); assert.deepEqual(U.sides(U.named(h)[0], h), { from: 'Black women', to: 'Hispanic women' });
  for (const s of ['Black women 2 times more likely to die in childbirth than Hispanic women', 'Native American women twice as likely to die in pregnancy', 'Black babies twice as likely to die as white babies']) assert.deepEqual(U.named(s), [], s);
  for (const [s, id] of [['Risk of dying during pregnancy tripled', 'maternal-death'], ['Doula care cuts maternal deaths 30% among Black women', 'maternal-death-black'], ['Maternal mortality 40% higher after cuts', 'maternal-death']]) assert.deepEqual(U.named(s).map(r => r.id), [id], s);
});

test('survival and amounts get a question that fits them', () => {
  for (const h of ['Cancer survival rates up 20% in study of 30,000 patients', 'New drug improves breast cancer survival by 20%']) assert.match(U.other(h)[1], /alive 5 years later/, h);
  for (const h of ['Survival 20% longer with drug', 'Drug extends life by 30%', 'Patients lived 25% longer on new drug']) assert.match(U.other(h)[1], /How many more months/, h);
  for (const h of ['Ozempic cuts weight by 15%', 'Teens cut phone time 25%']) assert.match(U.other(h)[1], /real units/, h);
  for (const h of ['Drug cuts risk of dying by 20% in cancer survivors', 'Statin cuts heart attacks 25%', 'Coffee cuts depression risk 20%']) assert.equal(U.other(h), null, h);
});

test('the copied question says when the rate is for another age', () => {
  const mid = 'Pill cuts risk of stroke by 20% in adults under 50', r = U.named(mid)[0];
  if (r && U.otherAge(r, mid)) assert.match(U.question(r, U.work(r, '20', 'lower'), mid), /But the headline is about adults under 50\. What is the risk for them\?/);
  assert.deepEqual(U.named("Flu shot cuts kids' risk of hospitalization by 41%").map(r => r.id), ['flu-hospital-5-17', 'flu-hospital-under-5']); // never the rate for 65 and older
  for (const h of ['Pill cuts risk of a broken hip in kids by 20%', 'Hay fever in adults up 20%', 'Eczema in adults 20% more common with stress', 'Food allergy risk in adults cut by 30%', 'Childhood leukemia risk up 50% near highways', 'Stomach cancer twice as likely in teens']) assert.deepEqual(U.named(h), [], h);
  for (const h of ['Depression in teens tied to 20% higher cancer risk', 'Obese teens have twice the risk of pancreatic cancer later in life', 'Kids with asthma have twice the risk of leukemia', 'Teens with obesity 50% more likely to get colon cancer', 'Obesity doubles risk of liver cancer in teens', 'Kids with ADHD have twice the risk of leukemia', 'Depression tied to 20% higher gallbladder cancer risk']) assert.deepEqual(U.named(h).map(r => r.id), [], h);
  for (const [h, id] of [['Adults who ate processed meat as kids have 20% higher colon cancer risk', 'bowel-cancer'], ['Mothers of young kids have 20% lower breast cancer risk', 'breast-cancer']]) assert.equal(U.named(h)[0].id, id);
  assert.equal(U.named('Leukemia risk up 50% near highways')[0].id, 'leukemia'); assert.equal(U.named('HPV vaccine for teens cuts cervical cancer risk 87%')[0].id, 'cervical-cancer');
  const rsv = 'RSV shot 80% effective at keeping babies out of the hospital'; assert.equal(U.named(rsv)[0].id, 'rsv-babies');
});

test('one rate for both sexes is split before it is multiplied', () => {
  const h = 'Boys are 4 times more likely to be diagnosed with autism than girls', whole = U.named(h)[0], half = U.split(whole, h, '300', 'higher');
  const g = U.work(half, '300', 'higher'); near(g.before[0], 2 * whole.count[0] / whole.per * 10000 / 5); near(g.after[0] + g.before[0], 2 * whole.count[0] / whole.per * 10000);
  assert.deepEqual(U.sides(half, h), { from: 'girls', to: 'boys' }); assert.match(U.question(half, g, h), /counting both together.*in girls and .* in boys/);
  for (const w of ['Women twice as likely to get dementia as men', 'Dementia is twice as common in women as men']) assert.deepEqual(U.split(rate('dementia'), w, '100', 'higher').sexes, { from: 'men', to: 'women' }, w);
  assert.deepEqual(U.split(whole, 'Boys 4 times as likely to have autism as girls', '300', 'higher').sexes, { from: 'girls', to: 'boys' });
  for (const s of ['Coffee cuts autism risk by 20%', 'Boys with autism are 20% more likely to fall']) assert.equal(U.split(whole, s, '20', 'higher'), null, s);
  for (const s of ['Black teens are twice as likely to have asthma as white teens', 'Obese teens 4 times more likely to get type 2 diabetes than normal weight teens']) assert.ok(U.mixed(rate('asthma') || whole, s), s);
  assert.ok(!U.mixed(whole, 'Coffee drinkers 20% less likely to get diabetes than people who drink none'));
});

test('having asthma and getting it are two different rates', () => {
  for (const [h, id] of [['Teens who vape are 43% more likely to have asthma, survey of 75,000 finds', 'asthma-have-teens'], ['Kids near highways 20% more likely to have asthma', 'asthma-have-children'], ['Vaping doubles the risk of asthma', 'asthma-teens'], ['Peanut allergy risk in kids cut 80% by early feeding', 'peanut-allergy-children']]) assert.equal(U.named(h)[0].id, id, h);
});

test('the children\u2019s rate fits a headline about children', () => {
  for (const h of ['Flu vaccine cuts flu in children by 40%', 'Flu shot cuts kids\u2019 risk of flu by half']) { assert.equal(U.named(h)[0].id, 'flu-children', h); assert.equal(U.otherAge(U.named(h)[0], h), '', h); }
  assert.notEqual(U.otherAge(U.named('Eczema risk in babies cut 50% by lotion')[0], 'Eczema risk in babies cut 50% by lotion'), '');
  assert.ok(!U.named('Boys with asthma twice as likely to have ADHD').some(r => /asthma/.test(r.id)));
  for (const h of ['Autism diagnoses 4 times higher in boys than girls', 'Women are twice as likely as men to have migraines']) assert.match(U.plainly(h), /in each group/);
});

test('a risk over days or weeks gets its share of the year, not the whole year', () => {
  const short = s => U.brief(rate('heart-attack'), s);
  const week = short('Ibuprofen raises heart attack risk by 48% within a week');
  assert.equal(week.over, '1 week'); assert.ok(Math.abs(week.count[0] * 52.18 - 208) < .01); assert.match(week.who, /even share of it for 1 week/);
  for (const [s, over] of [['Heart attack risk 6 times higher in week after flu', '1 week'], ['COVID raises stroke risk tenfold in the first three days', '3 days'], ['Heavy meal quadruples heart attack risk in the next two hours', '2 hours'], ['Pill cuts heart attacks 20% in 12 weeks', '12 weeks']]) assert.equal(short(s).over, over, s);
  for (const s of ['Statins cut heart attack risk by 25%', 'Heart attack risk up 20% in people who sleep 6 hours a night', 'Working 55 hours a week raises heart attack risk 13%', 'Walking 2 hours a week cuts heart attack risk 30%', 'Heart attack risk doubles in months after divorce']) assert.equal(short(s), null, s);
  assert.equal(U.brief(rate('dementia-x') || Object.assign({}, rate('asthma-have-teens')), 'Asthma up 20% in a week'), null);
});

test('smoking as a comparison, and serious RSV, are read for what they are', () => {
  assert.equal(U.named('Loneliness raises risk of early death by 26%, as bad as 15 cigarettes a day')[0].id, 'death-15-24');
  assert.equal(U.named('New RSV shot 82% effective at preventing severe illness in babies')[0].id, 'rsv-babies');
  assert.equal(U.otherAge(rate('flu-hospital-5-17'), 'Flu shot cuts risk of flu hospitalization by 41% in kids'), '');
});

test('a reply to send carries the number, whose rate it is, the cautions, the source and a link', () => {
  const rate = B.usual.find(r => r.illness === 'bowel cancer'), card = { title: 'At the usual rate for bowel cancer, that means', number: '6.8 more', unit: 'in every 100,000 people, in 1 year.', pair: '37.6 usually, 44.4 with 18% more.' };
  const s = B.usually.reply(card, rate, 'Bacon raises colon cancer risk 18%.', 'This may be a link, not a cause.', 'https://x.test/#headline=a');
  for (const part of ['\u201cBacon raises colon cancer risk 18%\u201d', 'At the usual rate for bowel cancer, that\u2019s 6.8 more in every 100,000 people, in 1 year (37.6 usually, 44.4 with 18% more). ' + rate.serious, 'not this study\u2019s own number. This may be a link', 'don\u2019t start or stop a medicine', rate.source, rate.url, 'https://x.test/#headline=a']) assert.ok(s.includes(part), part);
});
