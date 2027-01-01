# Putting trials together, version 2: it met its goals

Run once, January 1, 2027, 2:59 am Pacific, on 10 published reviews. This is the second version. [The first one missed its goal](../studies/README.md), matching 7 of 10 on a different set of reviews when it needed 8. The two runs are never added together.

| Goal, written before the search | Needed | Got | |
|---|---|---|---|
| The combined ratio and both ends match the published ones | 8 of 10 | 9 of 10 | met |
| The real number of people is inside Baseline's range | 8 of 10 | 9 of 10 | met |
| Nearer the published ratio than a plain average | 8 of 10 | 10 of 10 | met |

## What to know beside that

- **The new method adds one match here.** The first version's method gets 8, 9 and 10 on these same reviews, so this set would have passed it too. The difference is the sleep review, which only version 2 matches. Ten reviews are too few to say how much better version 2 is.
- **The counts usually come back.** In the nine reviews that used Mantel-Haenszel, Baseline worked out how many people had the outcome in both groups exactly for 30 of 34 trials. The other four are trials where several pairs of whole numbers fit the printed result.
- **Some ranges are wide.** For the early labor drugs it ran from 0 to 890 more in every 10,000. For the children's surgery trials it spanned 3,036.
- **Two of the ten wins over a plain average are by less than 0.01**, the heart surgery and irritable bowel reviews.

## The one it missed

The heart surgery review is the one outside both the first and the second goal. Baseline got 0.78 (0.62 to 0.98), and the review printed 0.81 (0.70 to 0.94). The review measured how much its trials differ with a method called REML. Baseline uses another common one, DerSimonian-Laird, which found a bigger difference and so gave the largest trial less weight. Separate code working from the real counts gives the review's numbers with REML and Baseline's numbers with DerSimonian-Laird. Baseline can't tell from a summary which one a review used.

The early labor review also measured its trials' differences another way, called Paule-Mandel, and still matched. The children's surgery result is 4 comparisons from 3 trials, because the review split trials that tested more than one dose.

## Every result

People are more (+) or fewer (-) in every 10,000 with the outcome.

