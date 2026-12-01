# Library sources

Checked 2026-12-01 by the content lead.

## Result in one line

**No source could be opened.** Every `WebFetch` failed at DNS before reaching the host. Under brief rule 1, every claim that was `VER` in the source table is therefore `UNV` in the library. The source URL stays attached to the benefit as "where to check", but the tag does not say it was checked. Nothing here was confirmed from memory.

Exact error returned for every host (the tool said the host is outside this session's allowed network domains):

`getaddrinfo ENOTFOUND <host>. In this cloud session a host fails to resolve like this when it is outside the session's allowed network domains, or does not exist.`

Hosts that need allowing before a re-check: `pmc.ncbi.nlm.nih.gov`, `pubmed.ncbi.nlm.nih.gov`, `jnm.snmjournals.org`, `academic.oup.com`, `www.nber.org`, `stumppi.fi`. Not yet tried (no exact URL known, and the tool said to stop after repeated DNS failures): health.harvard.edu, psychologytoday.com, recoveryanswers.org, mayoclinic.org. `WebSearch` was not used: it returns titles and links only, so it cannot confirm what a page says.

## Per source

Page text quoted: none, because no page opened.

| # | Source | Opened | Page says | Benefit ids | Verdict |
|---|---|---|---|---|---|
| 1 | https://pmc.ncbi.nlm.nih.gov/articles/PMC2796827 | 2026-12-01, failed | could not open: getaddrinfo ENOTFOUND pmc.ncbi.nlm.nih.gov | nic-peak | downgraded to UNV |
| 2 | https://jnm.snmjournals.org/content/48/11/1829.short | 2026-12-01, failed | could not open: getaddrinfo ENOTFOUND jnm.snmjournals.org | nic-normal | downgraded to UNV; reworded as "reported ... toward normal by about three to four weeks" |
| 3 | Mayo Clinic News Network, "Smokers' brains change in response to high levels of nicotine" | not tried, no exact URL | n/a | nic-cue | downgraded to UNV, no source link attached |
| 4 | https://pubmed.ncbi.nlm.nih.gov/21747398 | 2026-12-01, failed | could not open: getaddrinfo ENOTFOUND pubmed.ncbi.nlm.nih.gov | can-cb1 | downgraded to UNV |
| 5 | https://pmc.ncbi.nlm.nih.gov/articles/PMC4742341 | 2026-12-01, failed | could not open: getaddrinfo ENOTFOUND pmc.ncbi.nlm.nih.gov | can-early | downgraded to UNV |
| 6 | https://pubmed.ncbi.nlm.nih.gov/23072363 | 2026-12-01, failed | could not open: getaddrinfo ENOTFOUND pubmed.ncbi.nlm.nih.gov | alc-brain-gm | downgraded to UNV; text keeps "dependent drinkers" and "not tested in light drinkers" |
| 7 | recoveryanswers.org (cortical thickness study) | not tried, no exact URL | n/a | alc-brain-long | downgraded to UNV, no source link attached |
| 8 | https://academic.oup.com/pnasnexus/article/4/2/pgaf017/8016017 | 2026-12-01, failed | could not open: getaddrinfo ENOTFOUND academic.oup.com | pho-study | downgraded to UNV; the "91%" figure was dropped from the text, replaced with "most people" |
| 9 | https://pubmed.ncbi.nlm.nih.gov/35512731 | 2026-12-01, failed | could not open: getaddrinfo ENOTFOUND pubmed.ncbi.nlm.nih.gov | soc-week | downgraded to UNV |
| 10 | https://www.nber.org/papers/w33697 | 2026-12-01, failed | could not open: getaddrinfo ENOTFOUND www.nber.org | soc-six | downgraded to UNV |
| 11 | health.harvard.edu, dopamine fasting (2020) | not tried, no exact URL | n/a | gen-dopamine-fasting | downgraded to UNV |
| 12 | Psychology Today, "Detoxing from dopamine" (2025) | not tried, no exact URL | n/a | gen-30day (P), gen-lembke | `gen-30day` is `P` (owner's working window); `gen-lembke` is UNV, worded "has been reported to suggest" |
| 13 | https://stumppi.fi (phone 0800 148 484, hours) | 2026-12-01, failed | could not open: getaddrinfo ENOTFOUND stumppi.fi | support line in nicotine.json | hours stay `UNV`; phone and URL are from the brief, not confirmed today |

## Not sourced (INF)

Sleep, mornings, mood, money, time, social, work, joy, self and body items are `INF`. No source was opened for any of them. The phone and social-media studies (rows 8 to 10) may support time-use and social claims. That is for a re-check when the hosts are reachable.

Gaming has no receptor-level source. Note `gam-note-expect` says so and is `INF`.

## To do when hosts are allowed

1. Open rows 1 to 13, quote what each page says in the "Page says" column.
2. Restore `VER` only where the page supports the wording. Reword or keep `UNV` otherwise.
3. Look up exact URLs for rows 3, 7, 11, 12.
4. Check Stumppi hours and the phone number on stumppi.fi.
