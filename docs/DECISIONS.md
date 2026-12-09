# Decisions — Pact

Format: options · choice · reason · reversibility · tag.

## D-001 Where Pact lives — ACCEPTED (P, 30 Nov 2026)
- Options: (a) `pact/` folder in beastro12/mise; (b) new repo.
- Choice (provisional): (a).
- Reason: the session can only push to beastro12/mise, on branch `claude/pact-habit-tracker-6xqjoj` (VER, session config). Creating a new repo needs the owner to ask for it. Pact shares no code with Mise.
- Cost: Mise root tsconfig/eslint glob `**/*.ts` would pick up `pact/`. Phase 0 adds `pact` to Mise's excludes (two-line change outside `pact/`). Mise CI must ignore `pact/`; Pact gets its own workflow with `paths: pact/**`.
- Reversibility: high. `git subtree split --prefix=pact` moves it to its own repo with history.

## D-002 UI library: Preact
- Options: Preact, React.
- Choice: Preact (with `preact/hooks`, no compat unless a dependency needs it).
- Reason: smaller bundle for a phone PWA (INF). No library we plan to use requires React.
- Reversibility: medium. Swap via `preact/compat` alias later is cheap; full rewrite is not needed.

## D-003 Reviewer
- Codex is not installed in this environment (VER, `which codex` empty, 30 Nov 2026).
- Choice: reviewer is a fresh `general-purpose` subagent, never the build lead's own agent, with only the diff + brief + CLAUDE.md as context.
- Reversibility: high.

## D-004 Hosting for spike and app — GitHub Pages ENABLED BY OWNER (P, 30 Nov 2026)
- Options: (a) GitHub Pages via Actions on beastro12/mise (public repo → free); (b) Cloudflare Pages (needs his Cloudflare account).
- Choice (provisional): (a). URL would be `https://beastro12.github.io/mise/` with Vite `base: '/mise/'` (INF, standard Pages layout).
- Needs owner: enable Pages (Settings → Pages → Source: GitHub Actions). Touches his account, so his call.
- Note: Pages serves the repo publicly; the code is public anyway. No personal data is in the code (INF).
- Reversibility: high.

## D-005 Phase 5 evening nudge via minimal push sender — OWNER DECIDED (P, 30 Nov 2026)
- Do not re-ask. Stores only push subscription, reminder time, time zone. Fixed payload "Check-in time".
- Precondition: Phase 0 spike shows home-screen web push works on his iPhone. If not, park Phase 5 and fall back to a recurring iPhone Reminder.
- Platform (Cloudflare Worker + KV or other) decided in Phase 5.

## D-006 Pact folder is a self-contained npm project
- `pact/package.json` with its own lockfile and node_modules. Mise's root `package.json` is untouched.
- Reason: keeps Mise's Next 16 toolchain and Pact's Vite toolchain from interfering (INF).
- Reversibility: high.

