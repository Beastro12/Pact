// Static check for safety rule 1 (no data leaves the device).
// Playwright cannot see service-worker traffic in WebKit, so scan the built output instead:
// fail if any network-looking URL appears in the service worker, the bundled JS, the HTML or the manifest,
// except the allowlisted strings below, each tied to the file pattern where it was read.
//
// Flags: http(s):// and ws(s):// URLs, and protocol-relative //host.tld URLs. It fails closed: a false
// positive means adding a reasoned, file-scoped allowlist entry, never loosening the pattern.
//
// Usage: node scripts/check-no-urls.mjs [dir ...]   (default: dist)
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// Each entry: the exact string, the files it may appear in ("<scan dir name>/<path inside it>"), and why.
const APP_JS = String.raw`dist(?:-push)?/assets/index-[\w-]+\.js`;
const WORKBOX = String.raw`dist(?:-push)?/workbox-[\w-]+\.js`;
const re = (...parts) => new RegExp(`^(?:${parts.join("|")})$`);

const ALLOWED = [
  // Dexie 4.4.7 error-message strings: text in thrown Errors, never fetched. VER.
  { url: "http://bit.ly/2kdckMn", files: re(APP_JS) },
  { url: "https://tinyurl.com/y2uuvskb", files: re(APP_JS) },
  // Preact: XML namespace identifiers passed to createElementNS. Identifiers, not requests.
  { url: "http://www.w3.org/2000/svg", files: re(APP_JS) },
  { url: "http://www.w3.org/1998/Math/MathML", files: re(APP_JS) },
  { url: "http://www.w3.org/1999/xhtml", files: re(APP_JS) },
  // Zod: the IPv6 check builds `http://[${ip}]` as a string for new URL() to parse. Parsing only, no fetch.
  { url: "http://[${e}]", files: re(APP_JS) },
  // Zod: $schema label strings for z.toJSONSchema output. The app never calls it; never fetched.
  { url: "https://json-schema.org/draft/2020-12/schema", files: re(APP_JS) },
  { url: "http://json-schema.org/draft-07/schema#", files: re(APP_JS) },
  { url: "http://json-schema.org/draft-04/schema#", files: re(APP_JS) },
  // The Finnish quit line (Stumppi, run by Hengitysliitto), shown when the nicotine library file has no support line (src/lib/library.ts).
  // A link the owner may tap (safety rule 4), never fetched.
  { url: "https://www.hengitysliitto.fi/elamanlaatu-ja-hyvinvointi/savuttomuus/", files: re(APP_JS) },
  // Workbox: text inside a console.warn message in the service-worker helper bundle.
  { url: "https://bit.ly/wb-precache", files: re(WORKBOX) },
];

