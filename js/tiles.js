/*
 * The final test, one tile for every trial, misses as plain as hits.
 * Stays hidden until js/results.js holds the run.
 */
(function () {
  'use strict';
  const B = window.Baseline, W = B.words, $ = id => document.getElementById(id), found = B.results;
  if (!found) return;

  // Short names for the twenty extra trials, in the order they were collected. Full titles are in results/final.md.
  const SHORT = ['Vitamin D and flu', 'Ondansetron for diarrhea', 'Cash and HIV treatment', 'Breathing pressure in chest surgery', 'Depression relapse', 'Bowel surgery leaks',
    'Pneumonia care in hospitals', 'Breastfeeding calls', 'T-cell lymphoma', 'Antibiotics after miscarriage', 'Kawasaki disease', 'Pens for joining a trial', 'Tuberculosis pills on video',
    'Quit-smoking game', 'Naltrexone implant', 'Diabetes and weight loss', 'Older adults with bowel cancer', 'Multiple myeloma', 'Lung surgery in children', 'Mesothelioma radiation'];

  const fill = (box, rows, short) => {
    for (const [i, r] of rows.entries()) {
      const li = document.createElement('li'), name = document.createElement('strong'), says = document.createElement('span');
      li.className = 'tile ' + (r.inside ? 'is-inside' : 'is-outside') + (r.unsure ? ' is-unsure' : '');
      name.textContent = short && short.length === rows.length ? short[i] : r.name;
      says.textContent = r.inside ? 'Inside' : r.range ? 'Outside' : 'Refused';
      li.append(name, says);
      if (r.range) li.title = 'Worked out ' + r.range.map(v => (100 * v).toFixed(1) + '%').join(' to ') + '. Published ' + (100 * r.truth).toFixed(1) + '%.';
      box.append(li);
    }
  };
  const score = rows => rows.filter(r => r.inside).length + ' of ' + rows.length + ' inside';
  $('results-score').textContent = score(found.trials);
  $('results-first').textContent = 'The first design, with one formula, gets ' + found.trials.filter(r => r.first).length + ' of the same ' + W.whole(found.trials.length) + '.';
  fill($('results-tiles'), found.trials);
  if (found.extra && found.extra.length) {
    $('results-extra').hidden = false;
    $('results-extra-score').textContent = score(found.extra);
    const refused = found.extra.filter(r => !r.range).length;
    if (refused) $('results-extra-why').textContent = 'The goal was 16, so this one missed. Of the 20, ' + W.whole(refused) + ' print odds ratios. Baseline works from risks, so it refuses those, and a refusal counts as a miss.';
    fill($('results-extra-tiles'), found.extra, SHORT);
  }
  $('results').hidden = false;
})();
