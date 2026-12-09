import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { b64uDecode, vapidAuthorization } from "../src/vapid";

describe("scripts/gen-vapid.mjs", () => {
  it("prints a key pair the worker can sign with, and the signature verifies under the printed public key", async () => {
    const out = execFileSync("node", [new URL("../scripts/gen-vapid.mjs", import.meta.url).pathname], { encoding: "utf8" });
    const lines = out.split("\n").filter((l) => /^[A-Za-z0-9_-]{40,}$/.test(l));
    expect(lines.length).toBe(3);
    const [pub, priv, token] = lines as [string, string, string];
    expect(b64uDecode(token).length).toBe(32); // the owner token
    expect(b64uDecode(pub).length).toBe(65);
    expect(b64uDecode(priv).length).toBe(32);
    const header = await vapidAuthorization("https://web.push.apple.com/x", { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, VAPID_SUBJECT: "mailto:o@example.test" }, new Date());
    const [h, p, s] = (/t=([\w-]+)\.([\w-]+)\.([\w-]+)/.exec(header) as RegExpExecArray).slice(1) as [string, string, string];
    const raw = b64uDecode(pub);
    const key = await crypto.subtle.importKey("raw", raw, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    expect(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, b64uDecode(s), new TextEncoder().encode(`${h}.${p}`))).toBe(true);
  });
});
