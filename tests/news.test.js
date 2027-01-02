'use strict';
// Ways real news headlines are worded that Baseline once read wrong or had no answer for
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
for (const f of ['recover', 'odds', 'count', 'parse', 'words', 'counts', 'own-read', 'usual-rates', 'usual']) require(path.join(__dirname, '../js', f + '.js'));
const B = globalThis.Baseline, U = B.usually, kind = s => (U.other(s) || ['none'])[0], first = s => { const r = U.named(s)[0]; return r ? r.id + ' ' + U.role(r, s) : 'none'; };
const read = s => { const r = B.parse(s); return r.problem === 'no-people' ? r.change + ' ' + r.direction : r.problem; };

test('a change in how much of something isn\u2019t a risk', () => {
  for (const s of ['Keto diet cut liver fat by 67% in a clinical trial', 'New pill cuts \u201cbad\u201d cholesterol by 60% in major trial', 'Weight-loss drug helps patients cut knee pain in half', 'Cholesterol Levels Slashed by 60% in Pill Trial',
    'Goodbye CPAP? New sleep apnea pill cuts breathing events by 44%', 'This vegan diet cut insulin use by nearly 30% in type 1 diabetes', 'Scientists cut Alzheimer\u2019s-linked protein in half', 'Breakthrough vaccine shrinks deadly childhood cancer tumors by 70%', 'Supplement Found to Reduce Aggression by Up to 28%',
    'Food swaps could make your meals up to 34% cheaper', 'A switch could help you absorb 25% more omega-3s', 'One Dietary Change Can Reduce Blood Sugar Spikes by 27%', 'Gauze That Heals Wounds Nearly Twice As Fast', 'Lp(a) fell by 78% in HORIZON trial', 'Members had 10% lower medical costs a year', 'Diet Cuts Dementia-Linked Metabolites by 35%', 'Common Vitamin Linked to 13% Cognitive Boost in Early Dementia']) assert.match(kind(s), /an amount/, s);
  for (const s of ['Pill cuts stroke risk in half', 'Doubles risk of chronic pain', 'Statins cut heart attacks by 25%', 'Pill cuts risk of stroke in people with high cholesterol by 30%', 'Inhaler cuts asthma risk by half']) assert.equal(kind(s), 'none', s);
});
test('one group\u2019s share, a test, attacks, animals and a lab each get their own question', () => {
  for (const s of ['New study reveals osteoarthritis affects 15% of the global population', '40% of Musicians Suffer from Tinnitus', 'More than 40% of U.S. adults have liver disease, with higher risk among Hispanics', 'Plastic Found In More Than 50% of Plaques From Clogged Arteries', 'AI Tool Reveals Long COVID May Affect 23% of People']) assert.match(kind(s), /a share of one group/, s);
  for (const s of ['PTSD treatment achieves 68% remission rate in clinical trial', 'Type 2 diabetes breakthrough as 54% achieve remission in just 6 months']) assert.match(kind(s), /one group that got better/, s);
  for (const s of ['New blood test identifies pancreatic cancer with 85% accuracy', 'New stool test detects 90% of colorectal cancer cases']) assert.match(kind(s), /how often a test is right/, s);
  for (const s of ['New inhaler halves childhood asthma attacks', 'New drug cuts seizures by up to 91% in children with rare epilepsy']) assert.match(kind(s), /one person can have many/, s);
  assert.equal(kind('Statins cut risk of heart attacks by 25%'), 'none');
  for (const s of ['Breathing less oxygen tripled lifespan in mice', 'Virus is 100% lethal in ferrets', 'Ingredient Extends Mice\u2019s Lifespans 12%', 'Technique Destroys 99% of Cancer Cells in The Lab']) assert.match(kind(s), /tested in .*, not (?:in )?people/, s);
  assert.equal(kind('Drug tested in mice cuts strokes 30% in people'), 'none');
  assert.match(kind('You Have a 3% Risk of Getting a Brain Aneurysm'), /the risk itself, 3 in every 100/);
  assert.equal(kind('Women have a 30% risk reduction'), 'none');
  for (const s of ['Machine Learning Doubles Depression Remission Rate', 'Nerve Stimulation Doubles Stroke Recovery']) assert.match(kind(s), /getting better/, s);
  assert.match(kind('E-Cigarettes Triple Smoking Cessation Odds'), /people who quit/);
});
test('a change over time is told from a comparison', () => {
  for (const s of ['Strokes have nearly doubled among younger adults, and scientists aren\u2019t sure why', 'Cannabis Use Among U.S. Seniors Has Surged 46% in Just Two Years', '71% Explosion in Social Anxiety Disorder', 'Alcohol-related cancer deaths in US have more than doubled over three decades']) assert.match(kind(s), /a change over time/, s);
  for (const s of ['Statin users had 20% fewer strokes in one year', '30% drop in strokes with new drug']) assert.equal(kind(s), 'none', s);
});
test('sizes are found in more of the ways papers print them', () => {
  for (const [s, want] of [['Common pesticide may more than double Parkinson\u2019s disease risk', '100 higher'], ['Low testosterone linked to 18% higher risk of dying from cancer', '18 higher'], ['Reading may lower the risk of dementia by up to a third, according to a new review', '33 lower'],
    ['Having multiple falls nearly doubles risk of dementia', '100 higher'], ['GLP-1 Users Had 40% Lower Respiratory Failure Risk', '40 lower'], ['Childhood maltreatment responsible for up to 40 percent of mental health conditions', 'blamed'],
    ['Major Study Links 99% of Heart Attacks And Strokes With 4 Risk Factors', 'blamed'], ['Nearly half of dementia cases could be prevented', 'blamed']]) assert.equal(read(s), want, s);
});
test('deaths among people who are already ill get no number, and the illness beside the change goes first', () => {
  const death = B.usual.find(r => r.id === 'death-65-74');
  for (const s of ['Drug cuts risk of death by 44% in lung cancer trial', 'Alternative cancer therapy doubles risk of death', 'Obesity linked to 27% lower risk of death in dementia', 'Drug cuts risk of death by 58% in patients with lung cancer']) assert.ok(U.ill(death, s), s);
  for (const s of ['ADHD linked to 70% higher all-cause mortality risk', 'Diabetes raises risk of death by 50%', 'People with diabetes have 50% higher risk of death', 'Flu shot cuts risk of death by 18%', 'Women with strong grip have 33% lower risk of death']) assert.ok(!U.ill(death, s), s);
  assert.match(first('7,000 steps can cut risk of death by nearly half and reduce the risk of heart disease and dementia'), /^death-/);
  for (const s of ['Players Four Times More Likely to Die of Diseases Like ALS, Dementia, and Parkinson\u2019s', 'Olive oil lowers risk of dementia-related death by 28%', 'Exercise cuts risk of fatal heart attack by 30%']) assert.match(first(s), / dead$/, s);
  for (const s of ['Walking cuts risk of early death from cancer or heart disease by 20%', 'Homeless people are 16 times more likely to die suddenly']) assert.ok(!/^death-/.test(first(s)), s);
  assert.equal(first('Triples Postpartum Psychosis Risk'), 'none'); assert.equal(first('Doubles the Risk of ADHD Medication Cessation'), 'none');
});
test('a headline that names neither sex gets both, and one that names an age gets that age', () => {
  for (const [s, want] of [['Marijuana linked to 40% higher odds of stroke', 'stroke-adults'], ['Pill lowers stroke risk 25% for men', 'stroke-men'], ['Marijuana users under age 50 are six times more likely to have a heart attack', 'heart-attack-18-44'],
    ['Constipation Doubles Risk of Heart Attacks, Especially in Women', 'heart-attack'], ['Young women who vape have 40% higher heart attack risk', 'heart-attack-women-18-44'], ['Boys 20% less likely to get kidney stones than girls', 'kidney-stones-girls'], ['Vegetarian diets can slash cancer risk by up to 45%', 'any-cancer']]) assert.equal(first(s).split(' ')[0], want, s);
  for (const r of B.usual.filter(r => r.both)) {
    const two = B.usual.filter(x => x.kind === r.kind && !x.both && String(x.ages) === String(r.ages)).map(x => x.count[0]);
    assert.deepEqual([...two].sort((a, b) => a - b), r.count, r.id);
  }
  assert.match(U.cautions(B.usual.find(r => r.id === 'dementia'), 'Gene doubles dementia risk, but only in men', false), /about men or boys, and this rate counts everyone/);
});
test('a test that finds more, certain days and short times never get a whole year\u2019s rate', () => {
  for (const s of ['AI spots 20% more breast cancers', '3D mammograms detect 40% more breast cancers', 'Blood test catches 30% more colon cancers', '20% more breast cancers found with AI']) assert.match(kind(s), /a test finding more/, s);
  for (const s of ['Study finds 20% more strokes in smokers', 'Blood pressure drug cuts strokes 20%, study of AI records finds']) assert.equal(kind(s), 'none', s);
  for (const s of ['Heart attack risk jumps 24% on the Monday after clocks change', 'Stroke risk up 30% on hot days', 'Stroke Risk Jumps 72% During These 3 Hours of the Day', 'Heart attack risk 40% higher in the morning', 'Stroke risk 50% higher in the early morning', 'Heart attack risk rises 15% at Christmas', 'Heart attacks 20% more common in winter', 'Winter raises heart attack risk 20%']) assert.match(kind(s), /certain hours, days or seasons/, s);
  for (const s of ['Coffee in the morning cuts stroke risk 20%', 'Exercising on weekends cuts stroke risk by 30%', 'Walking on weekends lowers risk of stroke 30%', 'Stroke risk 40% higher for those who eat at night', 'Stroke risk rises 30% when you eat at night', 'Stroke risk 20% higher with work at night', 'Stroke risk 30% higher within a year of Covid', 'Diabetes risk 40% higher within a year of Covid']) assert.equal(kind(s), 'none', s);
  const r = B.usual.find(x => x.id === 'stroke-adults'), over = s => (U.brief(r, s) || {}).over;
  assert.deepEqual(['Risk of stroke 42% higher within a week of Covid', 'Stroke risk doubles within 3 months of surgery', 'Stroke risk 3 times higher in the week after Covid', 'Stroke risk up 30% in the week of the trial'].map(over), ['1 week', '3 months', '1 week', undefined]);
});
test('people and groups a rate can\u2019t stand for', () => {
  assert.equal(read('Teens who sleep less are twice as likely to be obese'), '100 higher');
  assert.equal(read('Disabled people face triple the risk of early death, but some of it is avoidable'), '200 higher');
  assert.equal(read('Drug may lower stroke risk but doubles the risk of bleeding'), 'two-figures');
  assert.deepEqual(['Stroke risk in adults younger than 55', 'Stroke before age 60', 'Students who vape'].map(s => U.about(s)), [[[18, 54], 'adults under 55'], [[18, 59], 'adults under 60'], [[14, 20], 'students']]);
  for (const s of ['Drug cuts risk of death by 58% in first-line SCLC', 'Galinpepimut-S Cuts Risk of Death by 41% in Phase 3 REGAL Trial']) assert.ok(U.ill(U.named(s)[0], s), s);
  assert.equal(first('Risk of death from pregnancy is 44 times higher than that from abortion'), 'none');
  assert.deepEqual(U.against('Women develop Alzheimer\u2019s at twice the rate of men'), { from: 'm', both: true });
  for (const s of ['Women who do yoga have 20% lower risk of stroke than women who don\u2019t', 'Men who nap have 20% higher risk of stroke than men who don\u2019t', 'Teen girls who vape are twice as likely to have asthma than girls who don\u2019t', 'Women with diabetes have 40% higher risk of stroke than women without it']) assert.equal(U.alike(s), false, s);
  for (const s of ['Women who smoke have 25% higher risk of heart disease than men who smoke', 'Women with migraine have higher stroke risk than men with migraine, up 30%']) assert.equal(U.alike(s), true, s);
  assert.equal(U.against('Doubles the risk of women developing breast cancer'), null);
  for (const s of ['Nearly 30% of U.S. adolescents and young adults spend nine or more hours a day on screens', 'Fewer than half of U.S. children received flu vaccine last season']) assert.match(kind(s), /a share of one group/, s);
  assert.equal(kind('Nearly half of dementia cases may be linked to risks you can change'), 'none');
  assert.match(kind('59% of People With This Serious Heart Health Risk Don\u2019t Even Know They Have It'), /a share of one group/);
  assert.equal(first('Study finds flu vaccine reduces pediatric hospitalizations by 51%'), 'flu-hospital-5-17 ');
  for (const s of ['Cancer Vaccine Sustains 49 Percent Melanoma Reduction After 5 Years', 'Exercise reduces atrial fibrillation burden by 45% in trial', 'Drug cuts breast cancer risk of recurrence by 25%', 'Vaccine cuts melanoma risk of recurrence or death by 49%']) assert.equal(first(s), 'none', s);
  assert.equal(first('HPV vaccine cuts cervical cancer by 87%').split(' ')[1], 'changed');
  assert.equal(read('Flu Vaccine Effectiveness Reaches 38 percent'), '38 lower');
  assert.deepEqual(['Being more optimistic can lower dementia risk by 15%', 'Drinking 100% Fruit Juice Could Increase Risk of Diabetes', 'HbA1c over 6% greatly increases type 2 diabetes risk', 'Heart disease linked to 8-fold increased risk for heart attack', 'Women were murdered six times more often than men between 1999 and 2020, analysis finds'].map(read), ['15 lower', 'no-change', 'no-change', '700 higher', '500 higher']);
  for (const s of ['Naltrexone reduced mortality risk by 17% in decompensated alcohol-associated cirrhosis', 'Diabetes: Weekend warrior activity may reduce death risk by 33%', 'Contralateral breast cancer doubles mortality risk among women with BRCA1 mutations']) assert.ok(U.ill(U.named(s)[0], s), s);
  assert.equal(first('Mediterranean diet linked to 23% reduction in mortality'), 'death-15-24 changed');
  assert.equal(first('People twice as likely to be killed in accidents'), 'none');
  const flu = B.usual.find(r => r.id === 'flu-hospital'), attack = B.usual.find(r => r.id === 'heart-attack'), heart = B.usual.find(r => r.id === 'heart-disease-death');
  assert.equal(U.dies(flu, 'Older adults hospitalized with flu have 20% higher risk of death'), true);
  assert.equal(U.dies(attack, 'Stopping treatment could double risk of heart attack, stroke, or death'), false);
  assert.equal(U.dies(heart, 'Pill cuts risk of death from heart disease'), false);
  assert.equal(first('Girls twice as likely as boys to have depression'), 'depression-teens changed');
  assert.equal(first('Girls 50% more likely than boys to be obese').split(' ')[0], 'obesity-teens');
  assert.deepEqual(U.about('Hearing loss in your 40s doubles dementia risk'), [[40, 49], 'people in their 40s']);
  assert.equal(first('Twice as likely to be killed in car accidents'), 'car-crash-death changed');
  assert.equal(first('Midlife exercise cuts dementia risk by 45%'), 'dementia changed');
  for (const s of ['Losing a Spouse Makes Men 70% More Likely to Die Within a Year', 'Dementia risk may be twice as high as Americans live longer', 'Black women were murdered six times more often than white women between 1999 and 2020']) assert.equal(kind(s), 'none', s);
  assert.match(kind('Report demands action on tobacco, as mouth cancer cases rise by 40%'), /a change over time/);
  for (const s of ['To Live Longer, Women Need Half as Much Exercise as Men', 'Swapping meat for Quorn lowers bad cholesterol by 10-percent']) assert.match(kind(s), /an amount/, s);
});

