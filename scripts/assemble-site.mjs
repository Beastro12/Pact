// Builds the one Pages artifact: the app at the site root, the Phase 0 spike under spike/.
// Run after `npm run build` and `npm run build:spike`. Output: site/ (git-ignored).
import { cpSync, existsSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const app = join(root, "dist");
const spike = join(root, "dist-spike");
const site = join(root, "site");

for (const dir of [app, spike]) {
  if (!existsSync(join(dir, "index.html"))) {
    console.error(`assemble-site: ${dir} has no index.html (build first)`);
    process.exit(2);
  }
}

rmSync(site, { recursive: true, force: true });
cpSync(app, site, { recursive: true });
cpSync(spike, join(site, "spike"), { recursive: true });
console.log("assemble-site: site/ = app at the root + spike/");
