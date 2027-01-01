/*
 * The claims a visitor can load. The first one is made up for this page.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};

  B.examples = {
    made: {
      kind: 'example', before: 'New pill cuts risk by', after: 'in a study of 20,000 people',
      change: '50', direction: 'lower', people: 20000,
      note: 'Example claim, made up for this page.'
    },
    // SPRINT, 2015: intensive against standard blood pressure treatment
    sprint: {
      kind: 'sprint', before: 'Stronger blood pressure treatment cuts heart risk by', after: 'in a study of 9,361 people',
      change: '25', direction: 'lower', people: 9361,
      interval: { ratio: 0.75, low: 0.64, high: 0.89 },
      outcome: 'a major heart or blood vessel problem',
      note: 'A real trial: SPRINT, 2015, over about 3 years.',
      fieldNote: 'A real trial: 25% lower risk of a heart attack, stroke, heart failure or similar, in 9,361 people over about 3 years. SPRINT, 2015.',
      trial: 'sprint', source: 'SPRINT, Table 2'
    }
  };

  // Shown as buttons under the headline box
  B.ownExamples = [
    'Vaccine 95% effective in trial of 36,523 people',
    'Hormone pills raise breast cancer risk 26%, study of 16,608 women',
    'Drug cuts deaths by 9% in trial of 20,127 patients',
    'Breathing setting cuts odds of lung trouble by 58%, trial of 292 patients'
  ];

  // Printed numbers to try. SPRINT: NEJM 2015. Hormone trial: JAMA 2002, group sizes from its abstract.
  // Chest surgery: Anesthesiology 2019, PMID 30664548, an odds ratio. The last one has a digit changed on purpose.
  B.printedExamples = [
    { label: 'SPRINT, 2015', nc: '4,683', nt: '4,678', trial: true, rows: [
      ['Major heart or blood vessel problem', '0.75', '0.64', '0.89', '<0.001'], ['Death from any cause', '0.73', '0.60', '0.90', '0.003']] },
    { label: 'Hormone therapy, 2002', nc: '8,102', nt: '8,506', trial: true, rows: [
      ['Blood clot in the lung', '2.13', '1.39', '3.25', ''], ['Stroke', '1.41', '1.07', '1.85', ''], ['Heart disease', '1.29', '1.02', '1.63', ''],
      ['Breast cancer', '1.26', '1.00', '1.59', ''], ['Bowel cancer', '0.63', '0.43', '0.92', ''], ['Hip fracture', '0.66', '0.45', '0.98', '']] },
    { label: 'Chest surgery, 2019 (odds)', nc: '147', nt: '145', trial: true, measure: 'odds', rows: [['Lung trouble', '0.42', '0.18', '0.99', '0.047']] },
    { label: 'Find the wrong digit', nc: '4,683', nt: '4,678', trial: true, rows: [['Major heart or blood vessel problem', '0.75', '0.64', '0.98', '<0.001']] }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
