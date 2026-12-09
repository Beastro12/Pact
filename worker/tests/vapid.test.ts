import { describe, expect, it } from "vitest";
import { b64uDecode, b64uEncode, vapidAuthorization } from "../src/vapid";

async function newKeys() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const pub = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  return { pair, d: jwk.d as string, pub: b64uEncode(pub) };
}

describe("vapidAuthorization", () => {
  it("builds 'vapid t=<jwt>, k=<public key>' with a valid ES256 signature", async () => {
    const { pair, d, pub } = await newKeys();
    const now = new Date("2026-12-09T20:00:00Z");
    const header = await vapidAuthorization("https://web.push.apple.com/abc", { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: d, VAPID_SUBJECT: "mailto:o@example.test" }, now);
    const m = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(header);
    expect(m).not.toBeNull();
    const [, h, p, s, k] = m as unknown as [string, string, string, string, string];
    expect(k).toBe(pub);
    expect(JSON.parse(new TextDecoder().decode(b64uDecode(h)))).toEqual({ typ: "JWT", alg: "ES256" });
    const claims = JSON.parse(new TextDecoder().decode(b64uDecode(p)));
    expect(claims).toEqual({ aud: "https://web.push.apple.com", exp: Math.floor(now.getTime() / 1000) + 12 * 3600, sub: "mailto:o@example.test" });
    const sig = b64uDecode(s);
    expect(sig.length).toBe(64); // raw r||s, not DER
    const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pair.publicKey, sig, new TextEncoder().encode(`${h}.${p}`));
    expect(ok).toBe(true);
  });

  it("a signature does not verify under another key", async () => {
    const a = await newKeys();
    const b = await newKeys();
    const header = await vapidAuthorization("https://fcm.googleapis.com/x", { VAPID_PUBLIC_KEY: a.pub, VAPID_PRIVATE_KEY: a.d, VAPID_SUBJECT: "mailto:o@example.test" }, new Date());
    const [h, p, s] = (/t=([\w-]+)\.([\w-]+)\.([\w-]+)/.exec(header) as RegExpExecArray).slice(1) as [string, string, string];
    expect(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, b.pair.publicKey, b64uDecode(s), new TextEncoder().encode(`${h}.${p}`))).toBe(false);
  });

  it("throws a clear error when the secrets are missing or malformed", async () => {
    await expect(vapidAuthorization("https://web.push.apple.com/a", { VAPID_PUBLIC_KEY: "", VAPID_PRIVATE_KEY: "", VAPID_SUBJECT: "mailto:o@example.test" }, new Date())).rejects.toThrow(/VAPID/);
  });
});
