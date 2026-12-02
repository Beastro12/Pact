# Pact — rules for every agent working in this repo

Pact is a phone-first PWA for 30-day habit pacts. Repo: Beastro12/Pact (public). It was moved here from Beastro12/Mise with history on 1 Dec 2026 (D-011); Mise is Aitta-only. Nothing here may depend on Mise.

Read first, every session: `STATE.md` → last `RESUME POINT` in `docs/BUILDLOG.md` → check what is actually on disk.

## Team
- Orchestrator (top model): plans, owns contracts and `src/shared/types/`, decides, merges, reports.
- Build lead (Sonnet subagent): one phase at a time, in its own git worktree, from a brief in `docs/briefs/`.
- Reviewer: a different subagent from the author, fresh context. Codex is not installed (checked 30 Nov 2026). The author never reviews its own diff.
- One heavy agent at a time (rule 7).

## Rules (condensed)
1. State lives in files: STATE.md, docs/BUILDLOG.md (RESUME POINT after every gate), docs/DECISIONS.md.
2. One owner per path. `src/shared/types/` and the data schema change only through the orchestrator.
3. Worktree per lead. Run the merge gate from a clean worktree OUTSIDE the repo folder (e.g. /home/user/pact-gate), because agent worktrees under .claude/worktrees would be scanned by lint. Merge `--no-ff --no-commit`, run `npm run gate`, commit only on exit 0. Main always builds.
4. Diagnose before fixing. Failing test first, record the failure, then fix.
5. E2E runs in Playwright **WebKit** on every merge. Owner's real-iPhone checklist at every phase gate. Not done until he ran it on his phone.
6. Claim tags on every factual claim in docs, reports and in-app benefit content: `VER` checked against a source, `INF` concluded, `UNV` not confirmed, `P` owner said it.
7. **Token budget (P, 2 Dec 2026: "watch limits better").** No usage meter is visible, so track the `subagent_tokens` each agent reports and keep a running total per 5-hour window in docs/BUILDLOG.md. Budget: about 1.2M agent tokens per window. At ~80% of that, start nothing new, finish, merge, write a RESUME POINT.
   - **Calibration (P, owner's meter, 3 Dec 2026 00:47 Helsinki):** session 49% used (resets 02:50), weekly all-models 60% used (resets Fri 11:00). ~950k agent tokens + orchestrator ≈ 49% of a session, so a full session is ≈ 2M. **The weekly limit is the binding constraint:** work freely up to **80% weekly** (owner, 3 Dec 2026, P), then throttle. With no meter visible: at ~1.5M agent tokens counted since the last reading, pause new work and ask the owner for one meter reading (weekly % + session %). That is a real decision input, not a trivial question. Record each reading here and re-plan.
   - One heavy agent at a time.
   - Build leads and reviewers run on Sonnet. The top model is used only for research and source verification, and for safety-critical verdicts.
   - Reviewers read the diff and run targeted tests; the orchestrator runs the full gate once at merge.
   - One fix round per review. Low/nit findings go to the backlog; they don't start another round. A second re-review happens only for HIGH/MEDIUM fixes.
   - Prefer a fresh agent with a tight brief over resuming one whose context is already huge.
8. Subagent work goes in a written brief: rules, tasks in priority order with "done when", tests, report format with claim tags.
9. **No second-tier substitutes (P, 1 Dec 2026).** If a blocker stops work from being done properly (network, access, tools), remove the blocker: ask for the access now if the owner is reachable. If not, mark the task BLOCKED (not done, not merged as done). Never ship a lesser substitute (e.g. downgrading claims instead of checking sources, judging Finnish from memory instead of using a dictionary). Otherwise park blockers with a note and move on. Ask the owner only about his decisions: irreversible changes, plan changes, his phone or accounts.
10. Owner reports: decision first, ~15 lines, short sentences, QA block (CHECKED / ASSUMED / DIVERGED). Owner steps: one command per step, where to type it, what he should see. Never mix shell commands and chat text in one block.
11. Small releasable steps. Walking skeleton first.

## Coding rules (P, owner, 2 Dec 2026), binding on every agent
1. **Plan before writing.** On multi-file tasks, show a short plan (files touched, edge cases, verification commands) before changing anything.
2. **Verify, don't narrate.** Prove fixes with actual command output, not "I believe this works".
3. **No test-weakening.** Never silence linters, skip tests, or hardcode expected values to get green.
4. **Surgical edits.** Touch only files the task requires; no drive-by refactors.
5. **Repro first.** For bugs, write a failing reproduction before fixing.
6. **Diff before destructive ops.** Show `git diff` (or the exact commands) before pushing, deploying, or running destructive shell actions.

## Safety rules (absolute, each enforced by a test or check)
1. No data leaves the device except owner-triggered Export/Backup. CSP `connect-src 'self'` + E2E test failing on any outside-origin request. Only exception: Phase 5 push sender (subscription + reminder time only).
2. "Not medical advice. Talk to a doctor or occupational health (työterveys) about anything health-related." on the contract screen and in every export.
3. Alcohol guard before locking, must be acknowledged. Unit tested.
4. Nicotine entry links the Finnish quit-smoking service (was Stumppi at stumppi.fi; since 2026 stumppi.fi redirects to hengitysliitto.fi, VER 1 Dec). The current name, URL, number and hours must be verified at the source and quoted in docs/sources.md.
5. Imports untrusted: Zod-validated, rendered as text never HTML, >200 KB rejected, malicious-payload test.
6. Benefit with no tag fails validation. `VER` with no source fails validation.

## Stack
Vite + TypeScript strict + Preact, vite-plugin-pwa, Dexie (IndexedDB), Zod, Vitest, Playwright WebKit. Static hosting. No backend in Phases 0–4. No analytics, no third-party scripts, fonts bundled.

## Layout (target; created in Phase 0–1)
```
./
  CLAUDE.md  STATE.md
  docs/BUILDLOG.md  docs/DECISIONS.md  docs/briefs/  docs/OWNER_GUIDE.md (Phase 6)
  src/shared/types/      orchestrator-owned schema + migrations
  src/content/library/   benefit library JSON
  src/                   app
  tests/unit  tests/e2e
  sponsor/PROJECT_INSTRUCTIONS.md (Phase 4)
  scripts/gate.sh        typecheck, lint, unit, build, URL check, E2E
  .github/workflows/     pact.yml (gate on push/PR), pact-pages.yml (gate + deploy dist/ from main)
```
