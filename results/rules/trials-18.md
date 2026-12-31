# Trials for testing the recovery trick

Written December 27, 2026, before collecting. Baseline tries to work out the comparison group's risk from a study's ratio, 95% interval and total people. This set tests that on published trials.

**Goes in** if all are true:
1. A randomized trial in people. Two groups, or two named groups of a larger trial if the summary gives a ratio for that pair.
2. The summary gives a risk ratio, hazard ratio or rate ratio with a 95% interval, or a percent cut with one. A percent cut is turned into a ratio (28%, 17 to 38, becomes 0.72, 0.62 to 0.83).
3. Both groups' counts and sizes for that same outcome are published and I could read them. A percentage with a size counts only if it fixes the count to within 1%.

**Which result:** the main outcome. If it doesn't qualify, the first one in the summary that does. One result per trial.

**Stays out:** odds ratios, "per unit" ratios, repeat events counted more than once, people randomized in clusters, and equivalence tests with intervals that aren't 95% (95.0x% is fine).

**Which trials:** a list of 40 named trials, written first and locked in `locked/recover-candidates.md` (SHA-256 `e55776c0a9fe8e8ea5da73f0ef7cfd4b9d0b78e1fa2a2625e82a054c16b0c1a3`). Every one is looked up and every one that qualifies goes in, whether or not the trick would work on it. **I don't run the recovery rule on any trial while collecting.** Any trial left out is logged with the reason. If fewer than 20 qualify, I write a second list before looking.

**Open or sealed**
- Open: the five in `trials.json`, and any in `half.json` that qualify, because the product thread has already seen their counts.
- The new ones: sort by the SHA-256 of "baseline-recover:" plus the trial's id. The 1st, 3rd, 5th and so on are open (`recover.json`). The rest are sealed (`locked/recover-sealed.json`), hashed here, and used once on Thursday.

**What it is:** well-known trials, mostly large, picked from memory. It is **not** a random sample. Report counts, with the misses, and never "works 9 times in 10".

## Log
All on December 27, 2026.

