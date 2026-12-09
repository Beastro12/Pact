import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs script, no types
import { scanText } from "../../scripts/secret-scan.mjs";

// Fake secrets are assembled at run time so this file itself contains nothing the scanner would flag.
const B64 = "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1v";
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
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