// Benefit-library source links and support lines (src/content/library/*.json, or PACT_LIBRARY_DIR) are data the
// owner may tap, shown as <a href>; the app never fetches them. Each https URL that appears as a string value in
// those files is allowed in the app bundle, and only that exact string. Anything else still fails.
const libraryDir = resolve(root, process.env.PACT_LIBRARY_DIR ?? "src/content/library");
function libraryUrls() {
  const found = new Set();
  const visit = (v) => {
    if (typeof v === "string") {
      if (/^https:\/\/[^\s"'`)<>\\]+$/i.test(v)) found.add(v);
    } else if (Array.isArray(v)) v.forEach(visit);
    else if (v && typeof v === "object") Object.values(v).forEach(visit);
  };
  if (existsSync(libraryDir)) {
    for (const f of readdirSync(libraryDir)) {
      if (f.endsWith(".json") && statSync(join(libraryDir, f)).isFile()) visit(JSON.parse(readFileSync(join(libraryDir, f), "utf8")));
    }
  }
  return found;
}
for (const url of libraryUrls()) ALLOWED.push({ url, files: re(APP_JS) });

// Phase 5 (the one exception to safety rule 1): the reminder server's origin, taken from the same build variable the
// app and the CSP use. Allowed as that exact string in the app bundle and in the HTML (the CSP meta tag), nowhere else.
// Unset means nothing is added. Anything else, including a service worker mention, still fails.
const pushOrigin = process.env.VITE_PUSH_ORIGIN ?? "";
if (pushOrigin) {
  ALLOWED.push({ url: pushOrigin, files: re(APP_JS) });
  // In the CSP meta tag the origin is followed by ";", which the URL pattern below swallows.
  ALLOWED.push({ url: `${pushOrigin};`, files: re(String.raw`dist(?:-push)?/index\.html`) });
}

const SCAN_EXT = new Set([".js", ".mjs", ".html", ".webmanifest", ".json", ".css"]);
// Absolute URLs with a network scheme (case-insensitive).
const SCHEME_RE = /\b(?:https?|wss?):\/\/[^\s"'`)<>\\]+/gi;
// Protocol-relative URLs: //host.tld at the start of a string/attribute/argument. Needs a quote, bracket, `=` or
// comma right before it and a dotted host right after it, so `// comment` and regex literals do not match.
const PROTO_REL_RE = /(?<=["'`(=,])\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+(?=[/\s"'`)<>?#:]|$)[^\s"'`)<>\\]*/gi;

// Bare scheme literals, the building blocks of a URL assembled at run time: a string that is exactly
// "https://", "http://", "wss://", "ws://" or "//" in any quote style, or a template literal that starts
// with a scheme and an interpolation (`https://${host}`), or with a protocol-relative interpolation
// (`//${host}`), or one that appends to something already built (`${scheme}//${host}`, i.e. "}//${").
// Never allowlisted: report where it is instead.
const BARE_RE = /(["'`])(?:(?:https?|wss?):)?\/\/\1|`(?:(?:https?|wss?):)?\/\/\$\{|\}\/\/\$\{/gi;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (SCAN_EXT.has(extname(p))) yield p;
  }
}

const dirs = process.argv.slice(2).length
  ? process.argv.slice(2).map((d) => resolve(d))
  : [join(root, "dist")];
const offences = new Set();
let filesScanned = 0;

for (const dir of dirs) {
  const scanName = basename(dir);
  for (const file of walk(dir)) {
    filesScanned++;
    const where = `${scanName}/${relative(dir, file).split("\\").join("/")}`;
    const text = readFileSync(file, "utf8");
    for (const bare of text.match(BARE_RE) ?? []) offences.add(`${where}: bare scheme literal ${bare}`);
    const found = [...(text.match(SCHEME_RE) ?? []), ...(text.match(PROTO_REL_RE) ?? [])];
    for (const url of found) {
      const ok = ALLOWED.some((a) => a.url === url && a.files.test(where));
      if (!ok) offences.add(`${where}: ${url}`);
    }
  }
}

// Our own source (not dependencies, not tests): no network API calls at all. The dist bundle mixes in dependency
// code that legitimately contains such names, so this scans src/ instead. Override the directory for a plant test
// with PACT_SRC_DIR.
// A bare `fetch` (not only a call: `const f = fetch`), `new Image` and `.src =` (an image load is a request) are
// flagged too. There is no allowlist: current src has no legitimate hit. If one appears, add a reasoned,
// file-scoped exception here rather than loosening the pattern.
const NET_API_RE = /\bfetch\b|\bsendBeacon\b|\bXMLHttpRequest\b|\bWebSocket\s*\(|\bEventSource\s*\(|\bnew\s+Image\b|\.src\s*=(?!=)/g;
const srcDir = resolve(process.env.PACT_SRC_DIR ?? join(root, "src"));
let srcScanned = 0;
if (existsSync(srcDir)) {
  const srcWalk = function* (dir) {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) yield* srcWalk(p);
      else if (/\.(?:ts|tsx|js|jsx|mjs)$/.test(name)) yield p;
    }
  };
  for (const file of srcWalk(srcDir)) {
    srcScanned++;
    const text = readFileSync(file, "utf8");
    const rel = relative(srcDir, file).split("\\").join("/");
    for (const hit of text.match(NET_API_RE) ?? []) {
      // The one reasoned exception (Phase 5): the reminder client may call fetch. Every other network API stays banned there too.
      if (rel === "lib/push.ts" && hit === "fetch") continue;
      offences.add(`src/${rel}: network API ${hit.trim()}`);
    }
  }
}

if (filesScanned === 0) {
  console.error("check-no-urls: no files scanned (did you build first?)");
  process.exit(2);
}
if (offences.size > 0) {
  console.error("check-no-urls: FAIL. Network URLs found outside the file-scoped allowlist:");
  for (const o of offences) console.error("  " + o);
  process.exit(1);
}
console.log(`check-no-urls: OK (${filesScanned} dist files scanned in ${dirs.length} dirs, ${srcScanned} src files checked for network APIs, ${ALLOWED.length} scoped allowlist entries)`);
