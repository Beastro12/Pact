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

## Failing first (VER, run output, 9 Dec 2026)
- Secret scan: `Error: Cannot find module '../../scripts/secret-scan.mjs'` (test file with 6 cases, nothing to run) before the script existed. Then green, 6 tests.
- Worker: `Error: Cannot find module '../src/handler'` / `'../src/schedule'` / `'../src/validate'` / `'../src/vapid'`, 4 files failed, "no tests", before `worker/src/` existed. Then 77 tests green; mutations killed: dropping the once-per-day check (2 fail), host match without the dot (3), tz check off (6), Helsinki zone swapped for UTC (16).
- Push service worker: `ENOENT: no such file or directory, open '.../public/push-sw.js'`. Then 5 tests green.
- E2E against the PRE-feature build (main as it was, built into dist-push with the stub origin set): 8 of 8 failed.
  - P5-1..P5-7: `Locator: getByRole('heading', { name: 'Reminders', level: 2 })` / `Expected: visible` / `Error: element(s) not found`.
  - P5-8: `- Array []  + Array [ "CSP-BLOCKED connect-src -> http://127.0.0.1:47312/sub" ]` (the old CSP is `connect-src 'self'` only).
- A bug in my own watcher, found by the E2E before the feature worked: it picked the first allowed call for a path, so a PATCH was judged against the PUT shape (`REQUEST PATCH http://127.0.0.1:47312/sub (not the allowed shape: {"endpoint":null,"time":null})`). Fixed to match on origin + path + method.
- Planted extra field in the app's own PATCH body (`{ endpoint, time, pactName: "Phone" }`), E2E P5-3 on the rebuilt push build: `+     "pactName": "Phone",` in the stub's recorded body, test failed. Removed; green again. P5-8 also proves the watcher itself rejects an extra key, a missing key, a wrong method, a wrong path and a wrong origin.
- Secret scan on a planted fake key (`worker-planted.env` holding a VAPID private key assignment): `secret-scan: FAIL. Possible secrets in the work tree (values not shown):  worker-planted.env:1  VAPID private key value`, exit 1. File removed: `secret-scan: OK (123 files)`, exit 0.
- check-no-urls with the stub origin planted into sw.js: `dist-push/sw.js: http://127.0.0.1:47312`, exit 1.

## Gate
`npm run gate`, exit 0: secret scan OK (150 files), unit 589 passed (1 skipped, as before), worker 77 passed, E2E 92 passed (84 before + 8 new).
