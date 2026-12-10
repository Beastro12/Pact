# Build log — Pact

## 30 Nov 2026 — Phase 0 kickoff (orchestrator)
- Found the folder is not empty: it is the Mise repo (Next 16 app, "aitta"), branch `claude/pact-habit-tracker-6xqjoj`. VER.
- Provisional: Pact lives in `pact/` (D-001). Asked owner to confirm.
- Codex not installed; reviewer = fresh general-purpose subagent (D-003). VER.
- Mise is a public repo with no Pages site yet. VER (GitHub API).
- Wrote: `pact/CLAUDE.md`, `pact/STATE.md`, `pact/docs/DECISIONS.md`, this log, `pact/docs/briefs/phase-0.md`.
- No app code written. Waiting for owner to read the plan.

### RESUME POINT
- Phase: 0, pre-start.
- Done: state files and Phase 0 brief.
- Waiting on owner: D-001 (location), D-004 (enable GitHub Pages), read of the plan.
- Next step: on owner OK, spawn build lead (Sonnet) in a worktree with `docs/briefs/phase-0.md`; then reviewer; then merge gate; then send owner the spike checklist.

## 30 Nov 2026 — Phase 0 started
- Owner said run the plan (P). `pact/` folder accepted. Calorie tracker stays in Mise (D-007, P).
- Merged origin/main into the branch (0bd9b73). Calorie tracker was already in main, so there was no conflict.
- Build lead (Sonnet) spawned in a worktree with docs/briefs/phase-0.md.

### RESUME POINT
- Phase: 0, build lead running.
- Waiting on owner: D-004 (enable GitHub Pages).
- Next step: build lead report → reviewer (fresh agent) → merge gate → owner spike checklist. If the session died mid-run: `git worktree list`, review whatever the worktree holds, don't re-spawn blindly.

## 30 Nov 2026 — Phase 0 merged
- Build lead: tasks 1–7 done. Reviewer round 1: approve-with-fixes (10 findings). Fixes applied (failing tests first, recorded). Reviewer round 2: approve.
- Merge gate on merged tree: Pact `npm run gate` exit 0 (typecheck, lint, unit 10/10, app + spike build, static URL check, WebKit E2E 6/6). Mise typecheck 0, lint 0, unit 145/145. VER. Mise `next build` and Mise E2E not run locally (no Mise code changed besides two exclude lines) — CI runs them.
- Mise lint first failed: it scanned the leftover agent worktree in .claude/worktrees. Cause, not a repo bug. Removed the worktree after merge. Lesson: remove worktrees before running Mise lint in the gate.
- Open nits (Phase 1): URL check misses runtime-built/wss URLs; offline test may not prove SW cache in WebKit (UNV); Pages deploys without gate; main-app CSP vs Vite dev.

### RESUME POINT
- Phase: 0 merged on branch. Pages deploy workflow triggers on this push.
- Waiting on: deploy result; if refused by environment protection, owner allows the branch (Settings → Environments → github-pages). Then owner runs the spike checklist on his iPhone and pastes "Copy results".
- Next step: send owner spike URL + checklist; record results as VER in STATE.md; then write Phase 1 brief.

## 30 Nov 2026 — first CI runs on b9fa0ab
- Pact CI (gate, WebKit in Actions): success. VER (run 46518478817).
- Pact spike (Pages): failed at configure-pages with "Get Pages site failed ... Not Found". VER (run 46518478937). Cause: GitHub has no Pages site for the repo, so Pages is not enabled/saved with source "GitHub Actions" (INF). Not a code bug. Asked owner to recheck the setting, then re-run.
- Actions warns Node 20 actions are deprecated (checkout@v4, setup-node@v4, configure-pages@v5). Bump in Phase 1 (INF: newer majors exist).

## 1 Dec 2026 — STOP: Pact conflicts with Mise AGENTS.md
- Mise `AGENTS.md` (on main since f1b2705, 25 Oct 2026) says: "Don't start a different project here, not even in a subfolder. ... stop and ask the owner to create a separate GitHub repository for it, then work there." VER.
- Missed: the session started on `calorie-tracker` (f0c4740), whose AGENTS.md lacked this rule. Merging main (0bd9b73) brought it in; I didn't re-read AGENTS.md after the merge. Lesson: re-read instruction files after every merge from main.
- Pact commits exist only on branch `claude/pact-habit-tracker-6xqjoj`. Mise main is untouched. The Pages deploy was not re-run.

