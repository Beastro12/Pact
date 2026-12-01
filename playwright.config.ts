import { defineConfig, devices } from "@playwright/test";

// WebKit only (CLAUDE.md rule 5). Run with `--trace off` (npm run test:e2e does).
//
// The servers only serve what is already built: dist, dist-spike and site/ (the Pages artifact). They never
// build, so the bytes under test are the bytes the gate uploads. `npm run gate` builds first; for a manual run:
//   npm run build && npm run build:spike && npm run build:site && npm run test:e2e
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
    { name: "pages", testMatch: "pages.spec.ts", use: { ...webkit, baseURL: "http://127.0.0.1:4175" } },
  ],
  webServer: [
    { command: "npm run preview:spike", url: "http://127.0.0.1:4173", reuseExistingServer: false, timeout: 60_000 },
    { command: "npm run preview", url: "http://127.0.0.1:4174", reuseExistingServer: false, timeout: 60_000 },
    { command: "node scripts/serve-pages.mjs 4175", url: "http://127.0.0.1:4175/Pact/", reuseExistingServer: false, timeout: 60_000 },
  ],
});
