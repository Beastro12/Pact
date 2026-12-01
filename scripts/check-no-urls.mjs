// Static check for safety rule 1 (no data leaves the device).
// Playwright cannot see service-worker traffic in WebKit, so scan the built output instead:
// fail if any http(s) URL appears in the service worker, the bundled JS, the HTML or the manifest,
// except the exact allowlisted strings below.
//
// Usage: node scripts/check-no-urls.mjs [dir ...]   (default: dist and dist-spike)
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// Dexie 4.4.7 error-message strings. They are text in thrown Error messages, never fetched. VER (checked in the bundle).
// Every other entry below was read in the built bundle (Phase 1, 1 Dec 2026): a label or namespace string, never fetched.
const ALLOWED = new Set([
  "http://bit.ly/2kdckMn",
  "https://tinyurl.com/y2uuvskb",
  // Preact: XML namespace identifiers passed to createElementNS. Identifiers, not requests.
  "http://www.w3.org/2000/svg",
  "http://www.w3.org/1998/Math/MathML",
  "http://www.w3.org/1999/xhtml",
  // Zod: the IPv6 check builds `http://[${ip}]` as a string for new URL() to parse. Parsing only, no fetch.
  "http://[${e}]",
  // Zod: $schema label strings for z.toJSONSchema output. The app never calls it; never fetched.
  "https://json-schema.org/draft/2020-12/schema",
  "http://json-schema.org/draft-07/schema#",
  "http://json-schema.org/draft-04/schema#",
  // Workbox: text inside a console.warn message in the service-worker helper bundle.
  "https://bit.ly/wb-precache",
]);

const SCAN_EXT = new Set([".js", ".mjs", ".html", ".webmanifest", ".json", ".css"]);
const URL_RE = /https?:\/\/[^\s"'`)<>\\]+/g;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (SCAN_EXT.has(extname(p))) yield p;
  }
}

const dirs = process.argv.slice(2).length ? process.argv.slice(2).map((d) => resolve(d)) : [join(root, "dist"), join(root, "dist-spike")];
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