### RESUME POINT
- Phase 0 code done and green, but in the wrong repo. Waiting on owner: a separate repo for Pact.
- Next step: add the new repo, move `pact/` with history (`git subtree split --prefix=pact`), move the two workflows into it, re-run gate + deploy there. Then this branch can be dropped; Mise main never had Pact.

## 1 Dec 2026 — moved to Beastro12/Pact
- Owner created public repo Beastro12/Pact (P). History moved with subtree split (10 commits). Workflows moved to root; deploy runs the full gate before upload (fixes reviewer nit 9).
- First runs on Beastro12/Pact (0a3f450): "Pact gate" success, "Pact spike (Pages)" success incl. deploy job. VER (runs 46600843899, 46600843934). Could not fetch the live URL from the sandbox (proxy). Owner confirms on phone.

### RESUME POINT
- Phase 0: deployed. Waiting on owner's iPhone spike checklist results (pasted "Copy results" + answers to the restart test).
- Next step: record results as VER in STATE.md ((a) install, (b) storage survives close + restart, (c) persist() value, (d) push permission). Decide Phase 5 go/park. Write Phase 1 brief. Bump GitHub Actions majors (Node 20 deprecation) in Phase 1.

## 1 Dec 2026 — spike results, run 1 (owner's iPhone, Safari tab) — P/VER
- UA: iPhone OS 18_7 (frozen), Safari Version/27.2. Build 2026-12-01T10:39:22Z.
- (a) standalone NO on both checks → this run was in a Safari tab, not the home-screen app.
- (b) IndexedDB writes work (count 5). Close/restart survival not reported yet.
- (c) persisted NO, persist() NO, quota 38.4 GB.
- (d) PushManager and Notification missing.
- Service worker: registered, shell cached.
- Read (INF): iOS exposes Push/Notification only to home-screen web apps, so (d) "missing" in a tab is expected and says nothing about Phase 5 yet. (c) may also differ when installed. Need run 2 from the home-screen icon before deciding Phase 5.

### RESUME POINT
- Waiting on owner: run 2 from the home-screen icon + kept/lost after swipe-close and phone restart.
- Next step: record run 2; decide Phase 5 go/park; write Phase 1 brief.

## 1 Dec 2026 — spike run 2 (home-screen app) and Phase 1 start
- Run 2 from the icon: standalone YES, persist YES, Push/Notification present and permission granted, SW cached. VER (owner paste). Restart survival not yet reported.
- Phase 5 precondition met (D-012). Phase 0 gate passed except the restart check, parked, does not block Phase 1.
- Orchestrator wrote schema v1 + migration framework in src/shared/types (typecheck, lint, smoke test pass), Phase 1 brief, D-013.

### RESUME POINT
- Phase 1: build lead running from docs/briefs/phase-1.md in a worktree.
- Owed by owner: kept/lost after swipe-close and phone restart (spike, home-screen icon).
- Next step: build lead report → reviewer → merge gate (remove worktree first) → deploy → owner Phase 1 checklist + confirm D-013 lock-in reading.

## 1 Dec 2026 — Phase 1 build + review round 1
- Build lead: 2a56b46 (gate green: unit 52, E2E 15), then 53670fd freezes name + startDate after lock (failing test first).
- Reviewer on 2a56b46: approve-with-fixes. Must-fix: Today's date computed once → resumed app after midnight would overwrite yesterday's log (INF, no test caught it). Should-fix: runtime key whitelist + lock status/lockedAt/id; per-file URL allowlist + wss/protocol-relative scan; tested bytes ≠ uploaded bytes; /Pact/ prefix E2E for the spike denylist; watched fixture on all app E2E; draft resume E2E.
- Process finding: merging to main deploys the app over the spike at /Pact/. Owner must finish the spike restart check before that merge, then delete the "Pact spike" icon and add Pact fresh.
- Fixes sent to build lead.

### RESUME POINT
- Phase 1: build lead applying review round 1 in worktree agent-abc19232efe4ecbcc (branch worktree-agent-abc19232efe4ecbcc).
- Waiting on owner: spike restart check BEFORE the Phase 1 merge to main.
- Next step: fixes → reviewer re-check of 2a56b46..HEAD → remove worktree → merge gate → push main (deploys) → owner Phase 1 checklist + D-013 confirmation.

