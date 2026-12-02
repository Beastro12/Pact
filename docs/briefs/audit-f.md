# Brief — audit F: mutation pass over Phase 1–2 E2E

For: one Sonnet agent, own worktree from main (62259d2+). CLAUDE.md coding rules 1–6, rule 7 (lean), rule 9. Commit only test changes; mutations live only in a scratch build and are never committed.

## Plan first (coding rule 1)
Write the plan as the first section of the report.

## Task
For each test in `tests/e2e/app.spec.ts` (tests 1–7) and `tests/e2e/phase2.spec.ts` (P2-1 … P2-16):
1. Identify the one behaviour it guards.
2. Make a minimal mutation to the PRODUCT code that breaks that behaviour (one line where possible), `npm run build`, and run only that test with `PACT_E2E_PORT=<free port> npx playwright test <file> -g "<test>" --trace off`.
3. Record: test → mutation → failed? → first line of the failure.
4. Revert (`git checkout -- src`) and confirm the tree is clean before the next one.
5. A test that does NOT fail under its mutation is weak: strengthen it (coding rule 3: assert the real behaviour, never hardcode values), show it failing under the mutation and passing without it.

Priority order if the budget runs short: safety first (alcohol guard P2-4/P2-16, Stumppi P2-8, no-network test 6, XSS 7/P2-6, not-medical-advice line), then data (log persistence, lock-in), then the rest. Say which ones you skipped.

## Report (≤25 lines)
Plan; mutation table; tests strengthened (with before/after output); `npm run gate` exit code (one run); commit hash. Don't push.
