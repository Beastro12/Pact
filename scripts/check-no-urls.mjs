// Static check for safety rule 1 (no data leaves the device).
// Playwright cannot see service-worker traffic in WebKit, so scan the built output instead:
// fail if any http(s) URL appears in the service worker, the bundled JS, the HTML or the manifest,
// except the exact allowlisted strings below.
//
// Usage: node scripts/check-no-urls.mjs [dir ...]   (default: dist-spike)
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// Dexie 4.4.7 error-message strings. They are text in thrown Error messages, never fetched. VER (checked in the bundle).
const ALLOWED = new Set(["http://bit.ly/2kdckMn", "https://tinyurl.com/y2uuvskb"]);

const SCAN_EXT = new Set([".js", ".mjs", ".html", ".webmanifest", ".json", ".css"]);
const URL_RE = /https?:\/\/[^\s"'`)<>\\]+/g;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (SCAN_EXT.has(extname(p))) yield p;
  }
}

const dirs = process.argv.slice(2).length ? process.argv.slice(2).map((d) => resolve(d)) : [join(root, "dist-spike")];
const offences = [];
let filesScanned = 0;

for (const dir of dirs) {
  for (const file of walk(dir)) {
    filesScanned++;
    const text = readFileSync(file, "utf8");
    for (const url of text.match(URL_RE) ?? []) {
      if (!ALLOWED.has(url)) offences.push(`${file}: ${url}`);
    }
  }
}

if (filesScanned === 0) {
  console.error("check-no-urls: no files scanned (did you build first?)");
  process.exit(2);
}
if (offences.length > 0) {
  console.error("check-no-urls: FAIL. http(s) URLs found outside the allowlist:");
  for (const o of offences) console.error("  " + o);
  process.exit(1);
}
console.log(`check-no-urls: OK (${filesScanned} files scanned, ${ALLOWED.size} allowlisted strings)`);
