# STATE — Pact

Working title: **Pact**. Rename here first.
Owner: Pietro. Reads on his phone. His time is the scarcest resource.

## Current phase
**ALL PHASES (0–6) CODE-COMPLETE on main (9 Dec 2026).** Remaining before 'done' (rule 5): (1) owner's iPhone checklist — docs/OWNER_GUIDE.md + the checklist below; (2) owner deploys the reminder sender — worker/README.md (Cloudflare account, keys, setup code); (3) BLOCKED: dictionary confirmation of viinimarja/viinietikka/viinirypäle.
Repo: Beastro12/Pact (public), branch `main`. Spike URL (VER, from GitHub deployment record): https://beastro12.github.io/Pact/ — capital P; lowercase /pact/ gave the owner an error (P).

## Phase 0 spike results (owner's iPhone, 1 Dec 2026)
| Check | Safari tab | Home-screen app |
|---|---|---|
| (a) standalone | NO | **YES** (VER) |
| (b) IndexedDB write | works | works; **survives swipe-close and phone restart** (VER, owner 1 Dec 2026) |
| (c) persist() / persisted() | NO / NO | **YES / YES** (VER) |
| (d) Push + Notification API | missing | **present, permission granted** (VER) |
| Service worker | registered, shell cached | registered, shell cached (VER) |
- iOS likely 27 (Safari Version/27.2; OS in UA frozen at 18_7). INF.
- Home-screen app and Safari tab keep separate storage (counts 5 vs 2). INF. Owner must always use the icon.
- Push *delivery* not yet tested (needs the Phase 5 sender). UNV.

## Morning decisions for the owner (parked overnight)
1. ~~Allow research hosts~~ DONE: owner approved 30 hosts (1 Dec 2026, P). Was: The content lead couldn't open any source (DNS blocked by the environment's network policy, VER). Needed hosts: pmc.ncbi.nlm.nih.gov, pubmed.ncbi.nlm.nih.gov, jnm.snmjournals.org, academic.oup.com, www.nber.org, stumppi.fi (+ exact URLs to find for Mayo Clinic, Harvard Health, Psychology Today, recoveryanswers.org). Until then every study claim in the library is UNV (honest downgrade, not an error). Approval is a prompt on his side, so it waits for him.

## Owner phone checklist — Phases 1+2 (batched; do when convenient, does not block Phase 3)
1. Delete the old "Pact spike" icon (press and hold → Remove App → Delete from Home Screen).
2. Safari → https://beastro12.github.io/Pact/ → Share → Add to Home Screen → Add. Open Pact from the new icon.
3. Pacts → New pact → name "Phone" → abstain → why → Returns (prefilled, tags shown) → remove one → length 30 → review shows the contract sentence + not-medical-advice line → Lock in.
4. Today: Day 1 of 30, craving slider, slip toggle + note, mood/sleep/energy, journal by dictation (tap mic on keyboard) → Save. Close the app, reopen: values still there.
5. Tap "Timeline": benefit cards, filter chips, scroll to day 30.
6. New pact named "Olutta" → pick the habit in "Which of these fits?" → review shows the alcohol warning, Lock stays grey until "I've read this" is ticked. (Lock it or leave the draft.)
7. New pact named "Nuuska" → review shows the Stumppi line; tap it, Safari opens stumppi.fi.
8. Turn on airplane mode, open Pact: it still works.
9. Confirm or change: contract sentence wording, and that name/start date/rule/returns/daily spend freeze at lock (D-013).
Reply with anything that looked wrong; "all fine" is enough otherwise.

## Research hosts — UNBLOCKED (owner approved, 1–2 Dec 2026 night, P)
- Approved: www.harvardhealth.org, paihdelinkki.fi, ehyt.fi, paihdeneuvonta.fi, a-klinikka.fi (+www.), onlinelibrary.wiley.com, guilfordjournals.com. The environment service rejected web.archive.org (not needed).
- Mayo News Network and CDC block automated readers at their own edge (Akamai); the Mayo claim is VER from the primary study (Bedi 2011) instead.

## BLOCKED — needs owner (2 Dec 2026)
- **Reading Kielitoimiston sanakirja (kielitoimistonsanakirja.fi)** was denied by this session's auto-mode permission classifier (not the network). Needed to confirm 3 compound meanings with a dictionary definition: viinimarja (currant), viinietikka (vinegar), viinirypäle (grape). Currently treated as not-alcohol (INF). Zero safety impact: the alcohol guard still fires on them via the fallback words. To unblock, either add a Bash permission rule for curl to www.kielitoimistonsanakirja.fi, or confirm the three meanings yourself (P).

## Phone checklist additions (Phase 3 gate)
- Notes: tick a benefit, type a note, then immediately swipe the app closed (don't tap Save note). Reopen from the icon: the note is still there. (Covers real iOS pagehide; Playwright WebKit can't prove it.)

## Phone checklist additions (Phase 4 gate)
- Settings → Export session: the iOS share sheet opens (not a download). Share to the Claude app / Files; the .md opens and reads correctly. (Playwright can't test the real share sheet; only the download fallback is E2E-tested.)
- New pact → Returns → Ask my Claude Project → Copy prompt → paste into the Claude app → copy its JSON reply → paste back → Check → accept items → lock. Each pasted item shows "From your Claude Project: source not checked by Pact". (The real clipboard is untestable in WebKit.)
- Settings → Back up everything → save to Files. Then Settings → Restore → pick that file in the iOS file picker → confirm → data unchanged. (iOS file picker untested in E2E.)

## Owner working preferences (P, 1 Dec 2026)
- "Proceed with the build and don't ask me trivial questions like that again."
- So: no one-off phone checks or confirmations mid-phase. Phone checks go only into the phase-gate checklist, batched, and never block the next phase from starting. Defaults in DECISIONS stand unless he objects.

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
1. ~~Location~~: own public repo Beastro12/Pact (owner, 1 Dec 2026, P). D-011.
2. ~~Hosting~~: GitHub Pages on Beastro12/Pact, source GitHub Actions, deploys from main (owner, 1 Dec 2026, P).
3. **Lock-in reading** (from build prompt, `INF`): after locking, returns and rule text change only via a dated amendment with a reason. Confirm at the Phase 1 gate.

## Resume procedure
1. Read this file, then the last `RESUME POINT` in `docs/BUILDLOG.md`.
2. `git status`, `git worktree list`, `ls` — check what is really on disk.
3. Do not re-spawn an agent for work that is already on disk. Review or merge it instead.
4. Continue from the RESUME POINT's "next step".

## Usage plan
- Max two heavy agents at once (build lead + reviewer).
- One phase per window where possible. At ~80% of a window: start nothing new, finish, merge, write RESUME POINT.
- Orchestrator does planning, contracts, merges, reports. Build lead writes code. Haiku agents (`search`, `tests`, `docs`) for lookups and test runs.
