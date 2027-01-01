/*
 * Fifteen published results, from 13 randomized trials, that were each reported
 * as cutting something by 45% to 55%. Collected by hand, not a random sample.
 * They show how far apart real results behind the same headline can be.
 * The Uganda row counts everyone randomized. js/trials.js has the people analyzed.
 * In date order, because the illnesses differ and this isn't a ranking.
 */
(function () {
  'use strict';
  const B = window.Baseline, W = B.words, list = document.getElementById('half-rows');

  B.half = [
    { id: "fit-hip", name: "Alendronate, hip fractures", year: 1996, change: 51, nc: 1005, c: 22, nt: 1022, t: 11, outcome: "hip fracture", duration: "36 months", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC1936260" },
    { id: "fit-spine", name: "Alendronate, spine fractures", year: 1996, change: 47, nc: 965, c: 145, nt: 981, t: 78, outcome: "new spine fracture on X-ray", duration: "36 months", url: "https://pubmed.ncbi.nlm.nih.gov/8950879/" },
    { id: "p1", name: "Tamoxifen, women at higher risk", year: 1998, change: 49, nc: 6707, c: 175, nt: 6681, t: 89, outcome: "invasive breast cancer", duration: "median 4.6 years", url: "https://pubmed.ncbi.nlm.nih.gov/9747868/" },
    { id: "mbct", name: "Mindfulness course, 3 or more past depressions", year: 2004, change: 54, nc: 27, c: 21, nt: 28, t: 10, outcome: "depression came back", duration: "about 60 weeks", url: "https://pubmed.ncbi.nlm.nih.gov/14756612/" },
    { id: "shingles", name: "First shingles vaccine", year: 2005, change: 51.3, nc: 19247, c: 642, nt: 19254, t: 315, outcome: "shingles", duration: "median 3.1 years", url: "https://pubmed.ncbi.nlm.nih.gov/15930418/" },
    { id: "kisumu", name: "Male circumcision, Kenya", year: 2007, change: 53, nc: 1393, c: 47, nt: 1391, t: 22, outcome: "HIV infection", duration: "2 years", url: "https://pubmed.ncbi.nlm.nih.gov/17321310/" },
    { id: "rakai", name: "Male circumcision, Uganda", year: 2007, change: 51, nc: 2522, c: 45, nt: 2474, t: 22, outcome: "HIV infection", duration: "2 years", url: "https://pubmed.ncbi.nlm.nih.gov/17321311/" },
    { id: "beam", name: "Magnesium before very early birth", year: 2008, change: 45, nc: 1095, c: 38, nt: 1041, t: 20, outcome: "moderate or severe cerebral palsy", duration: "age 2", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC2803083" },
    { id: "jupiter-mi", name: "Rosuvastatin, heart attacks", year: 2008, change: 54, nc: 8901, c: 68, nt: 8901, t: 31, outcome: "heart attack", duration: "median 1.9 years", url: "https://pubmed.ncbi.nlm.nih.gov/18997196/" },
    { id: "jupiter-stroke", name: "Rosuvastatin, strokes", year: 2008, change: 48, nc: 8901, c: 64, nt: 8901, t: 33, outcome: "stroke", duration: "median 1.9 years", url: "https://pubmed.ncbi.nlm.nih.gov/18997196/" },
    { id: "ercp", name: "Indomethacin around a bile duct procedure", year: 2012, change: 46, nc: 307, c: 52, nt: 295, t: 27, outcome: "pancreatitis after the procedure", duration: "just after the procedure", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3339271" },
    { id: "capita", name: "Pneumococcal vaccine, adults 65 and over", year: 2015, change: 45.6, nc: 42256, c: 90, nt: 42240, t: 49, outcome: "pneumonia from strains in the vaccine", duration: "about 4 years", url: "https://pubmed.ncbi.nlm.nih.gov/25785969/" },
    { id: "csection", name: "Vacuum dressing after a C-section", year: 2019, change: 50, nc: 444, c: 41, nt: 432, t: 20, outcome: "wound infection", duration: "30 days", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6586160/" },
    { id: "molnupiravir", name: "Molnupiravir, first results", year: 2021, change: 50, nc: 377, c: 53, nt: 385, t: 28, outcome: "hospital stay or death with Covid-19", duration: "29 days", url: "https://pubmed.ncbi.nlm.nih.gov/34914868/" },
    { id: "lambda", name: "Peginterferon lambda", year: 2023, change: 51, nc: 1018, c: 57, nt: 931, t: 25, outcome: "hospital or long emergency visit with Covid-19", duration: "28 days", url: "https://pubmed.ncbi.nlm.nih.gov/36780676/" }
  ];

  // 5 to 10,000 people helped per 10,000, where each step is the same multiple
  const place = v => Math.log(v / 5) / Math.log(2000);
  for (const r of B.half) {
    const helped = B.per10k(r.c, r.nc, r.t, r.nt), at = place(helped);
    const li = document.createElement('li'), name = document.createElement('a'), bar = document.createElement('span'), says = document.createElement('span');
    li.className = 'wall-row is-point';
    for (const key of ['--low', '--high', '--true']) li.style.setProperty(key, at);
    name.className = 'wall-name';
    name.href = r.url;
    name.rel = 'noopener';
    name.textContent = r.name;
    bar.className = 'wall-bar';
    bar.setAttribute('aria-hidden', 'true');
    says.className = 'wall-result';
    says.textContent = W.whole(helped);
    li.title = r.change + '% less: ' + r.outcome + ', ' + r.duration + '. ' + W.whole(r.c) + ' of ' + W.whole(r.nc) + ' without it, ' + W.whole(r.t) + ' of ' + W.whole(r.nt) + ' with it.';
    li.append(name, bar, says);
    list.append(li);
  }
})();
