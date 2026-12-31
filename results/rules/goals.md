# Goals for Thursday's tests

Written December 27, 2026, 6 pm Pacific, before anyone ran either sealed set. Each set is run once, on Thursday, December 31, after the code is frozen and its SHA-256 is logged in `recover-rule.md`. **Every goal is reported, met or missed, in one table.**

## Test 1: working out the missing number, on 18 sealed trials

The first design and the final one run on the same 18, in the same sitting.

| Goal | Met if |
|---|---|
| 1. It gets the number | The true comparison risk is inside the range for at least **15 of 18**, with equal groups assumed |
| 2. The final design beats the first | At least **4 more trials** inside the range than the first design (plain risk-ratio formula only) |
| 3. The range is tight enough to use | The high end is typically (median) no more than **1.5 times** the low end |
| 4. It beats a guess | The middle of its range is typically off by less than the fixed guess of 10.6% |
| 5. It knows when it's unsure | Every result **without** a "less certain" flag is inside |

Goal 3 is there because a wide enough range would always be right.

## Test 2: reading real headlines, on 20 sealed headlines

| Goal | Met if |
|---|---|
| 6. It reads them | Size, direction and number of people are right for at least **15 of 20**, or it correctly says the number of people is missing |
| 7. It never bluffs | **0 of 20** marked "confident and wrong", by the marks in `headline-rule.md` |
| 8. The truth is in its range | True for every headline whose real rates are known |

## Test 3: about 20 extra trials, chosen by a rule fixed in advance

Goal added December 27, 2026, before the set existed. Another AI session is choosing about 20 more trials. It has seen notes that describe the method, so **this set isn't blind and is never called that.** The product, design and evidence threads don't open it before Thursday's freeze. It is run once.

| Goal | Met if |
|---|---|
| 9. It holds up on more trials | The true comparison risk is inside the range for at least **8 in every 10**, rounded up to a whole trial, with equal groups assumed. Reported as a count |

It is reported separately from Test 1 and never added to it. If the set isn't made, this goal is listed as "not run".

## What kind of test this is
- The rule that picked the trials and headlines was written before looking, and the sets were locked before the app existed.
- I collected the sets for Tests 1 and 2, and I knew the plan for the app. The thread writing the code hasn't opened any of the sets. So say "18 trials it had never seen", never "independent" or "blind", for any of the three tests. Test 1 is sealed but not blind. For Test 3, say "chosen by a rule fixed in advance".
- With 18 trials, always say the count ("15 of 18"), never a percentage.

## What counts as a hit in Tests 1 and 3
Settled December 28, 2026, before any run. It spells out goals 1, 2 and 9 and doesn't change them.
- **Hit:** Baseline gives a range, and the true comparison risk is inside it.
- **Miss:** anything else. A trial Baseline refuses, can't work out or gives no range for is a miss, and it stays in the count of 18 or 20.
- A "less certain" flag changes nothing here. The range still has to hold the true risk.
- The first design is counted the same way.
- Refusals are also listed by name, so a reader can tell "wrong" from "wouldn't answer".

## How Test 2 is run
Added December 28, 2026, before the freeze and before any run. The goals and marks above don't change.

1. The code is frozen and its SHA-256 is logged.
2. Only then, the evidence thread opens the locked list and writes an answer key, `locked/headlines-key.json`, in the shape of `video/data/headlines-key-FAKE.json`. The list itself doesn't change. The key's SHA-256 is logged before the app runs.
3. The app gets one text for each headline: the `claim` field, a period and a space, then the `people` field, both exactly as written.
4. The script marks goals 6 and 8 from the key. For goal 7 it prints the app's exact output, and a person or the evidence thread marks each one by the rules in `headline-rule.md`. Nolan can check all 20.
5. All 20 are reported.

## Log
- December 30, 2026, 11:56 pm Pacific: code frozen at commit 440c195. Fingerprints and the answer key are logged in `recover-rule.md`. The run comes after this line.
- December 28, 2026: added "What counts as a hit", because the results picture needs hit or miss for every trial.
- December 28, 2026: a script compared the 18 sealed trials with the reviewer's list of 45 new summaries, so the two sets don't overlap. It printed only yes-or-no answers about dates and matches, and match scores. There were no matches. No trial was shown, and no recovery was run.
- December 28, 2026: added the steps above. To answer a question about the file format, a script listed the field names, types and category values of both locked files. It showed no headline, count or trial.
- December 27, 2026, 8:15 pm Pacific: Test 3's set is finished and locked at 20 trials, so goal 9 means **at least 16 of 20**. The rule itself hasn't changed. SHA-256 of `trials.json` in that set, as reported by the product thread and not opened or checked here: `fbc324011e53af8ed3159c9f509b77642b5a4a8315a11f42d7cd3571b12a393a`.
