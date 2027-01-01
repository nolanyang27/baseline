/*
 * The summaries that left the starting risk out: Baseline's answer, published first, and what the paper then counted.
 * From results/left-out/answers.md and counts.csv. tests/left-out.test.js works them out again.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};

  B.leftOut = [
    {place: 139, url: "https://pubmed.ncbi.nlm.nih.gov/42251304/", name: "Any cancer, in people with HIV", ranges: [[3.1, 3.6]], c: 80, nc: 2359},
    {place: 79, url: "https://pubmed.ncbi.nlm.nih.gov/42008258/", name: "Another stroke or clot", ranges: [[8.5, 9.9]], c: 28, nc: 296},
    {place: 118, url: "https://pubmed.ncbi.nlm.nih.gov/42225101/", name: "Prostate cancer coming back, or death", ranges: [[22.9, 31.9]], c: 76, nc: 249},
    {place: 64, url: "https://pubmed.ncbi.nlm.nih.gov/41933837/", name: "Older adults in pain who felt better", ranges: [[14.6, 17.5], [52.0, 57.4]], c: 8, nc: 20},
    {place: 60, url: "https://pubmed.ncbi.nlm.nih.gov/41917160/", name: "A rare blood disorder flaring up", ranges: [[37.4, 52.8]], c: 28, nc: 66},
    {place: 10, url: "https://pubmed.ncbi.nlm.nih.gov/41369677/", name: "Breast cancer growing, or death", ranges: [[41.5, 62.3]], c: 191, nc: 328},
    {place: 11, url: "https://pubmed.ncbi.nlm.nih.gov/41424028/", name: "Death from lung cancer, in Asia", ranges: [[44.0, 75.0]], c: 17, nc: 27},
    {place: 115, url: "https://pubmed.ncbi.nlm.nih.gov/42223137/", name: "Bile duct cancer growing, or death", ranges: [[47.9, 82.2]], c: 55, nc: 84},
    {place: 49, url: "https://pubmed.ncbi.nlm.nih.gov/41896648/", name: "Death, in another lung cancer trial", ranges: [[49.1, 79.3]], c: 28, nc: 42},
    {place: 6, url: "https://pubmed.ncbi.nlm.nih.gov/41136239/", name: "New infections, without the health website", ranges: [[63.7, 100.0]], c: 1923, nc: 2612}
  ];

  const list = root.document && document.getElementById('sealed-list');
  if (!list) return;
  const el = (tag, name, text) => { const e = document.createElement(tag); if (name) e.className = name; if (text) e.textContent = text; return e; };
  for (const r of B.leftOut) {
    const share = r.c / r.nc * 100, inside = r.ranges.some(([a, b]) => share >= a && share <= b);
    const li = el('li', inside ? '' : 'is-out'), name = el('a', 'sealed-name', r.name), street = el('div', 'sealed-street'), says = el('p', 'sealed-says');
    name.href = r.url;
    name.rel = 'noopener';
    street.setAttribute('aria-hidden', 'true');
    // whole windows, 2 in 100 each, for every one the answer touches
    for (const [a, b] of r.ranges) { const i = el('i'); i.style.setProperty('--a', Math.floor(a / 2) * 2 + '%'); i.style.setProperty('--b', 100.4 - Math.ceil(b / 2) * 2 + '%'); street.append(i); }
    const pin = el('b');
    pin.style.left = share + '%';
    street.append(pin);
    says.append(el('span', '', r.ranges.map(s => s.map(v => v.toFixed(1)).join(' to ') + '%').join(' or ')), ' ', el('strong', '', share.toFixed(1) + '%' + (inside ? '' : ', outside')));
    li.append(name, street, says);
    list.append(li);
  }
})(typeof window !== 'undefined' ? window : globalThis);
