# STATE — Pact

Working title: **Pact**. Rename here first.
Owner: Pietro. Reads on his phone. His time is the scarcest resource.

## Current phase
**Phase 0 — Setup and iOS spike.** Status: code merged on branch (gate green). Waiting for spike deploy and owner's iPhone checklist.
Branch: `claude/pact-habit-tracker-6xqjoj` (repo beastro12/mise, folder `pact/`).

## Owner's answers — do not ask again (P, given 30 Nov 2026)

| Topic | Answer |
|---|---|
| Platform | Phone-first PWA, installed to iPhone home screen |
| Phone | iPhone only |
| Data | Local only. Nothing leaves the phone except exports the owner triggers. Manual backup. |
| Companion | Export a session file and upload it to a Claude Project that holds sponsor instructions. No API key, no running cost. |
| Benefit timelines | Pre-built library for six habits, plus a copy-prompt / paste-JSON-back round trip for any new habit. Every benefit carries a claim tag. |
| Slips | Logged and journaled. The streak keeps going. No reset to day 0. |
| Daily check-in | Craving 0–10 per active pact; mood, sleep, energy 1–5; free-text journal (voice via iOS keyboard dictation); tick "benefits noticed" |
| Language | English |
| Sponsor tone | Straight-talking sponsor: warm but direct, calls out rationalizing, one hard question per session, no cheerleading |
| Reminders | One evening check-in nudge, sent by a tiny push sender that stores only the reminder time and the push subscription and never sees logs (decided 30 Nov 2026, see Phase 5) |
| Build team | Lean: orchestrator, one build lead, separate reviewer per merge |

## Open questions for the owner (only his decisions)
1. ~~Location~~: `pact/` folder accepted (owner said run the plan as written, 30 Nov 2026, P).
2. ~~Hosting~~: owner enabled GitHub Pages, source GitHub Actions (30 Nov 2026, P). Could not verify via API (proxy blocks the pages endpoint). Possible snag (INF): the `github-pages` environment usually only allows deploys from `main`; our branch may be refused.
3. **Lock-in reading** (from build prompt, `INF`): after locking, returns and rule text change only via a dated amendment with a reason. Confirm at the Phase 1 gate.

## Resume procedure
1. Read this file, then the last `RESUME POINT` in `docs/BUILDLOG.md`.
2. `git status`, `git worktree list`, `ls pact/` — check what is really on disk.
3. Do not re-spawn an agent for work that is already on disk. Review or merge it instead.
4. Continue from the RESUME POINT's "next step".

## Usage plan
- Max two heavy agents at once (build lead + reviewer).
- One phase per window where possible. At ~80% of a window: start nothing new, finish, merge, write RESUME POINT.
- Orchestrator does planning, contracts, merges, reports. Build lead writes code. Haiku agents (`search`, `tests`, `docs`) for lookups and test runs.
