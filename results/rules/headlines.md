# How the test headlines are chosen

Written December 27, 2026, before any headline was looked at. Changes made after that go in the log at the bottom, with the reason.

## Where they come from
Four kinds of source, five headlines from each, 20 in all.

| | Kind | First choice |
|---|---|---|
| A | Journal publisher | BMJ Group newsroom |
| B | Medical society | American Heart Association newsroom |
| C | University press releases, republished | ScienceDaily, Health & Medicine |
| D | General news | The Guardian, health or medical research |

If a source can't be opened as a dated list, use the next one on this reserve list, in order: JAMA Network For The Media, EurekAlert, Medical Xpress, The Lancet press releases. Record the swap.

## Which ones
Start at December 26, 2026 and go backward in date order. Take the first five that qualify. Never skip one that qualifies, and never pick one because it suits the app.

It qualifies if the headline, the line under it or the first three paragraphs give a **relative** change or difference in a health outcome between groups of people: a percentage ("50% lower risk"), a multiple ("twice as likely") or words such as "halves".

It doesn't qualify if it is about animals or cells, a trend over time with no comparison group, test accuracy, an opinion piece, or a study already on the list.

## What is recorded
Link, date, the claim in short form, study type, study size as the page gives it, and where the baseline risk appears:
- **top**: in the headline, the line under it or the first three paragraphs
- **lower**: further down the same page
- **no**: not on the page

"Baseline risk" means how often the outcome happened in the comparison group, as a percentage, a rate or counts. An absolute difference alone is noted but doesn't count.

## How the app will be marked, decided before it exists
1. **Reads it:** the app picks up the right size and direction of change and the right number of people.
2. **Contains the truth:** where the real counts are known, the real result falls inside the range the app shows.
3. **Knows its limits:** if the claim isn't a comparison of risk between two groups, or the groups are far from equal, the app says so instead of showing a confident range.
Every headline is reported, with misses. No headline is dropped because the app does badly on it.

## Log
- **Dec 27, source A.** The first BMJ address wouldn't open, but the BMJ Group media hub did, with dates. Used that. No change to the rule.
- **Dec 27, source D.** The Guardian blocks our reader. The reserve list had no other general news source, which was an oversight, so these were added before opening any of them: UPI Health News, then HealthDay. (The Medical Xpress, NBC and CNN front pages were opened first and had no usable dates.)
- **Dec 27, a word pinned down.** "Comparison between groups" includes one group compared with another inside a single study, such as most active against least active.
- **Dec 27, the main change, made partway through collecting.** After about 40 BMJ Group releases, only one gave its relative number in the first three paragraphs; most give it further down. So for all four sources the relative number may now appear **anywhere on the page**, and every source was gone through again from December 26. Where it appears is recorded. The claim used is the one in the headline or top lines if there is one, otherwise the first main result on the page. The app didn't exist yet, so this couldn't have been done to flatter it.
- **Dec 27, spelled out.** The page has to report results from a study. Guidelines, advice pages and awards don't count.
- **Dec 27, how rule 3 is marked, decided before the app exists.** Each headline gets one of three marks, reported separately. *Says so*: the app tells the user the claim isn't a two-group comparison of risk, or lacks a number it needs. *States its assumption*: the groups were unequal or the result adjusted, the words didn't say so, and the app shows its equal-groups assumption beside the result where people can change it. *Confident and wrong*: neither. The first two pass. The third fails.
- **Dec 27, how rule 2 is marked.** It applies only where the page or paper gives a rate for both groups. It passes if one of the app's results has both rates matching the published ones after rounding.
- **Dec 27, source B gap.** The heart association's saved list pages didn't overlap between November 2 and 9, so its releases from November 7 to 9 were found by search. One could be missing.
- **Dec 27, source D pages.** HealthDay's own text wouldn't open for some stories. Two were read on Drugs.com, which reprints them, and two from another page about the same study. Each is noted.
- **Dec 27, locked.** The list is in `locked/headlines.json`. Its fingerprint (SHA-256) is below, so anyone can check it didn't change before the test.
  `9069f88831ab6ad28c6031c738b9b4e199d141a9ff31c757dedc99da40ff96af`
