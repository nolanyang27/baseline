# Download note

Made by a program from PubMed's data service (esearch, efetch). Nothing was read, sorted or marked.
Rule: interval-rule.md as first written at 07:59 UTC, before the changes in its log, SHA-256 cb043b01e395442df32c1a2daf4fbaffcf93bd60d8d1e26d34ae2920a46b3129
That first version wasn't kept, so nobody can match this fingerprint. The rule's log says what changed.

- List fetched 2027-01-01 08:00:17 UTC, saved and hashed 2027-01-01 08:00:19 UTC, before any abstract was downloaded.
- pmids.txt: 512 PMIDs, lowest first within each month, June then July, repeats removed. SHA-256 cd41aeac6028787d9c9199b54db7ff230dfe02e7c7d8f27cb12f0c4ed9ce3c0b
- abstracts.jsonl: first 300 of the list, in that order; 300 returned, 0 missing, 0 with no abstract text. SHA-256 915066c225d505a9810bcddbdf880fff6a50bdab28724954f8793614197ecb03
- free.txt: 187 of those 300 are in the same query with AND "free full text"[sb]. SHA-256 c5a01f49e0b3c5b3737d109c17a994ee5cda9f49e243574ac2f24db151e19152

Query (243 results, 157 with the free full text filter):

    randomized controlled trial[pt] AND ("relative risk"[tiab] OR "risk ratio"[tiab] OR "odds ratio"[tiab] OR "hazard ratio"[tiab] OR "rate ratio"[tiab]) AND ("95% CI"[tiab] OR "confidence interval"[tiab]) AND english[la] AND hasabstract AND 2026/06/01:2026/06/30[dp]

PubMed read it as:

    "randomized controlled trial"[Publication Type] AND ("relative risk"[Title/Abstract] OR "risk ratio"[Title/Abstract] OR "odds ratio"[Title/Abstract] OR "hazard ratio"[Title/Abstract] OR "rate ratio"[Title/Abstract]) AND ("95 ci"[Title/Abstract] OR "confidence interval"[Title/Abstract]) AND "english"[Language] AND "hasabstract"[All Fields] AND 2026/06/01:2026/06/30[Date - Publication]

Query (284 results, 182 with the free full text filter):

    randomized controlled trial[pt] AND ("relative risk"[tiab] OR "risk ratio"[tiab] OR "odds ratio"[tiab] OR "hazard ratio"[tiab] OR "rate ratio"[tiab]) AND ("95% CI"[tiab] OR "confidence interval"[tiab]) AND english[la] AND hasabstract AND 2026/07/01:2026/07/31[dp]

PubMed read it as:

    "randomized controlled trial"[Publication Type] AND ("relative risk"[Title/Abstract] OR "risk ratio"[Title/Abstract] OR "odds ratio"[Title/Abstract] OR "hazard ratio"[Title/Abstract] OR "rate ratio"[Title/Abstract]) AND ("95 ci"[Title/Abstract] OR "confidence interval"[Title/Abstract]) AND "english"[Language] AND "hasabstract"[All Fields] AND 2026/07/01:2026/07/31[Date - Publication]


The summaries themselves aren't copied here, because they belong to their publishers. Each one is on PubMed under its number.