## 1 Dec 2026 — Phase 1 merge gate (local, NOT pushed)
- Review rounds: 2a56b46 approve-with-fixes → fb461a3 approve → 4fead12 approve. Build lead's "53 unit tests" was a miscount (reviewer counted every commit; VER).
- Merge gate on merged tree (worktree removed first): exit 0. Unit 51, check-no-urls OK (24 files, 3 dirs), WebKit E2E 21/21 (spike 6, app 14, pages 1). VER.
- Held: push to main deploys the app over the spike at /Pact/. Waiting for owner's spike restart check first.
- Phase 2 backlog (reviewer nits): E2E 12 must assert Save button found + "date changed" alert; check-no-urls template forms `` `//${ `` and `}//${`; Today shows an error when the initial load rejects (today: stuck on "Loading"); serve-pages.mjs prefix check (path.relative).
- OPEN 6 cleanup after owner's Phase 1 gate: delete spike/, spike + pages Playwright projects, serve-pages.mjs, pages.spec.ts, spike allowlist entries, build:site spike copy, navigateFallbackDenylist.

### RESUME POINT
- Phase 1 merged LOCALLY on main (commit below), not pushed. If this container was lost: the branch `worktree-agent-abc19232efe4ecbcc` was never pushed either — check `git log origin/main` vs local before redoing anything.
- Waiting on owner: spike "close: kept/lost, restart: kept/lost".
- Next step: on reply, record it in STATE.md, push main (deploys), send owner the Phase 1 checklist + D-013 confirmation, then Phase 1 gate → OPEN 6 cleanup → Phase 2 brief.

## 1 Dec 2026 evening — Phase 1 deployed, Phase 2 start
- Owner: spike data survived swipe-close and restart (P/VER). Owner asked: no trivial mid-phase questions; batch phone checks at phase gates.
- Phase 1 pushed to main (3e5fd11). Gate CI green; Pages deploy running.
- Owner asked for ~15 h unattended work from ~20:00 Helsinki. No usage meter is visible to the orchestrator (VER: no tool reports it). Hourly heartbeat scheduled task "Pact overnight heartbeat" resumes work from this log if the session stops; it deletes itself after 2 Dec 11:00 Helsinki.
- Schema v2 written (typecheck/lint/unit green). Phase 2 briefs: docs/briefs/phase-2-code.md, phase-2-content.md. D-014.

### RESUME POINT
- Phase 2: code lead + content lead running in separate worktrees (check `git worktree list`).
- Phase 1 owner checklist: not sent yet as a blocking item; will be batched with the Phase 2 gate checklist for the morning.
- Next step: each lead's report → a different reviewer per diff → merge content first, then code → gate (remove worktrees first) → push main → morning summary.

## 1 Dec 2026 night — Phase 2 content lead done
- 00b9ee3: six habit files + _general.json, 12–13 benefits each, 9–10 dimensions each, library test 44/44. VER count 0: every source host is blocked by the network (ENOTFOUND, VER). All former VER rows downgraded to UNV per the build prompt; no VER from memory.
- Parked for owner: allow research hosts (STATE.md morning decision 1). Content reviewer running.

### RESUME POINT
- Content: 00b9ee3 under review. Code lead still running.
- Next step: content review → fixes if needed → merge content → wait for code lead → code review → merge → push → morning summary.

