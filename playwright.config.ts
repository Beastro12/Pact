import { defineConfig, devices } from "@playwright/test";

// WebKit only (CLAUDE.md rule 5). Run with `--trace off` (npm run test:e2e does).
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "off",
  },
  projects: [{ name: "webkit", use: { ...devices["iPhone 13"], browserName: "webkit" } }],
  webServer: {
    command: "npm run build:spike && npm run preview:spike",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
