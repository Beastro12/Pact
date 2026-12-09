# Brief — Phase 6: hardening + owner guide

For: one Sonnet build lead, own worktree from main, in PARALLEL with the Phase 5 lead. You own ONLY: `src/styles.css`, `src/lib/export.ts`, `tests/unit/export.test.ts`, new `tests/e2e/phase6.spec.ts`, new `tests/unit/contrast.test.ts`, new `docs/OWNER_GUIDE.md`. Do not touch Settings, the service worker, CSP or the no-network test (Phase 5 owns them). CLAUDE.md coding rules 1–6, rule 9.

## Plan first (coding rule 1)

## Tasks
1. **Dark mode and contrast:** a unit test that parses the CSS colour tokens for light and dark and checks WCAG AA (4.5:1 body text, 3:1 large text/UI borders) for every text/background pair in use. Fix failing tokens in styles.css. Failing first.
2. **Dynamic Type / large text:** E2E (WebKit) at `font-size` 200% on html (simulating iOS larger text) and 320 px wide: Today, New pact, Timeline, Settings have no horizontal scroll (`document.documentElement.scrollWidth <= clientWidth`) and no clipped buttons (each button's scrollWidth ≤ clientWidth). Fix in styles.css only. Failing first.
3. **Dark mode E2E:** `colorScheme: 'dark'` renders the dark tokens (computed background of body matches the dark token).
4. **Backlog: bare URLs and emails in exports** (`https://x`, `www.x`, `a@b.co` in user text stay auto-linkable). Neutralise in export.ts escaping (e.g. `https\://`, `www\.`, `@` → `\@` or a zero-width-free approach that keeps text readable); unit tests, failing first.
5. **docs/OWNER_GUIDE.md** — for Pietro, one action per step, where to tap, what he should see (CLAUDE.md rule 10). Sections: install to home screen (delete the old spike icon first); first pact; daily check-in (incl. dictation); timeline + noticing benefits + life wheel; amendments; history + backfill; sponsor export → Claude app; round trip; backup + restore; reminders (Phase 5, note "after setup"); what to do if something looks wrong. Every step must match the real UI labels — verify each label exists by grepping `src/` and list any you couldn't match.

## Report (≤20 lines)
Plan; failing-first excerpts; contrast pairs fixed; gate exit (one run); commit hash. Don't push.
