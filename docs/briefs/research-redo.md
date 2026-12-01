# Brief — Library research, done properly (audit items A, B, C)

Author: orchestrator. For: research lead, in its own worktree from `main` (5300fa0 or later).
You own `src/content/library/*.json` (not `_fixture/`), `docs/sources.md`, `tests/unit/library-content.test.ts`. Read `CLAUDE.md` (rule 9 and safety rules 2, 3, 4, 6), `docs/AUDIT-2026-12-01.md`, `src/shared/types/schema.ts` (read-only) and the current library files.

**Leave the Finnish aliases exactly as they are on main.** A separate job redoes them with a dictionary.

## Standard
This is the most important content in the app. No shortcuts:
- **Open every source yourself and read the relevant part** (abstract at minimum; full text where it's open). For each claim, quote the sentence(s) that support it in `docs/sources.md`, with the URL and the date you opened it.
- **VER only** where the quoted text supports the claim as worded. Reword the claim to match what the source says: population, size of effect, timeframe. Keep "studied in X" qualifiers.
- If a page can't be opened, try the other routes before giving up: the PMC full text, Europe PMC (`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=...&format=json&resultType=core`), PubMed E-utilities (`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=<PMID>&rettype=abstract&retmode=text`), Crossref (`https://api.crossref.org/works/<DOI>`), and doi.org.
- **If a host you need is blocked** by the network (proxy "no rule allows host" or DNS outside allowed domains), do NOT downgrade and move on. List the exact host under BLOCKED HOSTS in your report and pause that item; the orchestrator gets it allowed and resumes you. A Cloudflare "Just a moment…" page is the site's bot wall, not the network: use the alternate routes above.
- **Lifestyle items** (sleep, money, time, social, work, joy, self): actively search for real evidence. Use Europe PMC / PubMed search, e.g. phone-use and time-use studies, alcohol and sleep quality, social-media abstinence and loneliness, gaming and sleep, smoking cessation and mood, the 2015 Taylor BMJ meta-analysis on smoking cessation and mental health, and the alcohol–sleep literature. Prefer systematic reviews, RCTs and large cohorts. Tag VER where a source holds; INF only after you've looked. Note in sources.md what you searched when you found nothing.
- Finnish authorities count as primary sources for Finnish practical facts: Terveyskirjasto (Duodecim), THL, Päihdelinkki, Hengitysliitto.

## Tasks, in priority order
1. **Original table rows**: recheck every former VER row from `docs/briefs/phase-2-content.md`, including the PNAS Nexus phone study (PMC11834938) with its exact numbers, the NBER Facebook/Instagram paper, the nicotine receptor PET studies, CB1 (PubMed 21747398, PMC4742341), alcohol grey matter (23072363), and the recoveryanswers cortical-thickness summary. Find the exact URLs for the Mayo Clinic, Harvard Health ("dopamine fasting", 2020) and Psychology Today (Lembke, "Detoxing from dopamine", 2025) items. Use Europe PMC / WebSearch to locate them; if WebSearch leads to a host outside the allowlist, report it.
2. **Quit-smoking support line (safety rule 4)**: stumppi.fi now redirects to `https://www.hengitysliitto.fi/elamanlaatu-ja-hyvinvointi/savuttomuus/` (VER). Find the current free quit line: its name, number and opening hours, quoted from Hengitysliitto's own page. Update the nicotine `support` entry (`hoursTag` VER only if quoted today). Also list in sources.md any Finnish alcohol help line you can verify (e.g. Päihdelinkki / Alkon? A-klinikka's line), for possible use in the alcohol entry `support`: add it if verified.
3. **Lifestyle evidence**: for every INF benefit, search as above and upgrade to VER with a quote where a source supports it, or reword it so it claims no more than the evidence.
4. **Editorial pass (audit C)**: rewrite every benefit to a high standard:
   - plain, warm, direct second person; no cheerleading
   - howItFeels: concrete bodily or daily experience
   - lookFor: checkable, with a number or an action
   - helpIt: one small action
   - whatItAdds: a knock-on effect in another life area
   - keep every existing safety wording (alcohol day-1 warning, 112, not-medical-advice note)
   - no medical advice, doses or diagnosis
   - money: never a figure
5. **Tests**: keep all existing checks passing. Add one: every VER benefit/note has a source URL that appears in `docs/sources.md` with a quote block.

## Report (return only this)
```
BRANCH / FINAL COMMIT
PER HABIT: benefits, dimensions, VER/INF/UNV/P counts (before → after)
ORIGINAL ROWS: each one: VER kept / reworded (old → new text) / downgraded with the exact reason
NEW SOURCES: source → claims it supports
SUPPORT LINES: what was verified, with quotes
BLOCKED HOSTS: host → item (empty if none)
TEST: exit codes (library-content test, typecheck, lint)
CLAIMS: tagged
OPEN
```
Commit in your worktree branch. Don't push or merge.
