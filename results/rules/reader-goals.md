# The study reader: goals, written before its one run

Written January 1, 2027. The reader was frozen first. Its test summaries were picked by a rule fixed in advance and have stayed closed since.

## What is tested

A small neural network, trained from scratch, reads a pasted study summary. It marks each ratio, its type, its 95% interval, and the sizes of the two groups. Baseline's arithmetic then checks the numbers, and the reader asks the visitor for anything it isn't sure of.

**The test:** 60 summaries of randomized trials, first published in August and September 2026. They print 149 results, and 51 of those also print both group sizes. Everything the network learned from was published before July 2026.

## The marks

- **Read in full:** ratio, interval, type and both group sizes match the key.
- **Asked:** ratio, interval and type match, and the reader leaves the sizes to the visitor.
- **Wrong:** anything shown without asking that doesn't match the key, or a result that isn't in the key.
- **Missed:** nothing shown for that result.

## The goals

1. Wrong: 8 at most.
2. Read in full: at least 24 of the 51 that print both sizes.
3. Ratio, interval and type right (read in full or asked): at least 140 of 149.
4. Beats plain rules. The rival is a reader built from written rules, with the same arithmetic and no network, in 192 settings. The network must read at least 1.5 times as many results in full as any of those settings that makes no more mistakes than it does.
5. The arithmetic matters: with it turned off, the reader gets more wrong.

The reader goes on the site only if it meets goals 1, 2 and 4. It runs once. Every goal is published, met or missed.

## On the practice summaries

The cutoffs and the rules were tuned on 134 practice summaries with 288 results, 110 of them with both sizes. There the reader read 61 in full, asked about 221, got 5 wrong and missed 1. That isn't a test result.

No person has reviewed the marks in the practice sets or the key.

## Frozen files (SHA-256)

```
33fdb3dfacdfe5d87476889cce1a86fa44ccf98a3805a62cc5588958f1caa961  net.js
81f89cd9885602f1d843693c1528cafef4e034cba6f5b520b3ab9c5c460cbf27  reader.js
bef0316b9533f1e56ef470d918e806a643d20790aad27655bcf701623408bab0  weights.js
3e69e0841783e451bc0ceee5243935c6f4d49cbb73faf7caa6354d545245da5a  score.js
d89d1c2cf335b7c2fc0cab398613e80cb12864de153d4a83af28c17af256111d  final.js
f519422343295f0b7d31bde053e8210e16b7cf9369e72a5c59da958b7a5b6a37  plain rules: rival.py
6136e736534a201134b17ddea445a7a12af099d5152905a115d49792bf17d412  plain rules: teach.py
15308ae8afdb63b3758eb76e2fe0045077ca5e1cfac64a8b279a19858f9ef082  plain rules: text.py
17f0ad02deb343b8c065d105d51f234a0f744883a2cb3fec02c7056e3c888425  plain rules: build.py
6c2c3c1da96ca2b56da5ea71a9cee5db4886ee403d2a79996d8302212b99fd86  plain rules: synth.py
2e5b618bfefbead13ec100f0408feb25108fb92fb2baef41799979dd08e4be2b  the key and the 60 summaries
bc875f3fadc351dd8d45b25b5d735d90882ae854db67294af5d24879b445bd0f  the rule that picked them
```
