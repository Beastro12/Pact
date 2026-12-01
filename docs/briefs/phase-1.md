# Brief — Phase 1: walking skeleton

Author: orchestrator. For: build lead (Sonnet), in its own git worktree, branched from `main`.
Read first: `CLAUDE.md`, `STATE.md`, `docs/DECISIONS.md`, and the schema in `src/shared/types/` (read-only for you).

Goal: on his iPhone the owner can create a pact, lock it, log today (craving, slip, mood/sleep/energy, journal), and see day N. Installable, works offline. The no-network E2E test covers the whole flow.

## Rules that apply
- CLAUDE.md rules 2–8, 10, 11 and safety rules 1, 2, 5.
- **Do not edit `src/shared/types/`.** If the schema is wrong or missing something, stop that task and put it under OPEN.
- Failing test first for every behaviour below. Keep the failure output for the report.
- No runtime network calls. No third-party scripts, fonts or CDNs. System font stack only.
- Text from the user (names, why, rule, journal, notes) is rendered as text. Never `dangerouslySetInnerHTML`.
- Keep the spike (`spike/`) and its tests working. It goes away after the owner's Phase 1 gate, not in this phase.
- Phone first: one column, thumb-reachable controls, inputs ≥ 16px (stops iOS zoom), `rem` sizing (Dynamic Type later), `prefers-color-scheme` dark and light, safe-area insets.

## Fixed behaviour (the contract; test each one)
- **Today's date** is the calendar date in `Europe/Helsinki`, whatever the device time zone. Put it in `src/lib/dates.ts`.
- **Day N** = (today − startDate in Helsinki calendar days) + 1. It's correct across DST changes (29 Mar 2026, 25 Oct 2026). Before the start it reads "starts in K days". After `lengthDays` it reads "day N — pact length was L". A slip never changes day N.
- **Contract sentence** (`src/lib/contract.ts`, a pure function):
  `I put in {L} days of {effort} and lock this in. In return I expect {returns} by day {D}.`
  - effort: abstain gives `no {name}`; limit gives `{ruleText}`.
  - returns: the first three `returns[].text`, joined with ", " and " and ". With no returns: `the returns I write down as I go`.
  - D: the largest `windowEndDay` among the listed returns, capped at L. With no returns, D = L.
- **Lock-in**: locking sets `lockedAt` and `status: 'active'`, and calls `navigator.storage.persist()` (record the answer). After locking, the data layer refuses any change to `ruleText`, `returns`, `mode` or `lengthDays`. Amendments arrive in Phase 3. A test proves the refusal.
- **Daily log**: one record per Helsinki date, `pacts[]` holds one entry per active pact. Saving twice the same day updates the record and never duplicates it. Mood, sleep and energy are optional, from 1 to 5.
- **Not-medical-advice line**, exactly: `Not medical advice. Talk to a doctor or occupational health (työterveys) about anything health-related.` It sits on the contract (review/lock) screen. E2E asserts the exact text.

## Tasks, in priority order

### 1. Data layer
`src/data/db.ts` (Dexie). Tables: `pacts` (key `id`), `logs` (key `date`), `meta` (key `key`, holds `schemaVersion`). Dexie `version(1)`.
Every write validates with the Zod schema first. Every read validates too: an invalid record is skipped and reported, it doesn't crash the app.
Repository functions (`createDraft`, `updateDraft`, `lockPact`, `listPacts`, `getLog`, `saveLog`) hold the lock-in rule.
Done when: unit tests pass using `fake-indexeddb` (dev dependency, pinned): create, lock, refused edit after lock, the save-twice-same-day upsert, and an invalid stored record skipped.

### 2. Dates and contract
`src/lib/dates.ts` and `src/lib/contract.ts` as specified above.
Done when: unit tests cover a device time zone ≠ Helsinki (23:30 UTC on 31 Dec counts as 1 Jan), both DST changes, the before-start, mid-pact and past-length cases, and every contract sentence variant.

