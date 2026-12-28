/*
 * The final test, one tile for every trial, misses as plain as hits.
 * Stays hidden until js/results.js holds the run.
 */
(function () {
  'use strict';
  const B = window.Baseline, W = B.words, $ = id => document.getElementById(id), found = B.results;
  if (!found) return;

  const fill = (box, rows) => {
    for (const r of rows) {
      const li = document.createElement('li'), name = document.createElement('strong'), says = document.createElement('span');
      li.className = 'tile ' + (r.inside ? 'is-inside' : 'is-outside') + (r.unsure ? ' is-unsure' : '');
      name.textContent = r.name;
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
    fill($('results-extra-tiles'), found.extra);
  }
  $('results').hidden = false;
})();
