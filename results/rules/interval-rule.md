# How often is the interval there when the starting risk isn't?

Rule written January 1, 2027, 07:59 UTC, before any search was run or any summary was read for it. Changes go in the log at the bottom.

## The question
Baseline helps when a study's free summary (its abstract) prints a 95% interval but not how common the problem was in the comparison group. How often does that happen? And when it does, can a reader open the full paper for free?

## Where the summaries come from
PubMed, exact query:

    randomized controlled trial[pt] AND ("relative risk"[tiab] OR "risk ratio"[tiab] OR "odds ratio"[tiab] OR "hazard ratio"[tiab] OR "rate ratio"[tiab]) AND ("95% CI"[tiab] OR "confidence interval"[tiab]) AND english[la] AND hasabstract AND 2026/06/01:2026/06/30[dp]

PMID, lowest first. The full list is saved and hashed before any summary is read. If June runs out, July follows.

## Which ones count
Go down the list until 100 qualify. A summary qualifies if:
1. it reports a randomized trial with two or more groups of different people (not a protocol, a pooled analysis, or a study that only observes), and
2. it prints a relative risk, risk ratio, hazard ratio or odds ratio with a 95% interval, comparing randomized groups on a yes/no outcome, including time until an event.

**One result per summary:** the first one that fits 2, in the order printed.

## What gets marked, from the summary's text alone
- **Risk given:** the summary gives away the comparison group's share with that outcome. That means a percentage, a count with a group size printed anywhere, a percentage without the event at a set time, a count alone when the two groups are equal and a total is printed, or the treated group's share with the plain difference between the groups.
- **Rate only:** a rate per person-year or similar, and no share. Reported separately and not counted as missing. A median time alone isn't a risk or a rate.
- **People given:** the sizes of both groups compared. With exactly two groups, the total is enough. With three or more, both sizes are needed.
- **Baseline could be used:** no risk and no rate given, people given, and Baseline wouldn't refuse it. It refuses whole clinics or schools put in groups, and an interval with both ends printed to one decimal. A rate ratio of event counts doesn't qualify at all.
- **No clear difference:** the interval includes 1. Reported separately, because Baseline gives no number helped there.
- **Free full paper:** PubMed's own "free full text" filter listed it on January 1, 2027. A program sets this.

Every mark comes with the words it rests on. All 100 are marked twice, and any that differ are looked at again and listed.

## What gets reported, whatever it shows
Always "of 100 trial summaries that print a ratio and a 95% interval", beside the older figure that 26.4% of trial summaries with a test printed an interval.
1. How many don't give the starting risk, and how many give a rate only.
2. How many of the ones in 1 could be used in Baseline, and how many of those show no clear difference.
3. How many of the ones in 1 have no free full paper listed on PubMed as of January 1, 2027. Some papers become free later.
Every mark is published, with the words "No person has reviewed the marks."

It says nothing about whether Baseline's answers are right on them, and nothing about news stories.

## Log
- January 1, 2027, 08:02 UTC, before any summary was read: the marking rules above were made stricter and clearer after a second check of the rule. The changes are the two extra ways a risk can be given away, rate only reported separately, group sizes for three or more groups, what Baseline refuses, the "no clear difference" count, the wording for free papers, quotes, and marking twice. The search, the order and the sample size didn't change.
- The June list had 243 entries, so July was added after it, as the rule says. `../interval-count/note.md` has the lists and their fingerprints.
