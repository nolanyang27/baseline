# Baseline

**The number health headlines leave out.** Give it a health headline, and it shows every result that headline could mean, then works out the number that's missing.

**Try it: [baseline-headlines.vercel.app](https://baseline-headlines.vercel.app)**

![The count for "cuts risk by 50%" in 20,000 people, opened into 500,039 possible results](docs/screenshot.jpg)

> ### Judges, start here
> 1. Open [baseline-headlines.vercel.app](https://baseline-headlines.vercel.app). There's nothing to install and no login. A copy of this folder works too: open `index.html`.
> 2. Guess, press **Check my guess**, then **Now try a real one**, **See what could fit**, **Use this clue** and **Check it against the study**. That's about a minute.
> 3. The tests that count are [`results/second.md`](results/second.md) and [`results/final.md`](results/final.md): each was run once on trials the code had never seen, with every miss listed. [`tests/recover.test.js`](tests/recover.test.js) repeats the check on the 31 trials the rule was chosen on.

## Try this in 30 seconds

"New pill cuts risk by 50% in a study of 20,000 people." Of every 10,000 people who took it, how many did it help? Move the marker and check. Anything from 12 to 5,049 fits.

## How it works

1. **Count.** A result is two counts, one for each group. Baseline finds every pair that rounds to the headline's percentage and passes the usual significance test. For the example that's 500,039 of 100,020,001 pairs, from 2 to 834 people treated for each one helped.
2. **Recover.** Many papers print a 95% confidence interval beside the percentage. The interval gets narrower as more people have the outcome, so its width gives back how common the outcome was. Baseline works that out as a range, covering the rounding of the printed figures and both standard interval formulas. It works for risk ratios, hazard ratios and odds ratios.
3. **Check.** The answer goes on screen first. Then the study's own counts land beside it, inside the range or outside.

The range covers rounding and the two formulas, not chance. SPRINT's own interval, 0.64 to 0.89, means the true effect could be about 75 to 245 helped of every 10,000.

![One trial's interval leaves 227 of 109,520 results, so 150 to 196 of every 10,000 were helped](docs/clue.jpg)

### The maths

Say `p` had the outcome in the comparison group, `q` in the treated group, and the printed interval runs from `L` to `H`. Its width gives one number, `w = (ln(H / L) / 3.92)²`. Each kind of ratio ties `w` to `p` in its own way:

| Ratio | `q` | `w` |
|---|---|---|
| Risk ratio R | `R p` | `1/(n₁ p) - 1/n₁ + 1/(n₂ q) - 1/n₂` |
| Hazard ratio R | `1 - (1 - p)ᴿ` | `1/(n₁ p) + 1/(n₂ q)` |
| Odds ratio R | `R p / (1 - p + R p)` | `1/(n₁ p(1 - p)) + 1/(n₂ q(1 - q))` |

Baseline solves each one for `p` at every corner of what rounding allows, and keeps the whole span. Three things make it harder than it looks:

- **An odds ratio can have two answers.** Its width falls and then rises again, so one interval can fit a rare outcome or a common one. In equal groups the two mirror each other: if `p` works, so does `1 - q`. Both mean the same number of people helped, so Baseline gives that number right away and asks one question to settle the risk.
- **Small studies often print an exact interval.** With any count under 40, Baseline works that one out in full, from the noncentral hypergeometric distribution, instead of trusting an approximation.
- **Some intervals can't be worked back.** If whole clinics or schools were put in groups, or several studies were pooled, the width holds something the story doesn't give. Baseline says so and stops.

The formulas are in [`js/recover.js`](js/recover.js) and [`js/odds.js`](js/odds.js). [`tests/odds.test.js`](tests/odds.test.js) checks them on every possible table of several small studies, and [`tests/odds-count.test.js`](tests/odds-count.test.js) checks the counting against trying every pair one by one. On the page, **How it works** has a figure you can drag.

## Check a study's printed numbers

Under **Try your own**, type a ratio, its 95% interval and its p-value as the study prints them. The four numbers rest on only two unknowns, so Baseline leaves each one out in turn. If the other three then fit, that one is the odd one out, and Baseline shows what would fit. It may be a misprint, or a study that used a different test, and the page says both. Either way it stops there, because a wrong number would give a wrong answer.

If the numbers fit, it works out the people behind each result and puts up to eight on one scale.

There's no trained model. The counting is exact, and it all runs in the browser.

## Results

### The second version: one run on twenty new trials

The first version turned odds ratios down, which cost it 11 of 20 extra trials (below). The second works them back. Its method and [goals](results/rules/goals-2.md) were pushed first, in commit e1fb782. Then it ran once, on December 31, 2026, at 10:07 pm Pacific, on 20 trials chosen by a [rule fixed in advance](results/rules/trials-second.md). The results were committed about a minute and a half after the goals. The full output is in [results/second.md](results/second.md).

The goals of 16 and 14 came from a rehearsal on the 20 extra trials below, where this version gets 17 and 14. Those had already been seen, so that isn't a fair test.

| Goal | Result | |
|---|---|---|
| True risk inside the range, or one of two ranges, for at least 16 of 20 | 16 of 20 | Met |
| True number helped or harmed inside for at least 14 of 20 | 14 of 20 | Met |
| High end typically no more than 1.5 times the low end | 1.35 times | Met |
| Every trial without a "less certain" flag has both inside | 8 of 8 | Met |

The first version gets 12 of the same 20. All five odds ratios got two ranges, and four of them held the true risk in one of the two. Counting those as misses, it's 12 of 20. Three trials were outside, and one was turned down.

What does 16 stand against? [A comparison](results/compare/README.md), worked out after the run and not part of the test: the standard formula for each kind of ratio gets 11 of the same 20, with narrower ranges. Typically its high end is 1.05 times the low end, against Baseline's 1.35. Count every trial with two ranges as a miss and it's 9 against 12.

How often is the interval there when the starting risk isn't? In [100 trial summaries from June 2026](results/interval-count/README.md) that print a ratio and a 95% interval, 49 don't give the starting risk, and Baseline can be used on 28 of those. They're the first 100 that qualified, not a random sample. No person has reviewed the marks.

Is Baseline right on summaries like those? 16 of the 28 have a free full paper. [Its answers for all 16](results/left-out/README.md) were published, with the rule and the goals, in commit bf77b01, before any of those papers was opened. 10 could then be checked, and the paper's count was inside the answer for 9 of the 10. Four of those 9 answers span 30 points or more, so they say less. The other 6 papers couldn't be used: 4 publishers and one license reserve text and data mining, and one paper gives no usable count. On the same 10, the standard formulas get 4, and the best single range for every trial, picked with hindsight, gets 5. It's a small set, and it isn't added to the others.

### The first version: one run on trials and headlines it had never seen

The code was frozen first (commit 440c195), then each set was run once, on December 30, 2026, at 11:57 pm Pacific. The [goals](results/rules/goals.md) are dated December 27, but they were published with the results, in commit 1d24d89, so the commits can't show they came first. The full output is in [results/final.md](results/final.md), and the trials, headlines, answers and [rules](results/rules) are beside it. Six goals were met and three were missed.

| Goal | Result | |
|---|---|---|
| True risk inside the range for at least 15 of 18 sealed trials | 17 of 18 | Met |
| At least 4 more than the first design, which had one formula | 7 more | Met |
| High end typically no more than 1.5 times the low end | 1.30 times | Met |
| Typically closer than a fixed guess of 10.6% | off by 0.2 points, against 5.3 | Met |
| Every sealed trial without a "less certain" flag is inside | 14 of 14 | Met |
| At least 15 of 20 real headlines read right | 15 of 20 | Met |
| No headline "confident and wrong" | 1 of 20 was | **Missed** |
| Published rates fit the headline's range for every headline where they're known | 3 of 6. One was outside, and it couldn't read the other two | **Missed** |
| True risk inside for at least 16 of 20 extra trials, chosen by a rule fixed in advance | 8 of 20 | **Missed** |

In the extra set, 11 trials print odds ratios. The first version refused those, and a refusal counts as a miss. One more was outside its range, a smoking trial with 42 people.

The headline it got wrong gave a risk "per 100 mGy of radiation". That's a change for each step of a dose, not one group against another, and Baseline counted it anyway. The second version turns those down.

![Two locked sets, one run each: 17 of 18 inside, and 8 of 20 inside with 11 refused and 1 outside](docs/results.jpg)

The eighteen were sealed, not blind: whoever collected them knew the method. The sets of trials are never added together.

### While building it

| Check | Result | What it covers |
|---|---|---|
| Count against brute force | 600 of 600 match | Random claims in small groups, every pair tried one by one |
| Published trials, true risk inside the range | 29 of 31 | The trials the recovery rule was chosen on, so not a fair test by itself |
| The same trials with only one interval formula | 18 of 31 | What the second formula adds |
| Outcomes of one trial, Women's Health Initiative, 2002 | 21 of 22 | 22 outcomes of a single trial, not 22 trials |
| Headline wordings read correctly | 50 of 50 | Written for this project while building the reader, so not a fair test by itself |
| Printed ratio and interval agree | 29 of 31 | The same trials. The other two used a different method, so these are false alarms |
| Printed p-value agrees too | 27 of 27 | The trials whose paper prints one, when the test statistic may be off by up to a tenth. With no margin it's 24 |
| Made-up misprints noticed | 2,253 of 2,427 | One digit changed, or two swapped, in the 29 trials that agree. P-values were worked out, not printed |
| Of those, narrowed to a single number | 1,071 of 2,253 | The same misprints. For the rest it says only that something doesn't fit |
| Reading whole pasted study summaries | 13 right, 23 refused, 24 wrong, 3 missed, of 63 results | 30 trial summaries picked by a rule fixed in advance, run once and marked by comparing each answer with the summary itself. No person has reviewed the marks. That's too many wrong, so it was removed. Visitors type a study's numbers into boxes instead |

## Limits and the next test

No class, student or reporter has tried Baseline yet. Every trial in its tests was randomized, so how it does on studies that only observe people is unknown. Its ranges cover rounding and formulas, not chance.

Next test: one health class of about 25 students. It passes if at least 8 in 10 can name the missing number in a headline they haven't seen. The [20-minute activity](class.html) and its student card are ready.

## Run it

Open `index.html`. To serve it instead, run `python3 -m http.server` in this folder and go to `http://localhost:8000`.

Tests need Node 20 or later and nothing else:

```
node --test
```

| File | What it does |
|---|---|
| `js/count.js` | Counts the results that fit a headline |
| `js/recover.js` | Works back from an interval to the missing risk |
| `js/odds.js` | The same for odds ratios, and for hazard ratios when the outcome is common |
| `js/parse.js` | Reads a headline with plain rules |
| `js/printed.js`, `js/agree.js` | Read typed numbers, and check that they fit together |
| `js/trials.js` | The published trials, each with a link to its paper |
| `js/scene.js` | Draws the results in 3D, or flat if there's no 3D support |
| `js/width.js` | The figure you can drag in How it works |
| `js/main.js`, `js/wall.js`, `js/words.js` | The page |

A [20-minute class activity](class.html) with a student card is included. No class has tried it yet.

## Credits

- Typeface: [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk), SIL Open Font License 1.1. Its license is in `assets/SchibstedGrotesk-OFL.txt`.
- Interval formulas: [Cochrane Handbook](https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/technical-supplement-chapter-10-statistical-algorithms) for risk ratios, and [Tierney and others, 2007](https://pmc.ncbi.nlm.nih.gov/articles/PMC1920534) for hazard ratios. The p-value check follows [Altman and Bland, 2011](https://doi.org/10.1136/bmj.d2304). A similar recovery for odds ratios is in [Di Pietrantonj, 2006](https://doi.org/10.1002/sim.2287).
- Trial figures are published numbers, with links in `js/trials.js`. The page links the sources for its other figures.
- No outside code libraries.

Baseline is a learning tool, not medical advice.
