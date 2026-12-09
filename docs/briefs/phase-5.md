# Brief — Phase 5: evening nudge via a minimal push sender

For: one Sonnet build lead, own worktree from main. CLAUDE.md coding rules 1–6, rule 9, safety rule 1 (this phase is its ONLY exception). `src/shared/types/` read-only. Owner decision (P, 30 Nov 2026, build prompt §8 Phase 5): the sender stores only the push subscription, the reminder time and the time zone; the notification text is the fixed string "Check-in time"; tapping opens Today. Precondition met (D-012: push permission granted on the owner's iPhone).

## Plan first (coding rule 1)

## Design (fixed)
- **No payload.** The worker sends a Web Push request with an empty body (VAPID only, no encryption needed). The app's service worker `push` handler always shows `title: "Pact", body: "Check-in time"` and `notificationclick` focuses/opens `./#/today`. Nothing else can ever be in a notification.
- **Worker** in `worker/` (own `package.json`, pinned deps ≥ 2 weeks old; Cloudflare Workers + KV; `wrangler.toml` with a cron trigger `* * * * *`). Endpoints (JSON, CORS restricted to the app origin from an env var):
  - `PUT /sub` body `{ subscription: {endpoint, keys:{p256dh, auth}}, time: "HH:MM", tz: "Europe/Helsinki" }` → upsert keyed by SHA-256(endpoint). Validate strictly (Zod or hand-rolled): https endpoint, known push-service hosts only (`*.push.apple.com`, `fcm.googleapis.com`, `updates.push.services.mozilla.com`, `*.notify.windows.com`), time regex, tz exactly "Europe/Helsinki", body ≤ 2 KB, reject unknown fields.
  - `PATCH /sub` `{ endpoint, time }` → update time.
  - `DELETE /sub` `{ endpoint }` → delete the record; 204. 
  - Cron: every minute, compute the current Helsinki wall-clock HH:MM (DST-aware via `Intl`), send to records whose time matches and that weren't sent today (store `lastSentDate` — the only other field; document it). 404/410 from the push service → delete the record.
  - VAPID: ES256 JWT via WebCrypto; keys from Worker secrets `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (never in the repo). Include `worker/scripts/gen-vapid.mjs` that prints a new key pair locally for the owner.
- **App:** `src/lib/push.ts` + `src/components/ReminderSettings.tsx` (mounted in Settings): on/off, time picker (default 21:00), "Send a test nudge now" (`POST /test {endpoint}` → worker sends one push immediately, rate-limited to 1/min per endpoint), Unsubscribe (DELETE + `subscription.unsubscribe()`). Worker origin from build env `VITE_PUSH_ORIGIN`; when unset, the section says "Reminders aren't set up yet" and makes no calls. The local reminder state (on, time) lives in meta.
- **CSP:** `connect-src 'self'` plus `VITE_PUSH_ORIGIN` only when set (build-time). The no-network E2E watcher allows that one origin and only `PUT/PATCH/DELETE /sub` and `POST /test` with exactly the expected body keys; anything else fails the test.

## Gate additions
- Worker unit tests (vitest in `worker/`, with a KV mock or Miniflare): validation rejects bad hosts/fields/oversize; DST: 21:00 Helsinki fires at the right UTC minute on a winter and a summer date; sends once per day; 410 deletes; DELETE removes; stored record has exactly {endpoint hash key → subscription, time, tz, lastSentDate}.
- App E2E with a local stub worker (Node http in the test, like test 5's server) at `VITE_PUSH_ORIGIN`: subscribe flow (stub `pushManager.subscribe` in WebKit), change time → PATCH, test nudge → POST, unsubscribe → DELETE and the record gone on the stub. No-network watcher green; a planted extra field in the body makes it fail (show it).
- **Secret scan** in `scripts/gate.sh`: fails if a private-key-looking string or `VAPID_PRIVATE_KEY=` value is committed (pin a tool such as `secretlint` or a small script with tests). Show it failing on a planted fake key, then removed.
- `npm run gate` must still run without network access to Cloudflare (no deploy in CI).

## Deploy (do NOT run): write `worker/README.md` with one-command-per-step owner instructions: create a Cloudflare account, `npx wrangler login`, create KV namespace, `node worker/scripts/gen-vapid.mjs`, `npx wrangler secret put …` ×3, `npx wrangler deploy`, then set `VITE_PUSH_ORIGIN` as a GitHub Actions variable for the Pages build.

## Report (≤25 lines)
Plan; failing-first excerpts; secret-scan planted-key output; gate exit; commit hash. Don't push.
