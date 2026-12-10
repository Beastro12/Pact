# Brief — backlog round 1 (two parallel leads, disjoint files)

CLAUDE.md coding rules 1–6, rule 9. Plan first. Failing test first; record excerpts. Gate once at the end. Don't push.

## Lead A — safety checks
Files: `scripts/secret-scan.mjs`, `tests/unit/secret-scan.test.ts`, `tests/e2e/no-network.ts`, `tests/e2e/phase5.spec.ts`.
1. Secret scan: also flag unlabelled high-entropy base64url strings of length 43 (P-256 private scalars) and 32-byte base64url tokens (43 chars), when within ~3 lines of the words vapid/private/secret/token/owner (case-insensitive), or anywhere in a `.env*` file. Measure Shannon entropy (≥ 4.0 bits/char). Never print the value. Don't flag package-lock.json integrity hashes (sha512-…), Kotus data, or test fixtures that build values at run time.
   - Tests: a planted bare 43-char key near "vapid" fails; a 43-char key in a random file far from keywords passes; the current tree passes.
2. No-network allow-list: also check VALUES, not only keys: time matches `^([01]\d|2[0-3]):[0-5]\d$`, tz === "Europe/Helsinki", endpoint is https on an allowed push host, body sizes ≤ 2 KB.
   - E2E: a planted wrong value (tz "UTC") in the app's body fails (show it, then revert).

## Lead B — test plumbing
Files: `tests/unit/contrast.test.ts`, `scripts/check-aliases.py`, new `scripts/data/d019-cases.json`, `tests/unit/library-content.test.ts`.
3. Contrast: derive the text/background pairs by parsing styles.css rules (every selector that sets `color` and/or `background` from tokens, with background inherited from the nearest ancestor rule you can resolve). Keep the hand list only as a "must include" floor.
   - Show: adding a new rule `.x{color:var(--muted);background:var(--warn-bg)}` makes the test include that pair automatically.
4. D-019 cases: move the hardcoded D-019 exception cases (Python and vitest) into `scripts/data/d019-cases.json`; both read it.
   - Show: changing one case in the JSON flips both the Python check and the vitest test.
