import { defineConfig, devices } from "@playwright/test";

// WebKit only (CLAUDE.md rule 5). Run with `--trace off` (npm run test:e2e does).
//
// The server only serves what is already built: dist/ (the Pages artifact). It never builds, so the bytes
// under test are the bytes the gate uploads. `npm run gate` builds first; for a manual run:
//   npm run build && npm run test:e2e
const webkit = { ...devices["iPhone 13"], browserName: "webkit" as const };
// The gate picks a free port per run (PACT_E2E_PORT) so concurrent gates in different worktrees never collide.
const port = Number(process.env.PACT_E2E_PORT ?? 4174);
const base = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { trace: "off" },
  projects: [{ name: "app", testMatch: "*.spec.ts", use: { ...webkit, baseURL: base } }],
  webServer: [{ command: `npx vite preview --host 127.0.0.1 --port ${port} --strictPort`, url: base, reuseExistingServer: false, timeout: 60_000 }],
});
