# Brief — audit I + L: dependency advisories, workflow lint

For: one Sonnet agent, own worktree from main (2402943+). CLAUDE.md coding rules 1–6, rule 7 (lean), rule 9.

## Plan first (coding rule 1)
First section of the report: files, edge cases, verification commands.

## I: moderate advisories
`npm audit` (VER 2 Dec): glob 9.0.0–13.0.7 (GHSA-3g3m-2fjr-6pw4, via workbox-build ← vite-plugin-pwa) and minimatch 7.0.0–11.0.7 (GHSA-g3hv-75wg-m249, via @typescript-eslint/typescript-estree). Latest: glob 15.0.0, minimatch 11.0.10.
- Fix with npm `overrides` in package.json, pinned to exact patched versions at least two weeks old (check `npm view <pkg> time`). Prefer the lowest patched version compatible with each dependent's API (read the advisories for the fixed range).
- Done when: `npm audit` shows 0 moderate+ (output before and after), `npm ci` is clean, and the gate passes, including the PWA build (Workbox precache list unchanged: compare `dist/sw.js` precache entries before and after) and lint.
- If a patched version breaks a dependent, don't force it. Stop, report the exact error, and mark it BLOCKED (rule 9). Never `npm audit fix --force`.

## L: actionlint
- Add `actionlint-py` pinned (1.7.12.25 is current, VER pip index; use a version ≥ 2 weeks old) to the CI apt/pip setup in both workflows, and a gate step after lint that runs actionlint on `.github/workflows/*.yml`. When actionlint isn't installed, print a loud SKIPPED banner (same pattern as the alias check) rather than fail.
- Done when: actionlint passes on the current workflows (fix any real finding in the workflows; surgical), and FAILS on a planted bad workflow (output shown, then removed).

## Report (≤20 lines)
Plan; audit before/after; precache comparison; actionlint pass and planted-fail output; `npm run gate` exit code (one run); commit hash. Don't push.
