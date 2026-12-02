# Brief — Phase 4c: round-trip prompt + paste-back JSON

For: one Sonnet build lead, own worktree based on origin branch `phase-4c` (e825983: schema v3 with optional `Benefit.origin`, identity migration 2→3; one unit test currently fails until you add the Dexie upgrade). CLAUDE.md coding rules 1–6, rule 7 (lean), rule 9; safety rules 1, 5, 6. `src/shared/types/` is read-only.

## Plan first (coding rule 1)

## 0. Schema v3 in the data layer
Dexie `version(3)` (same stores), with an upgrade running `migrate()` and stamping `meta.schemaVersion` 3. Update `tests/unit/migration.test.ts` so it proves v1→3 AND v2→3 (data intact, stamp 3). That is a correction for the new version, not a weakening: keep every existing assertion's intent. Backups at v2 still restore (migrated); a v4 backup is refused.

## 1. Generate prompt (build prompt §6)
On New pact → Returns, a **"Ask my Claude Project"** section, always available (also when the library matched). **Copy prompt** writes to the clipboard (`navigator.clipboard.writeText`; fallback: a selected read-only textarea, plus "Copy failed, select and copy"). No network. The prompt text contains:
- habit name, mode, rule text, pact length;
- the JSON shape for `Benefit[]` (fields, enums for dimension and tag, window days within 1..length+60);
- the rules: tag every item; VER only with a real https source URL; no medical advice; 10–16 items spread across the pact length and across at least 6 of the 10 dimensions; every item has howItFeels, lookFor, helpIt, whatItAdds; reply with ONLY the JSON array.
Unit-test the prompt builder (contains the values, mentions every dimension and tag).

## 2. Paste JSON
A textarea + **Check** button.
- Reject > `MAX_IMPORT_BYTES` (count UTF-8 bytes) before parsing.
- Extract JSON: strip a ```` ```json ```` / ```` ``` ```` fence; otherwise take the outermost `[` … matching `]` from prose. Parse errors → a plain message.
- Validate each item with `Benefit`. Show per-item plain-language errors (path + message as text). A VER without a source fails (schema), shown as "VER needs a source: change the tag or add an https link."
- Valid items get `origin: "roundtrip"` and a fresh id `rt-<n>` if missing or colliding.
- Review list: tag badges (existing Badge), and for every roundtrip item a visible line **"From your Claude Project: source not checked by Pact"**. Each item: Accept (adds to returns), Edit (reuses BenefitForm), Delete. The dimension-coverage warning recomputes.
- The roundtrip line also shows on Timeline benefit cards and in the sponsor export (src/lib/export.ts: append "(from Claude Project, not checked)" to such items).
- Everything renders as text. No HTML.

## Tests (failing first, including E2E against the pre-feature build)
Unit (roundtrip parser): valid payload; fenced payload; prose around; missing tags (per-item error, others still accepted); oversize (200 KB + 1 byte, multibyte characters counted as bytes); **script injection** (`<img src=x onerror=alert(1)>` and `javascript:` in a source url → the schema refuses non-https; text stays literal); duplicate ids renumbered; items outside the window range refused.
E2E (watched): copy prompt (assert clipboard text via `page.evaluate(() => navigator.clipboard.readText())` with permissions granted, or the fallback textarea); paste a fenced valid payload → 3 items shown with badges and the "not checked" line → accept 2, delete 1 → lock → Timeline shows the 2 with the line; paste an XSS payload → literal text, no dialog; paste a VER-without-source item → the plain error is shown.

## Report (≤20 lines)
Plan; failing-first excerpts (unit + E2E); gate exit code; commit hash. Don't push.
