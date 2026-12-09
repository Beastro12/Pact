// Secret scan (Phase 5): fails if something that looks like a private key or a secret assignment is committed.
// Scans every file git tracks plus untracked files that are not ignored, so a key planted before `git add` is caught.
// It never prints the secret itself, only file:line and the rule name.
//
// Rules (each needs a real-looking value, so docs that only name a variable pass):
//  - PEM private key block header
//  - VAPID_PRIVATE_KEY = <value of 32+ base64url characters>
//  - JWK private component: "d": "<43+ base64url characters>"
//  - API token assignments (CLOUDFLARE_API_TOKEN, CF_API_TOKEN, ...) with such a value
//
// Usage: node scripts/secret-scan.mjs        (from anywhere inside a git work tree)
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";

const VALUE = String.raw`["']?[A-Za-z0-9_\-+/=]{32,}["']?`;
const RULES = [
  { name: "PEM private key", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: "VAPID private key value", re: new RegExp(String.raw`VAPID_PRIVATE_KEY["']?\s*[=:]\s*${VALUE}`) },
  { name: "JWK private component", re: /["']d["']\s*:\s*["'][A-Za-z0-9_-]{43,}["']/ },
  { name: "API token value", re: new RegExp(String.raw`\b(?:CLOUDFLARE_API_TOKEN|CF_API_TOKEN|CLOUDFLARE_API_KEY)["']?\s*[=:]\s*${VALUE}`) },
];

/** Returns the rule names that match, one entry per matching line: [{ line, rule }]. */
export function scanText(text) {
  const hits = [];
  text.split(/\r?\n/).forEach((line, i) => {
    for (const rule of RULES) if (rule.re.test(line)) hits.push({ line: i + 1, rule: rule.name });
  });
  return hits;
}

const SKIP_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".woff", ".woff2", ".pdf", ".zip"]);
const MAX_BYTES = 2_000_000;

function main() {
  const top = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
  const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: top, encoding: "utf8" })
    .split("\0")
    .filter(Boolean);
  let scanned = 0;
  const offences = [];
  for (const rel of new Set(files)) {
    if (SKIP_EXT.has(extname(rel).toLowerCase())) continue;
    const path = join(top, rel);
    let size;
    try {
      size = statSync(path).size; // a tracked file deleted in the work tree throws
    } catch {
      continue;
    }
    if (size > MAX_BYTES) continue;
    const buf = readFileSync(path);
    if (buf.includes(0)) continue; // binary
    scanned++;
    for (const h of scanText(buf.toString("utf8"))) offences.push(`  ${rel}:${h.line}  ${h.rule}`);
  }
  if (offences.length > 0) {
    console.error("secret-scan: FAIL. Possible secrets in the work tree (values not shown):");
    for (const o of offences) console.error(o);
    process.exit(1);
  }
  console.log(`secret-scan: OK (${scanned} files)`);
}

if (import.meta.url === new URL(process.argv[1] ?? "", "file://").href) main();
