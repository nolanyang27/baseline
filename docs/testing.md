# How Baseline works and how it was tested

The long version of the [README](../README.md): every test with its misses, the math, and what each part of the page shows.

- [Results](#results)
- [The math](#the-math)
- [Check a study's printed numbers](#check-a-studys-printed-numbers)
- [Headlines without an interval, links and the bookmark](#headlines-without-an-interval-links-and-the-bookmark)
- [What the page shows](#what-the-page-shows)
- [The city](#the-city)
- [Files](#files)
- [Sources](#sources)

## Results

**20 new trials. One run. 16 landed inside.** Version 1 got 12 of the same 20. Five of the 20 print odds ratios, which can fit two different risks, so Baseline gave two ranges, and four of the 16 are right in one of those two. Count all five as misses and version 2 also has 12.

Version 1 had two tests in one night. Read them together: 17 of 18 well-known trials, and 8 of the next 20.

### The second version: one run on twenty new trials

The first version turned odds ratios down, which cost it 11 of 20 extra trials (below). The second works them back. Its method and [goals](../results/rules/goals-2.md) were pushed first, in commit e1fb782. Then it ran once, on December 31, 2026, at 10:07 pm Pacific, on 20 trials chosen by a [rule fixed in advance](../results/rules/trials-second.md). The results were committed about a minute and a half after the goals. The full output is in [results/second.md](../results/second.md).

The goals of 16 and 14 came from a rehearsal on the 20 extra trials below, where this version gets 17 and 14. Those had already been seen, so that isn't a fair test.

| Goal | Result | |
|---|---|---|
| True risk inside the range, or one of two ranges, for at least 16 of 20 | 16 of 20 | Met |
| True number helped or harmed inside for at least 14 of 20 | 14 of 20 | Met |
| High end typically no more than 1.5 times the low end | 1.35 times | Met |
| Every trial without a "less certain" flag has both inside | 8 of 8 | Met |

The first version gets 12 of the same 20. All five odds ratios got two ranges, and four of them held the true risk in one of the two. Counting those as misses, it's 12 of 20. Three trials were outside, and one was turned down.

What does 16 stand against? [A comparison](../results/compare/README.md), worked out after the run and not part of the test: the standard formula for each kind of ratio gets 11 of the same 20, with narrower ranges. Typically its high end is 1.05 times the low end, against Baseline's 1.35. Count every trial with two ranges as a miss and it's 9 against 12.

How often is the interval there when the starting risk isn't? In [100 trial summaries from June 2026](../results/interval-count/README.md) that print a ratio and a 95% interval, 49 don't give the starting risk, and Baseline can be used on 28 of those. They're the first 100 that qualified, not a random sample. No person has reviewed the marks.

Is Baseline right on summaries like those? 16 of the 28 have a free full paper. [Its answers for all 16](../results/left-out/README.md) were published, with the rule and the goals, in commit bf77b01, before any of those papers was opened. 10 could then be checked, and the paper's count was inside the answer for 9 of the 10. Four of those 9 answers span 30 points or more, so they say less. The other 6 papers couldn't be used: 4 publishers and one license reserve text and data mining, and one paper gives no usable count. On the same 10, the standard formulas get 4, and the best single range for every trial, picked with hindsight, gets 5. It's a small set, and it isn't added to the others.

### 97 real headlines: useful on under half, and every goal missed

Most health stories print no interval, so what does Baseline do with an ordinary headline? 97 of them, from five health and research news sites, went through the front page once, on January 1, 2027. The [picking rule](../results/rules/headlines-100.md) and the [goals](../results/rules/headlines-100-goals.md) were published first, and the code was frozen at commit 1073d37. [The full test](../results/headlines-100/README.md) has every headline, answer and mark.

| Goal | Result | |
|---|---|---|
| Useful on at least 78 of 97: a number of people, or a question that fits | 42 of 97 | **Missed** |
| A number of people on at least 25 | 9 | **Missed** |
| Wrong on 9 at most | 16 | **Missed** |
| Wrong with a number of people on 2 at most | 5 | **Missed** |

It had no useful answer for the other 39, mostly headlines about an amount or a count, such as IQ points or lives saved. On the 35 about a risk, which is what Baseline is for, it was useful on 24 and wrong on 10. One headline had been used while building the reader. Without it, it's 41 of 96 useful and 16 wrong. The first count was kinder, 46 useful and 12 wrong, and a recount the same day made four marks worse. The 16 wrong answers were fixed after the test, and it hasn't been rescored. The list isn't blind, and it isn't added to any other test.

### A neural network that reads studies: tested once, and left out

Could you paste a study's summary instead of typing its numbers? A small neural network, trained from scratch, was given 60 new summaries with 149 results. Its [goals](../results/rules/reader-goals.md) were published first. [The full test](../results/reader/README.md) has every mark.

| Goal | Result | |
|---|---|---|
| Wrong on 8 at most | 4 | Met |
| Read in full at least 24 of the 51 that print both group sizes | 16 of 51 | **Missed** |
| Ratio, interval and type right for at least 140 of 149 | 139 of 149 | **Missed** |
| Read in full at least 1.5 times as many as plain rules that make no more mistakes | 16 against 11, 1.45 times | **Missed** |
| More wrong without Baseline's arithmetic checking it | 10 against 4 | Met |

So it isn't on the site, and visitors type the numbers themselves.

<details>
<summary>The first version, and the checks made while building it</summary>

### The first version: one run on trials and headlines it had never seen

The code was frozen first (commit 440c195), then each set was run once, on December 30, 2026, at 11:57 pm Pacific. The [goals](../results/rules/goals.md) are dated December 27, but they were published with the results, in commit 1d24d89, so the commits can't show they came first. The full output is in [results/final.md](../results/final.md), and the trials, headlines, answers and [rules](../results/rules) are beside it. Six goals were met and three were missed.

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

</details>

## The math

For the made-up first headline, the 500,039 pairs that fit run from 2 to 834 people treated for each one helped. The range Baseline gives covers the rounding of the printed figures and both standard interval formulas, not chance. At the starting risk SPRINT counted, its own interval, 0.64 to 0.89, means the true effect could be about 75 to 245 helped of every 10,000.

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

The formulas are in [`js/recover.js`](../js/recover.js) and [`js/odds.js`](../js/odds.js). [`tests/odds.test.js`](../tests/odds.test.js) checks them on every possible table of several small studies, and [`tests/odds-count.test.js`](../tests/odds-count.test.js) checks the counting against trying every pair one by one. On the page, **The width gives the count away** solves one interval step by step. [math.html](../math.html) has **Why the width gives the number back**, a curve you can drag for risk ratios and odds ratios, and the exact rules.

## Check a study's printed numbers

On [check.html](../check.html), type a ratio, its 95% interval and its p-value as the study prints them. The four numbers rest on only two unknowns, so Baseline leaves each one out in turn. If the other three then fit, that one is the odd one out, and Baseline shows what would fit. It may be a misprint, or a study that used a different test, and the page says both. Either way it stops there, because a wrong number would give a wrong answer.

If the numbers fit, each result becomes a tower of 10,000 windows, side by side on one scale.

## Headlines without an interval, links and the bookmark

**No interval in the story?** Many health stories don't print one. Press **No interval? Use the usual rate** and pick what the headline is about. Baseline shows what the percentage would mean at the usual rate for people in general, with the source, and writes a question to take to a pharmacist. There are [102 rates](../js/usual-rates.js), 24 of them counted in teenagers. Five run from one sex's rate to the other's, for a headline that names neither. They're never the study's own number, and the page says so.

**Copy link** makes an address that opens the same answer for someone else. On a laptop, drag **Check with Baseline** to your bookmarks bar, select a headline on any page and press it. The headline sits after the `#` in the address, a part browsers don't send to a server.

## What the page shows

- **One window, October 1995.** British women were told that newer pills doubled the risk of a blood clot. Double meant 1 or 2 more a year in every 10,000. The woman is made up. The figures are linked on the page.
- **10,000 windows, one for each person.** They spell the headline's number. That first headline is made up. Then gold marks only the people it helped, and red the ones who got sick anyway.
- **500,039 stars, one for each result that fits.** Your browser finds them all, out of 100 million, while you watch.
- **A real trial.** SPRINT's headline fits 109,520 results. The interval printed in its paper leaves 227, or 150 to 196 people helped in every 10,000. The study's own counts give 162. Those counts are a 23.7% cut, because the printed 25% also takes timing into account. So the real result isn't one of the 227 stars, or of the 109,520, but it lands inside their range.
- **10,000 simulated trials.** Every window becomes a trial, so you can see how far luck alone moves a result.
- **20 new trials, one building.** Every window is a trial from the one run of version 2, and opens to show its range and the study's own count. The house after it holds the 16 summaries.
- **On [math.html](../math.html):** the 31 practice trials worked out as you watch, and version 1's two tests, window by window.
- **One trial, four scary percentages.** 113%, 41%, 29% and 26% more, and each is about 37 to 46 extra women in every 10,000, over about 5 years.

![227 stars left above a city at night, a bracket from 150 to 196, and a line at 162, the study's own count](clue.jpg)

## The city

Every lit window stands for something, and the tests count them.

- The 10,000 windows are one instanced mesh, and each knows its person: helped, sick anyway or fine either way. They never add up to more than 10,000.
- Every star is drawn, all 500,039 of them. Press one to see its city.
- Glass, rooms, water and sky are worked out for each pixel by code in [`city/shaders.js`](../city/shaders.js). There are no image files in the scene.
- If a computer is slow, the picture gets simpler by itself. If it has no 3D at all, [`city/flat.js`](../city/flat.js) paints the same city with the same windows and stars.
- It works with a keyboard, every number is also text for screen readers, and the motion stops for anyone who has asked their device for less.

## Files

| File | What it does |
|---|---|
| `js/count.js` | Counts the results that fit a headline |
| `js/recover.js` | Works back from an interval to the missing risk |
| `js/odds.js` | The same for odds ratios, and for hazard ratios when the outcome is common |
| `js/simulate.js` | Runs 10,000 made-up trials |
| `js/parse.js` | Reads a headline with plain rules |
| `js/printed.js`, `js/agree.js` | Read typed numbers, and check that they fit together |
| `js/trials.js`, `js/real.js` | The published trials, each with a link to its paper, and the ones you can open on the page |
| `city/city.js`, `city/shaders.js`, `city/life.js` | The city, the stars and the water |
| `city/flat.js` | The same city without 3D |
| `city/story.js`, `js/own.js`, `js/page.js` | The story, your own headline, and the rest of the page |

## Sources

- The math uses no outside code. The city is drawn with [three.js](https://threejs.org) (MIT License, in `vendor/`).
- Typeface: [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk), SIL Open Font License 1.1. Its license is in `assets/SchibstedGrotesk-OFL.txt`.
- Interval formulas: [Cochrane Handbook](https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/technical-supplement-chapter-10-statistical-algorithms) for risk ratios, and [Tierney and others, 2007](https://pmc.ncbi.nlm.nih.gov/articles/PMC1920534) for hazard ratios. The p-value check follows [Altman and Bland, 2011](https://doi.org/10.1136/bmj.d2304). A similar recovery for odds ratios is in [Di Pietrantonj, 2006](https://doi.org/10.1002/sim.2287).
- Trial figures are published numbers, with links in `js/trials.js`. The page links the sources for its other figures.
