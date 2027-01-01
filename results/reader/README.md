# The study reader: its one test, and why it isn't on the site

The idea: paste a study summary into Baseline, and a small neural network, trained from scratch, reads the numbers. Baseline's arithmetic checks what it read. The [goals](../rules/reader-goals.md) were published first, in commit 34fa751. Then it ran once, on January 1, 2027, on 60 summaries it had never seen. **It missed the two goals that mattered most, so it stays off the site.**

| Goal | Result | |
|---|---|---|
| 1. Wrong: 8 at most | 4 | Met |
| 2. Read in full: at least 24 of the 51 that print both group sizes | 16 | **Missed** |
| 3. Ratio, interval and type right: at least 140 of 149 | 139 | **Missed** |
| 4. At least 1.5 times as many read in full as plain rules that make no more mistakes | 1.45 times (16 against 11) | **Missed** |
| 5. More wrong with the arithmetic off | 10 against 4 | Met |

## All the readers on the same 149 results

| Reader | Read in full | Asked | Wrong | Missed |
|---|---|---|---|---|
| The network with the arithmetic | 16 | 123 | 4 | 9 |
| The network alone | 13 | 124 | 10 | 9 |
| Plain rules, with the setting picked on practice summaries | 5 | 128 | 5 | 13 |
| Plain rules, with the best of 192 settings picked afterwards | 11 | 123 | 4 | 13 |

A wrong mark can also be a result that isn't in the key, so the rows add up to more than 149.

Of the 123 the network asked about, 93 had no group sizes to read, and 30 did.

## What went wrong

- **Too careful.** It found the ratio and interval in those 30, and then wasn't sure which printed numbers were the two groups.
- **Practice was easier.** On the 288 practice results it read 61 of the 110 with both sizes, over half. Here it read 16 of 51, under a third. The plain rules fell too, from 17 to 5. Fixing mistakes seen on 248 other trials beforehand didn't close the gap.
- **The 4 wrong ones:** two hospital costs read as hazard ratios, one pair of groups swapped, and one group average read as if it were a ratio.

On the site you type the ratio, interval and group sizes yourself, and the same arithmetic does the rest.

## Check it

`summaries.json` holds the 60 summaries and the key, `marks.json` every mark, and [rule.md](rule.md) how they were picked. The network and the plain rules' readings aren't kept here, since nothing uses them. To run it again, get commit 41c1a98 and run this in [`results/reader/frozen/`](https://github.com/nolanyang27/baseline/tree/41c1a98/results/reader/frozen):

```
node final.js weights.js ../summaries.json ../rules-read.json out.json
```

No person has reviewed the key or the marks. The summaries are shared under CC BY licenses, with each paper's title, journal and DOI in the file. Only the HTML tags were taken out.