## 1–2 Dec 2026 night — Phase 2 content merged
- Content lead: 00b9ee3 → ba80992 (F1–F12) → 2fa47e4 (round 2: alcohol warning from day 1, aliases restored) → dfafb31 (alc-mood "Call 112"). Reviewer: approve-with-fixes ×2, then approve. Orchestrator checked the one-line dfafb31 diff.
- Library: 6 habits × 12–13 benefits, 9–10 dimensions each, ≥3 windows starting day ≥15 per habit. 0 VER (all source hosts blocked; former VER → UNV). Library test 53/53.
- Merge gate (clean worktree outside the repo, because the code lead's worktree sits inside it): exit 0. Unit 104, check-no-urls OK, WebKit E2E 21/21. VER.
- Gating from /home/user/pact-gate is the pattern while a lead works inside .claude/worktrees.

### RESUME POINT
- Content merged to main. Code lead still running (worktree agent-a249ba6b0c54340b5, based on b2cddfb; it must merge main to pick up the real library files).
- Next step: code lead report → reviewer → merge gate in /home/user/pact-gate → push → morning summary + batched phone checklist.

## 2 Dec 2026 night — Phase 2 code lead done
- e49f9d6 (merged main 9793f22): tasks 0–7 done, spike removed, gate exit 0 (unit 133, WebKit E2E 28). Reviewer running on 9793f22..e49f9d6.
- CLAUDE.md layout updated (spike gone; gate from a worktree outside the repo).

### RESUME POINT
- Code: e49f9d6 under review.
- Next step: review → fixes → merge gate in /home/user/pact-gate → push main → morning summary + batched phone checklist (Phases 1+2).
- Phase 2 code review (e49f9d6): approve-with-fixes. MUST-FIX: alcohol guard missed Finnish inflected names ("Ei alkoholia", "Olutta", "Kaljaa", "Tipaton tammikuu"...) and "Dry January" — reviewer probed it (VER). Lesson: the owner types Finnish; matching must stem. Also: forged safetyAcks via createDraft, NFC normalisation, nicotine Finnish stems, weak badge assertion, money line cap. Mutation runs proved the alcohol-guard and XSS E2Es are real (VER). Fixes sent to code lead.
- Phase 2 code rounds 2–3: a15243e (10 fixes) → d36cb10 (fallback words detect only, never prefill; more Finnish stems). Reviewer: approve, BUT P2-5 flaked once in a full gate (VER: 1 fail, then 33/33 and 8/8). Not merged; build lead is diagnosing the flake (repeat runs) before fixing.
- Phase 3 backlog: Finnish names never prefill (one-option chooser) because aliases are whole-word and Finnish inflects. Needs stem-aware aliases (content + matcher). "Wine gums" prefill accepted (orchestrator).

## 2 Dec 2026 night — Phase 2 code merged
- Flake diagnosed (VER): 6/270 failures in phase2.spec ×15 before; cause = tests moved the clock while Lock→Today was still running (test race, not a product bug). Fix: lockIn() waits for Today + "Day 1 of 30". After: 270/270 and full suite ×3 99/99. Orchestrator reviewed the test-only diff.
- Merge gate in /home/user/pact-gate, run twice: exit 0 both (unit 144, check-no-urls OK, WebKit E2E 33). Schema untouched. VER.
- Owner Phase 1+2 checklist written into STATE.md.

### RESUME POINT
- Phase 2 merged + pushed (deploys). Morning decisions in STATE.md: research hosts; checklist.
- Next step: Phase 3 brief (benefits noticed + notes, slips history, amendments, life wheel, Finnish stem-aware aliases) → lead → review → gate.

## 1 Dec 2026 ~21:30 — hotfix: build output committed by mistake
- d06e196 (orchestrator, Phase 3 briefs) committed 26 files of dist-spike/ and site/ (VER). Cause: Phase 2 removed both from .gitignore while stale build dirs sat in /home/user/pact, and the orchestrator ran `git add -A` without checking status. Effect: lint failed on main → Pages deploy of d06e196 failed (VER); live site stayed on Phase 2 (254e1e8).
- Fix: removed them, re-ignored, eslint ignores .claude/ (agent worktrees) too. Gate from clean worktree: exit 0. Pushed.
- Lesson: orchestrator stages explicit paths only (no `git add -A`) and checks `git status --short` before each commit.
- Phase 3 content (Finnish aliases) done: 4a7bc8f, content test 101/101. Reviewer next. Phase 3 code lead running.

## 1 Dec 2026 21:50 UTC — usage limit hit, resumed
- Both running agents (research redo, Phase 3 review fixes) stopped on the 5-hour usage limit (VER: HTTP 429, "resets 9:50pm UTC"). The heartbeats at 20:08 and 21:08 UTC were queued while the session was out of usage. Uncommitted work was intact in both worktrees (VER, git status). Resumed both at 21:53 UTC via SendMessage, not respawned.
- Lesson: agents now commit after each finished unit, so an interruption loses less.
- Phase 3 review (1346da8): approve-with-fixes. Save/tick race reproduced at the data layer (VER), duplicate return ids accepted, setNoticed future dates, silent alias drops. Fixes in progress.
- Finnish aliases (4a7bc8f) reviewed: approve-with-fixes, judged from memory (INF). NOT merged; redo against Kotus + Voikko is queued (audit D).

### RESUME POINT
- Running: research redo (worktree agent-a61c447…), Phase 3 fixes (agent-ac8b301…).
- Queued: audit D (Finnish aliases via Kotus list + Voikko; voikko-fi is apt-installed in this container but must be re-installed after a container rebuild), then audit F–I, L.
- Next step: Phase 3 fixes → re-review → merge gate; research → review → merge.

## 1–2 Dec 2026 night — research review, Phase 3 round 2 review
- Research (24ba75d): reviewer independently opened 26 sources; all quotes present (VER). Fixes: 91% needs comparison-group context; can-memory attention claim wrong; Lally range modelled; alcohol emergency wording made source-faithful (orchestrator decision: shaky/sweaty → doctor within a day; seizure/hallucinations/confusion → 112); missed Hunt 2018 + Brown & Kuss 2020. Sent back.
- Owner (awake) asked to keep going till morning; remaining research hosts requested and approved (web.archive.org rejected by service, dropped).
- Phase 3 (7ee47b3): all 7 fixes confirmed by mutation (each rule caught). Round 3: N1 decision = ticks allowed after pact end (benefits often appear later), alias normalisation gap, weak test.

### RESUME POINT
- Running: research fixes 1–15 (agent-a61c447…), Phase 3 round 3 (agent-ac8b301…).
- Next: re-reviews → merge Phase 3 code, then research content (rebase-merge; both touch nothing of each other except library-content test expectations) → audit D (Finnish via Kotus+Voikko; voikko apt package installed) → audit F–I, L.

## 2 Dec 2026 ~00:30 Helsinki — Phase 3 deployed; research merge gate failed
- Phase 3 merged to main ab90cc7 (gate ×2 exit 0: unit 203, E2E 44; phase3 ×3 33/33). VER.
- Research content (1b105d0, reviewer approve ×2; both support lines and 5 live pages re-verified by reviewer) merged onto it in /home/user/pact-gate: gate FAILED ×2. P2-9 deterministic (exact-text locator vs note that now carries a source link); P3-6 intermittent (note input empty on Timeline after an amendment; possibly a real NoticedBox sync bug). Merge kept OFF main as origin/claude/research-merge (85c5026). Phase 3 lead diagnosing with evidence.
- Corrigendum (de Visser & Piper 2022) raw text unreachable (publisher Cloudflare; no PMC). Quote labelled as WebFetch-based in sources.md; claim rests on the primary 2020 paper (VER). Owner could open it in a browser to confirm.
- Audit D started: Finnish aliases verified with Kotus list + Voikko, on top of research-merge.

### RESUME POINT
- Running: Phase 3 lead (fix-research-merge: P2-9, P3-6 diagnosis), content lead (finnish-verified).
- Next: fixes → reviewer → gate ×2 → main (research live) → Finnish → reviewer → gate → main → audit F–I, L.

## 2 Dec 2026 00:34 Helsinki — PAUSED by owner for 5 hours (P)
- Owner: "Pause for 5 hours." Both agents stopped, heartbeat scheduled task disabled, one-shot resume scheduled for ~05:35 Helsinki (03:35 UTC).
- State at pause (all pushed to origin, none on main):
  - claude/fix-research-merge @ 40514eb: research content + P2-9 test fix + P3-6 real NoticedBox bug fix (reviewed, approved) + note autosave (40514eb, NOT yet reviewed, gate not confirmed after it).
  - claude/finnish-verified-wip: Kotus copy, check-aliases.py, 198-name Voikko-derived corpus (committed steps 1–2) + WIP step 3 aliases (uncommitted at pause, committed as WIP; not reviewed).
- Main (live): Phase 3 at ab90cc7 + docs.

### RESUME POINT
1. Autosave (40514eb): run gate ×2 + phase3 --repeat-each=5 in a clean worktree; send diff 55e3d26..40514eb to a fresh reviewer (check: localStorage draft is local-only, cleared after save, no data leaves device).
2. If approved: gate ×2 the full fix-research-merge → push to main (research content goes live).
3. Finnish: resume a content lead on claude/finnish-verified-wip from step 3 (brief docs/briefs/finnish-aliases-verified.md); voikko apt packages must be present (`apt-get install -y voikko-fi python3-libvoikko`).
4. Re-enable the heartbeat only if the owner wants unattended work again.

## 2 Dec 2026 05:36 Helsinki — resumed after the owner's 5-hour pause
- Disk intact (VER: worktrees, branches, WebKit, Voikko).
- Step 1: fix-research-merge (research content + P2-9 + P3-6 bug fix + autosave 40514eb) merged onto main in /home/user/pact-gate: gate ×2 exit 0 (unit 206, E2E 49). VER. Held for the autosave review (reviewer running).
- Step 3: Finnish alias lead resumed from WIP b11eb05.
- Autosave review (40514eb): REJECTED. Stale draft (date-scoped key) overwrites newer note text (probe VER); regression: blur-autosave disables the checkbox so an immediate untick is lost (probe VER: fails at 40514eb, passes at 55e3d26); flush never clears drafts; 3 of 5 autosave paths untested (mutation table). Merge held; nothing reached main. Sent back to Phase 3 lead with the reviewer's probe tests.
- Finnish aliases (6b9b141): reviewer approve-with-fixes. Recall 1.0 was corpus-overfit: 11/25 fresh probes missed (pelin, peleissä, Ei vodkaa…), 2 English false prefills (somet* → sometimes). Safety: fallback words missed "vodkaa"/"sätkiä" → guard / quit line would not show (INF). Root fix ordered: a paradigm check over every lemma's forms, for both aliases and safety fallback words, plus an English word-list pass. D-018 corrected (head-word rule withdrawn).

## 2 Dec 2026 morning — process slip, fixed
- f51114b (schema aliasExceptions, D-019) was pushed to main while its gate had FAILED. Cause: my shell chain used `;` before `git push`, so a failed gate didn't stop the push. The gate failure itself was a port collision (4174 held by a reviewer's concurrent mutation runs), not code: unit 203 passed. My port check used `ss`, which isn't installed, so it wrongly reported the port free.
- Fixes: (1) gate.sh now picks a free E2E port per run (PACT_E2E_PORT), so concurrent gates can't collide; (2) gate ×2 on 4804b6f (incl. f51114b): exit 0 both (unit 203, E2E 44), VER; (3) rule for myself: push only inside `if gate passes twice; then push; fi`, never after `;`.
- The port change (playwright.config.ts, gate.sh) still needs review by another agent: queued with the next review.

