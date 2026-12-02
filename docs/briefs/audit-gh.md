# Brief — audit G + H: prove offline and service-worker network claims

For: one Sonnet agent, in its own worktree from main (032d2c6 or later). Follow CLAUDE.md: coding rules 1–6, token rule 7, rule 9. Tests only. Touch only `tests/e2e/app.spec.ts`, `tests/e2e/no-network.ts` and, if needed, `tests/e2e/helpers.ts`.

## Plan first (coding rule 1)
Before changing anything, write a short plan as the first section of your report: files, edge cases, verification commands.

## G: the offline test must prove the service worker serves the app
Today's offline E2E uses `context.setOffline(true)`. It may pass for the wrong reason (HTTP cache, or the page never reloading from the network).
- Done when: after one online load and SW activation, the test blocks ALL network for the app origin at the route level, reloads, and sees Today with saved data. The SAME test fails when the service worker is disabled (e.g. a test-only flag or a build with the PWA plugin off, whatever is least invasive and lives in tests).
- Show both runs' output (pass with SW, fail without). No product code changes unless the test exposes a real bug; then stop and report it (coding rule 5).

## H: does Playwright WebKit report service-worker network traffic?
`tests/e2e/no-network.ts` says it doesn't (UNV), and the static URL scan covers sw.js because of that.
- Done when: an experiment answers it with output. E.g. temporarily make the SW fetch an outside URL in a scratch build (not committed) and see whether `context.on('request')` or `page.route` sees it.
- If WebKit DOES report it: extend the no-network watcher to cover SW traffic, and update the comment.
- If it doesn't: correct the comment to say "verified: not reported (date, Playwright version)". The static scan stays the guard.

## Report (≤20 lines)
Plan; G before/after output (both runs); H experiment output and conclusion; files changed; `npm run gate` exit code (one run); commit hash. Don't push.
