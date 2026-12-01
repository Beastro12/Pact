import { defineConfig, devices } from "@playwright/test";

// WebKit only (CLAUDE.md rule 5). Run with `--trace off` (npm run test:e2e does).
//
// The server only serves what is already built: dist/ (the Pages artifact). It never builds, so the bytes
// under test are the bytes the gate uploads. `npm run gate` builds first; for a manual run:
//   npm run build && npm run test:e2e
const webkit = { ...devices["iPhone 13"], browserName: "webkit" as const };

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { trace: "off" },
  projects: [{ name: "app", testMatch: "*.spec.ts", use: { ...webkit, baseURL: "http://127.0.0.1:4174" } }],
  webServer: [{ command: "npm run preview", url: "http://127.0.0.1:4174", reuseExistingServer: false, timeout: 60_000 }],
});