### 3. Screens (Preact, no router library; a hash or state-based switch is fine)
Bottom nav: **Today · Pacts · Settings**.
- **Pacts**: the list, showing name, status, "day N of L", plus a **New pact** button.
- **New pact**: name → mode (abstain / limit + rule text) → why → length (7–90, default 30) → start date (default today) → review. Review shows the contract sentence and the not-medical-advice line, with a **Lock in** button. Returns stay empty in Phase 1; Phase 2 fills them from the library. A draft can be left and resumed.
- **Today**: one card per active pact: "Day N of L", a craving slider 0–10 showing its value, a slip toggle that reveals a note field. Then mood, sleep and energy as 1–5 segmented controls, then the journal textarea (a plain `<textarea>` so iOS dictation works), then **Save**. A saved state is visible. With no active pact: a short line with a link to New pact.
- **Settings**: the storage-persist status (`persisted()`), the app version and build time, schema version. Nothing else yet.
Done when: E2E (WebKit) runs the full flow below.

### 4. PWA
Use `vite-plugin-pwa@2.0.0` (pinned) with `generateSW`, `registerType: 'autoUpdate'`, and the precache covering the app shell.
Manifest: name "Pact", `display: standalone`, `start_url` and `scope` `./`, theme colours, icons 192/512 plus `apple-touch-icon` 180 (reuse `scripts/make-icons.mjs`). Base `./`.
- **CSP**: keep `connect-src 'self'`. Inject the CSP meta **only in the production build** (a small Vite plugin with `transformIndexHtml`, `apply: 'build'`), so `npm run dev` works. Record this as a finding.
- Workbox must be bundled locally. No CDN `importScripts`.
Done when: E2E confirms the service worker is registered, and that after one online load an offline reload still shows Today with the saved data.

### 5. Gate, E2E and deploy
- `playwright.config.ts`: serve both the app (built, `vite preview`) and the spike, on separate ports. The existing spike tests keep passing.
- Extend `scripts/check-no-urls.mjs` to scan `dist/` as well as `dist-spike/`. Every new allowlist entry needs a one-line reason in the report. I review each one.
- Pages: deploy the app at the site root and the spike under `spike/` (`https://beastro12.github.io/Pact/` and `.../Pact/spike/`). Update `.github/workflows/pact-pages.yml`; the gate still runs before upload.
- Bump the GitHub Actions majors flagged as Node-20-deprecated (checkout, setup-node, configure-pages, upload-pages-artifact, deploy-pages) to their current majors. Look them up (`npm view` won't help, use the GitHub API via `gh api repos/actions/<name>/releases/latest`). Tag the result VER.
Done when: `npm run gate` exits 0, both URLs build into one Pages artifact, and the workflow YAML parses.

## Required E2E (WebKit)
1. New pact (abstain "Phone", 30 days, start today) → review shows the exact contract sentence and the not-medical-advice line → Lock in → Today shows "Day 1 of 30".
2. Log: craving 6, slip on with note "after lunch", mood 3, sleep 4, energy 2, journal text → Save → reload → every value still there.
3. Save again the same day with craving 4 → one log record, craving 4.
4. Limit pact with an empty rule can't be locked; it shows a plain-language error.
5. Offline reload after one online load still shows Today with the saved data.
6. No-network: run tests 1–3 inside the outside-request + CSP watcher; it must be empty.
7. XSS: a pact named `<img src=x onerror=alert(1)>` shows as literal text, and no dialog fires.

## Report format (return this, nothing else)
```
BRANCH / FINAL COMMIT
SUMMARY: 3 lines max.
TASKS: 1–5: done / parked (why), with the command you ran and its exit code.
EVIDENCE: failing-test outputs recorded before each fix (short), and the final gate tail.
ALLOWLIST: every check-no-urls entry added, with its reason.
FILES: everything outside src/, tests/ and scripts/ that changed.
CLAIMS: every factual claim tagged VER / INF / UNV.
OPEN: schema problems, decisions for the orchestrator.
```
Commit in your worktree branch. Do not push, merge or touch repo settings.
