# Selection rule, second set

Written 2027-01-01, before any search was run for this set, any result count was seen or any trial was looked at. Changes, if any, are listed at the bottom.

## Source list
PubMed, through its data service (esearch), exact query:

    randomized controlled trial[pt] AND ("relative risk"[tiab] OR "risk ratio"[tiab] OR "odds ratio"[tiab] OR "hazard ratio"[tiab] OR "rate ratio"[tiab]) AND ("primary outcome"[tiab] OR "primary endpoint"[tiab] OR "primary end point"[tiab]) AND pubmed pmc[sb] AND english[la] AND 2019/09/01:2019/09/30[dp]

September 2019 is six months after the month used for the first set. No trial from it was in mind. "pubmed pmc" keeps reports with a full text in PubMed Central, so that every number can be checked against a second place.

## Order
PMID, lowest first. The list is saved and hashed before any abstract is read.

## Inclusion (all must hold)
1. One randomized trial with exactly two randomized groups made of different people. Cluster-randomized and non-inferiority trials count, and the design is recorded.
2. The report gives the trial's primary (main) outcome, and that outcome is yes/no for each person (including time-to-event).
3. The abstract gives a ratio for that outcome with a two-sided 95% interval: relative risk, risk ratio, prevalence ratio, hazard ratio or odds ratio. A rate ratio counts only if it is explicitly a ratio of proportions.
4. The abstract or the PMC full text gives, for the same analysis population, the size of each group and the number of people with the outcome in each group.

Several primary outcomes: take the first one in the abstract's results that meets 2 to 4. Adjusted and unadjusted ratios both in the abstract: take the one stated first and note the other. If abstract and full text disagree about a count, use the full text's table and note it; if they disagree about the ratio or interval, keep the abstract's and note it. If it is unclear which result is the primary one, the full text's own label decides.

## Exclusion
- Protocols, crossover or stepped-wedge trials, split-body or paired-organ designs, single-arm or observational studies, pooled analyses of several trials (including two trials analysed together in one report), reviews and meta-analyses.
- Secondary, subgroup, post hoc, economic or extended follow-up reports that do not report the trial's own primary outcome.
- More than two randomized groups, including factorial designs.
- Primary outcome that is a count of events, a score, a measurement or a shift across an ordered scale.
- Ratio, 95% interval, group sizes or event counts not published, or only percentages given. Nothing is calculated to fill a gap. Percent efficacy is not a ratio.
- Any trial already used in the project: same PMID, PMC number, DOI, trial registration number or title as anything in the project's earlier sets and data files. This match is done by a program that prints only which candidates match.

There is no quota for any kind of ratio, and no trial is excluded because its numbers look odd, inconsistent, large, small or unhelpful. Oddities are noted, not corrected.

## Stopping rule
Go down the list and stop at 20 included trials. If the list runs out, run the same query for October 2019, and so on month by month. Abstracts may be downloaded in batches, but trials are taken strictly in list order.

## Reading
Each number is read in the PubMed abstract and again in the PMC full text. `read_check` says where each was found.

## Independence
The collector had seen notes describing Baseline's first method, and was told that a second version handles odds ratios, but has not read its code or the new method. No ratio is compared with its counts by calculation, and nothing is run on any trial. Describe the set as "chosen by a rule fixed in advance", not as blind.

## Changes
The rules for choosing trials did not change. What happened while using them:

1. 2027-01-01, 05:35 UTC, before any abstract was read. The September list had only 36 entries, so the October, November and December 2019 lists were fetched and locked at the same time, as the stopping rule allows. They were joined in month order with repeats removed: `pmids-in-order.txt`, 134 entries. Positions in the log refer to that file. SHA-256 of the monthly lists: September 395287bf1998c6b32dccdfca838fefbf59a03bc708a69f1b45cb7ede6b8b00c5, October 903b3b057be2b100e239954ff4e863aed34525e6caff2c7a5475fa897f9626ff, November d22e441cb49abdd515d12c7b36702c3fbb743a4cddc14fb4082ceeee837732da, December c1081ca7db8d366344f9fcc64e95939a1279377d867a2cd76098b2bde155fc1d.
2. The overlap program found one trial already in the project (position 63). It is excluded. Trial names were also searched for in the project's files; no other match.
3. Collection stopped at position 81, the 20th included trial. Abstracts up to position 90 were read.
4. For 8 trials up to position 81, the publisher does not let PMC hand out the full text as data. This was not worked around. Six are excluded because their abstracts lack a needed number. Two (positions 50 and 65) have every number in the abstract, so the abstract was fetched twice instead, as in the first set.
5. For two trials (positions 52 and 75) the results tables in PMC are pictures. One was tried and did not open. The readable text lacks a needed number, so both are excluded.

## Judgement calls
- Position 19 (excluded): sites were randomized again each season, so the same people could be in both groups.
- Position 31: the abstract prints observed counts beside a ratio from an analysis that fills in missing answers. The full-text table has a row for that analysis, and its counts are used. The observed counts are in the note.
- Position 37: the trial tested women and men separately by design. The result stated first is used.
- Position 46: the groups counted are people with lung cancer of known stage, as the primary outcome requires.
- Position 68: the published odds ratio sets the older product against the newer one, so the older product is entered as `treatment` and the newer one as `comparison`.

## Status
Locked. 20 included, 61 excluded, last position 81. A program confirmed that every quote is in the source and every ratio, interval and count is in a quote.