| Review | Published | Baseline | Match | Plain average | Real people | Baseline's range | Inside |
|---|---|---|---|---|---|---|---|
| [Esketamine for children having surgery, waking up confused, higher dose (Figure 2a, second block)](https://doi.org/10.1002/pan.70272) | 0.21 (0.12 to 0.35) | 0.21 (0.13 to 0.35) | yes | 0.17 | -5,211 | -7,788 to -4,752 | yes |
| [Platelet-rich plasma under skin grafts, blood collecting (Figure 3, 2.1.1)](https://doi.org/10.3390/jcm15156003) | 0.33 (0.16 to 0.67) | 0.33 (0.16 to 0.69) | yes | 0.42 | -825 | -916 to -720 | yes |
| [Amino acids around heart surgery, kidney injury (Figure 2)](https://doi.org/10.1016/j.ijcha.2026.101986) | 0.81 (0.70 to 0.94) | 0.78 (0.62 to 0.98) | no | 0.78 | -563 | -1,102 to -607 | no |
| [Rasagiline for Parkinson's disease, side effects (Figure 5)](https://doi.org/10.1080/07853890.2026.2711475) | 1.09 (0.85 to 1.40) | 1.09 (0.85 to 1.40) | yes | 1.07 | +207 | +190 to +233 | yes |
| [Two drugs that hold off early labor, birth delayed 48 hours (Figure 2)](https://doi.org/10.61622/rbgo/2026rbgo55) | 1.094 (0.971 to 1.233) | 1.09 (0.97 to 1.24) | yes | 1.10 | +638 | 0 to +890 | yes |
| [Nurse-led phone care for heart failure, deaths from heart disease (Figure 5)](https://doi.org/10.3389/fcvm.2026.1882692) | 0.91 (0.58 to 1.45) | 0.91 (0.58 to 1.45) | yes | 0.75 | -78 | -138 to -56 | yes |
| [Herbal patches on acupuncture points for sleep after a stroke, improved (Figure 4)](https://doi.org/10.3389/fneur.2026.1881026) | 3.50 (2.05 to 5.97) | 3.50 (2.05 to 5.97) | yes | 4.46 | +1,698 | +1,658 to +2,224 | yes |
| [Smaller or standard keyhole surgery for kidney stones in children (Figure 4, randomized block)](https://doi.org/10.1590/1516-3180.2025.3486.29062026) | 0.566 (0.269 to 1.193) | 0.57 (0.27 to 1.19) | yes | 0.61 | -1,013 | -1,396 to -1,010 | yes |
| [Two kinds of blood thinner for people on dialysis, major bleeding (Figure 2B)](https://doi.org/10.31083/rcm52237) | 0.64 (0.42 to 0.99) | 0.64 (0.42 to 0.99) | yes | 0.75 | -564 | -729 to -531 | yes |
| [Berberine added to other drugs for an irritable bowel, symptoms coming back (Figure 10)](https://doi.org/10.3389/fphar.2026.1795170) | 0.28 (0.12 to 0.66) | 0.28 (0.12 to 0.66) | yes | 0.28 | -1,481 | -1,977 to -1,339 | yes |

Nine of these used Mantel-Haenszel. The dialysis review used inverse variance. No person has reviewed the picks or the numbers read from the plots.

## Files

- [studies-goals-2.md](../rules/studies-goals-2.md): the rule and the goals, pushed in `d3c6509` with the code, before any new review was searched for.
- [picks.md](picks.md): all 63 reviews gone through, with the reason each was used or skipped. Pushed in `6b9bc9b` before the run.
- [reviews.js](reviews.js): the numbers typed in. [check.js](check.js): the marking. [marks.json](marks.json): the output.

Run it again with `node results/studies-2/check.js results/studies-2/reviews.js`.

## Credits

Numbers come from forest plots in these reviews, all CC BY.

- Effects of Esketamine on Emergence Delirium in Children Undergoing Sevoflurane Anesthesia: A Systematic Review, Meta-Analysis, and Trial Sequential Analysis. Paediatric anaesthesia, 2026. https://doi.org/10.1002/pan.70272
- Effectiveness of Platelet-Rich Plasma Combined with Split-Thickness Skin Grafts for Skin Defects: A Systematic Review and Meta-Analysis. Journal of clinical medicine, 2026. https://doi.org/10.3390/jcm15156003
- Intravenous amino acids to prevent acute kidney injury in cardiac surgery with cardiopulmonary bypass: a meta-analysis of randomized controlled trials. International journal of cardiology. Heart & vasculature, 2026. https://doi.org/10.1016/j.ijcha.2026.101986
- Meta-analysis and pharmacoeconomic study of rasagiline versus selegiline in the treatment of Parkinson's disease. Annals of medicine, 2026. https://doi.org/10.1080/07853890.2026.2711475
- Atosiban versus nifedipine for the management of preterm labor: a systematic review and meta-analysis of randomized controlled trials. Revista brasileira de ginecologia e obstetricia : revista da Federacao Brasileira das Sociedades de Ginecologia e Obstetricia, 2026. https://doi.org/10.61622/rbgo/2026rbgo55
- Effectiveness of nurse-led mHealth-based self-care management for patients with heart failure: a systematic review and meta-analysis. Frontiers in cardiovascular medicine, 2026. https://doi.org/10.3389/fcvm.2026.1882692
- Efficacy and safety of Chinese herbal acupoint application for post-stroke sleep disorders: a systematic review and meta-analysis. Frontiers in neurology, 2026. https://doi.org/10.3389/fneur.2026.1881026
- Standard versus miniaturized percutaneous nephrolithotomy in pediatric patients: a systematic review and meta-analysis. Sao Paulo medical journal = Revista paulista de medicina, 2026. https://doi.org/10.1590/1516-3180.2025.3486.29062026
- Oral Anticoagulants in Patients With Atrial Fibrillation and Advanced or End-Stage Renal Disease: A Systematic Review and Meta-Analysis. Reviews in cardiovascular medicine, 2026. https://doi.org/10.31083/rcm52237
- A meta-analysis of berberine combined with brain-gut axis-targeted agents for diarrhoea-predominant irritable bowel syndrome. Frontiers in pharmacology, 2026. https://doi.org/10.3389/fphar.2026.1795170
