# What simpler methods get on the same 20 trials

Worked out on January 1, 2027, after version 2's one run. So this is a comparison, not part of the test or its goals. Run it with `node compare.js <repository folder>`.

| Method | True starting risk inside its range | Typical range, high end over low end |
|---|---|---|
| Baseline, version 2 | 16 of 20 | 1.35 times |
| The standard formula for each kind of ratio, with rounding, and both answers for odds ratios | 11 of 20 | 1.05 times |
| The best single guess for every trial, as wide as Baseline's typical range and picked with hindsight | 5 of 20 | 1.35 times |
| Baseline's own ranges, each handed to a different trial (average) | 2.5 of 20 | |

**How to read it.** The fair rival is the second row. Baseline gets 5 more because it doesn't trust the study to have used the standard formula, and it pays for that with wider ranges. The last two rows show that the ranges aren't just wide enough to catch anything.

Both Baseline and the standard formulas give two ranges for the 5 odds ratios, and a trial counts if either one holds the true risk. Counting those as misses, it's 12 against 9.

The first version of this table used the risk-ratio formula on every kind of ratio and got 5 of 20. That was unfair to it, so it was replaced before anything was published.
