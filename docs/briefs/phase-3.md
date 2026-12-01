# Brief — Phase 3: benefits noticed, slips and history, amendments, life wheel

Author: orchestrator. For: build lead (Sonnet), in its own git worktree from `main` (254e1e8 or later).
Read first: `CLAUDE.md`, `STATE.md`, `docs/DECISIONS.md` (D-013, D-014, D-015), `src/shared/types/` (read-only), the Phase 3 backlog in `docs/BUILDLOG.md`.
A content lead works in parallel on `src/content/library/*.json` (Finnish aliases only). Don't edit those files.

## Rules that apply
CLAUDE.md rules 2–8, 10, 11; safety rules 1, 2, 5, 6. Failing test first for every behaviour; record the failures. Every E2E runs inside the `watched` no-network fixture. Use `lockIn()` (tests/e2e/helpers.ts) and wait for UI state, never timers. Before reporting, run `npx playwright test --repeat-each=3 --trace off` on your new specs and report the result (flake check).

## Fixed behaviour (the contract; test each)
- **Noticed** is stored in `DailyLog.benefitsNoticed` of the Helsinki day the owner ticks it, with an optional note. A benefit counts as noticed if it appears in any log. Unticking removes it from the log where it is stored. Ticking is allowed only once the benefit's window has opened (day N ≥ windowStartDay); before that the control is disabled with "opens on day X".
- **Slips** never change day N (already true; keep the test). The history shows every slip with its note.
- **Amendments** (D-015): after lock, only `ruleText`, `returns` (add, remove, or edit one benefit), `lengthDays` (7–90, never below today's day N) and `dailySpendEur` can change, and only through `amendPact(id, change, reason)`. That function:
  - requires a non-empty reason (≥ 3 characters)
  - validates the result with the schema
  - appends `{at: now ISO, reason, diff}`, where `diff` is plain readable text, e.g. `ruleText: "No mobile internet" → "No mobile internet except Maps"` or `returns: removed "Cravings get shorter" (pho-cue)`
  - runs in a transaction
  - `name`, `startDate`, `mode`, `libraryKey`, `safetyAcks`, `status`, `lockedAt`, `id` and `amendments` are never amendable
  - removing a benefit that is already noticed is allowed; the old ticks stay in the logs and the history shows them as "(removed from pact)"
  - the alcohol guard is NOT re-asked on amendments (the name can't change)
- `updateDraft` keeps refusing locked pacts exactly as now. `amendPact` is the only path.

## Tasks, in priority order

### 1. Data layer
`amendPact`, `setNoticed(date, pactId, benefitId, note?)`, `clearNoticed(pactId, benefitId)` and `noticedMap(pactId)` (benefitId → {date, note}) in `src/data/db.ts`. Unit tests for every rule above, including:
- a refused amendment for each forbidden field (with `as never` casts)
- a refused empty reason
- lengthDays below the current day refused
- the readable diff text for each amendable field
- notice/unnotice across days
Done when: the unit tests pass.

### 2. Ticking on Today and Timeline
- Today "Benefits due around now": each item gets a "Noticed" checkbox plus an optional one-line note that appears once it's ticked. Save state is visible.
- Timeline: the disabled placeholder becomes a real checkbox (plus note), disabled before the window opens.
Done when: E2E ticks on Today, sees it ticked on the Timeline (and the reverse), unticks, reloads and it persists.

### 3. Life wheel (per pact, on the Timeline)
- A **Life wheel** tab/toggle next to the list: one ring per dimension present in the pact's returns, in schema order.
- Each ring fills to noticed ÷ total benefits in that dimension.
- Label: dimension name plus "2 of 3".
- Dimensions with nothing opened yet show "not yet open".
- Inline SVG only, accessible: each ring has a text equivalent, and the colour is never the only signal.
- Under the wheel, one line: "Paying off: body, sleep. Not yet: social, joy." from the data.
Done when: the unit test for the wheel numbers passes, and an E2E checks the ring labels after ticking.

### 4. History screen (`#/history`, linked from Pacts and Settings)
- Newest day first. Each day shows per pact: craving, slip (with note, plainly), mood/sleep/energy, the first line of the journal (tap to expand), and benefits noticed that day.
- A small per-pact craving sparkline (inline SVG) with the 7-day average as a number.
- **Backfill**: tapping a day within the last 7 days opens the Today form for that date. It's labelled clearly ("Editing Tue 1 Dec"), and Save writes to that date only. Older days are read-only. The midnight and loadedDate guards must keep working for the real today. Test: editing yesterday never touches today's record and vice versa.
Done when: E2E covers the history list, slip display, a backfill of yesterday, and the read-only state for 8 days ago.

### 5. Amendment flow (UI)
- On the Timeline: an **Amend pact** button opens a sheet. Pick what to change (rule / add benefit / remove benefit / edit benefit / length / daily spend), make the change, then type the reason (required). It shows a preview of the diff text, then **Save amendment**.
- The Timeline shows an "Amendments" list (date, reason, diff), newest first.
- The contract sentence on the Timeline header is computed from the current pact. Under it, a "Locked on <date>; amended N times" line.
- Benefit add/edit reuses the Phase 2 add-your-own form, with the same schema errors.
Done when: E2E amends the rule (the reason is required, shows an error without it), then removes a noticed benefit (its history tick shows "(removed from pact)"), and the amendments list shows both.

### 6. Finnish stem-aware aliases (matcher side)
- Library aliases may end in `*`, meaning prefix match on a normalized word (min stem 4 letters before `*`). Whole-word matching stays for aliases without `*`.
- A `*` alias match counts as a library match (prefills) exactly like a normal alias.
- Unit tests with fixtures: `olut*` matches "Olutta" and "oluen"; `tupak*` matches "Tupakoinnin". An alias without `*` still never prefix-matches. Keep the Phase 2 rule: fallback words never prefill.
Done when: the unit tests pass, and the real library (once the content lead lands Finnish aliases) passes the "every real file valid" test.

## Required E2E (WebKit, watched)
1. Tick on Today → visible on Timeline → untick on Timeline → gone on Today; persists across reload.
2. Ticking before the window opens is disabled with "opens on day X" (`page.clock`).
3. Life wheel labels after ticking 1 of 2 in one dimension.
4. History shows a slip note plainly; backfill yesterday; 8 days ago is read-only.
5. Amend the rule (reason required), remove a noticed benefit; the amendments list and contract sentence update.
6. XSS: an amendment reason and a noticed note `<img src=x onerror=alert(1)>` render as literal text.

## Report format
BRANCH / FINAL COMMIT, SUMMARY, TASKS 1–6 (commands + exit codes), EVIDENCE (failure excerpts, gate tail, `--repeat-each=3` result), ALLOWLIST changes, FILES outside src/tests/scripts, CLAIMS (tagged), OPEN.
Commit in your worktree branch. Don't push, merge or touch repo settings. If ports 4173–4175 are busy, wait and retry; never kill other processes.
