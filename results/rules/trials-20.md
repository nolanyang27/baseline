# Selection rule

Written 2026-12-28, before any search result or trial was looked at. Changes, if any, are listed at the bottom.

## Source list
PubMed (https://pubmed.ncbi.nlm.nih.gov/), exact query:

    "randomized controlled trial"[pt] AND ("relative risk"[tiab] OR "risk ratio"[tiab] OR "hazard ratio"[tiab] OR "odds ratio"[tiab]) AND "primary outcome"[tiab] AND "free full text"[sb] AND english[la] AND 2019/03/01:2019/03/31[dp]

March 2019 was picked arbitrarily: old enough for full texts to be settled. No trial from it was in mind.

## Order
PubMed sort by publication date, oldest first (`sort=pubdate&sort_order=asc`). Ties are taken in the order PubMed displays them. The ordered list of PMIDs is saved before any abstract is assessed.

## Inclusion (all must hold)
1. A randomized trial with exactly two randomized groups made of different people. Cluster-randomized and non-inferiority trials count, and the design is recorded.
2. The report gives the trial's primary (main) outcome, and that outcome is yes/no for each person (including time-to-event).
3. The abstract gives a ratio for that outcome (relative risk, risk ratio, hazard ratio, odds ratio, or rate ratio only if it is explicitly a ratio of proportions) with a two-sided 95% interval.
4. The publication (abstract, or the free full text) gives, for the same analysis population, the size of each group and the number of people with the outcome in each group.

If there are several primary outcomes, take the first one listed in the abstract's results that meets 2 to 4. If both an adjusted and an unadjusted ratio are given, take the one in the abstract; if the abstract has both, take the one stated first, and note the other.

## Exclusion
- Protocols, crossover trials, single-arm or observational studies, pooled analyses of several trials, meta-analyses.
- Secondary, subgroup, post hoc or extended follow-up reports that do not report the trial's own primary outcome.
- More than two randomized groups, including factorial designs.
- Primary outcome that is a count of events, a score or a measurement rather than yes/no per person.
- Ratio, 95% interval, group sizes or event counts not published, or only percentages given. Nothing is calculated to fill a gap.
- Full text needed for item 4 but not readable.

A trial is never excluded because its numbers look odd, inconsistent, large, small or uninteresting. Oddities are noted, not corrected.

## Stopping rule
Go down the list one by one and stop as soon as 20 trials are included. If the list runs out first, continue with the same query for 2019/04/01:2019/04/30, and so on month by month.

## Reading
Each number is read twice: once in the PubMed abstract and once in a separate fetch (full text, or a repeat fetch if there is no other page). `read_check` in trials.json says which. Anything unpublished is null.

## Access note
Direct downloads from PubMed, PMC and Europe PMC are blocked by this session's shell network settings, so pages are read only through the web reading tool, which passes them through a small model. That is why quotes are checked twice.

## Changes
1. 2026-12-28, before any result was seen. The reading tool refuses long addresses, so the query was shortened to:

       randomized controlled trial[pt] AND ratio[tiab] AND primary outcome[tiab] AND ffrft[filter] AND 2019/3/1:2019/3/31[dp]

   It is broader (any abstract with the word "ratio"); the inclusion rules, unchanged, do the narrowing. Non-English reports are excluded by hand instead of by the query. Same month, same order.
2. 2026-12-28, before any result list was read. With field tags in brackets the reading tool returned the PubMed home page instead of results (only its "trending articles" were seen, none used). The same search is therefore expressed with PubMed's own filters:

       term: primary outcome ratio
       filters: Randomized Controlled Trial; Free full text; publication date 2019/3/1 to 2019/3/31
       sort=pubdate, sort_order=asc

   Same month, same order, same inclusion rules.
3. 2026-12-28, before any result list was read (only totals had been seen). The site applied just one filter from the address, so the final form of the search is:

       https://pubmed.ncbi.nlm.nih.gov/?term=randomized+controlled+trial+primary+outcome+ratio&filter=dates.2019/3/1-2019/3/31&sort=pubdate&sort_order=asc

   246 results. Non-trials, non-English reports and reports without the needed numbers are excluded by hand and logged. Free full text is no longer required by the search; it is needed only where the abstract lacks the counts. Same month, same order, same inclusion rules.

4. 2026-12-28 03:25 UTC, after seeing only the first 10 entries of the list (titles, no abstracts). The page-reading tool hits a shared visit limit on PubMed most of the time. Two reading details are therefore allowed: (a) the same search may be read with more entries per page (`&size=200`) or page by page; (b) once the ordered list is saved, an abstract may be read from another public copy of the same record when PubMed is only limited by that visit cap. Each such reading is named in log.csv. Same search, same order, same inclusion rules.

5. 2026-12-28, 04:12 UTC, before any abstract was read. A third session took over in an environment whose shell can reach PubMed and PMC directly. The list was read straight from the search page in Change 3 (`&size=200&format=pmid`, pages 1 and 2): 246 distinct PMIDs, and the first 115 equal the earlier list, entry 114 included. From here on, abstracts come from PubMed's data service (efetch) and full texts from PMC, not through the page-reading tool, so the Access note above no longer applies. No other copy of a record is used. Same search, same order, same inclusion rules.

   Locked list pmids-2019-03.txt, SHA-256: cf4e2d8a29beaaa105cf542ce19376edf315e89c934cef74be96a72b2a23cd08

6. 2026-12-28, after the list was locked and while abstracts were being read. All 246 abstracts were downloaded and read in one pass, instead of stopping at the 20th inclusion. Trials were still taken strictly in list order and the 20th is at position 211. Positions 212 to 246 were seen but are not used or logged.
7. Same date. Abstracts with no ratio or no interval wording were first set aside by a text search, then checked for misses. One was found (position 95, "per cent c.i.") and restored.
8. Same date. Change 5 limited full texts to PMC. The rule says "the free full text", so for the 16 trials checked that lacked counts and had no PMC copy, PubMed was asked whether a free copy existed. Five had one at the publisher (positions 34, 51, 88, 94, 201). None could be read from here: one refused access and four returned only a redirect page that reserves automated reading. They are excluded under "not readable". PubMed's own web pages began showing a browser check, so second readings of abstracts used the data service again.

## Judgement calls
- Position 100: its abstract describes "two parallel" trials analysed together, so it is excluded as a pooled analysis. It could also be read as one trial. Including it would have dropped position 211.
- Position 30: the abstract states two results. The one the full text labels primary is used, with the full text's count, because the abstract's count contradicts its own percentage.
- No ratio was compared with its counts by calculation, and no method was tried on any trial.

## Collector (third session)
Like the second session, this one had project notes describing the method in its context before it started. The set is "chosen by a rule fixed in advance", not blind.

## Status
Locked 2026-12-28. trials.json holds 20 trials; log.csv holds every position from 1 to 211 with its decision. Do not open before the freeze on Thursday, December 31.

## Earlier handover status (2026-12-28, 04:10 UTC, second session stopping)
- Collector so far: a second session, from 01:46 UTC. It had seen a description of the method (project notes were put in its context automatically), so describe the set as "chosen by a rule fixed in advance", not as collected blind to the method.
- pmids-2019-03.txt: the first 115 of 246 PMIDs, in the order shown by the final search with `&size=200`. PMIDs 116 to 246 are missing: the tool cut the page off at 115. The list was read through the web reading tool's small model, so check it against a direct read. Entry 114 first came back as a cut-off number (3073974) and was read as 30739745 on a second pass.
- The full ordered list is still to be saved before any abstract is assessed.
- log.csv: header row only. No abstract has been read and no trial judged. The second session saw titles for entries 1 to 94 only, and those were mostly the tool's paraphrases.
