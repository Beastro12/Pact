import { defineConfig, devices } from "@playwright/test";

// WebKit only (CLAUDE.md rule 5). Run with `--trace off` (npm run test:e2e does).
//
// The servers only serve what is already built (they never build), so the bytes under test are the bytes the gate
// uploads. `npm run gate` builds first; for a manual run:
//   npm run build && npm run build:push && npm run test:e2e
// Two builds are tested:
//   dist/       the normal app, no reminder server (VITE_PUSH_ORIGIN unset). Every spec except phase5.
//   dist-push/  the same app built with VITE_PUSH_ORIGIN = the local stub worker below and a test VAPID public key.
//               Only phase5.spec.ts runs against it (Phase 5 is the one exception to safety rule 1).
const webkit = { ...devices["iPhone 13"], browserName: "webkit" as const };
// The gate picks free ports per run so concurrent gates in different worktrees never collide.
const port = Number(process.env.PACT_E2E_PORT ?? 4174);
const pushPort = Number(process.env.PACT_E2E_PUSH_PORT ?? port + 1);
const base = `http://127.0.0.1:${port}`;
const pushBase = `http://127.0.0.1:${pushPort}`;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { trace: "off" },
  projects: [
    { name: "app", testMatch: "*.spec.ts", testIgnore: "phase5.spec.ts", use: { ...webkit, baseURL: base } },
    { name: "push", testMatch: "phase5.spec.ts", use: { ...webkit, baseURL: pushBase } },
  ],
  webServer: [
    { command: `npx vite preview --host 127.0.0.1 --port ${port} --strictPort`, url: base, reuseExistingServer: false, timeout: 60_000 },
    { command: `npx vite preview --outDir dist-push --host 127.0.0.1 --port ${pushPort} --strictPort`, url: pushBase, reuseExistingServer: false, timeout: 60_000 },
  ],
});
