# Putting trials together, version 2: the test, written before any new review was searched for

Written January 1, 2027. The first version [missed its goal](../studies/README.md), matching 7 of 10 published results when it needed 8. This is the second and last try. If it misses any goal, it stays off the site for good, and both results stay public. The two runs are never added together.

## What changed

All three misses were reviews that used the Mantel-Haenszel method, which needs the counts a summary leaves out. Version 2 works those counts out. It takes the starting risk Baseline already finds from each interval, multiplies by the group size, and looks nearby for whole numbers that give back exactly the ratio and interval that were printed. Then it uses Mantel-Haenszel on them. It also works everything out at both ends of each trial's starting risk, and carries that range into the answer.

It was built only on the 10 reviews from the first run, and matches all 10. That isn't a result, because it was built on them.

## Picking the reviews

The same rule as [the first time](studies-goals.md), with reviews first published from August 1 to August 31, 2026, then September 1 to 30 if August runs out, and so on. Lowest PubMed number first, the first plot that fits, one from each review, the first 10 that fit. The three readings settled in the first run are part of the rule now:

- A block inside a plot counts as a plot if it prints its own combined ratio.
- The review or the plot has to name Mantel-Haenszel, inverse variance or DerSimonian-Laird as how it combined the trials. Naming only another method, or none, means it's skipped.
- A trial counts as randomized if the review counts it as randomized.

## What Baseline is told

Each trial's printed ratio, interval, group sizes and kind of ratio. For an odds ratio that fits two starting risks, whether more than half had the outcome.

About the review, two things: whether it used a common-effect or random-effects average, and whether it used Mantel-Haenszel or inverse variance. The label on the plot decides. If the plot has none, the text does. If only DerSimonian-Laird is named, that counts as inverse variance. Both are written down with the picks, and pushed, before the run. Reviews that used inverse variance stay in the test and count like the others, and the result will say how many there were.

The counts stay out until the answers are saved.

## The goals, the same three

1. **It matches the published answer.** The combined ratio and both ends of its interval are each within 3%, or within 0.01, of the printed ones, for at least 8 of 10.
2. **The missing number is found.** The people helped or harmed in every 10,000, from the real counts, is inside Baseline's range for at least 8 of 10.
3. **It beats a simple average.** Baseline's combined ratio is nearer the published one than a plain average of the trials' ratios, for at least 8 of 10.

It has to meet all three.

These will be reported too, but aren't goals: how version 1 does on the same 10, and for how many trials the counts come back exactly.

It runs once. No person has reviewed the picks or the numbers read from the plots.

## Frozen

- `js/combine.js`, SHA-256 `c4041f004e5957dbaf04caecf2d0fca16e0ed5fb68e81fb870d2952a21fbc891`
- `results/studies-2/check.js`, SHA-256 `e46bf54270cb54ab50e63e4cf055cd5ab232c73f420ee150caadbedf5b927245`
