# Baseline

**The number the headline left out.** Give it a health headline, and it shows every result that headline could mean, then works out the number that's missing.

**Try it: [baseline-headlines.vercel.app](https://baseline-headlines.vercel.app)**

![The count for "cuts risk by 50%" in 20,000 people, opened into 500,039 possible results](docs/screenshot.jpg)

> ### Judges, start here
> 1. Open [baseline-headlines.vercel.app](https://baseline-headlines.vercel.app). There's nothing to install and no login. A copy of this folder works too: open `index.html`.
> 2. Guess, press **Check my guess**, then **Now try a real one**, **See what could fit**, **Use this clue** and **Check it against the study**. That's about a minute.
> 3. The test that counts is [`results/final.md`](results/final.md): one run on trials and headlines the code had never seen, with every miss listed. [`tests/recover.test.js`](tests/recover.test.js) repeats the check on the 31 trials the rule was chosen on.

## Try this in 30 seconds

"New pill cuts risk by 50% in a study of 20,000 people." Of every 10,000 people who took it, how many did it help? Move the marker and check. Anything from 12 to 5,049 fits.

## How it works

1. **Count.** A result is two counts, one for each group. Baseline finds every pair that rounds to the headline's percentage and passes the usual significance test. For the example that's 500,039 of 100,020,001 pairs, from 2 to 834 people treated for each one helped.
2. **Recover.** Many papers print a 95% confidence interval beside the percentage. The interval gets narrower as more people have the outcome, so its width gives back how common the outcome was. Baseline works that out as a range, covering the rounding of the printed figures and both standard interval formulas.
3. **Check.** The answer goes on screen first. Then the study's own counts land beside it, inside the range or outside.

The range covers rounding and the two formulas, not chance. SPRINT's own interval, 0.64 to 0.89, means the true effect could be about 75 to 245 helped of every 10,000.

![One trial's interval leaves 227 of 109,520 results, so 150 to 196 of every 10,000 were helped](docs/clue.jpg)

## Check a study's printed numbers

Under **Try your own**, type a ratio, its 95% interval and its p-value as the study prints them. The four numbers rest on only two unknowns, so Baseline leaves each one out in turn. If the other three then fit, that one is the odd one out, and Baseline shows what would fit. It may be a misprint, or a study that used a different test, and the page says both. Either way it stops there, because a wrong number would give a wrong answer.

If the numbers fit, it works out the people behind each result and puts up to eight on one scale.

There's no trained model. The counting is exact, and it all runs in the browser.

## Results

### One run on trials and headlines it had never seen

The code was frozen first (commit 440c195), then each set was run once, on December 30, 2026, at 11:57 pm Pacific. The goals were written on December 27. The full output is in [results/final.md](results/final.md), and the trials, headlines, answers and [rules](results/rules) are beside it. Six goals were met and three were missed.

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

In the extra set, 11 trials print odds ratios. Baseline works from risks, so it refuses those, and a refusal counts as a miss. One more was outside its range, a smoking trial with 42 people.

The headline it got wrong gave a risk "per 100 mGy of radiation". That's a change for each step of a dose, not one group against another, and Baseline counted it anyway.

![Two locked sets, one run each: 17 of 18 inside, and 8 of 20 inside with 11 refused and 1 outside](docs/results.jpg)

The eighteen were sealed, not blind: whoever collected them knew the method. The two sets of trials are never added together.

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
| Reading whole pasted study summaries | 13 right, 23 refused, 24 wrong, 3 missed, of 63 results | 30 trial summaries picked by a rule fixed in advance, run once and marked by a separate AI reviewer. That's too many wrong, so it was removed. Visitors type a study's numbers into boxes instead |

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
| `js/parse.js` | Reads a headline with plain rules |
| `js/printed.js`, `js/agree.js` | Read typed numbers, and check that they fit together |
| `js/trials.js` | The published trials, each with a link to its paper |
| `js/scene.js` | Draws the results in 3D, or flat if there's no 3D support |
| `js/main.js`, `js/wall.js`, `js/words.js` | The page |

A [20-minute class activity](class.html) with a student card is included. No class has tried it yet.

## Credits

- Typeface: [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk), SIL Open Font License 1.1. Its license is in `assets/SchibstedGrotesk-OFL.txt`.
- Interval formulas: [Cochrane Handbook](https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/technical-supplement-chapter-10-statistical-algorithms) for risk ratios, and [Tierney and others, 2007](https://pmc.ncbi.nlm.nih.gov/articles/PMC1920534) for hazard ratios. The p-value check follows [Altman and Bland, 2011](https://doi.org/10.1136/bmj.d2304). A similar recovery for odds ratios is in [Di Pietrantonj, 2006](https://doi.org/10.1002/sim.2287).
- Trial figures are published numbers, with links in `js/trials.js`. The page links the sources for its other figures.
- No outside code libraries.

Baseline is a learning tool, not medical advice.
