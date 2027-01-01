# The number the summary left out

Rule and goals written January 1, 2027, before any of the 16 papers was opened. Changes go in the log at the bottom.

## The result
10 of the 16 papers could be checked. **The counted share was inside Baseline's answer for 9 of the 10**, and the counted difference for 7 of the 8 where the interval shows a clear one. Both goals were met. On the same 10, the standard formula for each kind of ratio gets 4, with narrower ranges. One fixed range for every trial, as wide as Baseline's typical one and placed with hindsight, gets 5. Counting each trial once, the high end of Baseline's range is typically 1.46 times the low end.

- The miss is place 64, a pilot trial of krill oil with 40 people. Baseline gave two ranges, and the paper's 40% is in neither.
- The difference it missed is place 115. The paper counted 162 fewer per 10,000, and Baseline said 1,619 to 3,493 fewer.
- Four of the 9 have wide answers, spanning 30 percentage points or more: places 6, 11, 49 and 115. Being inside those says less.
- Six papers say nothing either way. Four weren't read, because their publishers reserve text and data mining (places 7, 21, 26 and 92). Place 87's supplement prints a count, which wasn't used because of its license. Place 124 gives no usable count.

Every trial is in [score.md](score.md), the counts are in [counts.csv](counts.csv), and the words they come from are in [quotes.md](quotes.md). The answers were published in commit bf77b01, before any paper was opened. It's a small set, and it isn't added to the others. No person has reviewed the marks.

## The question
Some trial summaries print a ratio and a 95% interval and never say how common the outcome was in the comparison group. That's the case Baseline is made for. When the full paper is opened, is the count in it inside Baseline's answer?

## Which trials
[An earlier count](../interval-count/README.md) went through 100 trial summaries, nearly all from June 2026. 49 don't give the starting risk, and Baseline can be used on 28 of those. These are the 16 of the 28 that PubMed listed with a free full paper on January 1, 2027. All 16 are in. They don't stand for the other 12.

No trial is dropped after this page is published.

## What Baseline gets
Only what the summary prints, in [inputs.json](inputs.json): the kind of ratio, the ratio, its interval, and the group sizes. Where a summary prints only a total, the groups are taken as equal (places 7, 11, 60, 64, 79 and 139). For place 6, which has four groups, it's the two groups the ratio compares, as randomized.

Its answers are in [answers.md](answers.md), worked out by [run.js](run.js) with the code the second version was tested with.

## What counts as the truth
1. The same outcome, the same two groups and the same analysis as the ratio in the summary. The comparison group is the one the ratio divides by.
2. **Hazard ratio:** people in that group who had the event, out of everyone in that group, over the follow-up the ratio covers. The count is used even when the paper also shows a curve.
3. **Risk ratio or odds ratio:** people in that group with the outcome, out of those analyzed.
4. If the paper prints a plain percentage of the group and no count, the percentage is used with the group's size. A percentage read from a curve, such as "62% at 12 months", isn't a count.
5. **Place 124** has an odds ratio over repeated answers from the same people, which the formula isn't made for. It stays in, and it counts whatever happens. The truth is the share of the comparison group's answers, over all the follow-up calls, that had the outcome. If the paper gives one share per call, it's their average.
6. The paper's own supplement counts as part of the paper. Another paper on the same trial doesn't.
7. If the paper reports two data cut-offs, it's the one whose ratio and interval match the summary digit for digit.
8. If none of that gives a number, it's "no usable count". The trial is named and stays in the list, and it's neither a hit nor a miss.
9. PubMed lists all 16 as free, but one may still not open. The PubMed Central copy is tried first, then the publisher's page. If neither opens, it's "couldn't open", and it's reported apart from "no usable count".

The counts are read without sight of the answers. Each is read twice, and comes with the exact words or table row it's from.

## Goals
Of the papers that give a usable count:
1. The counted share is inside Baseline's range, or inside one of its two ranges, for at least three in four.
2. Where the interval shows a clear difference, the counted difference per 10,000 is inside for at least seven in ten.

An answer that's turned down counts as a miss. Nothing is rounded before it's compared. If fewer than 10 papers give a usable count, the counts are reported and neither goal is called met or missed, because the set is too small.

The goals were set after seeing how wide Baseline's answers are, and before seeing any count. Typically the high end is 1.43 times the low end. Three answers are so wide that they say little: places 6, 21 and 115.

## What gets reported, whatever it shows
- Both goals, every miss, and every paper with no usable count or that wouldn't open.
- The score with the two-range answers (places 64 and 124) counted as misses.
- The score without places 79 and 139. Their summaries give the share away to a reader who does some algebra.
- The score for the eight that print a median time for the same outcome, and for the rest. A median tells a trained reader when half the group had the outcome.
- What the standard formula gets on the same papers, and the best single range for every trial, picked with hindsight.

It's one run on a small set. It isn't added to the other sets of trials.

## Run it again
```
node results/left-out/run.js answers
node results/left-out/run.js score results/left-out/counts.csv
```

## Log
- January 1, 2027, 08:28 UTC, after the papers were read and before any count was seen here or set against an answer. Two papers needed a ruling:
  - Place 64 prints a percentage for each group and no counts. Rule 4 applies, with the 20 people per group the paper says were analyzed.
  - Place 87 prints no event counts. Its supplement does, but its license doesn't allow text and data mining, so it isn't used. That's a departure from rule 6, which counts the supplement and says nothing about licenses. The paper carries the same license line, which was noticed only after it had been read. None of its numbers are used beyond its public summary.
- January 1, 2027, 08:32 UTC, after the score. A recount with separate code gives the same score, and its check of all 10 counts against the papers found no difference. The wording changed in three places: "not read" and "count not used" say why five papers have no count here, where the files first said "couldn't open" and "no usable count", and four wide answers are named instead of two. No answer, count or mark changed.
