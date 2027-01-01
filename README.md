# Baseline

**The number health headlines leave out.** "Cuts risk by 50%" can mean 12 people helped in 10,000, or 5,049. When the study prints one clue, its 95% interval, Baseline can often work out which. It shows the people in it as the lit windows of a city.

![A woman at her window at night, holding a pack of pills, beside the words "Britain, October 1995. The news says newer birth control pills, like hers, double the risk of blood clots."](docs/opening.jpg)

**Live: [baseline-headlines.vercel.app](https://baseline-headlines.vercel.app)**

## Try this in 30 seconds

1. Open [baseline-headlines.vercel.app](https://baseline-headlines.vercel.app) and press **Try it**. There's nothing to install and no login.
2. It opens on a real trial, "Drug cuts deaths by 9%." Press **See what could fit**, and you'll see that 502,909 results do.
3. Press **Add the interval**, then **Use this clue**. Baseline works out the missing number, then shows what the paper counted beside it.

Then paste a headline of your own. If it brings its interval and the number of people, the answer comes at once. If the group sizes aren't plain, it asks about them first. If it gives no interval, press **No interval? Use the usual rate**. A headline with no interval and no study size goes straight there. There, Baseline shows what the percentage would mean at the usual rate for people in general. It names the source and says that this isn't the study's own number.

**Copy link** opens the same answer for someone else. For the whole story, start at the top and press the right arrow key.

## How it works

1. **Count.** A result is two counts, one for each group. Baseline finds every pair that rounds to the headline's percentage and passes the usual significance test. For "cuts risk by 50%" in 20,000 people, that's 500,039 of 100,020,001 pairs.
2. **Recover.** Many papers print a 95% confidence interval beside the percentage. It gets narrower as more people have the outcome, so its width gives back how common the outcome was. Baseline works that out as a range, for risk ratios, hazard ratios and odds ratios.
3. **Check.** The answer goes on screen first. Then the study's own counts land beside it, inside the range or outside.

![227 stars left above a city at night, a bracket from 150 to 196, and a line at 162, the study's own count](docs/clue.jpg)

That's the SPRINT blood pressure trial. Its interval leaves 150 to 196 people helped in every 10,000, and the study's own counts give 162.

## The proof

**On 20 new trials, the starting risk landed inside Baseline's range for 16.** A rule fixed in advance picked the trials, and the goals were published before the one run. Three trials were outside and one was turned down. Five of the 20 got two ranges, so if those count as misses the score is 12. The number of people helped or harmed is harder to get, and it was inside for 14 of the 20. The standard formulas get 11 of the same 20, or 9 if those five count as misses, with narrower ranges. Every trial, hit or miss, is in [results/second.md](results/second.md). To work the 16 out again, run `node results/compare/compare.js`.

**Summaries that leave the number out.** Baseline's answers for 16 of them were published before any of the papers was opened. 10 could be checked, and 9 of those were inside. Four of the 9 answers are wide, spanning 30 points or more. The other 6 couldn't be checked: 4 papers and one supplement have terms that bar text and data mining, and one paper printed no count. The miss was a krill oil pilot with 40 people. The standard formulas get 4 of the same 10. The set is small because it has only the ones with a free paper. [All 16, with the miss](results/left-out/README.md).

**Several trials at once.** [studies.html](studies.html) takes two to five trials of the same question, works out each starting risk, and combines them. Its second version matched 9 of 10 published reviews. The first got 7 of 10 on other reviews and missed its goal. Results: [results/studies-2](results/studies-2/README.md) and [results/studies](results/studies/README.md).

**Ordinary headlines.** Many health stories print no interval, so 97 real headlines from five news sites went through the page once, with the goals published first. It gave a useful answer on 42: a number of people for 9 and a question that fits for 33. It couldn't help with 38, mostly amounts and counts, and it was wrong on 17, 5 of them with a number of people. Baseline is for claims about a risk, and on those it was useful on 24 of 35 and wrong on 10. All four goals were missed. The 17 wrong answers were fixed after the test, and it hasn't been rescored. [All 97, with their marks](results/headlines-100/README.md).

**What went wrong.** Version 1 got 17 of 18 well-known trials, but only 8 of the next 20, because it turned down 11 that printed odds ratios, and one was outside. It read 15 of 20 real headlines right, and one of the others was confident and wrong. Reading whole pasted summaries got 24 of 63 results wrong, so it was removed. A second reader, a small neural network trained from scratch, was tested once on 60 new summaries. It read 16 of the 51 results that print both group sizes, short of its goal of 24, so it isn't on the site. [Its full test](results/reader/README.md).

These sets are never added together. No person has reviewed the marks in any of them. Every goal, met or missed, is in [docs/testing.md](docs/testing.md), with the math.

## Limits and the next test

No class, student or reporter has tried Baseline yet. Every trial in its tests was randomized, so how it does on studies that only observe people is unknown. Its ranges cover rounding and formulas, not chance. At SPRINT's own starting risk, its interval means the true effect could be about 75 to 245 helped of every 10,000, so the page gives a chance range too.

Next test: one health class of about 25 students. It passes if at least 8 in 10 can name the missing number in a headline they haven't seen. The [class activity](class.html), planned for 45 minutes or a shorter 30, and its [answer key](answers.html) are ready.

## Run it

Open `index.html`. To serve it instead, run `python3 -m http.server` in this folder and go to `http://localhost:8000`. The tests need Node 20 or later and nothing else, and run by themselves on each push:

```
node --test
```

The math is in [js/count.js](js/count.js), [js/recover.js](js/recover.js) and [js/odds.js](js/odds.js), and uses no outside code. [docs/engine.md](docs/engine.md) shows how to use it in something else.

## Credits and license

The city is drawn with [three.js](https://threejs.org) (MIT License, in `vendor/`). The typeface is [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk) (SIL Open Font License 1.1, in `assets/`). The formulas and trial figures are published, with [their sources](docs/testing.md#sources). The 60 study summaries in `results/reader/` are shared under CC BY licenses, each listed there with its DOI.

Baseline's own code is under the [MIT License](LICENSE).

Baseline is a learning tool, not medical advice.
