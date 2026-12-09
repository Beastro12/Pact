import type { Env } from "./types";

export function b64uEncode(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function b64uDecode(s: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const bin = atob(s.replaceAll("-", "+").replaceAll("_", "/") + pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

const enc = new TextEncoder();
const JWT_LIFETIME_S = 12 * 3600; // push services allow at most 24 h

/**
 * The VAPID Authorization header value ("vapid t=<ES256 JWT>, k=<public key>") for one push-service endpoint.
 * VAPID_PUBLIC_KEY: base64url of the 65-byte uncompressed P-256 point. VAPID_PRIVATE_KEY: base64url of the 32-byte scalar.
 * (Both are printed by scripts/gen-vapid.mjs.) WebCrypto's ECDSA signature is already the raw r||s form a JWT needs.
 */
export async function vapidAuthorization(endpoint: string, env: Pick<Env, "VAPID_PUBLIC_KEY" | "VAPID_PRIVATE_KEY" | "VAPID_SUBJECT">, now: Date): Promise<string> {
  const pub = env.VAPID_PUBLIC_KEY ? b64uDecode(env.VAPID_PUBLIC_KEY) : new Uint8Array();
  if (pub.length !== 65 || pub[0] !== 4 || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) throw new Error("VAPID secrets are missing or malformed");
  const key = await crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", x: b64uEncode(pub.slice(1, 33)), y: b64uEncode(pub.slice(33, 65)), d: env.VAPID_PRIVATE_KEY, ext: true },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const header = b64uEncode(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64uEncode(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now.getTime() / 1000) + JWT_LIFETIME_S, sub: env.VAPID_SUBJECT })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(`${header}.${claims}`)));
  return `vapid t=${header}.${claims}.${b64uEncode(sig)}, k=${env.VAPID_PUBLIC_KEY}`;
}

/** One empty-body Web Push. Returns the push service's HTTP status. The notification text lives in the app's service worker, not here. */
export async function sendPush(endpoint: string, env: Env, now: Date = new Date()): Promise<number> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { Authorization: await vapidAuthorization(endpoint, env, now), TTL: "3600", Urgency: "normal", "Content-Length": "0" },
  });
  await res.body?.cancel();
  return res.status;
}
