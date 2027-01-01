# How often is the interval there when the starting risk isn't?

Of 100 trial summaries that print a ratio and a 95% interval, **49 don't say how common the problem was in the comparison group.** Baseline could be used on 28 of those 49.

That's half of a narrow group. [An older study](https://pmc.ncbi.nlm.nih.gov/articles/PMC10570208) found that only 26.4% of trial summaries with a test printed an interval at all.

| Of the 100 | Count |
|---|---|
| Starting risk given | 51 |
| Starting risk not given | 49 |
| A rate per person-year instead of a share | 0 |

| Of the 49 | Count |
|---|---|
| Baseline could be used | 28 |
| of those, the interval includes no difference, so Baseline gives no number helped | 4 |
| Group sizes missing | 16 |
| Interval printed to one decimal | 3 |
| Whole clinics put in groups, with a total printed | 1 |
| The ratio doesn't sit where its interval says it should | 1 |
| No free full paper listed on PubMed as of January 1, 2027 | 19 |

Of the 28 where Baseline could be used, 12 had no free full paper listed. Some papers become free later.

## What this doesn't show
- It doesn't show that Baseline's answers are right on these. None were checked against the papers.
- It says nothing about news stories.
- Three of the 49 give the risk away to a reader who does some algebra: two print the absolute reduction beside the ratio (places 9 and 107), and one prints the total number of cases (place 139). The rule counts them as not given. Without them it's 46, and Baseline could be used on 27.
- 38 of the 49 print a hazard ratio. The summaries are all from June 2026, and they aren't a random sample.

## How it was done
The [rule](../rules/interval-rule.md) was written before any search was run and made stricter before any summary was read. The sample is the first 100 that qualified, in PubMed number order: the first 142 of 243 from June 2026, with 42 passed over. After the first marking, every mark was checked against its summary a second time. That changed no mark on the starting risk, but the second look could see the first, so it isn't an independent check. No person has reviewed the marks.

[marks.csv](marks.csv) has every mark with the words it rests on. A program checked that those words and numbers are in the summary, ran Baseline's engine on the ones with group sizes, added the free-paper column and counted.

## Close calls
Passed over:
- Scores and scales, where the odds ratio isn't about a yes or no: places 53, 71, 97, 102 and 135.
- Comparisons of groups that weren't the randomized ones: places 46, 88 and 126.
- Patients compared with themselves, before and after: place 129.
- Interval not called a 95% interval: place 38.
- People rating photographs: place 8.
- Pooled trials: places 36, 52 and 128.

Kept in:
- Follow-up papers and subgroups of one randomized trial, using the first ratio that fits.
- Two papers whose first ratio repeats the trial's earlier result (places 23 and 69).
- Place 142, where wards switched over time but the patients in each period were different people.
