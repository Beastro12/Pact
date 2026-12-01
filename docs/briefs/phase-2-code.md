# Brief — Phase 2 (code): library wiring, timeline, due-around-now, alcohol guard

Author: orchestrator. For: code lead (Sonnet), in its own git worktree from `main`.
Read first: `CLAUDE.md`, `STATE.md`, `docs/DECISIONS.md` (D-013, D-014), `src/shared/types/` (read-only, now **schema v2**), and `docs/BUILDLOG.md` (Phase 2 backlog).
A content lead is writing `src/content/library/*.json` in parallel. **Don't create or edit files there** except `src/content/library/_fixture/` (yours, test-only). Code against the `LibraryEntry`/`LibraryGeneral` schemas and use your own small fixture files until the real ones land.

## Rules that apply
CLAUDE.md rules 2–8, 10, 11; safety rules 1, 2, 3, 4, 5, 6. Failing test first for every behaviour, with failures recorded. No runtime network. User and library text are rendered as text only. Phone-first, dark/light, ≥16px inputs.

## Tasks, in priority order

### 0. Clean-up from Phase 1 (do first, small)
- Remove the spike entirely: `spike/`, the spike and pages Playwright projects, `scripts/serve-pages.mjs` (keep it if the pages test still makes sense for the app alone; your call, but say so), `tests/e2e/pages.spec.ts`, the spike entries in the check-no-urls allowlist, the spike copy in `build:site`, the `/spike/` `navigateFallbackDenylist`. The app deploys at the site root only.
- Phase 1 reviewer nits:
  - (a) E2E 12 must assert the Save button was found and the "date changed" alert is visible.
  - (b) check-no-urls also flags templates starting with `` `//${ `` and any `}//${` inside a template literal. Plant it to show it failing.
  - (c) Today shows a plain error (not endless "Loading") when the initial load rejects. E2E with a stubbed failure.
  - (d) serve-pages prefix check uses `path.relative`, if the file is kept.
Done when: gate green with the spike gone.

### 1. Schema v2 in the data layer
Dexie `version(2)` with the same stores; the upgrade runs `migrate()` from `src/shared/types/migrations.ts` and updates `meta.schemaVersion` to 2.
Done when: a unit test opens a v1 database (populated through Dexie version 1 in the test), reopens it with the app's db, and the data survives with `schemaVersion` 2.

### 2. Library loading and matching (`src/lib/library.ts`)
- Load all `src/content/library/*.json` at build time (`import.meta.glob`, eager). Validate with the schemas at load. An invalid file is skipped with a console error, and a unit test asserts every real file is valid, once they exist.
- `matchLibrary(name)`: exact key, then whole-word alias match, case-insensitive, Finnish/English punctuation tolerant. Unit tests: "Beer" → alcohol, "no weed" → cannabis, "Instagram" → social, "phone" → phone, "chess" → none.
- `dimensionCoverage(benefits)`: the covered dimensions and the missing ones.

### 3. New pact: returns
After "why", a **Returns** step:
- If the name matches a library entry, prefill its benefits. Each has a tag badge (VER/INF/UNV/P with distinct colours plus the text label, not colour alone) and a remove toggle.
- **Add your own**: a form for one benefit with every Benefit field. VER requires a source title and an https URL; the schema enforces it, so show the schema's errors in plain language.
- Dimension coverage: if fewer than 5 of 10 are covered, show a **warning** (it doesn't block) listing the missing dimensions.
- Money: if any selected benefit has `amountFormula`, ask "Roughly what does this cost you per day, in euros?" (`dailySpendEur`, optional). It's frozen at lock, like the other contract fields; add it to the lock-in freeze list with a failing test first.
- The contract sentence now names the returns (Phase 1 logic is unchanged).

### 4. Alcohol guard (safety rule 3)
When `libraryKey === 'alcohol'` OR the name matches the alcohol aliases, the review screen shows exactly:
`If you drink heavily every day, stopping suddenly can cause dangerous withdrawal, including seizures. Talk to a doctor before you start.`
with a checkbox "I've read this". Lock in stays disabled until it's ticked. On lock, `safetyAcks.alcoholGuardAt` is stored. The data layer also refuses `lockPact` for an alcohol-matching pact without the ack.
Tests:
- unit: the data-layer refusal; the name match ("wine", "Drinking less").
- E2E: the guard text is exact, and Lock is disabled until the box is ticked.

### 5. Nicotine support
On the review and timeline screens for nicotine: the Stumppi line with its tag badge, rendered as a link (`target=_blank`, `rel=noopener noreferrer`). A link the user taps is not a fetch the app makes; the no-network test must still pass while the link is shown and not tapped.

### 6. Timeline screen (`#/pact/<id>`)
Opened from the Pacts list and from Today's card. It shows:
- Days 1..L (and beyond, if past) as a vertical timeline with today marked.
- Each benefit placed at its window.
- Each benefit card has: a dimension icon (inline SVG or emoji, no icon font), text, "day X–Y", tag badge, source link if any, and the four answers under clear headings (How it feels / What to look for / How to help it show up / What it adds). Money items show "≈ €{dailySpendEur × day}" from the owner's input, or "add your daily spend to see this" if it's missing.
- A filter by dimension (chips).
- Library notes (`notes` + `_general.json`), each with its tag.
- Noticed/not-yet ticking is Phase 3. Show a disabled placeholder.

### 7. Today: "Benefits due around now"
Under the pact cards: benefits whose window contains today's day N (or starts within the next 2 days), with text, tag badge and `lookFor`. Ticking comes in Phase 3. Each item links to its timeline card.

## Required E2E (WebKit; every one inside the `watched` no-network fixture)
1. New pact "Phone" → Returns prefilled from the library fixture → remove one → review → lock → Timeline shows the remaining benefits, with the filter working.
2. Hand-typed VER benefit without a source shows a plain-language error and can't be added; adding a source fixes it.
3. A pact with returns covering < 5 dimensions shows the warning but can still be locked.
4. Alcohol guard (above).
5. Today shows "due around now" for day N (use `page.clock` to put the pact on day 7 and check the day-7 item).
6. XSS: a hand-typed benefit text `<img src=x onerror=alert(1)>` shows as literal text on review, timeline and Today.

## Report format
Same as Phase 1: BRANCH / FINAL COMMIT, SUMMARY, TASKS (0–7 with commands + exit codes), EVIDENCE (failure excerpts, gate tail), ALLOWLIST, FILES outside src/tests/scripts, CLAIMS (tagged), OPEN.
Commit in your worktree branch. Don't push, merge or touch repo settings. Use ports 4173–4175 only while no one else is running a gate; if a port is busy, wait and retry, and don't kill other processes.