## D-007 Calorie tracker stays in Mise — OWNER DECIDED (P, 30 Nov 2026)
- Asked: fold the calorie tracker into Pact? Finding: it was already merged into Mise main (PRs #5, #9) (VER), so no branch conflict exists. It needs a server DB and Oura API, which breaks Pact safety rule 1 (INF).
- Owner chose: leave it in Mise. No change. Pact branch was brought up to date with main (merge 0bd9b73).
- Reversibility: high. A local-only "eating" library habit could be added later.

## D-008 Phase 0 toolchain pins (VER, npm registry, 30 Nov 2026)
- TypeScript pinned to 6.0.3, not 7.x: typescript-eslint 8.72.2 has peer `typescript <6.1.0`.
- vitest 5.1.0 installed with `--legacy-peer-deps` because of an npm 10.9.9 crash ("edgesOut"). `npm ci` on the lockfile works. Revisit when npm is upgraded.
- Moderate minimatch advisory (GHSA-g3hv-75wg-m249) in dev-only typescript-eslint deps. Not in the shipped bundle (INF). No `audit fix --force`.
- Reversibility: high.

## D-009 WebKit for the merge gate
- The proxy blocked Playwright's WebKit download (VER, 403). Created personal environment "mise" that allows cdn.playwright.dev and playwright.download.prss.microsoft.com. Owner approved via prompt (30 Nov 2026).
- Reversibility: high (environment settings).

## D-010 Spike base path './'
- The repo is Beastro12/Mise (capital M), so the Pages URL casing is UNV. Relative base avoids hard-coding it. Reviewer finding 6.

## D-011 Pact moves to its own repo — OWNER DECIDED (P, 1 Dec 2026). Reverses D-001.
- Mise AGENTS.md: "Don't start a different project here, not even in a subfolder." (VER). Missed at first because the session started on a branch without that rule.
- Owner created public Beastro12/Pact. Moved with `git subtree split --prefix=pact` (history kept). Workflows moved to the repo root and paths adjusted.
- D-004 now applies to the Pact repo: Pages, source GitHub Actions, deploys from `main` after the full gate.
- The Mise branch `claude/pact-habit-tracker-6xqjoj` is obsolete; Mise main never had Pact. Mise's Pages setting can be turned off by the owner.

## D-012 Phase 5 precondition met (VER, owner's iPhone, 1 Dec 2026)
- Home-screen app exposes PushManager and Notification; permission request returned "granted". Phase 5 stays in the plan.
- Not yet proven: an actual push arriving on the phone (needs the sender). First Phase 5 task tests that. UNV.

## D-013 Phase 1 contract choices (orchestrator, INF — owner confirms at the Phase 1 gate)
- Contract sentence effort: abstain → "no {name}"; limit → "{ruleText}". Returns: first three texts; none → "the returns I write down as I go". "by day D" = latest listed window end, capped at length.
- After lock, ruleText/returns/mode/lengthDays are refused by the data layer; amendments come in Phase 3.
- CSP meta injected only in production builds so `vite dev` works. Tests run on the production build.
- Pages layout from Phase 1: app at /Pact/, spike at /Pact/spike/ until the Phase 1 gate.
- Zod 4.6.7 pinned (published 12 Oct 2026, VER npm).

## D-014 Schema v2 and Phase 2 split (orchestrator, 1 Dec 2026)
- Schema v2 (orchestrator-owned): Pact.dailySpendEur (owner's €/day estimate, feeds money benefits; frozen at lock), Pact.safetyAcks.alcoholGuardAt, Benefit.amountFormula "dailySpend×day", new LibraryEntry/LibraryNote/SupportLine/LibraryGeneral. Migration 1→2 is identity (all new fields optional). INF: optional fields need no data change.
- Phase 2 runs as two leads in parallel with disjoint paths: content lead owns src/content/library/ + docs/sources.md; code lead owns the rest. Max-two-heavy-agents rule holds (reviewers run after).
- Hand-typed returns land in Phase 2 (simple form); round trip stays Phase 4.
- Life wheel moves to Phase 3 (it fills from noticed ticks, which arrive in Phase 3).
- Spike removed in Phase 2 task 0 (Phase 0 checks all passed).

## D-015 Amendments and backfill (orchestrator, 1 Dec 2026, INF — owner may override at the Phase 3 gate)
- After lock, amendable only via amendPact with a reason: ruleText, returns, lengthDays (≥ current day, 7–90), dailySpendEur. Never: name, startDate, mode, libraryKey, safetyAcks, status, lockedAt, id. Reason: name/start date define the contract and day N.
- Each amendment stores {at, reason, diff} with plain-text diff; shown on Timeline and (Phase 4) in exports.
- Backfill: the last 7 days can be edited from History; older days are read-only. Reason: forgetting a night is normal; rewriting old history is not.
- Noticed ticks live in the log of the day ticked; allowed once the window opens.
- Finnish stem aliases ("olut*") prefill like aliases; fallback guard words still never prefill (Phase 2 rule).

## D-016 Finnish matching: verified stems, not runtime Voikko (orchestrator, 1 Dec 2026)
- Options: (a) runtime morphology in the PWA (Voikko wasm); (b) prefix stems verified offline against the full Kotus word list (94,110 entries) plus the Voikko analyser on a corpus of owner-style names, enforced in the gate and CI.
- (a) via npm "voikko" 1.0.1 was rejected: unknown maintainer, no repo or licence metadata, 14 MB (VER, npm view). An official corevoikko Emscripten build would be acceptable but is a bigger job.
- Choice: (b). Every stem is checked exhaustively, so it is not a guess. Revisit (a) if the corpus shows misses that stems can't fix.
- Reversibility: high.

## D-017 Sources behind a publisher's own bot wall (orchestrator, 2 Dec 2026)
- Wiley (Lally 2010) and Guilford (Hunt 2018) answer automated readers with a Cloudflare challenge; Mayo News Network and CDC with Akamai "Access Denied". Network allowlisting cannot fix that (VER: proxy allows the hosts; the site refuses).
- Rule: a claim from such a source is worded strictly to what the authors' own abstract says (Crossref-deposited abstract, opened and quoted), and the reviewer checks every word against it. Nothing beyond the abstract is claimed. That is the full standard for an abstract-level claim, not a substitute.
- Mayo row 3 closed as superseded: the claim now rests on the primary study (Bedi 2011, PubMed 20817135), a stronger source than a news summary.
- Revisit if the owner can provide full texts (e.g. via his own access).

## D-018 Finnish alias decisions (orchestrator, 2 Dec 2026)
- Schema: LibraryEntry.aliases max 30 → 60. Every verified alias gets a place; recall isn't sacrificed to an arbitrary cap (alcohol needed 48).
- English "pot" dropped (mostly cooking or plants). "weed" kept as the common cannabis word; "weed the garden" is a documented, harmless false prefill.
- Safety fallback stems (tupak*, viin* in src/lib/library.ts) stay greedy on purpose: they only show the guard/support line and a chooser, never prefill (Phase 2 rule).
- Compound meaning: a head-word rule was tried and withdrawn. It would break 18 real names (Pelitauko, Somepaasto, Raittiusviikko…), because Finnish builds viini+marja and peli+tauko the same way (VER, measured by the content lead). The three non-habit compounds (viinimarja, viinietikka, viinirypäle) are listed exceptions, INF, pending dictionary access (BLOCKED, see STATE).
- Recall is measured by a full-paradigm check (every Voikko-accepted form of every habit lemma plus common compounds), not only a hand-written corpus. The first corpus-only result (recall 1.0) was overfit: 11 of 25 fresh probe names missed (VER, reviewer).
- Alias check (scripts/check-aliases.py: Kotus + Voikko) runs in the gate and in both CI workflows.

## D-019 Stem aliases with exceptions (orchestrator, 2 Dec 2026)
- Problem (VER, content lead): with prefix stems only, catching every Voikko-generated form needs 165 alcohol and 77 nicotine aliases. One unrelated Kotus word kills a short stem (viina* ← viinakset, kalja* ← kaljaasi/kaljama, nuuska* ← nuuskaista), so each inflection group then needs its own stem.
- Options: (a) raise the cap to ~170; (b) narrow the required forms; (c) keep the short stem and list the unrelated words as exceptions.
- Choice (c): new schema field LibraryEntry.aliasExceptions (whole words, normalised). A stem matches unless the word is an exception. Reason: it models the real situation (a few colliding words), stays small and readable, and loses no coverage. check-aliases.py verifies that every exception really is an unrelated Kotus/Voikko word, and that the paradigm still passes.
- (b) rejected: it would cut coverage, which rule 9 forbids.

## D-020 Push sender auth and data (orchestrator, 9 Dec 2026)
- CORS is not auth (safety review: a forged Origin could fill the record cap). Added an owner setup code: Worker secret OWNER_TOKEN + the same code pasted once into Pact Settings; sent as `Authorization: Bearer`; constant-time compare; 401 before any KV access. Rejected: a token in the public bundle (not secret), rate limit only (doesn't stop refilling).
- Empty-body push → no encryption keys needed → the worker stores only {endpoint, time, tz, lastSentDate} (p256dh/auth dropped: data minimisation).
- Scheduling: 3-hour catch-up window, once per Helsinki day; a time already passed when saved is skipped for today ("skip:<date>"), cleared if moved later the same day.
