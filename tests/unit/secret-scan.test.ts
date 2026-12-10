import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs script, no types
import { scanText } from "../../scripts/secret-scan.mjs";

// Fake secrets are assembled at run time so this file itself contains nothing the scanner would flag.
const B64 = ["A1b2C3d4E5f6G7h8I9j0", "K1l2M3n4O5p6Q7r8S9t0U1v"].join("");
const pem = ["-----BEGIN ", "PRIVATE KEY-----"].join("");
const ecPem = ["-----BEGIN EC ", "PRIVATE KEY-----"].join("");
const vapid = (v: string) => ["VAPID_PRIVATE", "_KEY=", v].join("");
const jwkD = (v: string) => `{"kty":"EC","crv":"P-256","d":"${v}"}`;

describe("scanText", () => {
  it("flags PEM private keys", () => {
    expect(scanText(pem).length).toBe(1);
    expect(scanText(ecPem).length).toBe(1);
  });
  it("flags a VAPID private key value, in env, JSON and YAML shapes", () => {
    expect(scanText(vapid(B64)).length).toBe(1);
    expect(scanText(["VAPID_PRIVATE", '_KEY: "', B64, '"'].join("")).length).toBe(1);
    expect(scanText(["export VAPID_PRIVATE", "_KEY='", B64, "'"].join("")).length).toBe(1);
  });
  it("flags a JWK private component", () => {
    expect(scanText(jwkD(B64)).length).toBe(1);
  });
  it("flags API token assignments", () => {
    expect(scanText(["CLOUDFLARE_API", "_TOKEN=", B64].join("")).length).toBe(1);
  });
  it("allows names, placeholders and empty values", () => {
    expect(scanText("npx wrangler secret put VAPID_PRIVATE_KEY")).toEqual([]);
    expect(scanText(vapid(""))).toEqual([]);
    expect(scanText(vapid("<paste here>"))).toEqual([]);
    expect(scanText(vapid("${{ secrets.X }}"))).toEqual([]);
    expect(scanText('"d": "short"')).toEqual([]);
    expect(scanText("-----BEGIN PUBLIC KEY-----")).toEqual([]);
  });
});

// A 43-char value with high entropy, assembled at run time (random each run would be flaky, so a fixed mix).
const KEY43 = ["q7Zk3X", "m9Lp2Vb", "N8sT4wY", "c1RfJ6h", "G0aDeU5", "oIx-_K", "Ew3"].join("");
describe("scanText: unlabelled high-entropy 43-char strings", () => {
  it("has the test value at 43 chars", () => expect(KEY43.length).toBe(43));
  it("flags a bare key within 3 lines of the word vapid", () => {
    expect(scanText(["# vapid keys", "", "", KEY43].join("\n")).length).toBe(1);
    expect(scanText([KEY43, "", "", "", "Owner note"].join("\n")).length).toBe(0); // 4 lines away
    for (const w of ["Private", "SECRET", "token", "owner"]) expect(scanText(`${w}\n${KEY43}`).length).toBe(1);
  });
  it("passes a bare key far from the keywords in an ordinary file", () => {
    expect(scanText(`const id = "${KEY43}";\n`)).toEqual([]);
  });
  it("flags a bare key anywhere in a .env file, not elsewhere", () => {
    expect(scanText(`FOO=${KEY43}\n`, { file: "deploy/.env.production" }).length).toBe(1);
    expect(scanText(`FOO=${KEY43}\n`, { file: "deploy/config.txt" })).toEqual([]);
  });
  it("never flags low-entropy 43-char strings, sha512 integrity hashes, lockfiles or Kotus data", () => {
    expect(scanText(`vapid ${"a".repeat(43)}`)).toEqual([]);
    expect(scanText(`token integrity sha512-${KEY43}`)).toEqual([]);
    expect(scanText(`secret ${KEY43}`, { file: "package-lock.json" })).toEqual([]);
    expect(scanText(`secret ${KEY43}`, { file: "src/content/kotus/words.json" })).toEqual([]);
  });
  it("does not report the 44+ char strings as 43", () => {
    expect(scanText(`vapid ${KEY43}x`)).toEqual([]);
  });
});

describe("secret-scan CLI", () => {
  it("fails on a planted key in an untracked file, passes once it is removed", () => {
    const dir = mkdtempSync(join(tmpdir(), "secret-scan-"));
    try {
      execFileSync("git", ["init", "-q"], { cwd: dir });
      writeFileSync(join(dir, "ok.txt"), "nothing here\n");
      const script = new URL("../../scripts/secret-scan.mjs", import.meta.url).pathname;
      const run = () => spawnSync("node", [script], { cwd: dir, encoding: "utf8" });
      expect(run().status).toBe(0);
      writeFileSync(join(dir, "planted.env"), vapid(B64) + "\n");
      const bad = run();
      expect(bad.status).toBe(1);
      expect(bad.stderr).toContain("planted.env");
      expect(bad.stderr).not.toContain(B64); // never echo the secret
      rmSync(join(dir, "planted.env"));
      expect(run().status).toBe(0);
      writeFileSync(join(dir, "notes.md"), `vapid keys:\n${KEY43}\n`);
      const bare = run();
      expect(bare.status).toBe(1);
      expect(bare.stderr).toContain("notes.md");
      expect(bare.stderr).not.toContain(KEY43);
      writeFileSync(join(dir, "notes.md"), `random id\n\n\n\n\n${KEY43}\n`);
      expect(run().status).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
