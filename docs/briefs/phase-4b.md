# Brief — Phase 4b: JSON backup + restore

For: one Sonnet build lead, own worktree from main (61089e2+). CLAUDE.md coding rules 1–6, rule 7 (lean), rule 9; safety rules 1, 5. `src/shared/types/` is read-only: use `BackupEnvelope`, `MAX_IMPORT_BYTES`, `migrate()`, `SchemaTooNewError`, `Pact`, `DailyLog`.

## Plan first (coding rule 1)

## Backup (Settings)
"Back up everything" writes `pact-backup-YYYY-MM-DDTHHmm.json` (Helsinki time) = `BackupEnvelope` { app: "pact", schemaVersion: SCHEMA_VERSION, exportedAt, pacts, logs }, every record validated before writing. Delivery: the same share-or-download helper as 4a (reuse it; don't duplicate). No network.

## Restore (Settings)
File picker (`<input type=file accept="application/json,.json">`). Order of checks, each with a plain-language error and nothing changed on failure:
1. Size > `MAX_IMPORT_BYTES` (200 KB) → refuse before reading the text.
2. JSON.parse fails → refuse.
3. Not a valid `BackupEnvelope` (app must be "pact") → refuse.
4. schemaVersion > SCHEMA_VERSION → refuse (SchemaTooNewError message). Lower → `migrate()`.
5. Every pact and log validated with the Zod schemas. Any invalid record → refuse the whole file, and list up to 5 problems (text only).
6. Confirmation screen: "This replaces everything on this phone: N pacts, M days. Export a backup first if unsure." with Replace / Cancel.
7. Replace in ONE Dexie rw transaction (pacts + logs cleared, then bulkPut). meta: keep persist info; clear `lastExport` (so the next sponsor export includes everything) and the questions draft and wizard steps.

All file content is untrusted (safety rule 5): never rendered as HTML; errors show field paths and messages as text only.

## Tests (repro or failing first)
- Unit: round trip (backup → restore gives deep-equal data); oversize (201 KB) refused before parse; bad JSON; wrong app; newer schema refused; older schema migrated (build a v1 envelope); one invalid record refuses all and leaves the DB untouched; **malicious payload**: `<img src=x onerror=alert(1)>` in names, journal and benefit text restores as literal text; `__proto__` / `constructor` keys don't pollute (`({}).polluted === undefined`); a huge string field within 200 KB is fine.
- E2E (watched, WebKit): create + log → backup (download) → wipe the DB in the page (delete IndexedDB) → reload → restore that file → Today shows the same day N and log; XSS payload file → literal text, no dialog; oversize file → error and no change; Cancel on the confirmation → no change.

## Report (≤20 lines)
Plan; failing-first excerpts; gate exit code; commit hash. Don't push.
