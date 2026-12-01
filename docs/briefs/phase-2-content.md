# Brief — Phase 2 (content): benefit library

Author: orchestrator. For: content lead, in its own git worktree from `main`.
You own **only** `src/content/library/` and `docs/sources.md`. Touch nothing else. The code lead works in parallel on everything else.
Read first: `CLAUDE.md` (safety rules 2, 4, 6; claim tags), `src/shared/types/schema.ts` (`Benefit`, `LibraryEntry`, `LibraryNote`, `SupportLine`, `LibraryGeneral`: read-only), and the build prompt table below.

## What to produce
- One file per habit: `src/content/library/{alcohol,nicotine,cannabis,gaming,social,phone}.json`. Each must parse as `LibraryEntry`.
- `src/content/library/_general.json`, which must parse as `LibraryGeneral`. It holds facts that apply to every habit.
- `docs/sources.md`: for every source URL, give the date you opened it, what the page actually says (one or two lines, quoted where possible), which benefit ids rely on it, and the verdict: kept VER / downgraded to UNV / replaced.
- A test in `tests/unit/library.test.ts` that loads every file, validates it with the schemas, and also checks:
  - unique ids across all files
  - 10–16 benefits per habit
  - at least 8 of the 10 dimensions per habit
  - every `VER` has an `https` source
  - every `money` item has `amountFormula: "dailySpend×day"` and no invented euro figure in its text
  - `windowEndDay` ≤ 365
  - the nicotine file has a Stumppi support line with `hoursTag` not `VER` unless you confirmed the hours today

## Source table (from an earlier session; tags as found, recheck every VER)

| Habit | Benefit | Window | Tag | Source |
|---|---|---|---|---|
| Nicotine | Week 1 is the hardest; receptor levels peak then normalize | peak d7, normal by ~d21–28 | VER | https://pmc.ncbi.nlm.nih.gov/articles/PMC2796827 ; https://jnm.snmjournals.org/content/48/11/1829.short |
| Nicotine | Cravings tied to situations (cues) can outlast the receptor change | d1–90+ | VER | Mayo Clinic News Network, "Smokers' brains change in response to high levels of nicotine" |
| Cannabis | CB1 receptors in daily users return to normal | ~d28 | VER | https://pubmed.ncbi.nlm.nih.gov/21747398 |
| Cannabis | Part of the CB1 difference closes within days | d2+ | VER | https://pmc.ncbi.nlm.nih.gov/articles/PMC4742341 |
| Alcohol | Partial gray-matter volume recovery begins (studied in dependent drinkers) | d1–14 | VER | https://pubmed.ncbi.nlm.nih.gov/23072363 |
| Alcohol | Recovery continues for months, fastest early | d14–220 | VER | recoveryanswers.org (cortical thickness study, 7.3 months) |
| Alcohol | Better sleep and morning energy for moderate drinkers | d3–14 | INF | — |
| Phone | Blocking mobile internet for 2 weeks improved well-being, mental health and sustained attention; 91% improved on at least one | d1–14 | VER | https://academic.oup.com/pnasnexus/article/4/2/pgaf017/8016017 |
| Social media | A 1-week break improved well-being, depression and anxiety scores | d1–7 | VER | https://pubmed.ncbi.nlm.nih.gov/35512731 |
| Social media | 6 weeks off Facebook/Instagram: small but real mood improvement | d7–42 | VER | https://www.nber.org/papers/w33697 |
| Gaming | No receptor-level data found; expect gains through time and sleep | — | INF | — |
| All | "Dopamine fasting" in the literal sense is not real; abstinence works on receptors (drugs) and cue habits (behaviors) | — | VER | health.harvard.edu, dopamine fasting article (2020) |
| All | 30-day abstinence trial as the working window | d30 | P / VER (Anna Lembke, Stanford) | Psychology Today, "Detoxing from dopamine" (2025) |

## Rules
1. **Open every source yourself** (WebFetch, or WebSearch to find the exact URL for the unnamed ones). Keep `VER` only if the page supports the claim as worded. Otherwise reword it to match the source, or downgrade to `UNV`. If you can't reach a page at all, mark it `UNV` and write "could not open: <error>" in sources.md. Never keep VER on memory.
2. Don't overstate study populations. "Studied in dependent drinkers" stays in the text where that's who was studied.
3. Lifestyle items (sleep, money, time back, social, joy, self) are `INF` unless you find a real source that holds up. Look for one for social and time-use effects, for example inside the phone and social-media studies. Tag VER only with a source you opened.
4. Every benefit answers the four questions in plain, short, second-person English: `howItFeels`, `lookFor` (concrete and checkable), `helpIt` (one small action), `whatItAdds` (the knock-on effect in another part of life). No cheerleading, no medical advice, no doses, no diagnosis.
   - Example style, nicotine at d7: howItFeels "Restless, short-tempered, thinking about it a lot." lookFor "Cravings feel strongest around now. That's the receptor peak, not failure." helpIt "Plan the after-meal and after-work slots. Walk, gum, or water in hand." whatItAdds "Getting through the peak week is proof to yourself that you can. That feeds every other pact."
5. 10–16 benefits per habit, spread across days 1–30 (some may run longer), covering at least 8 dimensions per habit. Money items: text like "Money stays in your account" plus `amountFormula`; never a euro figure.
6. **Alcohol:** no benefit may suggest that stopping heavy daily drinking is safe without a doctor. The app shows the withdrawal guard; your text must not contradict it.
7. **Nicotine support line (safety rule 4):** Stumppi, `https://stumppi.fi`, phone `0800 148 484`. Hours `UNV` unless you confirm them on stumppi.fi today; then `VER`, with what the page says in sources.md.
8. Aliases: sensible lowercase words that should map a free-text name to the entry (alcohol: drinking, beer, wine, booze…; nicotine: smoking, cigarettes, snus, vape, nicotine pouches…; cannabis: weed…; gaming; social: instagram, tiktok…; phone: screen time, doomscrolling…). No alias may appear in two entries.
9. `sourcesCheckedOn`: today's date.

## Report (return only this)
```
BRANCH / FINAL COMMIT
COUNTS: per habit: benefits, dimensions covered, VER/INF/UNV/P counts.
SOURCES: each original VER row: kept / reworded / downgraded, one line why.
NEW SOURCES: any you added, with what they support.
TEST: `npx vitest run tests/unit/library.test.ts` exit code.
CLAIMS: tagged.
OPEN: anything for the orchestrator.
```
Commit in your worktree branch. Don't push or merge.
