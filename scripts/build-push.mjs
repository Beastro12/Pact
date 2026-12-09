// Builds the app into dist-push/ for the Phase 5 E2E tests: the same app, with the reminder server pointed at the
// local stub worker (tests/e2e/phase5.spec.ts) and a throwaway VAPID PUBLIC key (public by design; its private half was discarded).
// The ports follow the E2E run: PACT_E2E_PORT (default 4174), stub = PACT_STUB_PORT or PACT_E2E_PORT + 2.
import { spawnSync } from "node:child_process";

const port = Number(process.env.PACT_E2E_PORT ?? 4174);
const stub = Number(process.env.PACT_STUB_PORT ?? port + 2);
const env = {
  ...process.env,
  VITE_PUSH_ORIGIN: `http://127.0.0.1:${stub}`,
  VITE_VAPID_PUBLIC_KEY: "BNZrno8PqLJ7_qEiM46eni75xCGL6pSPa2yIWMjPO81gvLwsrxDORapscVZkBascKVcP7kXIt5siswr8XueXjaA",
};
const r = spawnSync("npx", ["vite", "build", "--outDir", "dist-push"], { stdio: "inherit", env });
process.exit(r.status ?? 1);
