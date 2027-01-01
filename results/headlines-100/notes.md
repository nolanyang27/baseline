# Notes on the headline list (closed until the reader's frozen commit is public)

Collected January 1, 2027, by results/rules/headlines-100.md, commit 4fa2d268f4ebdf52934dbc2c37791667111498e4.

- **97 headlines, not 100.** HealthDay, StudyFinds, PsyPost and Futurity gave 20 each. KFF Health News ran out of dates at 17, and no other site filled the gap.
- headlines.json has the exact words, site, date, link, final marks, and both rounds of marks. Each title matched the heading on its own page. A mark that differed between rounds is unclear.
- Both rounds were done by the same marker on the same day, the second in a shuffled order. No person has reviewed the marks.
- skipped.csv lists every headline with a number that was passed over before its site reached 20. The reasons there are grouped by word patterns, so some are broad. The choice to skip was made by reading each headline.

How unclear cases were settled, which the rule left open:

- Substance use, violence, IQ, sterilization and childlessness might not count as health, so they got in.
- A number of cases, injuries or deaths got in when the headline tied it to a cause (smoke, a policy, a device, medical errors). A plain count of people ill or dead in an outbreak was skipped, and so was a number of people merely at risk.
- Headlines that doubt or deny a number got in, with the direction marked unclear.
- KFF Health News also publishes in Spanish and the rule doesn't limit the language, so 3 Spanish headlines are in the list. Each is the Spanish version of an English one that's also in it.
- Attributed counts of lives or cases are marked as an amount. Where the count isn't a change, the kind is unclear.
