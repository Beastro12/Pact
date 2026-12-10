// Secret scan (Phase 5): fails if something that looks like a private key or a secret assignment is committed.
// Scans every file git tracks plus untracked files that are not ignored, so a key planted before `git add` is caught.
// It never prints the secret itself, only file:line and the rule name.
//
// Rules (each needs a real-looking value, so docs that only name a variable pass):
//  - PEM private key block header
//  - VAPID_PRIVATE_KEY = <value of 32+ base64url characters>
//  - JWK private component: "d": "<43+ base64url characters>"
//  - API token assignments (CLOUDFLARE_API_TOKEN, CF_API_TOKEN, ...) with such a value
//  - Unlabelled high-entropy 43-char base64url strings (P-256 private scalars, 32-byte tokens), when within 3 lines of
//    vapid/private/secret/token/owner (case-insensitive), or anywhere in a .env* file. Shannon entropy >= 4.0 bits/char.
//    Not flagged: sha512-/sha256- integrity hashes, package-lock.json, Kotus data.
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

const BARE = /(?<![A-Za-z0-9_+/-])[A-Za-z0-9_-]{43}(?![A-Za-z0-9_+/-])/g;
const KEYWORDS = /vapid|private|secret|token|owner/i;
const NEAR = 3;
const MIN_ENTROPY = 4.0;

function entropy(str) {
  const counts = new Map();
  for (const ch of str) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  let h = 0;
  for (const n of counts.values()) h -= (n / str.length) * Math.log2(n / str.length);
  return h;
}

function bareKeyExempt(file) {
  const f = file.replace(/\\/g, "/");
  return /(^|\/)package-lock\.json$/.test(f) || /kotus/i.test(f);
}

/** Returns the rule names that match, one entry per matching line: [{ line, rule }]. `file` (optional) is the repo path. */
export function scanText(text, { file = "" } = {}) {
  const hits = [];
  const lines = text.split(/\r?\n/);
  const isEnv = /(^|[\\/])\.env[^\\/]*$/.test(file) || /(^|[\\/])[^\\/]*\.env$/.test(file);
  const checkBare = !bareKeyExempt(file);
  lines.forEach((line, i) => {
    const named = new Set();
    for (const rule of RULES) if (rule.re.test(line)) named.add(rule.name);
    if (checkBare && !/sha(?:256|384|512)-/.test(line) && !named.size) {
      const candidates = [...line.matchAll(BARE)].filter((m) => entropy(m[0]) >= MIN_ENTROPY);
      if (candidates.length > 0) {
        const near = lines.slice(Math.max(0, i - NEAR), i + NEAR + 1).some((l) => KEYWORDS.test(l));
        if (isEnv || near) named.add("Unlabelled high-entropy 43-char key");
      }
    }
    for (const rule of named) hits.push({ line: i + 1, rule });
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
    for (const h of scanText(buf.toString("utf8"), { file: rel })) offences.push(`  ${rel}:${h.line}  ${h.rule}`);
  }
  if (offences.length > 0) {
    console.error("secret-scan: FAIL. Possible secrets in the work tree (values not shown):");
    for (const o of offences) console.error(o);
    process.exit(1);
  }
  console.log(`secret-scan: OK (${scanned} files)`);
}

if (import.meta.url === new URL(process.argv[1] ?? "", "file://").href) main();
