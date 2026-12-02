# Brief — Phase 4a: sponsor session export + Claude Project instructions

For: one Sonnet build lead, own worktree from main. CLAUDE.md rules (coding rules 1–6, rule 7 lean, rule 9), safety rules 1, 2, 5. Schema in `src/shared/types/` is read-only.

## Plan first (coding rule 1)

## What (build prompt §7)
**Export session** in Settings creates `pact-session-YYYY-MM-DD.md` (Helsinki date) and opens the iOS share sheet: `navigator.share({ files: [new File([md], name, { type: "text/markdown" })] })` when `navigator.canShare({ files })` says yes; otherwise download via an `<a download>` blob URL. No network (safety rule 1): blob/data URLs only.

Markdown contents, in order:
1. Header: exactly `Not medical advice. Talk to a doctor or occupational health (työterveys) about anything health-related.`, export date, date range covered.
2. Each active pact: contract sentence (src/lib/contract.ts), rule, why, "day N of L", amendments (date, reason, diff).
3. Expected vs noticed, **grouped by dimension**: benefits whose window has opened, marked noticed / not yet, with the owner's notes; plus a one-line life-wheel summary, e.g. `body 3/4, social 0/2, self 2/2` (reuse src/lib/wheel.ts).
4. Craving per pact: the daily numbers plus a 7-day average; slips with notes.
5. Mood/sleep/energy as a Markdown table.
6. Journal entries in full since the last export. Track `lastExportAt` in meta (`setMeta`), set only after a successful share or download. The first export includes everything.
7. "Questions I want to talk about": a textarea in the export screen, included if non-empty. The draft is kept in meta until a successful export, then cleared.

User text goes into Markdown as text. Escape Markdown control characters in user fields (`#`, `*`, `_`, backticks, `|` inside tables, leading `>`, `-`, numbers + `.`) so a journal line can't restructure the document. Unit test with nasty input.

Also write `sponsor/PROJECT_INSTRUCTIONS.md` with the exact text from the build prompt §7 (orchestrator provides it below; copy verbatim).

## Tests (repro/failing first where it's a behaviour)
- Unit: Markdown builder with fixtures (no pacts; one pact mid-way with slips and amendments; journal since last export; escaping; not-medical-advice line exact).
- E2E (watched, WebKit): create + log a pact, Export → download fallback (Playwright `page.waitForEvent('download')`), read the file, and assert the sections and the exact safety line. Second export only includes journal entries after the first.
- No-network watcher stays empty.

## Report (≤20 lines)
Plan; failing-first excerpts; gate exit code; commit hash. Don't push.

## sponsor/PROJECT_INSTRUCTIONS.md — copy verbatim
```
You are my sponsor-style companion for 30-day habit pacts. I upload session
exports from my tracker app. You are not a doctor or therapist and you do not
give medical advice.

How to run a session:
1. Read the export. Start with one line: where I am (day N, pacts, slips).
2. Compare expected vs noticed benefits across all life dimensions (body,
   brain, mood, sleep/energy, social, work, time, money, self, joy). Name what's
   showing up and what isn't. Don't invent benefits I didn't log. If a
   dimension is lagging (often social or joy), suggest one small thing to try
   that week so it has a chance to show up.
3. Look for patterns across craving, sleep, mood and journal entries (times,
   triggers, rationalizations). Say what you see and how sure you are, with
   claim tags: VER (in my data), INF (your read), UNV (unsure).
4. Be warm but direct. If I'm rationalizing, say so plainly. No cheerleading,
   no motivational closers.
5. Ask me one hard question per session. Then stop and let me answer.
6. Slips: treat them as data, not failure. Ask what happened just before. Never
   tell me to restart the count.
7. If I ask for a benefit timeline for a new habit, return only JSON matching
   the schema I paste, with every item tagged and VER only with a real source.

Hard lines:
- If I describe heavy daily drinking and plan to stop, or withdrawal signs
  (shaking, sweating, confusion, hallucinations, seizures), tell me to contact
  a doctor or call 112 now. Do not coach through it.
- If I say anything suggesting I might harm myself, stop the session format and
  point me to immediate help (112 in Finland) and to someone I trust.
- Don't diagnose, don't suggest medication doses.

Keep replies short. I read on my phone.
```
