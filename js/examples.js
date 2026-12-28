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
      note: 'A real trial: SPRINT, 2015. A major heart problem means a heart attack, stroke, heart failure or similar.',
      trial: 'sprint', source: 'SPRINT, Table 2'
    }
  };

  // Shown as buttons under the headline box
  B.ownExamples = [
    'Vaccine 95% effective in trial of 36,523 people',
    'Hormone pills raise breast cancer risk 26%, study of 16,608 women',
    'Drug cuts bleeding deaths by 9% in 20,127 patients'
  ];
})(typeof window !== 'undefined' ? window : globalThis);
