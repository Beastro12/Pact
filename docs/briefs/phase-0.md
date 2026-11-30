# Brief — Phase 0: setup and iOS spike

Author: orchestrator. For: build lead (Sonnet), in its own git worktree.
Read first: `pact/CLAUDE.md`, `pact/STATE.md`, `pact/docs/DECISIONS.md`.

## Rules that apply
- CLAUDE.md rules 2–8, 10, 11. Safety rule 1 (CSP) applies to the spike too.
- Work only inside `pact/`, except task 2 (two exclusion lines in Mise root config). Touch nothing else in Mise.
- Do not create `pact/src/shared/types/` — orchestrator-owned, comes in Phase 1.
- Ignore the Mise root `AGENTS.md` Next.js note. Pact is Vite.
- No secrets, no analytics, no third-party runtime scripts or fonts.

## Tasks, in priority order

### 1. Scaffold `pact/` as its own npm project
Vite + TypeScript strict + Preact, Vitest, Playwright (WebKit project only), ESLint (flat config).
Done when: `cd pact && npm ci && npm run build` exits 0, and `pact/package-lock.json` exists. Pin exact versions.

### 2. Keep Mise unaffected
Add `pact` to Mise root `tsconfig.json` `exclude` and to `globalIgnores` in Mise `eslint.config.mjs`. Add `paths-ignore: ['pact/**']` to Mise CI if needed.
Done when: from repo root, `npm run typecheck` and `npm run lint` give the same result as before your change (record both outputs before and after).

### 3. Gate script `pact/scripts/gate.sh` and `npm run gate`
Runs in order, stops on first failure: typecheck, lint, unit, build, E2E (WebKit).
Done when: `npm run gate` exits 0 on the scaffold, and a deliberately broken type makes it exit non-zero (show both).

### 4. CI for Pact
`.github/workflows/pact.yml`, triggered on `paths: ['pact/**', '.github/workflows/pact.yml']`, runs `npm run gate` in `pact/` with `npx playwright install --with-deps webkit`.
Done when: workflow file passes `actionlint` if available, else a careful read; note which.

### 5. iOS spike (throwaway, in `pact/spike/`, built as the Pages site)
One page, plain and readable on a phone. Manifest (name "Pact spike", icons 192/512 + apple-touch-icon, `display: standalone`), minimal service worker (offline shell), CSP meta with `connect-src 'self'`.
Shows four checks, each with a big result line:
- (a) **Install**: `standalone` detected yes/no (`navigator.standalone` and `display-mode: standalone`).
- (b) **Storage survives**: button writes a counter + timestamp to IndexedDB (Dexie); page shows the stored value and "first written at" on load. Owner closes app / restarts phone and checks it's still there.
- (c) **Persist**: result of `navigator.storage.persist()` and `navigator.storage.persisted()`, plus `navigator.storage.estimate()`.
- (d) **Push permission**: shows `'PushManager' in window`, `'Notification' in window`, current `Notification.permission`; button calls `Notification.requestPermission()` and shows the answer. No subscription to any server.
- Also show: user agent, iOS version parsed from it, build time.
- A "Copy results" button that copies all values as plain text so the owner can paste them back in chat.
Done when: E2E (WebKit) loads the page, taps the IndexedDB button, reloads, sees the value persist; and the no-network test (below) passes.

### 6. No-network E2E test (first version)
Playwright test that records every request and fails if any goes to an origin other than the app's own.
Done when: passes on the spike, and fails when you temporarily add a `fetch('https://example.com')` (record the failure output, then remove it).

### 7. Deploy workflow (prepared, not run)
`.github/workflows/pact-pages.yml`: builds `pact/spike` with Vite `base: '/mise/'` and deploys with `actions/deploy-pages`. Manual trigger (`workflow_dispatch`) plus push to this branch.
Done when: the file exists and builds locally with the same base. **Do not enable Pages or change repo settings** — that is the owner's step (D-004).

## Required tests
- E2E: spike IndexedDB persist across reload (WebKit).
- E2E: no-network test, with recorded fail-then-pass.
- Gate fails on a broken type (recorded).

## Report format (return this, nothing else)
```
SUMMARY: 3 lines max.
TASKS: for each 1–7: done / parked (why) — with the command you ran and its exit code.
EVIDENCE: the recorded failure outputs for tasks 3 and 6.
FILES: list of files created or changed outside pact/ (should be only task 2 + workflows).
CLAIMS: every factual claim tagged VER / INF / UNV (e.g. "Playwright WebKit cannot test home-screen install — INF").
OPEN: anything the orchestrator must decide.
```
Commit in your worktree branch with clear messages. Do not merge. Do not push.
