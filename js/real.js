/*
 * Real published trials to open in "Try your own headline". The headlines are written for this page.
 * The numbers are the ones in trials.js and results/trials-20.json, typed in from each paper.
 *
 *   clue     the 95% interval the study prints
 *   nc, c    people in the comparison group, and how many had the outcome
 *   nt, t    the same for the treated group. Baseline never sees c or t: they only check its answer.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};

  B.real = [
    { label: 'Bleeding drug, 9%', had: 'died', text: 'Drug cuts deaths by 9% in trial of 20,127 patients', clue: '0.85 to 0.97', from: 'the CRASH-2 trial, 2010',
      nc: 10067, c: 1613, nt: 10060, t: 1463, url: 'https://pubmed.ncbi.nlm.nih.gov/20554319/' },
    { label: 'Hormone pills, 26%', had: 'got breast cancer', text: 'Hormone pills raise breast cancer risk 26%, trial of 16,608 women', clue: '1.00 to 1.59', from: 'the Women\u2019s Health Initiative trial, 2002',
      nc: 8102, c: 124, nt: 8506, t: 166, url: 'https://pubmed.ncbi.nlm.nih.gov/12117397/' },
    { label: 'Vaccine, 95%', had: 'got Covid-19', text: 'Vaccine 95% effective in trial of 36,523 people', clue: '90.3% to 97.6%', from: 'the Pfizer vaccine trial, 2020',
      nc: 18325, c: 162, nt: 18198, t: 8, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7745181' },
    { label: 'Lung trouble, 58%', had: 'had lung trouble', text: 'Breathing setting cuts odds of lung trouble by 58%, trial of 145 treated patients and 147 controls', clue: '0.18 to 0.99', from: 'a chest surgery trial, 2019',
      nc: 147, c: 18, nt: 145, t: 8, url: 'https://pubmed.ncbi.nlm.nih.gov/30664548/' },

    // The first four have a button each. "Another real trial" goes through the rest.
    { label: 'Stroke, 28%', had: 'had a stroke', text: 'Blood pressure pills cut stroke risk by 28% in trial of 6,105 patients', clue: '0.62 to 0.83', from: 'the PROGRESS trial, 2001',
      nc: 3054, c: 420, nt: 3051, t: 307, url: 'https://pubmed.ncbi.nlm.nih.gov/11589932/' },
    { label: 'Cesarean dressing, 50%', had: 'got a wound infection', text: 'Vacuum dressing cuts wound infections by 50% in trial of 876 women', clue: '0.30 to 0.84', from: 'a trial of dressings after cesarean births, 2019',
      nc: 444, c: 41, nt: 432, t: 20, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6586160/' },
    { label: 'Statin, 44%', had: 'had a heart attack, a stroke or similar', text: 'Statin cuts heart risk by 44% in trial of 17,802 healthy people', clue: '0.46 to 0.69', from: 'the JUPITER trial, 2008',
      nc: 8901, c: 251, nt: 8901, t: 142, url: 'https://pubmed.ncbi.nlm.nih.gov/18997196/' },
    { label: 'Bone drug, 47%', had: 'broke a bone in the spine', text: 'Bone drug cuts spine fracture risk by 47% in trial of 1,946 women', clue: '0.41 to 0.68', from: 'the Fracture Intervention Trial, 1996',
      nc: 965, c: 145, nt: 981, t: 78, url: 'https://pubmed.ncbi.nlm.nih.gov/8950879/' },
    { label: 'Water pill, 30%', had: 'died', text: 'Water pill cuts deaths by 30% in trial of 1,663 heart failure patients', clue: '0.60 to 0.82', from: 'the RALES trial, 1999',
      nc: 841, c: 386, nt: 822, t: 284, url: 'https://pubmed.ncbi.nlm.nih.gov/10471456/' },
    { label: 'Breech births, 67%', had: 'died or were seriously ill', text: 'Planned cesarean cuts risk of serious harm to breech babies by 67%, trial of 2,078 births', clue: '0.19 to 0.56', from: 'the Term Breech Trial, 2000',
      nc: 1039, c: 52, nt: 1039, t: 17, url: 'https://pubmed.ncbi.nlm.nih.gov/11052579/' },
    { label: 'Blood thinner, 24%', had: 'had a heart attack or stroke, or died of heart disease', text: 'Blood thinner plus aspirin cuts heart risk by 24% in trial of 18,278 people', clue: '0.66 to 0.86', from: 'the COMPASS trial, 2017',
      nc: 9126, c: 496, nt: 9152, t: 379, url: 'https://pubmed.ncbi.nlm.nih.gov/28844192/' },
    { label: 'Statin, 30%', had: 'died', text: 'Statin cuts deaths by 30% in trial of 4,444 heart patients', clue: '0.58 to 0.85', from: 'the Scandinavian 4S trial, 1994',
      nc: 2223, c: 256, nt: 2221, t: 182, url: 'https://pubmed.ncbi.nlm.nih.gov/7968073/' }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
