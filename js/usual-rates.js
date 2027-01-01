/*
 * How common some illnesses usually are, each from an official or peer-reviewed source, checked on
 * January 1, 2027. These are people in general. They're never a study's own starting risk.
 *
 *   count, per, over   [5, 7] in every 10,000 in 1 year. Both ends, when the source gives a range
 *   who                the people the source counted, where and when
 *   words              how a headline names it
 *   only               offered only with the 1995 headline that opens the page
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};

  B.usual = [
    { id: "clot-older-pill-1995", name: "A blood clot, on an older birth control pill (1995 estimate)", count: [15, 15], per: 100000, over: "1 year",
      who: "Women on second-generation pills, Britain, estimate dated October 1995.", serious: "Can be deadly.",
      source: "UK Parliament, written answer, June 5, 1996", url: "https://api.parliament.uk/historic-hansard/written-answers/1996/jun/05/oral-contraceptives", only: '1995' },
    { id: "clot-older-pill-now", name: "A blood clot, on an older birth control pill (newer estimate)", count: [5, 7], per: 10000, over: "1 year",
      who: "Women using a pill with levonorgestrel, norethisterone or norgestimate, Europe, 2014 review.", serious: "Can be deadly.",
      source: "European Medicines Agency, January 16, 2014", url: "https://www.ema.europa.eu/en/documents/referral/benefits-combined-hormonal-contraceptives-chcs-continue-outweigh-risks_en.pdf", words: /\b(?:clots?|thrombosis|DVT)\b/i },
    { id: "clot-no-pill", name: "A blood clot, not on the pill and not pregnant", count: [2, 2], per: 10000, over: "1 year",
      who: "Women not using a combined pill, patch or ring and not pregnant, Europe, 2014 review.", serious: "Can be deadly.",
      source: "European Medicines Agency, January 16, 2014", url: "https://www.ema.europa.eu/en/documents/referral/benefits-combined-hormonal-contraceptives-chcs-continue-outweigh-risks_en.pdf", words: /\b(?:clots?|thrombosis|DVT)\b/i },
    { id: "stroke-women", name: "First stroke, women", count: [174, 174], per: 100000, over: "1 year",
      who: "Women 20 and older, Greater Cincinnati and Northern Kentucky, US, 2015.", serious: "Serious. Can kill or leave lasting disability.",
      source: "Madsen and others, Stroke, 2020", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7286565", words: /\b(?:strokes?)\b/i },
    { id: "stroke-men", name: "First stroke, men", count: [211, 211], per: 100000, over: "1 year",
      who: "Men 20 and older, Greater Cincinnati and Northern Kentucky, US, 2015.", serious: "Serious. Can kill or leave lasting disability.",
      source: "Madsen and others, Stroke, 2020", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7286565", words: /\b(?:strokes?)\b/i },
    { id: "heart-attack", name: "First heart attack treated in a hospital", count: [208, 208], per: 100000, over: "1 year",
      who: "Adults 30 and older in one health system, Northern California, US, 2008.", serious: "Serious. Can kill.",
      source: "Yeh and others, New England Journal of Medicine, 2010", url: "https://pubmed.ncbi.nlm.nih.gov/20558366/", words: /\b(?:heart attacks?|heart disease|heart problems?|heart risk)\b/i },
    { id: "breast-cancer", name: "Breast cancer, women", count: [132.5, 132.5], per: 100000, over: "1 year",
      who: "Women, all ages, US, 2019 to 2023. It\u2019s one rate for all ages together, and much higher in older people.", serious: "Can be deadly. Often treatable when found early.",
      source: "National Cancer Institute, SEER", url: "https://seer.cancer.gov/statfacts/html/breast.html", words: /\b(?:breast cancer)\b/i },
    { id: "bowel-cancer", name: "Bowel cancer", count: [37.6, 37.6], per: 100000, over: "1 year",
      who: "Men and women, all ages, US, 2019 to 2023. It\u2019s one rate for all ages together, and much higher in older people.", serious: "Can be deadly. Often treatable when found early.",
      source: "National Cancer Institute, SEER", url: "https://seer.cancer.gov/statfacts/html/colorect.html", words: /\b(?:(?:bowel|colon|colorectal|rectal) cancer)\b/i },
    { id: "lung-cancer", name: "Lung cancer", count: [47.2, 47.2], per: 100000, over: "1 year",
      who: "Men and women, all ages, US, 2019 to 2023. It\u2019s one rate for all ages together, and much higher in older people.", serious: "Often deadly.",
      source: "National Cancer Institute, SEER", url: "https://seer.cancer.gov/statfacts/html/lungb.html", words: /\b(?:lung cancer)\b/i },
    { id: "brain-cancer", name: "Brain cancer", count: [6.1, 6.1], per: 100000, over: "1 year",
      who: "Men and women, all ages, US, 2019 to 2023. It\u2019s one rate for all ages together, and much higher in older people.", serious: "Often deadly.",
      source: "National Cancer Institute, SEER", url: "https://seer.cancer.gov/statfacts/html/brain.html", words: /\b(?:brain (?:cancer|tumou?rs?))\b/i },
    { id: "melanoma", name: "Melanoma (skin cancer)", count: [22.3, 22.3], per: 100000, over: "1 year",
      who: "Men and women, all ages, US, 2019 to 2023. It\u2019s one rate for all ages together, and much higher in older people.", serious: "Can be deadly. Often treatable when found early.",
      source: "National Cancer Institute, SEER", url: "https://seer.cancer.gov/statfacts/html/melan.html", words: /\b(?:melanoma|skin cancer)\b/i },
    { id: "diabetes", name: "Diabetes, newly diagnosed", count: [5.9, 5.9], per: 1000, over: "1 year",
      who: "Adults 18 and older, US, 2021.", serious: "Long-lasting. Can be managed.",
      source: "CDC, National Diabetes Statistics Report", url: "https://stacks.cdc.gov/view/cdc/148231/cdc_148231_DS1.pdf", words: /\b(?:diabetes)\b/i },
    { id: "hip-fracture", name: "Hospital stay for a broken hip, older adults", count: [564.5, 564.5], per: 100000, over: "1 year",
      who: "Adults 65 and older, US, 2019, hospital stays.", serious: "Serious. Often means surgery.",
      source: "Moreland and others, Journal of Aging and Health", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC10083185", words: /\b(?:hip (?:fracture|break)s?|broken (?:hips?|bones?)|fractures?)\b/i },
    { id: "flu-hospital", name: "Flu that needs a hospital, older adults", count: [407.6, 407.6], per: 100000, over: "1 flu season",
      who: "Adults 65 and older, US, October 1, 2024 to April 30, 2025.", serious: "Serious.",
      source: "CDC, flu activity summary", url: "https://www.cdc.gov/flu/whats-new/2025-2026-influenza-activity.html", words: /\b(?:flu|influenza)\b/i },
    { id: "dementia", name: "Dementia, newly diagnosed, older adults", count: [2.8, 2.8], per: 100, over: "1 year",
      who: "People 66 and older on traditional Medicare, US, 2021.", serious: "Serious and lasting.",
      source: "Blass and others, BMJ, 2025", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12089987", words: /\b(?:dementia|alzheimer\S*)\b/i }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