## 2 Dec 2026 evening — token burn diagnosed (owner: "You burned tokens way too fast")
- Facts (VER, from agent usage reports): research lead ~380k and Finnish lead ~385k tokens on the top model; ~12 reviewer passes on the top model at 100–190k each, each re-running full gates and mutation suites; build leads ~290–390k on Sonnet, resumed many times. Second 5-hour limit hit at ~03:30 UTC (resets 08:30 UTC).
- New CLAUDE.md rule 7: a token budget tracked per window, one heavy agent at a time, Sonnet for build and review, one fix round per review, nits to the backlog, fresh agents over huge resumed contexts.
- Window started 19:52 UTC. Running total: 0.

### RESUME POINT
- fix-research-merge @ da2fcab: autosave approved with 2 small draft-base gaps (MEDIUM test gap, LOW edge). Next: one fresh Sonnet agent fixes both → orchestrator gate ×2 → main (research content goes live).
- finnish-verified: 13 uncommitted files at the usage-limit stop (D-019 rebuild in progress). Next after research is live.

## 2 Dec 2026 ~20:20 UTC — research content + note fixes LIVE
- main 83695e3: research library (every VER opened and quoted; reviewed ×3), both support lines verified (Stumppi/Hengitysliitto, Päihdeneuvonta/EHYT), P2-9 test fix, P3-6 wiped-note bug, note autosave + drafts (reviewed ×3; last 2 gaps fixed in db53a87, each red first).
- Gate ×2 exit 0 (unit 212, E2E 67). VER.
- Slip caught: a first merge attempt named a stale branch ("Already up to date"); the script now aborts if nothing is staged. Nothing wrong reached main.
- Tokens this window: 80.6k (fix agent). Running total ≈ 81k / 1.2M.

