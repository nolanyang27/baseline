# What the 16 papers counted, against Baseline’s answers

Made by `node results/left-out/run.js score results/left-out/counts.csv`. The rules and goals are in [README.md](README.md), and the answers were published first, in [answers.md](answers.md). No person has reviewed the marks.

10 of the 16 papers could be checked. No usable count: 124. Count not used, because of its license: 87. Not read, because the publisher reserves text and data mining: 7, 21, 26, 92.

| Goal | Result | |
|---|---|---|
| 1. The counted share is inside for at least three in four papers with a count (8 of 10) | 9 of 10 | Met |
| 2. The counted difference is inside for at least seven in ten, where the interval shows a clear difference (6 of 8) | 7 of 8 | Met |

- Counting two-range answers as misses: 9 of 10.
- Without places 79 and 139, which give the share away to a reader who does some algebra: 7 of 8.
- Without place 124, whose odds ratio covers repeated answers from the same people: 9 of 10.
- The ones that print a median time for the same outcome: 5 of 5. The rest: 4 of 5.
- Without a “less certain” flag: 3 of 3.
- The standard formula for each kind of ratio: 4 of 10.
- The best single range, as wide as Baseline’s typical one and picked with hindsight, for every trial: 5 of 10.
- Outside: 64. Turned down: none.

| Place | Trial | Baseline’s answer | The paper’s count | | More or fewer per 10,000 | The paper’s | | Standard formula | Where the count is |
|---|---|---|---|---|---|---|---|---|---|
| 6 | [the exercise and stress website against usual care](https://pubmed.ncbi.nlm.nih.gov/41136239/) | 63.7% to 100.0% | 1923 of 2612, 73.6% | inside | −450 to −223 | −280 | inside | inside | Table 3, row 'Reported RTI, n/N (%)', usual care and behavioural website columns. Complete cases: people with no answer (837 and 1125) are left out of the group sizes, as in the paper's analysis. |
| 7 | [darolutamide against placebo](https://pubmed.ncbi.nlm.nih.gov/41193271/) | 33.4% to 54.5% | not read |  | −1663 to −849 |  |  |  | Not read. PubMed lists no PubMed Central copy, and the publisher reserves text and data mining. |
| 10 | [tucatinib against placebo](https://pubmed.ncbi.nlm.nih.gov/41369677/) | 41.5% to 62.3% | 191 of 328, 58.2% | inside | −2241 to −1240 | −1498 | inside | outside | Figure 2A, 'Events' row, placebo and tucatinib columns. Figure 2B gives the same: 191/328 and 141/326. |
| 11 | [atezolizumab against chemotherapy](https://pubmed.ncbi.nlm.nih.gov/41424028/) | 44.0% to 75.0% | 17 of 27, 63.0% | inside | no clear difference | +913 |  | outside | Results text on overall survival: 17 of 27 on chemotherapy and 31 of 43 on atezolizumab had died at data cutoff. Group sizes from the table headings. |
| 21 | [anbenitamab against chemotherapy alone](https://pubmed.ncbi.nlm.nih.gov/41571045/) | 73.4% to 100.0% | not read |  | −7550 to 0 |  |  |  | Not read. PubMed lists no PubMed Central copy, and the publisher reserves text and data mining. |
| 26 | [durvalumab against placebo](https://pubmed.ncbi.nlm.nih.gov/41621752/) | 27.6% to 39.8% | not read |  | −1214 to −723 |  |  |  | Not read. PubMed lists no PubMed Central copy, and the publisher reserves text and data mining. |
| 49 | [gotistobart against docetaxel](https://pubmed.ncbi.nlm.nih.gov/41896648/) | 49.1% to 79.3% | 28 of 42, 66.7% | inside | −4324 to −2215 | −2889 | inside | outside | Figure 2a, 'Events, no. (%)' row, docetaxel and gotistobart columns. They add up to the 45/87 in the text. |
| 60 | [benralizumab against placebo](https://pubmed.ncbi.nlm.nih.gov/41917160/) | 37.4% to 52.8% | 28 of 66, 42.4% | inside | −3456 to −2210 | −2302 | inside | outside | Table 2, row 'Time to first HES flare, n events (%)', placebo and benralizumab columns. Group sizes from Table 1. |
| 64 | [krill oil against placebo](https://pubmed.ncbi.nlm.nih.gov/41933837/) | 14.6% to 17.5% or 52.0% to 57.4% | 8 of 20, 40.0% | **outside** | no clear difference | +2670 |  | outside | Results text on the Patient Global Impression of Change: 40.0% on placebo and 66.7% on krill oil reported overall improvement. The paper prints no counts, so c and t are those percentages times 20, and 13.34 isn't a whole number. Everyone randomized was analyzed (20 per group), though only 18 on krill oil finished. 66.7% is exactly 12 of 18, so that group was probably counted out of 18. The placebo group's 40.0% doesn't depend on it. |
| 79 | [apixaban against aspirin](https://pubmed.ncbi.nlm.nih.gov/42008258/) | 8.5% to 9.9% | 28 of 296, 9.5% | inside | −570 to −480 | −543 | inside | inside | Results text, patients without high-risk hypertension: 28 events on aspirin, 12 on apixaban. Group sizes from Table 1. |
| 87 | [tiragolumab plus atezolizumab against placebo plus pembrolizumab](https://pubmed.ncbi.nlm.nih.gov/42060297/) | 33.0% to 59.3% | count not used |  | +674 to +1552 |  |  |  | Count not used: the paper prints no event counts. Its supplement does, but its license doesn't allow text and data mining. |
| 92 | [endovascular treatment against best medical treatment alone](https://pubmed.ncbi.nlm.nih.gov/42105785/) | 10.1% to 12.0% | not read |  | no clear difference |  |  |  | Not read. PubMed lists no PubMed Central copy, and the publisher reserves text and data mining. |
| 115 | [pemigatinib against chemotherapy](https://pubmed.ncbi.nlm.nih.gov/42223137/) | 47.9% to 82.2% | 55 of 84, 65.5% | inside | −3493 to −1619 | −162 | **outside** | outside | Figure 3A in the PubMed Central files (the text calls it Fig 2A), 'Number (%) of events' row, gemcitabine/cisplatin and pemigatinib columns. The figure prints the ratio with one more digit, 0.584 (0.393 to 0.868); the text prints it as in the summary. |
| 118 | [aglatimagene against placebo](https://pubmed.ncbi.nlm.nih.gov/42225101/) | 22.9% to 31.9% | 76 of 249, 30.5% | inside | −973 to −615 | −774 | inside | inside | Results text, primary analysis of everyone randomized: disease-free survival events in the placebo and aglatimagene groups. |
| 124 | [the chatbot against standard education](https://pubmed.ncbi.nlm.nih.gov/42228937/) | 16.1% to 24.1% or 52.8% to 64.9% | no usable count |  | +1921 to +2364 |  |  |  | No usable count. The paper prints only odds ratios for calcium-rich foods (Table 3). Neither the text nor its four appendices give any share or count by group for this answer. |
| 139 | [immediate treatment against deferred treatment](https://pubmed.ncbi.nlm.nih.gov/42251304/) | 3.1% to 3.6% | 80 of 2359, 3.4% | inside | −181 to −154 | −167 | inside | inside | Table 2, any cancer, row 'Randomization-2021', deferred and immediate columns (the brackets there are rates, not percentages). Group sizes from Figure 1C, number at risk at month 0; they add up to the 4684 in the table. |
