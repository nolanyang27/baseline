/*
 * Published results, typed in by hand from each paper.
 *
 *   nc, c   people in the comparison group, and how many had the outcome
 *   nt, t   the same for the treated group
 *   ratio, low, high   the printed ratio and its 95% interval
 *
 * The recovery rule never reads c or t. They are only used to check it.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};

  // The 31 trials used while building the rule. Collected by hand, not a random sample.
  B.trials = [
    { id: "crash2", name: "CRASH-2", year: 2010, nc: 10067, c: 1613, nt: 10060, t: 1463, ratio: 0.91, low: 0.85, high: 0.97, p: { sign: "=", p: "0.0035" }, type: "risk", outcome: "death in hospital", compared: "tranexamic acid against placebo", url: "https://researchonline.lshtm.ac.uk/3305" },
    { id: "pfizer", name: "Pfizer vaccine", year: 2020, nc: 18325, c: 162, nt: 18198, t: 8, ratio: 0.05, low: 0.024, high: 0.097, type: "rate", outcome: "Covid-19 from 7 days after dose 2", compared: "vaccine against placebo", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7745181" },
    { id: "sprint", name: "SPRINT", year: 2015, nc: 4683, c: 319, nt: 4678, t: 243, ratio: 0.75, low: 0.64, high: 0.89, p: { sign: "<", p: "0.001" }, type: "hazard", outcome: "major cardiovascular event", compared: "intensive against standard blood pressure treatment", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC4689591" },
    { id: "whi", name: "WHI, estrogen plus progestin", year: 2002, nc: 8102, c: 124, nt: 8506, t: 166, ratio: 1.26, low: 1.0, high: 1.59, type: "hazard", outcome: "invasive breast cancer", compared: "hormones against placebo", url: "https://www.sjsu.edu/faculty/gerstman/misc/whi2002.pdf" },
    { id: "recovery", name: "RECOVERY, dexamethasone", year: 2020, nc: 4321, c: 1110, nt: 2104, t: 482, ratio: 0.83, low: 0.75, high: 0.93, adjusted: true, p: { sign: "<", p: "0.001" }, type: "rate", outcome: "death within 28 days", compared: "dexamethasone against usual care", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7383595" },
    { id: "csection", name: "Wound dressing after cesarean", year: 2019, nc: 444, c: 41, nt: 432, t: 20, ratio: 0.5, low: 0.3, high: 0.84, p: { sign: "=", p: "0.007" }, type: "risk", outcome: "wound infection", compared: "negative-pressure dressing against standard", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6586160/" },
    { id: "beam", name: "BEAM", year: 2008, nc: 1095, c: 128, nt: 1041, t: 118, ratio: 0.97, low: 0.77, high: 1.23, p: { sign: "=", p: "0.80" }, type: "risk", outcome: "death or cerebral palsy", compared: "magnesium sulfate against placebo", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC2803083" },
    { id: "kisumu", name: "Circumcision and HIV, Kenya", year: 2007, nc: 1393, c: 47, nt: 1391, t: 22, ratio: 0.47, low: 0.28, high: 0.78, p: { sign: "=", p: "0.0065" }, type: "risk", outcome: "HIV infection", compared: "circumcision now against later", url: "https://jhanley.biostat.mcgill.ca/c634/HIV/CircumcisionHIV_Kenya.pdf" },
    { id: "rakai", name: "Circumcision and HIV, Uganda", year: 2007, nc: 2430, c: 45, nt: 2387, t: 22, ratio: 0.49, low: 0.28, high: 0.84, p: { sign: "=", p: "0.0057" }, type: "rate", outcome: "HIV infection", compared: "circumcision now against later", url: "https://jhanley.biostat.mcgill.ca/c634/HIV/CircumcisionHIV_Uganda.pdf" },
    { id: "jupiter", name: "JUPITER", year: 2008, nc: 8901, c: 251, nt: 8901, t: 142, ratio: 0.56, low: 0.46, high: 0.69, p: { sign: "<", p: "0.00001" }, type: "hazard", outcome: "first major cardiovascular event", compared: "rosuvastatin against placebo", url: "https://jhanley.biostat.mcgill.ca/c634/JUPITER/jupiter-nejm-article.pdf" },
    { id: "fit-spine", name: "FIT, spine fractures", year: 1996, nc: 965, c: 145, nt: 981, t: 78, ratio: 0.53, low: 0.41, high: 0.68, type: "risk", outcome: "new spine fracture on X-ray", compared: "alendronate against placebo", url: "https://experts.umn.edu/en/publications/randomised-trial-of-effect-of-alendronate-on-risk-of-fracture-in-/" },
    { id: "lambda", name: "TOGETHER, peginterferon lambda", year: 2023, nc: 1018, c: 57, nt: 931, t: 25, ratio: 0.49, low: 0.3, high: 0.76, type: "risk", outcome: "hospital stay or long emergency visit", compared: "peginterferon lambda against placebo", url: "https://www.prnewswire.com/news-releases/new-england-journal-of-medicine-publishes-positive-phase-3-together-results-with-peginterferon-lambda-in-covid-19-301742477.html" },
    { id: "termbreech", name: "Term Breech Trial", year: 2000, nc: 1039, c: 52, nt: 1039, t: 17, ratio: 0.33, low: 0.19, high: 0.56, p: { sign: "<", p: "0.0001" }, type: "risk", outcome: "death or serious illness of the baby", compared: "planned cesarean against planned vaginal birth", url: "https://epistemonikos.org/en/documents/ea9e95b26cf6bded1f6be6f1cc0c82f7d8942f63" },
    { id: "danish", name: "DANISH", year: 2016, nc: 560, c: 131, nt: 556, t: 120, ratio: 0.87, low: 0.68, high: 1.12, p: { sign: "=", p: "0.28" }, type: "hazard", outcome: "death", compared: "implanted defibrillator against usual care", url: "https://research.regionh.dk/da/publications/defibrillator-implantation-in-patients-with-nonischemic-systolic-/" },
    { id: "progress", name: "PROGRESS", year: 2001, nc: 3054, c: 420, nt: 3051, t: 307, ratio: 0.72, low: 0.62, high: 0.83, p: { sign: "<", p: "0.0001" }, type: "risk", outcome: "stroke", compared: "perindopril-based treatment against placebo", url: "https://www.wrh.ox.ac.uk/publications/1023987" },
    { id: "merithf", name: "MERIT-HF", year: 1999, nc: 2001, c: 217, nt: 1990, t: 145, ratio: 0.66, low: 0.53, high: 0.81, p: { sign: "=", p: "0.00009" }, type: "risk", outcome: "death", compared: "metoprolol against placebo", url: "https://vivo.weill.cornell.edu/display/pubid10376614" },
    { id: "compass", name: "COMPASS", year: 2017, nc: 9126, c: 496, nt: 9152, t: 379, ratio: 0.76, low: 0.66, high: 0.86, p: { sign: "<", p: "0.001" }, type: "hazard", outcome: "cardiovascular death, stroke or heart attack", compared: "rivaroxaban plus aspirin against aspirin", url: "https://discovery-pp.ucl.ac.uk/id/eprint/10050927/1/nejmoa1709118.pdf" },
    { id: "4s", name: "4S", year: 1994, nc: 2223, c: 256, nt: 2221, t: 182, ratio: 0.7, low: 0.58, high: 0.85, p: { sign: "=", p: "0.0003" }, type: "risk", outcome: "death", compared: "simvastatin against placebo", url: "https://www.ndph.ox.ac.uk/files/forms/4s_main-results_lancet-1994.pdf/@@download" },
    { id: "fourier", name: "FOURIER", year: 2017, nc: 13780, c: 1563, nt: 13784, t: 1344, ratio: 0.85, low: 0.79, high: 0.92, p: { sign: "<", p: "0.001" }, type: "hazard", outcome: "cardiovascular death, heart attack, stroke, unstable angina stay or artery procedure", compared: "evolocumab against placebo", url: "https://elearning.uniroma1.it/mod/resource/view.php?id=284501" },
    // HPS2-THRIVE: both counts are worked out from the printed 13.7% and 13.2%
    { id: "hps2thrive", name: "HPS2-THRIVE", year: 2014, nc: 12835, c: 1758, nt: 12838, t: 1695, ratio: 0.96, low: 0.9, high: 1.03, p: { sign: "=", p: "0.29" }, type: "rate", outcome: "major vascular event", compared: "niacin-laropiprant against placebo", url: "https://www.ctsu.ox.ac.uk/publications/476138" },
    { id: "aspire", name: "ASPIRE", year: 2016, nc: 1316, c: 97, nt: 1313, t: 71, ratio: 0.73, low: 0.54, high: 0.99, p: { sign: "=", p: "0.05" }, type: "hazard", outcome: "HIV infection", compared: "dapivirine ring against placebo", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC4993693" },
    { id: "paradigm", name: "PARADIGM-HF", year: 2014, nc: 4212, c: 1117, nt: 4187, t: 914, ratio: 0.8, low: 0.73, high: 0.87, p: { sign: "=", p: "4.0e-7" }, type: "hazard", outcome: "cardiovascular death or heart failure hospital stay", compared: "sacubitril-valsartan against enalapril", url: "https://keele-repository.worktribe.com/OutputFile/459118" },
    { id: "ascot", name: "ASCOT-LLA", year: 2003, nc: 5137, c: 154, nt: 5168, t: 100, ratio: 0.64, low: 0.5, high: 0.83, p: { sign: "=", p: "0.0005" }, type: "hazard", outcome: "heart attack or death from coronary disease", compared: "atorvastatin against placebo", url: "https://ora.ox.ac.uk/objects/uuid:2521f3a9-0fe0-494b-94f7-dcfe90e16cfd" },
    { id: "vital", name: "VITAL, vitamin D", year: 2018, nc: 12944, c: 824, nt: 12927, t: 793, ratio: 0.96, low: 0.88, high: 1.06, p: { sign: "=", p: "0.47" }, type: "hazard", outcome: "invasive cancer", compared: "vitamin D against placebo", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6425757" },
    { id: "credence", name: "CREDENCE", year: 2019, nc: 2199, c: 340, nt: 2202, t: 245, ratio: 0.7, low: 0.59, high: 0.82, p: { sign: "=", p: "0.00001" }, type: "hazard", outcome: "kidney failure, doubled creatinine, or kidney or cardiovascular death", compared: "canagliflozin against placebo", url: "https://publications.aston.ac.uk/id/eprint/39901/1/nejmoa1811744.pdf" },
    { id: "hope", name: "HOPE", year: 2000, nc: 4652, c: 826, nt: 4645, t: 651, ratio: 0.78, low: 0.7, high: 0.86, p: { sign: "<", p: "0.001" }, type: "risk", outcome: "heart attack, stroke or cardiovascular death", compared: "ramipril against placebo", url: "https://files.constantcontact.com/12c78154501/5ee2484c-7736-4230-923f-3d3d00618420.pdf" },
    { id: "poise", name: "POISE", year: 2008, nc: 4177, c: 290, nt: 4174, t: 244, ratio: 0.84, low: 0.7, high: 0.99, p: { sign: "=", p: "0.0399" }, type: "hazard", outcome: "cardiovascular death, heart attack or cardiac arrest", compared: "metoprolol around surgery against placebo", url: "https://gim.uw.edu/sites/default/files/2022-12/poise-trial.pdf" },
    { id: "ttm", name: "TTM", year: 2013, nc: 466, c: 225, nt: 473, t: 235, ratio: 1.06, low: 0.89, high: 1.28, p: { sign: "=", p: "0.51" }, type: "hazard", outcome: "death", compared: "cooling to 33 against 36 degrees Celsius", url: "https://icu.smhs.gwu.edu/sites/g/files/zaskib1161/files/2025-01/33_vs_36.pdf" },
    { id: "woman", name: "WOMAN", year: 2017, nc: 9985, c: 191, nt: 10036, t: 155, ratio: 0.81, low: 0.65, high: 1.0, p: { sign: "=", p: "0.045" }, type: "risk", outcome: "death from bleeding after birth", compared: "tranexamic acid against placebo", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5446563" },
    { id: "rales", name: "RALES", year: 1999, nc: 841, c: 386, nt: 822, t: 284, ratio: 0.7, low: 0.6, high: 0.82, p: { sign: "<", p: "0.001" }, type: "risk", outcome: "death", compared: "spironolactone against placebo", url: "https://www.cmaj.ca/content/163/7/877" },
    { id: "charisma", name: "CHARISMA", year: 2006, nc: 7801, c: 573, nt: 7802, t: 534, ratio: 0.93, low: 0.83, high: 1.05, p: { sign: "=", p: "0.22" }, type: "risk", outcome: "heart attack, stroke or cardiovascular death", compared: "clopidogrel plus aspirin against aspirin", url: "https://core.ac.uk/download/15032504.pdf" }
  ];

  // One trial, every row of its Table 2: estrogen plus progestin against placebo,
  // Women's Health Initiative, 2002. The intervals are the paper's nominal ones.
  B.hormoneTrial = {
    name: 'Women\'s Health Initiative, 2002',
    url: "https://www.sjsu.edu/faculty/gerstman/misc/whi2002.pdf",
    nc: 8102, nt: 8506, people: 16608,
    outcomes: [
      { id: "chd", c: 122, t: 164, ratio: 1.29, low: 1.02, high: 1.63, outcome: "Heart disease (CHD)", inAbstract: true },
      { id: "chd-death", c: 26, t: 33, ratio: 1.18, low: 0.7, high: 1.97, outcome: "Heart disease death", inAbstract: false },
      { id: "nonfatal-mi", c: 96, t: 133, ratio: 1.32, low: 1.02, high: 1.72, outcome: "Nonfatal heart attack", inAbstract: false },
      { id: "cabg-ptca", c: 171, t: 183, ratio: 1.04, low: 0.84, high: 1.28, outcome: "Artery-opening procedure (CABG/PTCA)", inAbstract: false },
      { id: "stroke", c: 85, t: 127, ratio: 1.41, low: 1.07, high: 1.85, outcome: "Stroke", inAbstract: true },
      { id: "stroke-fatal", c: 13, t: 16, ratio: 1.2, low: 0.58, high: 2.5, outcome: "Fatal stroke", inAbstract: false },
      { id: "stroke-nonfatal", c: 59, t: 94, ratio: 1.5, low: 1.08, high: 2.08, outcome: "Nonfatal stroke", inAbstract: false },
      { id: "vte", c: 67, t: 151, ratio: 2.11, low: 1.58, high: 2.82, outcome: "Venous blood clots, all", inAbstract: false },
      { id: "dvt", c: 52, t: 115, ratio: 2.07, low: 1.49, high: 2.87, outcome: "Deep vein clot", inAbstract: false },
      { id: "pe", c: 31, t: 70, ratio: 2.13, low: 1.39, high: 3.25, outcome: "Clot in the lung", inAbstract: true },
      { id: "cvd-total", c: 546, t: 694, ratio: 1.22, low: 1.09, high: 1.36, outcome: "All heart and blood vessel disease", inAbstract: true },
      { id: "breast", c: 124, t: 166, ratio: 1.26, low: 1.0, high: 1.59, outcome: "Invasive breast cancer", inAbstract: true },
      { id: "endometrial", c: 25, t: 22, ratio: 0.83, low: 0.47, high: 1.47, outcome: "Endometrial cancer", inAbstract: true },
      { id: "colorectal", c: 67, t: 45, ratio: 0.63, low: 0.43, high: 0.92, outcome: "Bowel cancer", inAbstract: true },
      { id: "cancer-total", c: 458, t: 502, ratio: 1.03, low: 0.9, high: 1.17, outcome: "All cancer", inAbstract: true },
      { id: "hip", c: 62, t: 44, ratio: 0.66, low: 0.45, high: 0.98, outcome: "Hip fracture", inAbstract: true },
      { id: "vertebral", c: 60, t: 41, ratio: 0.66, low: 0.44, high: 0.98, outcome: "Spine fracture", inAbstract: false },
      { id: "other-fracture", c: 701, t: 579, ratio: 0.77, low: 0.69, high: 0.86, outcome: "Other osteoporotic fracture", inAbstract: false },
      { id: "fracture-total", c: 788, t: 650, ratio: 0.76, low: 0.69, high: 0.85, outcome: "All fractures", inAbstract: true },
      { id: "death-other", c: 166, t: 165, ratio: 0.92, low: 0.74, high: 1.14, outcome: "Death from other causes", inAbstract: true },
      { id: "death-total", c: 218, t: 231, ratio: 0.98, low: 0.82, high: 1.18, outcome: "Death from any cause", inAbstract: true },
      { id: "global-index", c: 623, t: 751, ratio: 1.15, low: 1.03, high: 1.28, outcome: "Global index", inAbstract: true }
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