### RESUME POINT
- Next: Finnish aliases (finnish-verified, 13 uncommitted files from the usage-limit stop, D-019 rebuild). Fresh Sonnet agent, or resume? Fresh with a tight brief (rule 7).
- Tokens: matcher-diagnosis agent 88.3k. Running total ≈ 169k / 1.2M.
- Finnish: matcher agent (cc4a0f2) strengthened check-aliases.py: corpus run through a Python twin of the app matcher; inflections of unrelated Kotus headwords now checked; konsolidointi gap explained (non-Kotus single-lexeme reading). It found that MY pruning of 16 "redundant" exceptions (2959d3c) was wrong: the weaker check couldn't see the forms they block (kaljamalla, sätkättäen…). Restored plus 9 more. Lesson: "unused under a weaker check" ≠ unused. Paradigm 100% all habits. Sonnet reviewer running.
- Backlog (LOW): the D-019 cases are hardcoded in both Python and vitest (drift risk) → generate from one JSON.
- Finnish review (cc4a0f2, Sonnet): approve-with-fixes. MEDIUM: 7 exceptions hide real alcohol derivations (kaljoittelu, ryypiskely…) because the vocabulary lacked those lemmas; fix the vocabulary so the check guards them. Safety: no guard/quit line for "No gin", "Ei sahtia", "Ei zynejä", "No juul", "Ei piippua"… The reviewer said LOW; the orchestrator raised it to must-fix (safety rules 3/4). Backlog: Netflix/Steam/WhatsApp not in any habit; D-019 cases hardcoded twice; a TS-run corpus test.
- Tokens: matcher agent 131.8k, reviewer (pending count). Running total ≈ 301k+ / 1.2M.

