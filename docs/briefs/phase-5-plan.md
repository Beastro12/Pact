# Phase 5 plan (build lead, 9 Dec 2026)

Coding rule 1: files, edge cases, verification, written before code.

## Units (each its own commit, failing test first)
1. **Secret scan.** `scripts/secret-scan.mjs` (+ `tests/unit/secret-scan.test.ts`), wired into `scripts/gate.sh` first. Scans git-tracked and untracked-not-ignored files for PEM private keys, `VAPID_PRIVATE_KEY=<value>`, JWK private `d`, API-token assignments. Test strings are built at run time so the repo holds no match.
2. **Worker** `worker/` (own package.json + lockfile, vitest, no runtime deps): `validate`, `vapid`, `schedule`, `handler`, `index`; `scripts/gen-vapid.mjs`; `wrangler.toml`. Gate runs its typecheck and tests.
3. **App.** `public/push-sw.js` (imported by the Workbox service worker; always "Pact" / "Check-in time"; click opens `#/today`), `src/lib/push.ts`, `src/components/ReminderSettings.tsx` mounted in Settings, `VITE_PUSH_ORIGIN` + `VITE_VAPID_PUBLIC_KEY` (build time), CSP `connect-src 'self' <origin>` only when set, `check-no-urls` allows that one origin and `fetch` only in `src/lib/push.ts`.
4. **E2E** `tests/e2e/phase5.spec.ts` with a Node stub worker; `no-network.ts` learns an allow-list (origin, method, path, exact body key shape). A second build `dist-push` (built with the stub origin) is served for these tests only.
5. **README + gate + BUILDLOG.**

## Edge cases
- Worker: bad host, http, userinfo/port in endpoint, unknown or missing fields, tz != Europe/Helsinki, time "24:00"/"9:5", body > 2 KB (declared and actual), non-JSON, wrong content-type, wrong Origin, PATCH/POST for unknown endpoint, DELETE idempotent, 404/410 from push service deletes, other push failures keep the record, once per Helsinki day, winter (UTC+2) and summer (UTC+3) minute, test nudge rate limit 1/min.
- App: origin or VAPID key unset means no calls at all; permission denied; no PushManager (Safari tab); subscribe or PUT fails means state stays off; unsubscribe when the server is unreachable still unsubscribes locally and says so.

## Verification
`npm run gate` (typecheck, lint, secret scan, unit, worker tests, build x2, URL check x2, E2E). Failing excerpts recorded in docs/BUILDLOG.md.
