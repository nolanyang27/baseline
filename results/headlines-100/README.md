# Test on real headlines

**Baseline gave a useful answer on 42 of 97 ordinary health headlines, and was wrong on 17. It missed all four goals.**

97 headlines from five health news sites went through "Try your own headline", word for word, once. The run was on January 1, 2027, with the code frozen at commit 1073d37.

## The count

| Goal, set for 100 headlines | Needed of 97 | Result | |
|---|---|---|---|
| It helps: a number of people, or a question that fits | 78 or more | 42 | **Missed** |
| It gives a number of people | 25 or more | 9 | **Missed** |
| It rarely misreads | 9 or fewer wrong | 17 | **Missed** |
| It hardly ever bluffs: wrong, with a number of people | 2 or fewer | 5 | **Missed** |

The other 38 got no help: nothing false, and nothing useful.

- **97, not 100.** KFF Health News ran out of dates at 17 headlines, and the rule doesn't let another site fill the gap. The goals keep the same shares, rounded against Baseline.
- **One headline had been seen before.** Number 49 was among the ones used while building the reader. Without it: 41 of 96 useful, 17 wrong, 5 of them with a number. All four goals are still missed.
- **The page offered a choice of people on 3** (numbers 6, 20 and 54). The rule presses the first one.
- **The first count was kinder.** The two sets of marks gave 46 useful and 12 wrong. A recount the same day found five marks too kind, so they're wrong now: numbers 9, 14, 53, 62 and 97. Every number on this page uses the recount.
- No page failed to open, and none had a script error.

[Every headline with both marks and the reason](marks.md)

## Where it helps and where it doesn't

The list came with a key, made from the headlines alone. This breakdown explains the score. It isn't the score.

| Kind in the key | Headlines | A number | A question | No help | Wrong |
|---|---|---|---|---|---|
| Risk: a chance that differs between groups | 35 | 9 | 15 | 1 | 10 |
| Trend: a change over time | 20 | 0 | 10 | 8 | 2 |
| Amount: years, points, lives, cases | 33 | 0 | 5 | 25 | 3 |
| Unclear | 9 | 0 | 3 | 4 | 2 |

Baseline was built for a risk that goes up or down. On those it helped with 24 of 35 and was wrong on 10. Most of the headlines it couldn't help with give an amount or a count, such as IQ points or lives saved.

## The 17 it got wrong

Five showed a number of people, which is the worst kind:

- **16.** ADHD and "more than 4 times" the risk of dementia or mild cognitive impairment after 50. It used exactly 4 times, dementia only, at 66 and older, and didn't say so.
- **39.** A doubled death risk "in midlife and beyond". It used ages 45 to 54 only.
- **50, 51 and 54.** Three headlines about Alzheimer's. It used the rate for all dementia, which is higher, and didn't say so.

Twelve showed no number, but said something false:

- **9, 14, 53 and 62.** It said it had no usual rate for what the headline names. It has one for high blood pressure, for eczema in children, and for depression in teenagers and in adults.
- **33.** "Over half the risk is tied to genetics" was read as 50% less risk.
- **44.** "200,000 U.S. lives a year" was called an amount of time.
- **48.** It asked about "this medicine" when the headline is about spirituality.
- **64.** 5.7 million more childless women was read as the number of people studied.
- **78.** 20,000 heart attacks were called people.
- **90.** A fall in cases over time was read as the effect of a shot.
- **91.** A Spanish headline says cases fell. It said the direction wasn't clear.
- **97.** "Nearly twice as likely" became "100% more".

## After the run

The rules allow a change after the run only for a clear error, and the score stays what it was. All 17 wrong answers were clear errors, so each was fixed, and the fixes are [tests](../../tests/news.test.js) now. Later the same day, other headlines, none of them from this list, showed more mistakes, and those were fixed too. So the reader on the site now isn't the one that was tested, and the new one hasn't been scored. To see the code that was tested, open commit 1073d37.

Nothing was done about the 38 it couldn't help with. Reading amounts and counts is the next thing to build.

## How it was marked

Every answer was marked twice, the second time without the first marks, apart from the work on the code. The two agreed on 94 of 97. They differed on 39, 48 and 78, and each got the worse of its two marks, as [the rules](../rules/headlines-100-goals.md) say. Then, on the same day, a recount went through every mark again and could only make one worse. It did that to five, and [recount.json](recount.json) says why. Both first sets are kept as they were. No person has reviewed the marks.

Before the run, the rules, the goals and [fingerprints of the closed list](../rules/headlines-100-lock.md) were published, and the code was frozen. The list isn't a fair sample of all news: it's five sites that specialize in health and research, because many larger ones don't allow automated reading. Three of the 97 are in Spanish, and Baseline wasn't built to read Spanish. This test is never added to another one.

## Files

- [headlines.json](headlines.json), the list and its key, and [notes.md](notes.md), the notes from collecting. Both match their fingerprints.
- [run.js](run.js), the one run, and [answers.json](answers.json), everything the page showed. They were published in commit 841af44, before any marks.
- [marks-1.json](marks-1.json), [marks-2.json](marks-2.json) and [settled.json](settled.json), the marks, and [recount.json](recount.json), the five that got worse. [used.json](used.json) lists the headline seen before.
- [score.js](score.js) counts them. Run `cd results/headlines-100 && node score.js marks-1.json marks-2.json settled.json headlines.json used.json recount.json`.
- Not here: skipped.csv, the log of 1,760 headlines that were passed over, with the reason for each. It's mostly other sites' headlines, so only its [fingerprint](../rules/headlines-100-lock.md) is published.
- [The picking rule](../rules/headlines-100.md)
