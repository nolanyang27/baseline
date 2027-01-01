# Goals for the second version's one run

Written December 31, 2026, 10:10 pm Pacific, before anyone working on the code opened the new set. Every goal is reported, met or missed.

## Why there's a second version

The first version turned down all 11 odds ratios among the 20 extra trials, which is most of why it scored 8 of 20 there. That result stands, in [final.md](../final.md), and belongs to the first version. The second version works odds ratios back too.

## The new set

Twenty randomized trials, chosen by a rule fixed in advance and written before the search. An AI session collected and checked them on December 31, 2026. It had seen how the first version works, so the set is never called blind or independent. None of them is in an earlier set. The file's SHA-256 is `490f6b1af661ec6cb36fe6944c3ff00335f1964d01db83793a410966767f1c6a`, and `tests/second.js` stops if it has changed. The set, its rule and its log are published after the run.

## What Baseline gets

The ratio and its kind, the 95% interval, the total number of people, and whether people or whole places were put in groups. Equal groups are assumed. It doesn't get the counts, the group sizes or the p-value.

## The goals

| Goal | Met if |
|---|---|
| 1. It gets the number | The true comparison risk is inside the range, or inside one of two ranges, for at least **16 of 20** |
| 2. It gets what it means for people | The true number helped or harmed, per 10,000 treated, is inside its range for at least **14 of 20** |
| 3. The range is tight enough to use | The high end is typically (median) no more than **1.5 times** the low end |
| 4. It knows when it's unsure | Every result **without** a "less certain" flag has both inside |

- A trial Baseline turns down counts as a miss for goals 1 and 2 and stays in the 20.
- An odds ratio can fit two risks. The count of trials answered with two ranges, and the score if those are all misses, are printed right beside goal 1.
- The first version's score on the same 20 is printed too.
- The numbers 16 and 14 come from a rehearsal on the 20 extra trials, where this version gets 17 and 14. Those had already been seen, so that's only how it does after the fix, on trials already seen. It isn't a fair test and isn't reported as one.

## If it does worse

If the second version is less reliable than the first, the first one is what's handed in, and this result is published either way.

## What's frozen

| File | SHA-256 |
|---|---|
| `js/odds.js` | `b2cbe9fb444eb915558741b2793a793b5d39cb2b8af2063d1f57462adb7ea3e5` |
| `js/recover.js`, the same as in the first version | `327b45f796cf891fe832d70096f61619c885ca156c97edbf887ead440ed00f67` |
| `tests/second.js` | `1d744f71b3b4a187e7c1cd86bbf83ceaf1a84c510d6ae4c3281308dafc13fb21` |

## Log

- December 31, 2026: a separate check by simulation, before the freeze, found that the range was too low for hazard ratios above 1 when the outcome is common. Fixed from the formula, not from any trial. 6,000 made-up studies then had no misses.
- December 31, 2026, 10:10 pm Pacific: frozen. The run comes after this line.
- December 31, 2026, 10:07 pm Pacific by the computer's clock: run once, right after the freeze was pushed in commit e1fb782. The times above were rounded up. The result is in [second.md](../second.md), unchanged.