test('the 17 answers that were wrong in the test on real headlines are right now', () => {
  const ALZ = /counts every kind of dementia, not only Alzheimer\u2019s/, notes = (s, id) => U.cautions(U.offered(s).find(r => r.id === id), s), words = s => B.words.problem(B.parse(s));
  const adhd = notes('ADHD Linked To More Than 4 Times The Risk Of Dementia Or Mild Cognitive Impairment After 50', 'dementia');
  assert.match(adhd, /also names mild cognitive impairment/); assert.match(adhd, /says \u201cmore than,\u201d/); assert.match(adhd, /about people 50 and older, and this rate is only for people 66 and older/);
  assert.match(notes('Together, Two Everyday Health Factors Double Death Risk In Midlife And Beyond', 'death-45-54'), /covers older people too, and this rate is only for people 45 to 54/);
  for (const s of ['Lifelong cognitive enrichment is linked to a 38 percent lower risk of Alzheimer\u2019s disease', 'Eating at least five eggs a week is associated with a 27 percent lower risk of Alzheimer\u2019s', 'Depressed elderly adults are almost 5 times more likely to develop Alzheimer\u2019s']) assert.match(notes(s, 'dementia'), ALZ, s);
  assert.match(notes('Depressed elderly adults are almost 5 times more likely to develop Alzheimer\u2019s', 'dementia'), /says \u201calmost,\u201d/);
  assert.doesNotMatch(notes('Walking cuts risk of Alzheimer\u2019s and other dementias by 20%', 'dementia'), ALZ); assert.doesNotMatch(notes('Eating at least five eggs a week cuts dementia risk by 27%', 'dementia'), /exact/);
  assert.match(kind('Over half the risk for postpartum psychosis is tied to genetics, large study finds'), /how much of the risk comes from one cause/); assert.equal(kind('Half the risk of stroke with new pill'), 'none');
  assert.match(words('Foundation Fights Medical Errors That Claim 200,000 U.S. Lives A Year'), /^This counts people/); assert.match(words('Vaping could take 5 years off lives'), /amount of time/);
  assert.doesNotMatch(U.plainly('Spirituality is associated with a 13% lower risk of harmful alcohol and other drug use'), /medicine/); assert.match(U.plainly('New drug cuts stroke risk by 13%'), /If I take this medicine/);
  assert.equal(B.parse('U.S. sees 5.7 million more childless women than expected, fueling a \u201cdemographic cliff\u201d').people, null);
  assert.match(words('Singapore smoking ban may have prevented 20K heart attacks'), /^This counts heart attacks, and one person can have more than one/);
  assert.match(kind('Covid Cases Plummet 83% Among Nursing Home Staffers Despite Vaccine Hesitancy'), /change over time/);
  assert.match(words('Nuevos casos de Covid caen un 25% o m\u00e1s a medida que cambian conductas'), /only reads English/); assert.notEqual(B.parse('Salmon en papillote, y m\u00e1s: diet cuts stroke risk 20%').problem, 'language');
  assert.deepEqual(U.named('Daily Serving of Nuts Linked to 20% Lower Blood Pressure Risk, Analysis Finds').map(r => r.id), ['blood-pressure-18-39', 'blood-pressure-40-59', 'blood-pressure-60']);
});
test('a percentage off symptoms is an amount, and one off cases isn\u2019t', () => {
  for (const s of ['Ketogenic diet associated with 70% decrease in depression symptoms in new pilot study', 'Yoga linked to 30% reduction in anxiety symptoms']) assert.match(kind(s), /amount|how much/i, s);
  for (const s of ['New drug tied to 30% drop in depression cases', 'Exercise tied to 30% lower risk of depression symptoms', 'Shot tied to 30% reduction in people with flu symptoms']) assert.equal(kind(s), 'none', s);
});
test('the fixes after that test don\u2019t reach too far', () => {
  const notes = (s, id) => U.cautions(U.offered(s).find(r => r.id === id), s), EXACT = /as if it were exact/;
  for (const s of ['40% lower stroke risk is linked to walking', '20% higher cancer risk is tied to drinking', 'Stroke deaths fell 20% in people on statins despite weight gain']) assert.equal(kind(s), 'none', s);
  for (const s of ['Walking at least three times a week cuts stroke risk 20%', 'Nuts more than twice a week cut stroke risk by 20%', 'Pill cuts stroke risk by 20% in people over 50']) assert.doesNotMatch(notes(s, 'stroke-adults'), EXACT, s);
  for (const s of ['Pill cuts stroke risk by more than a third', 'Pill cuts stroke risk by nearly a quarter', 'Pill more than doubles risk of stroke', 'Diet lowers stroke risk by almost 30%']) assert.match(notes(s, 'stroke-adults'), EXACT, s);
  assert.deepEqual(U.named('Death risk 30% higher in adults over 50 who sit').map(r => r.id).sort(), ['death-45-54', 'death-55-64', 'death-65-74', 'death-75-84']);
  assert.ok(!U.named('Stroke death risk 30% higher in smokers').some(r => /^death/.test(r.id)));
  assert.match(notes('Heart attack risk 40% lower in adults 65 and older', 'heart-attack'), /about people 65 and older, and this rate is for adults 30 and older/);
});
test('rates for the wrong ages are refused or flagged, and odds are called odds', () => {
  const notes = (s, id) => U.cautions(U.offered(s).find(r => r.id === id), s);
  for (const s of ['Birth control pill raises breast cancer risk by 24%, major study finds', 'Hormonal IUD raises breast cancer risk by 40%', 'Women on the pill have double the risk of stroke']) assert.deepEqual(U.named(s), [], s);
  assert.ok(U.named('Bacon raises breast cancer risk by 24%').length); assert.ok(U.named('Birth control pills may triple blood clot risk').length); assert.ok(U.named('Pill cuts strokes by 20%, 4,400 people on the pill and 4,600 on placebo').length);
  assert.ok(U.named('Mothers on birth control: autism risk 20% higher in their kids').some(r => r.id === 'autism'));
  assert.match(notes('Vaping doubles the risk of heart failure, new research warns', 'heart-failure-older'), /gives no ages, and this rate is only for adults 60 and older/);
  assert.match(notes('Marijuana use may double risk of dying from heart disease', 'heart-disease-death'), /climbs steeply with age/);
  for (const id of ['depression-60', 'depression-20-39']) assert.doesNotMatch(notes('Coffee cuts depression risk 20%', id), /younger/);
  assert.match(notes('Each daily drink raises breast cancer risk by 7%', 'breast-cancer'), /for each step/); assert.doesNotMatch(notes('Three drinks a day raise breast cancer risk by 7%', 'breast-cancer'), /for each step/);
  assert.deepEqual(U.named('Flu shot cuts kids\u2019 risk of catching flu by 40%').map(r => r.id), ['flu-children']); assert.deepEqual(U.named('Flu vaccine 40% effective this season, CDC says').map(r => r.id), ['flu-children']);
  assert.ok(!U.clear(U.named('Flu vaccine 40% effective this season, CDC says')[0], 'Flu vaccine 40% effective this season, CDC says'));
  assert.doesNotMatch(notes('Taking Tylenol during pregnancy increases autism risk by 20%', 'autism'), /women or girls/);
  assert.doesNotMatch(U.plainly('Children exposed to antibiotics before age 2 have 24% greater odds of asthma'), /medicine/); assert.match(U.plainly('Kids given drug had 20% fewer seizures'), /medicine/);
  assert.match(kind('Concussions rise 60% among teen soccer players'), /change over time/); assert.match(kind('Acne drug cuts pimples by half in 12 weeks'), /amount/);
});
test('claims in doubt, a risk that lasts hours, and ages that aren\u2019t the age of getting ill', () => {
  const notes = (s, id) => U.cautions(U.offered(s).find(r => r.id === id), s), P = s => B.parse(s).problem;
  for (const s of ['Experts reject claim that MMR jab triples autism risk', 'No evidence aspirin cuts bowel cancer risk by 40%, new trial finds', 'Study fails to find that fluoride raises risk of hip fracture by 40%', 'Researchers retract study linking statins to 40% higher dementia risk', 'Study casts doubt on claim that red wine cuts heart attack risk by 30%']) { assert.equal(P(s), 'rejected', s); assert.match(kind(s), /doubts or rejects/, s); }
  for (const s of ['Alcohol withdrawal raises stroke risk by 30%', 'Study finds no evidence of harm, but coffee cuts stroke risk by 20%', 'Coffee cuts stroke risk by 20%, debunking an old myth']) assert.notEqual(P(s), 'rejected', s);
  const over = (s, id) => (U.brief(U.offered(s).find(r => r.id === id), s) || {}).over;
  assert.equal(over('Anger outburst raises heart attack risk eightfold for two hours', 'heart-attack'), '2 hours'); assert.equal(over('Sex raises heart attack risk 2.7 times for an hour or two afterwards', 'heart-attack'), '2 hours');
  for (const s of ['Walking for two hours a week cuts heart attack risk by 20%', 'Heart attack risk 20% lower in people who walk for two hours']) assert.equal(over(s, 'heart-attack'), undefined, s);
  for (const s of ['Risk of blood clots 22 times higher in the weeks after giving birth', 'Christmas Eve at 10pm is peak heart attack time, with risk up 37%']) assert.match(kind(s), /certain hours, days or seasons/, s);
  for (const s of ['Type 2 diabetes in teens has doubled since the early 2000s', 'Skin cancer rates in over-55s have tripled since the early 1990s', 'Bowel cancer screening uptake falls 12% among men in their 50s']) assert.match(kind(s), /change over time/, s);
  assert.equal(B.parse('Poor sleep raises dementia risk by 30% in people in their 50s and 60s').people, null);
  assert.deepEqual(U.about('Poor sleep raises dementia risk by 30% in people in their 50s and 60s')[0], [50, 69]);
  for (const s of ['Sunbed use before 35 raises melanoma risk by 75%', 'Being bullied as a child raises diabetes risk by 30%', 'Having a baby after 35 raises breast cancer risk by 40%', 'Baby aspirin cuts colon cancer risk by 20%', 'Childhood obesity raises heart disease risk by 40% in adulthood']) assert.equal(U.about(s), null, s);
  assert.match(notes('Left-handed women have 40% higher risk of breast cancer before menopause', 'breast-cancer'), /about women before menopause/);
  assert.match(notes('High blood pressure triples your risk of stroke', 'stroke-adults'), /real number is probably smaller/); assert.doesNotMatch(notes('Drug for high blood pressure cuts stroke risk by 20%', 'stroke-adults'), /probably smaller/);
  assert.match(notes('Women are twice as likely as men to develop Alzheimer\u2019s', 'dementia'), /only for people 66 and older/);
  assert.doesNotMatch(notes('Wildfire smoke tied to 21% higher odds of dementia', 'dementia'), /people who smoke/); assert.match(notes('Women who smoke have 30% higher risk of breast cancer', 'breast-cancer'), /people who smoke/);
  assert.match(kind('New prostate cancer saliva test misses 40% of tumors, trial shows'), /how often a test is right/);
  const both = B.parse('New drug lowers bad cholesterol by 60%, cutting heart attack risk by 20%'); assert.equal(both.change, '20'); assert.equal(kind('New drug lowers bad cholesterol by 60%, cutting heart attack risk by 20%'), 'none');
});
test('people the usual rate already counts, and babies who get ill years later', () => {
  const notes = (s, id) => U.cautions(U.offered(s).find(r => r.id === id), s);
  const c = 'Girls are twice as likely as boys to get a concussion', rate = U.offered(c).find(r => r.id === 'concussion-teens');
  assert.ok(U.mixed(rate, c)); assert.equal(U.split(rate, c, '100', 'higher'), null);
  assert.match(notes('Hearing loss doubles dementia risk, experts warn', 'dementia'), /Many people have hearing loss.*probably smaller/);
  assert.match(notes('Breastfeeding reduces risk of breast cancer by 4% a year', 'breast-cancer'), /for each year/);
  for (const [s, n] of [['Obesity raises risk of type 2 diabetes threefold', '200'], ['Gestational diabetes raises a mother\u2019s risk of type 2 diabetes tenfold', '900']]) assert.equal(B.parse(s).change, n, s);
  for (const s of ['Mobile phones don\u2019t cause brain cancer, WHO review finds', 'Vaccines do not cause autism, major study finds']) assert.equal(B.parse(s).problem, 'no-link', s);
  for (const s of ['Babies born by C-section 21% more likely to develop asthma', 'Antibiotics in babies raise asthma risk by 24%']) assert.equal(U.named(s)[0].id, 'asthma-have-children', s);
  assert.equal(U.about('RSV shot cuts hospital stays by 80% in babies')[1], 'babies'); assert.ok(U.named('High school football linked to 61% higher risk of Parkinson\u2019s disease').length);
  assert.deepEqual(U.named('The pill linked to a 24% increase in breast cancer risk'), []); assert.ok(U.named('Pill for diabetes cuts stroke risk by 20%').length);
});
test('studies aren\u2019t people, a day isn\u2019t a year, and a cause isn\u2019t left out', () => {
  const notes = (s, id) => U.cautions(U.offered(s).find(r => r.id === id), s), at = (s, id) => U.offered(s).find(r => r.id === id);
  for (const s of ['Coffee cuts stroke risk by 20%, analysis of 26 studies finds', 'Second-hand smoke 40% more likely to cause asthma, review of 79 studies shows']) assert.equal(B.parse(s).people, null, s);
  assert.equal(B.parse('Pill cuts stroke risk by 20% in 3 trials of 5,000 people').people, 5000);
  const day = 'Cocaine users six times more likely to suffer a stroke on the day they take it'; assert.equal(U.brief(at(day, 'stroke-adults'), day).over, '1 day');
  assert.deepEqual(U.named('Hormone replacement therapy doubles risk of blood clots, new analysis shows'), []);
  assert.match(notes('Fast food: children 39% more likely to have severe asthma', 'asthma-have-children'), /counts every case/);
  assert.match(notes('Smokers who quit cut their risk of a heart attack by half', 'heart-attack'), /starts from people who smoke/);
  for (const [s, id] of [['South Asian people up to four times more likely to have type 2 diabetes', 'diabetes'], ['Poorest Britons 60% more likely to get dementia than the richest', 'dementia']]) assert.ok(U.mixed(at(s, id), s), s);
  assert.equal(kind('Covid patients 72% more likely to suffer heart failure a year on'), 'none'); assert.doesNotMatch(notes('Covid raises risk of stroke by 50% a year on', 'stroke-adults'), /for each year/);
  for (const [s, id] of [['Depression in midlife raises dementia risk by 72%', 'dementia'], ['Obese men are 75% more likely to get kidney cancer', 'kidney-cancer']]) assert.doesNotMatch(notes(s, id), /leaves that out/, s);
  assert.match(notes('Statins cut heart attacks and strokes by 25%', 'heart-attack'), /also names stroke/);
  for (const s of ['Childhood abuse raises risk of heart disease in later life by 50%', 'Older fathers\u2019 babies 14% more likely to be born premature', 'Binge drinking raises irregular heartbeat risk by 50%', 'Caesarean babies face 21% higher risk of asthma']) assert.ok(U.named(s).length, s);
  assert.equal(B.parse('Footballers three and a half times more likely to get dementia').change, '250');
});
test('a usual rate that may already be the first group\u2019s own gives no number', () => {
  const notes = (s, id) => U.cautions(U.offered(s).find(r => r.id === id), s), mixed = s => U.mixed(U.offered(s).find(r => U.role(r, s) !== 'none'), s);
  for (const s of ['Older adults 65 and up are 5 times more likely to be hospitalized with flu than younger adults', 'Babies are 10 times more likely to be hospitalized with RSV than older children', 'Americans twice as likely to die of heart disease as the Japanese', 'Americans 40% more likely to get breast cancer than Europeans']) assert.ok(mixed(s), s);
  for (const s of ['Teens who sleep less 30% more likely to have asthma than teens who sleep well', 'Coffee drinkers 20% less likely to have a stroke than people who drink tea', 'Adults who walk 20% less likely to have a stroke than adults who sit']) assert.ok(!mixed(s), s);
  assert.deepEqual(U.named('Depo-Provera jab linked to fivefold risk of brain tumour'), []);
  assert.match(kind('Peanut allergies drop 43% after new feeding advice'), /change over time/); assert.match(kind('Gas stoves blamed for 12.7% of childhood asthma in the US'), /share of cases/);
  assert.doesNotMatch(notes('People with degrees 35% less likely to get dementia', 'dementia'), /higher risk/); assert.match(notes('People with diabetes 50% more likely to have a stroke', 'stroke-adults'), /higher risk/);
  for (const [s, n] of [['Zero-sugar drinks up liver disease risk by 60%, new research warns', '60'], ['Stroke risk goes up by 20% with poor sleep', '20'], ['Chronic constipation raises risk of Parkinson\u2019s threefold', '200']]) { const r = B.parse(s); assert.equal(r.change, n, s); assert.equal(r.direction, 'higher', s); }
  assert.deepEqual(B.parse('Ibuprofen users face 20% to 50% greater heart attack risk').figures.map(f => f.change), ['20', '50']);
  assert.equal(U.named('Tall women 37% more likely to get cancer than short women')[0].id, 'any-cancer');
});
test('people who already had the illness never get the usual rate', () => {
  const again = s => U.offered(s).filter(r => U.role(r, s) !== 'none').some(r => U.again(r, s));
  for (const s of ['Gout drug lowers heart attack risk by 23% after a heart attack', 'New pill cuts risk of stroke by 26% in stroke survivors', 'Calcium pills raise kidney stone risk by 20% in people with a history of kidney stones', 'Teens with a past concussion are four times as likely to get a concussion', 'People who broke a hip before have 2.5 times the risk of a hip fracture', 'Secondary prevention: aspirin cuts heart attack risk by 20%', 'Post-heart attack drug cuts risk of heart attack by 18%']) assert.ok(again(s), s);
  for (const s of ['Mold linked with asthma, doubling asthma risk in kids', 'Children of parents with asthma have three times the asthma risk', 'Women with a family history of breast cancer have double the breast cancer risk', 'Diabetes risk falls 50% after diabetes prevention program', 'Statins cut risk of a first heart attack by 30%, heart attack study finds', 'Heart attack risk 30% higher after a stroke']) assert.ok(!again(s), s);
  const note = s => U.cautions(U.offered(s).find(r => r.id === 'heart-attack'), s);
  assert.match(note('Heart attack risk 30% higher after a stroke'), /already be at higher risk/);
  assert.doesNotMatch(note('Your odds of a heart attack drop 30% within a year of quitting vaping'), /people who smoke/);
});
test('a rare kind, a few days, a denied claim and an age', () => {
  assert.deepEqual(U.named('Breast implants linked to rare lymphoma: risk up 67-fold'), []);
  assert.match(U.other('Chances of a stroke climb 17% on days after an argument')[0], /certain hours, days/);
  assert.equal(B.parse('Married men 2.8 times less likely to be obese? No, study says').problem, 'rejected');
  assert.equal(B.parse('Dads over 45 have babies with 14% greater odds of premature birth').people, null);
  assert.equal(B.parse('Drug cut deaths 20% in over 900 patients').people, 900);
  assert.equal(B.parse('Long work hours raise stroke death risk 35%').change, '35'); assert.equal(B.parse('Work hours cut 20%').problem, 'not-risk');
  assert.equal(B.parse('Radon raises lung cancer risk 16% per 100 Bq').problem, 'per-step');
  assert.equal(U.offered('Air fryer cooking cuts cancer chemical by 90%').filter(r => U.role(r, 'Air fryer cooking cuts cancer chemical by 90%') === 'changed').length, 0);
  assert.match(U.other('Sepsis twice as deadly as heart attack')[0], /die once they have it/);
});
test('people at much higher risk never get everyone\u2019s rate', () => {
  const worse = s => U.offered(s).filter(r => U.role(r, s) !== 'none').some(r => U.worse(r, s));
  for (const s of ['Blood thinner cuts stroke risk by 64% in atrial fibrillation patients', 'Losing just 7% of body weight cuts diabetes risk by 58% in people with prediabetes', 'Tamoxifen halves breast cancer risk in high-risk women', 'Aspirin cuts colorectal cancer risk by half in people with Lynch syndrome', 'Atrial fibrillation patients on blood thinners have 64% lower stroke risk', 'People with atrial fibrillation who take blood thinners 64% less likely to have a stroke']) assert.ok(worse(s), s);
  for (const s of ['Stroke risk 5 times higher in people with irregular heartbeat', 'People with diabetes 50% more likely to have a stroke', 'Dementia risk 30% lower in people with arthritis', 'Semaglutide cuts heart attack risk by 20% in people with obesity', 'Depression raises stroke risk by 46% in Black women', 'People with more friends 20% less likely to get dementia', 'Women on the pill have a 40% higher stroke risk']) assert.ok(!worse(s), s);
});
test('a headline that debunks a claim never gets a number, wherever the doubt is', () => {
  for (const s of ['Vaccines doubling autism risk is a myth','Claim that vaccines double autism risk is false, experts say','False claim: Vaccines triple autism risk','Study claiming vaccines raise autism risk 50% retracted','RFK claims Tylenol doubles autism risk. Scientists disagree','Hoax says 5G doubles brain cancer risk','Conspiracy theory: 5G doubles brain cancer risk','Debunked: aspirin triples stroke risk','Myth: coffee doubles cancer risk','Viral post says garlic halves stroke risk. It doesn’t','Viral post says garlic cuts stroke risk by 50%. It doesn\'t.','Claims that seed oils double heart attack risk are misleading','Influencer falsely says sunscreen doubles skin cancer risk','Doctors doubt study saying coffee cuts stroke risk by 40%','Lemon water cuts cancer risk 30%? Experts are skeptical','Why the 50% higher stroke risk from aspirin is wrong','Fact check: Does sunscreen double skin cancer risk?','Seed oils do not double heart attack risk, fact-checkers say','TikTok claim that raw milk cuts asthma risk by 50% isn’t true','Claim raw milk halves asthma risk is unfounded','Misleading ad says supplement cuts dementia risk by 70%','Baseless theory says fluoride doubles bone cancer risk','Journal retracts paper saying fluoride raises hip fracture risk 40%','Paper linking statins to 40% higher dementia risk withdrawn','There’s no evidence that alkaline water cuts cancer risk by 30%','Alkaline water cuts cancer risk by 30%? There is no evidence for it','Scientists dispute claim that red wine cuts heart attack risk 30%','Don’t believe the post saying microwaves triple cancer risk','Fake news: bananas cut stroke risk by 80%','Deodorant doubles breast cancer risk: true or false?','Experts question study saying eggs raise stroke risk 20%','The idea that shaving doubles skin cancer risk is nonsense','Discredited study said hair dye triples cancer risk','Cell phones triple brain cancer risk? Not so fast','Vaccines double autism risk','MMR jab raises autism risk by 30%, study of 2,000 children finds','Vaccines linked to autism','COVID shots triple heart attack risk, a claim doctors call untrue','Widely shared claim that the flu shot doubles stroke risk has been debunked','Detox tea cuts cancer risk 50%, influencer wrongly claims','Experts reject claim that MMR jab triples autism risk']) {
    assert.match(String(B.parse(s).problem), /^(?:rejected|vaccine-autism)$/, s); assert.equal(B.parse(s).change, null, s);
    assert.match(kind(s), /doubts or rejects|no link between vaccines and autism/, s);
  }
  // doubts about something else, and drugs that were withdrawn
  for (const s of ['Coffee cuts stroke risk by 20%, debunking an old myth','Alcohol withdrawal raises stroke risk by 30%','Study finds no evidence of harm, but coffee cuts stroke risk by 20%','Drug cuts strokes by 20%, easing doubts about safety','Vioxx withdrawn after it doubled heart attack risk','FDA rejects drug that cuts stroke risk by 20%','Diabetes drug withdrawn after raising heart attack risk by 43%','Statins cut heart attack risk by 25% despite skepticism','Coffee cuts stroke risk by 20% with no evidence of harm','False positive mammograms tied to 60% higher breast cancer risk','Aspirin cuts colon cancer risk by 20%, but it doesn’t help the heart','Loneliness raises dementia risk by 31%, study of 600,000 finds','Wrong shoes raise knee pain risk by 30%','Flu shot cuts heart attack risk by 34%','Women are twice as likely to be wrongly diagnosed after a stroke','Taking Tylenol during pregnancy increases autism risk by 20%','Sleep apnea doubles stroke risk, challenging the idea that it is harmless','People who doubt themselves have 20% higher depression risk','Lying down after meals raises reflux risk by 20%','Steroid shots raise fracture risk by 20%','HPV vaccine cuts cervical cancer by 87%','Conspiracy beliefs raise depression risk by 20%','Exercise cuts depression risk 26%, without any evidence of harm','Skeptics proved wrong: statins cut stroke risk by 20%']) assert.doesNotMatch(String(B.parse(s).problem), /^(?:rejected|vaccine-autism)$/, s);
});
test('a plain rate with no change is read as a rate', () => {
  for (const [s, rate] of [['Your risk of dying in a plane crash is 1 in 11 million', '1 in every 11 million'], ['The chance of winning is about one in 300', '1 in every 300']]) { const r = B.parse(s); assert.equal(r.problem, 'one-rate', s); assert.equal(r.rate, rate); }
});
