/*
 * Studies to load on check.html
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};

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