## 2 Dec 2026 ~20:50 UTC — Finnish matching LIVE (audit D closed except the BLOCKED dictionary check)
- Merged finnish-verified. Gate ×2 exit 0: unit 522, check-aliases PASS (Kotus + Voikko, paradigm 100% every habit), E2E 67. VER.
- Orchestrator probe (VER): all 16 alcohol/nicotine safety names trigger the guard or quit line; derived drinking words prefill alcohol again.
- Tokens: Finnish fix agent 153.6k, reviewer 101.0k. Running total ≈ 556k / 1.2M (46%).
- Still BLOCKED: dictionary definitions (Kielitoimiston sanakirja, denied by the permission classifier) for viinimarja / viinietikka / viinirypäle.

### RESUME POINT
- Live on main: Phases 0–3, verified research library, Finnish matching.
- Audit items left (docs/AUDIT-2026-12-01.md): F (mutation pass over Phase 1–2 E2E), G (prove offline uses the SW cache), H (does WebKit report SW traffic?), I (dev-dependency advisories), L (actionlint in the gate). Then Phase 4 (export, backup/restore, round trip).
- Owner phone gate for Phases 1–3 is still pending (STATE.md checklist).

## 2 Dec 2026 ~21:50 UTC — audit G + H closed
- Merged (gate ×2 exit 0: unit 522, E2E 67). G: offline proven to come from the SW (negative control fails). H: WebKit doesn't report SW traffic (experiment); static scan remains the sw.js guard. Reviewer approved with output.
- Owner's six coding rules added to CLAUDE.md (032d2c6). The team line now says one heavy agent (it matches rule 7).
- Tokens: G+H agent 89.9k, reviewer 76.2k. Running total ≈ 722k / 1.2M (60%).

### RESUME POINT
- Next: audit F (mutation pass over Phase 1–2 E2E), then I + L. At 80% (960k), stop starting new work.

## 2 Dec 2026 ~22:30 UTC — audit F closed; window STOP (80% rule)
- Merged (gate ×2 exit 0: unit 522, E2E 67). Every Phase 1–2 E2E test mutated; 3 survivors (P2-5, P2-10, P2-12) strengthened, with values derived from library data, not hardcoded. The reviewer re-ran the P2-10 mutation: killed. VER.
- Tokens: F agent 149.5k, reviewer 74.5k. Window total ≈ 946k / 1.2M (79%). STOP: nothing new starts in this window.

### RESUME POINT
- Live on main: Phases 0–3, verified research library, Finnish matching, audit A–H closed (D: dictionary sub-item BLOCKED).
- Remaining audit: I (dev-dependency advisories: glob/minimatch via workbox-build, typescript-eslint), L (actionlint in the gate).
- Then Phase 4 (export, backup/restore, round trip) — plan first (coding rule 1).
- Owner: phone gate for Phases 1–3 (STATE.md checklist); dictionary permission or confirmation.
- New window: reset the token tally to 0.

## 2 Dec 2026 22:47 UTC — new window (owner: "Go again to next window")
- Tally reset to 0. Caveat: the previous window started ~19:52 UTC; the real limit window may not reset until ~00:50 UTC, and orchestrator tokens aren't in the tally. Starting with a small task.
- Next: audit I + L (brief docs/briefs/audit-il.md).
- Owner meter (P, screenshot 00:47 Helsinki): session 49% (resets 02:50), weekly 60% (resets Fri 11:00). Calibration added to CLAUDE.md rule 7. Plan: finish I+L, then Phase 4 planning only (no build agent) until the session resets; spread Phase 4 over the next days to stay under ~85% weekly.

## 3 Dec 2026 ~01:50 Helsinki — audit I+L and Phase 4a merged
- I+L (6d35141): 0 npm vulnerabilities via scoped overrides; actionlint in gate + CI. CI confirmed actionlint really runs (no SKIPPED line; VER, run log).
- Phase 4a: sponsor export + sponsor/PROJECT_INSTRUCTIONS.md (byte-identical to the brief). Journal completeness fixed for same-day and backfilled edits (each repro first). Reviewer mutations caught; the cancelled-share gap was closed with P4a-5 (mutation fails it). Gate ×2 exit 0: unit 534, E2E 72. VER.
- Backlog (LOW): bare URLs/emails in user text stay auto-linkable in GFM viewers.
- Tokens since the owner's meter reading (00:47): ≈ 493k.

### RESUME POINT
- Next: Phase 4b (JSON backup + restore). Plan is in the Phase 4 table in chat; write the brief first.
- Owner: phone gate for Phases 1–3 + 4a share sheet (STATE.md).

