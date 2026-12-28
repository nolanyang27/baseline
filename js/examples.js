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
      outcome: 'a major heart problem',
      note: 'A real trial: SPRINT, 2015.',
      fieldNote: 'A real trial: 25% lower risk of a heart attack, stroke, heart failure or similar, in 9,361 people. SPRINT, 2015.',
      trial: 'sprint', source: 'SPRINT, Table 2'
    }
  };

  // Shown as buttons under the headline box
  B.ownExamples = [
    'Vaccine 95% effective in trial of 36,523 people',
    'Hormone pills raise breast cancer risk 26%, study of 16,608 women',
    'Drug cuts deaths by 9% in trial of 20,127 patients'
  ];

  // Written for this project from published figures. The second one has a digit changed on purpose.
  B.summaryExamples = [
    { label: 'A whole study: 7 results', text: 'Hormones or placebo for 16,608 women, about 5 years (Women\u2019s Health Initiative, 2002). Hazard ratios (95% CI): heart disease, 1.29 (1.02-1.63); breast cancer, 1.26 (1.00-1.59); stroke, 1.41 (1.07-1.85); blood clot in the lung, 2.13 (1.39-3.25); bowel cancer, 0.63 (0.43-0.92); womb cancer, 0.83 (0.47-1.47); hip fracture, 0.66 (0.45-0.98).' },
    { label: 'Find the wrong digit', text: 'Stronger blood pressure treatment lowered the risk of a major heart problem in a trial of 9,361 people (hazard ratio, 0.75; 95% CI, 0.64 to 0.98; P<0.001).' }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
