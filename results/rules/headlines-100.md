# How the 100 headlines are picked

Written on January 1, 2027, before any headline was collected. The list is for one test of how Baseline reads ordinary health headlines. Nothing below changes once collecting starts.

## Sites

Five news sites that cover health research, always in this order:

1. HealthDay (healthday.com), consumer stories only, whose addresses begin healthday.com/health-news/
2. StudyFinds (studyfinds.com)
3. PsyPost (psypost.org)
4. KFF Health News (kffhealthnews.org)
5. Futurity (futurity.org)

On January 1, 2027, each site's robots.txt allowed automated reading of its stories, its pages opened without a block, and no posted terms that forbid automated reading were found. Many larger sites were left out because they block or forbid it, including the BBC, the Guardian, Reuters, AP, CNN, CBS News, NBC News, the Daily Mail, Medical News Today, ScienceAlert and SciTechDaily. So the result speaks only for sites that specialize in health and research news, not for all news.

## Dates and order

- Headlines published from January 1, 2020 to October 31, 2026. November and December 2026 are left out because Baseline's earlier set of 20 health stories came from those months, and the headline reader may have been adjusted on some of them.
- Start at October 31, 2026 and go back one day at a time.
- Within a day, take the sites in the order above. Within a site, take the newest story first. If two have the same time, take them in alphabetical order by web address.
- The day is the one the site gives. For HealthDay it's the date of the daily list in its sitemap, and for the others the publication date on the story.
- Each site gives at most 20, so one site's style doesn't decide the result. Once a site reaches 20, its later headlines are passed over.
- Stop at 100, which means 20 from every site. If a site runs out of dates before 20, its number is reported and no other site fills the gap, so the total can be under 100.

## What gets in

The headline is the title at the top of the story, word for word. It gets in only if its own words, without the story, do both of these:

1. They're about people's health: an illness, injury, death, symptom, pregnancy, mental health, or a body measurement tied to health, such as weight, blood pressure or sleep.
2. They give a size for how much that is raised, lowered or different. A size is a percentage, a fraction, a multiple (such as "double", "halves" or "three times"), or a number of people, years, pounds, points or similar.

To find these, every headline in order is first checked for a digit or a number word: one to twenty, the tens, hundred, thousand, million, billion, dozen, half, halve, third, quarter, fifth, tenth, double, triple, quadruple, twice, thrice, fold, times, percent, and their other forms. Headlines without any are skipped. The rest are read one at a time.

## What gets skipped, and why

- **No number, or only words like "sharply" or "slightly".** There's no size to read.
- **A number that isn't the size of the change or difference**, such as a dose, an age, a length of time, a count of studies or people studied, or a list ("7 foods"). It isn't a health effect.
- **A plain share or count with nothing compared**, such as "1 in 5 adults have asthma". It gives no change or difference.
- **A size that's only about money, staffing, opinions, animals or lab cells.** It isn't a person's health.
- **Videos, podcasts, quizzes, sponsored posts and daily roundups.** They aren't news stories with their own headline.
- **The same words a second time on any site.** The first one stays. Two different headlines about the same study both stay.
- **A page that won't open.** It's logged, and nothing takes its place out of order.

A headline is never skipped for being vague, odd, hard to read or badly written. If it's unclear whether a headline meets the two conditions, it gets in.

## What gets written down

For each: the exact words, site, date, link, and three marks made from the headline alone.

- **Direction:** raises, lowers or unclear. This is what the headline says happens to the health outcome or measurement, not whether that's good or bad.
- **Size:** the number and its unit, as the headline gives it. If there are several, the first one tied to the health outcome is the main size and the others are listed. "Up to" and "at least" are kept.
- **Kind:** *risk* is a chance or rate of a health outcome that differs between groups, or with and without something. *Trend* is a change over time in a whole population. *Amount* is a change or difference in something measured, such as weight, years or a score. If more than one fits, or none does, the kind is unclear.

Unclear ones stay in and are marked unclear. No headline is swapped for another. Every headline is marked twice, the second time without looking at the first marks. If the two differ and the definitions above don't settle it, the mark is unclear. No person has reviewed the marks.

Headlines that had a number and were skipped are logged with the reason.

## Keeping it closed

The list, the log and any counts by type stay closed until the headline reader is frozen and its commit is public. The list's SHA-256 is recorded before that. After it's handed over, any headline that was already used to build or test Baseline is marked, and the result is given with and without those.

## Seen beforehand

While checking which sites could be read, a few headlines showed up in page addresses and menus. One was from a listed site, HealthDay, and it was noticed before this rule was written. No headline was read in order to choose the sites, dates or limits.

The headlines are collected apart from the work on the reader, without opening its code, its rules or the live site. Some general project notes about it had been seen, though, so this set is not blind. Those notes said that:

- it asks when the direction or the figure isn't clear;
- it was rebuilt after rounds of made-up headlines;
- an earlier test read 15 of 20 headlines right, with one confident and wrong;
- the app opens with a made-up headline about a 50% change, whose wording was also seen.