- **Result.** 37 of the 40 named trials qualified, so no second list was needed. 19 are open and 18 sealed. With 12 trials the product thread had already seen, `recover.json` holds **31** and `locked/recover-sealed.json` holds **18**. Sealed file's SHA-256: `6fe42ba18d0881b9acdd18193ba834c4ebc0fc7b561eded755b252b9d83390b3`.
- **Named trials left out.** Magpie: counts not on any page I could open, and its rounded percentages don't fix them. CLOTS 3: the summary gives an odds ratio. AMPLIFY-EXT: the summary gives a difference in percentage points, not a ratio.
- **From `trials.json` and `half.json`.** In: all five known trials, plus csection, beam, kisumu, rakai, jupiter, fit-spine and lambda. Out: mbct (interval isn't in the summary), ercp (none given), shingles (not in the summary), p1 (I only read the interval in a later review), capita (a 95.2% interval), molnupiravir (no interval for the ratio), fit-hip (one result per trial).
- **Bayesian intervals.** The rule said "a 95% interval" and didn't mention these. Pfizer and lambda have them. Both stay in the open half and are labeled.
- **Named outcome.** Where the locked list named an outcome (for example a certain cause of death), I used that one instead of the main outcome. This differs from "the main outcome" above, and each case is noted in the entry.
- **Beam and jupiter** use the main outcome here, so their counts differ from `half.json`.
- **Counts and sizes from a second source, or worked out from percentages,** are noted in the entry.
- **One check while collecting:** that the plain counts roughly match the printed ratio, to catch copying mistakes. In 7 of the 49 they differ by more than 3%, which is expected with adjusted or time-based ratios. All 7 stayed in. The recovery rule wasn't run.
- **How I read them:** through a web reader that summarizes pages, so a misread number is possible.
- **What sealing can and can't do.** These trials are famous, and an AI model may remember their counts from training. The seal stops the rule being adjusted to fit them. It doesn't make them unknown. A recovery rule that is only arithmetic can't use a memory, so the code must hold no trial data except what is typed in.

## How the sealed 18 will be marked
Written December 27, 2026, before anyone ran the recovery rule on them.

- **What the app gets:** ratio, low, high and total people. Nothing else. Equal groups are assumed.
- **Pass:** the true risk in the comparison group, unrounded (`c / nc`), is inside the unrounded range the app works out.
- **Also reported:** the typical (median) error of the middle of the range, beside one fixed guess of 10.6% for every trial. The product thread chose 10.6% as the best single guess on the open set.
- **One run,** Thursday, December 31, after the code is frozen. Every trial is listed, and every miss.
- **The rule is frozen first.** The final version of the recovery code gets a fingerprint in this file before the sealed set is opened.
- **How to say it:** "The rule was changed using 31 open trials, then run once on 18 it hadn't seen." The open-set result is never quoted as a test.
- **History, for honesty:** the first rule got 18 of 31 open trials, because it used only the formula for plain risk ratios. The product thread then added the one for rates over time, and got 29 of 31. The misses were RECOVERY and Rakai.
- **Why Rakai misses:** its paper used exact intervals, which are wider than the standard formula gives. With 22 and 45 infections, the exact method gives 0.284 to 0.844, matching the published 0.28 to 0.84; the standard one gives 0.29 to 0.82. Wider looks like fewer events, so the recovered risk is too low. Nothing was changed because of this.
- **Formulas:** risk ratio, [Cochrane Handbook, supplement to chapter 10](https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/technical-supplement-chapter-10-statistical-algorithms). Over time, [Tierney and others, 2007](https://pmc.ncbi.nlm.nih.gov/articles/PMC1920534), equations 3, 4, 10 and 11. A similar idea is known for odds ratios: Di Pietrantonj, 2006 (doi 10.1002/sim.2287; not opened), with a caution by [Veroniki and others, 2013](https://eric.ed.gov/?id=EJ1108989).

## Extra lines for the report
Added late on December 27, 2026, after the open 31 were seen and before the sealed 18 were run. They sit beside the main result and never replace it.

1. **"Less certain" flag.** A result gets it if any of these is true:
   - the printed text says "adjusted"
   - fewer than 100 people had the outcome, **both groups together**, at the low end of the range
   - the middle of the interval (the square root of low times high) can't round to the printed ratio, once rounding of all three is allowed for

   For the sealed 18, inside or outside is reported separately for flagged and unflagged trials. The product thread set these thresholds after seeing the open trials, so what they do there isn't a test: 7 of 31 flagged, both misses among them, all 24 others inside.
2. **A second run with each trial's real group sizes.** On the open set that gives 30 of 31, with Rakai still missing.

**Rechecked separately.** I wrote my own throwaway version from the description in the product spec and ran it on the open set only. It gave the same 29 of 31, the same two misses, the same 7 flags and the same 30 of 31.

**What the flag can't catch:** a study that doesn't say in its summary that it adjusted its result.

**Goals and the first design.** The goals for Thursday are in `test-goals.md`, written before any run on the sealed set. The first design (plain risk-ratio formula only) runs on the same 18, in the same sitting.

## Frozen for the one run
Logged December 30, 2026, 11:56 pm Pacific (December 31, 07:56 UTC), before any sealed file was opened for the run. I worked out each fingerprint myself from a fresh copy of the public repository at commit `440c195ec9106017c94c74f7281770536eae9fb5`, and they match the ones the product thread sent.

| File | SHA-256 |
|---|---|
| `js/recover.js` | `327b45f796cf891fe832d70096f61619c885ca156c97edbf887ead440ed00f67` |
| `js/parse.js` | `9d82ab056a3d9501c560ab2dd46b2e115c6c7c6a078aeab0c27827a2586c493e` |
| `js/count.js` | `5c0844a7836e3f4c6ad3da57a4e351b311b3dee803f6eb6fbe6bd5284b99aac4` |
| `tests/recover-v1.js`, the first design | `04687cc66fe6c93605d81508d6ee6f3fa75ba7d9eb5294b46a157a3cf0dd2b38` |
| `tests/final.js`, before the key's fingerprint is added | `71d8c34b16b79443ef96a7e740b88722df3bf38d03eae4889967321f2c165920` |

Sealed files, unchanged since December 27: `headlines.json` `9069f88831ab6ad28c6031c738b9b4e199d141a9ff31c757dedc99da40ff96af`, `recover-sealed.json` `6fe42ba18d0881b9acdd18193ba834c4ebc0fc7b561eded755b252b9d83390b3`.

## The answer key for the 20 headlines
Written December 30, 2026, 11:56 pm Pacific (07:56 UTC), after the code was frozen and logged above, from the locked list alone. No headline was run through Baseline first. The same AI thread collected the list, knows the app and wrote the key, so it isn't blind.

`locked/headlines-key.json`: `bcc3c94ae28f6479c8708ea74a9744277ca3690e43945c5b2e13236fdfab7562`

Judgment calls, made before the run:
- "Double", "twice" and "2 times" mean 100% higher. "3 times" means 200% higher. "1.25 times" means 25% higher.
- **Not a comparison of risk between two groups,** so the app should decline: A1 and D4 (change per unit of something), C1 (share of time, not people), D2 (odds, per step of a blood measure).
- A3 is a death rate over time in two groups. It stays in as a comparison Baseline should read.
- B3 is a good outcome that went up. It's still a share of people in two groups, so it stays in.
- **No number of people on the page:** C4, D1, D3. The app should say so.
- **Real rates known for both groups,** used for goal 8: A4, B1, B2, B3, C2, C5. C2 and C5 stay in even though their two published rates don't give the headline's percentage.
- "Almost 7%" and "nearly 5%" in A4 are taken as 7% and 5%.
