# The reader's final test: how the summaries are picked and marked

Written January 1, 2027, before any search was run and before the reader was finished. Nobody building the reader opens this folder's other files until the reader is frozen.

## Picking
1. Europe PMC search (https://www.ebi.ac.uk/europepmc/webservices/rest/search), resultType=core:
   `(ABSTRACT:"hazard ratio" OR ABSTRACT:"risk ratio" OR ABSTRACT:"relative risk" OR ABSTRACT:"odds ratio" OR ABSTRACT:"rate ratio") AND (LICENSE:"CC BY" OR LICENSE:"CC0") AND LANG:eng AND PUB_TYPE:"Randomized Controlled Trial" AND FIRST_PDATE:[2026-08-01 TO 2026-09-30]`
2. Keep only records with a PubMed number. Sort by it, lowest first, and go down the list.
3. Keep a summary if it prints at least one odds, risk, hazard or rate ratio with a 95% interval. Skip it only if it prints none.
4. Stop at 60. If there are fewer, go on with FIRST_PDATE October 2026 the same way.

Everything the reader learned from was published before July 2026. August and September were picked because records by then carry their study type. The license lets the texts be published with the result.

## The key
The text is the record's `abstractText` with the HTML tags taken out (`</h4>` becomes a period and a space) and nothing else changed.

One entry for every place a ratio is printed with its 95% interval:
- **ratio, low, high**: as printed, with a point for decimals.
- **type**: `odds`, `risk` (risk ratio, relative risk, prevalence ratio), `hazard` (and subdistribution hazard) or `rate` (rate ratio, incidence rate ratio). Ratios of anything else, such as means or times, aren't results. Neither are intervals that aren't 95%.
- **sizes**: how many people were in the two groups that this ratio compares, as printed in the summary. The group on top of the ratio comes first, the comparison group second.
  - Use the number analyzed for that result. If only the number randomized is printed, use that. If both are printed, put the other in `also`.
  - `null` when the two sizes aren't both printed: a subgroup without its own sizes, a model of many factors, a change per unit, only a total, or sizes that would have to be worked out.
  - In cluster trials, people, not clusters.
  - When it isn't clear which group is on top, work it out from the direction, the counts or the words. If it still isn't clear, put the swapped pair in `also`.
- **counts**: how many in each group had the outcome, in the same order, if printed. Otherwise `null`.
- **note**: anything unusual.

## The marks, for each keyed result
- **Right:** ratio, interval, type and both sizes match the key.
- **Asked:** ratio, interval and type match, and the reader leaves the sizes to the visitor.
- **Wrong:** anything it shows without asking is wrong, or it shows a result that isn't in the key.
- **Missed:** it shows nothing for that result.

Run once. Every result is published, misses included. No person has reviewed the key.
