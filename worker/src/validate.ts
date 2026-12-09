import type { SubRecord } from "./types";

export const MAX_BODY_BYTES = 2048;

const TIME_RE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const KEY_RE = /^[A-Za-z0-9_-]{16,128}$/;

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

function hostAllowed(host: string): boolean {
  return (
    host === "fcm.googleapis.com" ||
    host === "updates.push.services.mozilla.com" ||
    host === "push.apple.com" ||
    host.endsWith(".push.apple.com") ||
    host === "notify.windows.com" ||
    host.endsWith(".notify.windows.com")
  );
}

/** https only, a known push-service host, default port, no credentials, at most 512 characters. */
export function isAllowedEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== "string" || endpoint.length === 0 || endpoint.length > 512) return false;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  return url.protocol === "https:" && url.port === "" && url.username === "" && url.password === "" && hostAllowed(url.hostname);
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** True when the object has exactly these keys (no more, no fewer). */
function exactKeys(o: Record<string, unknown>, keys: string[]): boolean {
  const have = Object.keys(o);
  return have.length === keys.length && keys.every((k) => Object.hasOwn(o, k));
}

export function validatePut(raw: unknown): Result<{ subscription: SubRecord["subscription"]; time: string; tz: "Europe/Helsinki" }> {
  if (!isPlainObject(raw) || !exactKeys(raw, ["subscription", "time", "tz"])) return { ok: false, error: "fields" };
  const { subscription: sub, time, tz } = raw;
  if (typeof time !== "string" || !TIME_RE.test(time)) return { ok: false, error: "time" };
  if (tz !== "Europe/Helsinki") return { ok: false, error: "tz" };
  if (!isPlainObject(sub) || !exactKeys(sub, ["endpoint", "keys"])) return { ok: false, error: "subscription" };
  if (!isAllowedEndpoint(sub.endpoint)) return { ok: false, error: "endpoint" };
  const keys = sub.keys;
  if (!isPlainObject(keys) || !exactKeys(keys, ["p256dh", "auth"])) return { ok: false, error: "keys" };
  if (typeof keys.p256dh !== "string" || !KEY_RE.test(keys.p256dh) || typeof keys.auth !== "string" || !KEY_RE.test(keys.auth)) {
    return { ok: false, error: "keys" };
  }
  return { ok: true, value: { subscription: { endpoint: sub.endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } }, time, tz } };
}

export function validateEndpointTime(raw: unknown): Result<{ endpoint: string; time: string }> {
  if (!isPlainObject(raw) || !exactKeys(raw, ["endpoint", "time"])) return { ok: false, error: "fields" };
  if (!isAllowedEndpoint(raw.endpoint)) return { ok: false, error: "endpoint" };
  if (typeof raw.time !== "string" || !TIME_RE.test(raw.time)) return { ok: false, error: "time" };
  return { ok: true, value: { endpoint: raw.endpoint, time: raw.time } };
}

export function validateEndpointOnly(raw: unknown): Result<{ endpoint: string }> {
  if (!isPlainObject(raw) || !exactKeys(raw, ["endpoint"])) return { ok: false, error: "fields" };
  if (!isAllowedEndpoint(raw.endpoint)) return { ok: false, error: "endpoint" };
  return { ok: true, value: { endpoint: raw.endpoint } };
}
