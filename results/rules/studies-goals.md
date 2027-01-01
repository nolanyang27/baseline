# Putting trials together: the test, written before any review was opened

Written January 1, 2027, before the search was run.

Someone types in 2 to 5 trials of one question: each trial's ratio, its 95% interval and its group sizes. Baseline combines them with the standard method and says how much they disagree. Then it turns the answer into people in every 10,000, working out each trial's starting risk from its own interval.

Published reviews combine trials the same way and print what each trial counted. So they can check both steps.

## Picking the reviews

1. Europe PMC search: `TITLE:"meta-analysis" AND (ABSTRACT:"randomized controlled trials" OR ABSTRACT:"randomised controlled trials") AND (ABSTRACT:"risk ratio" OR ABSTRACT:"relative risk" OR ABSTRACT:"odds ratio") AND LICENSE:"CC BY" AND OPEN_ACCESS:y AND FIRST_PDATE:[2026-06-01 TO 2026-06-30]`
2. Sort by PubMed number, lowest first, and go down the list.
3. In each review, go through the figures in order and take the first forest plot that fits:
   - it combines 2 to 5 randomized trials, for one outcome, as a risk ratio or an odds ratio
   - it prints each trial's count and group size in both groups, and each trial's ratio with its 95% interval
   - it prints the combined ratio with its 95% interval
   - it uses a standard method: Mantel-Haenszel, inverse variance or DerSimonian-Laird, with an ordinary 95% interval (not Hartung-Knapp)
   - no trial has a group where no one, or everyone, had the outcome
4. One plot from each review. Stop at 10. If June runs out, go on with July the same way.

Reviews first published in March 2026 are for building and practice. None of them count.

## What goes in

Only what a trial's own summary would print: its ratio, its interval, its group sizes, and which kind of ratio it is. Where an odds ratio fits both a rare and a common outcome, Baseline asks whether more than half had it, and gets the true answer. The counts stay out until the answers are saved.

## The goals

1. **It matches the published answer.** The combined ratio and both ends of its interval are each within 3%, or within 0.01, of the printed ones, for at least 8 of 10. It uses the same kind of average as the review, common-effect ("fixed") or random-effects.
2. **The missing number is found.** Work out the people helped or harmed in every 10,000 from the real counts: the published combined ratio, at the share of everyone in the comparison groups who had the outcome. It's inside Baseline's range for at least 8 of 10.
3. **It beats a simple average.** Baseline's combined ratio is nearer the published one than a plain average of the trials' ratios, for at least 8 of 10.

If it misses goal 1 or goal 2, it stays off the site. It runs once, and every review is published, hit or miss. No person has reviewed the picks or the numbers read from the plots.

## Frozen before any June review was opened

`js/combine.js`, SHA-256 `88a5150d31bf7bf9f40cb04f169f3e27595898ca7412cede908ed8cdc3693e3d`. On 11 practice results from March it matched 10, and the real number of people was inside all 11 ranges. That is practice, not a result.
