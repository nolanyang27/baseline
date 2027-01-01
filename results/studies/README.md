# Putting trials together: it missed its goal

Run once, January 1, 2027, 2:51 am Pacific, on 10 published reviews. It needed 8 matches and got 7, so **it isn't on the site**.

A second version, with one fix, was tested on 10 other reviews. [That result](../studies-2/README.md) is kept apart from this one.

| Goal, written before the search | Needed | Got | |
|---|---|---|---|
| The combined ratio and both ends match the published ones | 8 of 10 | 7 of 10 | missed |
| The real number of people is inside Baseline's range | 8 of 10 | 8 of 10 | met |
| Nearer the published ratio than a plain average | 8 of 10 | 10 of 10 | met |

## Why it missed

All three misses have one cause. Those reviews used the Mantel-Haenszel method, which works from how many people had the outcome in each group: two to average the trials, and the glaucoma one to measure how much they differ. That count is the number short summaries leave out. Baseline used the other standard method, inverse variance, which needs only the printed intervals. On large trials the two nearly agree. On small ones they don't. Separate code working from the real counts gives the same three misses with inverse variance, so the arithmetic is right and the choice of method is the problem.

Two of those three are also the two where the real number of people fell outside the range. For the acupuncture trials the range ran from 0 to 1,428 in every 10,000, too wide to be useful even if it had been right.

## Every result

People are more (+) or fewer (-) in every 10,000 with the outcome.

| Review | Published | Baseline | Match | Plain average | Real people | Baseline's range | Inside |
|---|---|---|---|---|---|---|---|
| [Antibiotics for mild COVID-19, mechanical ventilation (Figure 2C)](https://doi.org/10.1016/j.lanmic.2026.101358) | 0.58 (0.19 to 1.77) | 0.58 (0.19 to 1.77) | yes | 0.58 | -63 | -67 to -60 | yes |
| [Cemented or screwed-in tooth crowns, fracture (Figure 4d)](https://doi.org/10.1155/ijod/5497447) | 0.99 (0.82 to 1.19) | 0.99 (0.82 to 1.20) | yes | 0.87 | -49 | -72 to -12 | yes |
| [Cataract surgery with or without a glaucoma operation, complications (Figure 6, 4.1.6)](https://doi.org/10.3389/fopht.2026.1787044) | 2.71 (1.16 to 6.31) | 2.60 (1.23 to 5.52) | no | 4.70 | +1179 | +1097 to +1368 | yes |
| [Acupuncture alone for dementia after a stroke, improved (Figure 5, second block)](https://doi.org/10.3389/fnagi.2026.1797567) | 1.20 (1.05 to 1.37) | 1.16 (1.02 to 1.33) | no | 1.28 | +1471 | +0 to +1428 | no |
| [Vitamin D in intensive care, deaths, higher starting vitamin D (Figure 6, 1.2.2)](https://doi.org/10.3389/fnut.2026.1796272) | 0.76 (0.26 to 2.21) | 0.80 (0.27 to 2.38) | no | 0.85 | -282 | -281 to -219 | no |
| [Shorter treatment for hidden tuberculosis in children, treatment not finished (Figure 4)](https://doi.org/10.1093/cid/ciag073) | 0.51 (0.42 to 0.62) | 0.51 (0.42 to 0.61) | yes | 0.52 | -1287 | -1399 to -1032 | yes |
| [Two ways to fertilize eggs in IVF, live birth (Figure 2)](https://doi.org/10.1093/humrep/deag066) | 0.96 (0.85 to 1.09) | 0.96 (0.85 to 1.08) | yes | 0.98 | -138 | -272 to -122 | yes |
| [Closing a temporary stoma early or later, complications (Figure 3a, first block)](https://doi.org/10.1007/s00423-026-04133-z) | 2.43 (0.87 to 6.78) | 2.43 (0.87 to 6.78) | yes | 4.43 | +2048 | +2003 to +2098 | yes |
| [Birth control advice by phone as well as in person, use of an effective method (Figure 3)](https://doi.org/10.2196/88887) | 1.10 (0.95 to 1.29) | 1.10 (0.95 to 1.28) | yes | 1.12 | +581 | +28 to +940 | yes |
| [High-dose NAC for the lung disease COPD, flare-ups (Figure 2, 1.5.1)](https://doi.org/10.7717/peerj.21448) | 0.88 (0.73 to 1.06) | 0.88 (0.73 to 1.06) | yes | 0.84 | -851 | -1235 to -786 | yes |

No person has reviewed the picks or the numbers read from the plots.

## Files

- [studies-goals.md](../rules/studies-goals.md): the rule and the goals, pushed in `36d5a23` before the search.
- [picks.md](picks.md): all 48 reviews gone through, with the reason each was used or skipped. Pushed in `4038f0a` before the run.
- [reviews.js](reviews.js): the numbers typed in. [check.js](check.js): the marking. [marks.json](marks.json): the output.
- [practice.js](practice.js): 11 results from March reviews used for building. It matched 10. That was practice, not a result.

Run it again with `node results/studies/check.js results/studies/reviews.js`.

## Credits

Numbers come from forest plots in these reviews, all CC BY.

- Effects of antibiotic treatment on clinical outcomes in patients with COVID-19: a systematic review and meta-analysis. The Lancet. Microbe, 2026. https://doi.org/10.1016/j.lanmic.2026.101358
- Clinical Efficacy of Cemented Versus Screw-Retained Zirconia Single Crowns: A Systematic Review and Meta-Analysis. International journal of dentistry, 2026. https://doi.org/10.1155/ijod/5497447
- Combined phacoemulsification and angle filtering procedures versus phacoemulsification with clinical outcomes in primary glaucoma coexisting with cataracts: a meta-analysis of randomized controlled trials. Frontiers in ophthalmology, 2026. https://doi.org/10.3389/fopht.2026.1787044
- Effects of acupuncture on cognitive function and lipid metabolism in post-stroke vascular dementia: a systematic review and meta-analysis of randomized controlled trials. Frontiers in aging neuroscience, 2026. https://doi.org/10.3389/fnagi.2026.1797567
- Vitamin D supplementation and mortality among critically ill adults: a systematic review and meta-analysis. Frontiers in nutrition, 2026. https://doi.org/10.3389/fnut.2026.1796272
- Shorter Antitubercular Regimens Versus 9 Months of Isoniazid for Latent Tuberculosis in Children: A Systematic Review and Meta-Analysis. Clinical infectious diseases : an official publication of the Infectious Diseases Society of America, 2026. https://doi.org/10.1093/cid/ciag073
- Does intracytoplasmic sperm injection outperform conventional in vitro fertilization in couples without severe male factor infertility? A systematic review and meta-analysis of randomized controlled trials. Human reproduction (Oxford, England), 2026. https://doi.org/10.1093/humrep/deag066
- Optimal timing of ileostomy closure after rectal surgery: A Bayesian network meta-analysis of randomized controlled trials. Langenbeck's archives of surgery, 2026. https://doi.org/10.1007/s00423-026-04133-z
- Tailored and Interactive Mobile Telehealth Contraceptive Counseling Compared With In-Person Care: Systematic Review and Meta-Analysis of Randomized Controlled Trials. JMIR mHealth and uHealth, 2026. https://doi.org/10.2196/88887
- The efficacy of N-acetylcysteine in the management of chronic obstructive pulmonary disease: a systematic review and meta-analysis. PeerJ, 2026. https://doi.org/10.7717/peerj.21448
