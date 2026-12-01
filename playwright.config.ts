import { defineConfig, devices } from "@playwright/test";

// WebKit only (CLAUDE.md rule 5). Run with `--trace off` (npm run test:e2e does).
// Two servers: the Phase 0 spike on 4173 (kept until the Phase 1 gate) and the app on 4174.
const webkit = { ...devices["iPhone 13"], browserName: "webkit" as const };

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { trace: "off" },
  projects: [
    { name: "spike", testMatch: "spike.spec.ts", use: { ...webkit, baseURL: "http://127.0.0.1:4173" } },
    { name: "app", testMatch: "app.spec.ts", use: { ...webkit, baseURL: "http://127.0.0.1:4174" } },
  ],
  webServer: [
    {
      command: "npm run build:spike && npm run preview:spike",
      url: "http://127.0.0.1:4173",
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: "npm run build && npm run preview",
      url: "http://127.0.0.1:4174",
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