## 3 Dec 2026 ~02:40 Helsinki — Phase 4b merged
- Backup + restore: size checked before read, JSON → envelope → schema version/migrate → Zod per record → confirmation → one-transaction replace. Every safety check mutation-killed (reviewer); the atomicity gap was closed with a test; the orchestrator re-ran the atomicity mutation independently: killed (VER). Gate ×2 exit 0: unit 548, E2E 76.
- Tokens since the owner's meter reading: ≈ 770k.

### RESUME POINT
- Next: Phase 4c (round-trip prompt + paste-back JSON). Brief first.

## 3 Dec 2026 — Phase 4c merged; Phase 4 complete
- 4c: round-trip prompt and paste-back; schema v3 Benefit.origin; Claude-made benefits are marked "source not checked by Pact" on Returns, Timeline and in the export. Reviewer found a HIGH honesty bug (an amendment edit dropped origin): fixed at the data level plus UI; the orchestrator re-ran both untested-red E2Es by reverting the fixes: both failed, then passed (VER). Gate ×2 exit 0: unit 574, E2E 84.
- Tokens since the owner's meter reading (00:47): ≈ 1.12M. Next pause for a meter reading at ~1.5M.

### RESUME POINT
- Phases 0–4 code-complete on main. Owner phone gate pending for all of them (STATE.md).
- Next: Phase 5 plan (push sender). It needs owner decisions: hosting platform account (e.g. Cloudflare), VAPID key storage, and a privacy confirmation. Plan first; don't build before the owner answers.
- Backlog: bare URLs in export text; D-019 cases hardcoded twice; Netflix/Steam/WhatsApp not in habits; dictionary check BLOCKED.

## 9 Dec 2026 — turbo: Phases 5 + 6 merged; Pact code-complete
- Phase 6 (d057041): AA contrast enforced by a test that parses styles.css; 200%-text/320 px layout fixes; dark mode E2E; export text no longer auto-links; docs/OWNER_GUIDE.md (labels verified against src/).
- Phase 5 (ca2abe5): worker (Cloudflare Worker + KV, cron, empty VAPID push, owner token, catch-up scheduling, index instead of KV list), app Reminders settings, CSP widened only to the configured origin, no-network allow-list with exact shapes + Bearer, secret scan in gate. Safety review on the top model ×2: PASS; MEDIUMs (instant fire, cap-fill without auth) fixed; orchestrator re-ran the instant-fire mutation (killed) and phase5 E2E ×5 (55/55); found and fixed the worker not being self-contained (vite peer skipped by legacy-peer-deps). Gate ×2: unit 658, worker 101, E2E 99.
- Tokens this week ≈ 1.04M.

### RESUME POINT
- Nothing left to build. Owner: iPhone checklist (STATE.md + OWNER_GUIDE.md), reminder deploy (worker/README.md), dictionary confirmation (BLOCKED item).
- Backlog (LOW): secret scan entropy rule for unlabelled 43-char keys; E2E body value checks; contrast pair list auto-derivation; D-019 cases single-sourced; Netflix/Steam/WhatsApp aliases; Finnish dictionary check.

## 10 Dec 2026 — backlog cleared
- A (3a3f6fa): secret scan entropy rule for bare 43-char keys; no-network allow-list checks values; single push-host source (worker's predicate). Reviewer mutations killed.
- B (fa9367a): contrast pairs derived from styles.css; D-019 cases in scripts/data/d019-cases.json read by both Python and vitest.
- Brands (81b2359): gaming/social brand aliases through Kotus+Voikko+English checks; collisions rejected (steam/sauna, twitchy, threads/yarn); netflix/whatsapp/discord/telegram/x deliberately not mapped (round trip covers them).
- All gates ×2 exit 0. Tokens this week ≈ 1.53M.

### RESUME POINT
- Nothing left to build. Owner-only: iPhone checklist (STATE.md + docs/OWNER_GUIDE.md), reminder deploy (worker/README.md), dictionary confirmation of viinimarja/viinietikka/viinirypäle (BLOCKED).
- Known accepted gap: English "No Threads" doesn't match social (bare "threads" collides with yarn).

## 10 Dec 2026 — last BLOCKED item resolved
- Owner confirmed (P): viinimarja = currant, viinietikka = vinegar, viinirypäle = grape. INF → P in alias-vocabulary.json and sources.md; STATE.md cleared. No behaviour change (the app already treated them as not-alcohol; the guard still fires on them via fallback words).

### RESUME POINT
- Nothing to build. Owner-only: iPhone checklist, reminder deploy.
