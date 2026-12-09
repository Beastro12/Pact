import { deleteMeta, getMeta, setMeta } from "../data/db";

// Phase 5, the one exception to safety rule 1 (no data leaves the device). The evening nudge needs a push server, so
// this file may send exactly these calls to exactly one origin (VITE_PUSH_ORIGIN, also the only extra connect-src in the CSP):
// Every call carries `Authorization: Bearer <setup code>` (the owner token the owner typed in Settings; it lives only in meta,
// never in backups or exports, and is never logged). The server needs no push keys (the push body is empty), so none are sent.
//   PUT    /sub   { endpoint, time, tz }
//   PATCH  /sub   { endpoint, time }
//   DELETE /sub   { endpoint }
//   POST   /test  { endpoint }
// Nothing about pacts, logs, journals or benefits is ever sent. The bodies are built field by field below (never by
// spreading an object), and the E2E watcher fails on any other method, path, origin or body key.
// This is the only file in src/ allowed to use the network API (scripts/check-no-urls.mjs).

export const REMINDER_META_KEY = "reminder";
export const SETUP_CODE_META_KEY = "setupCode";
export const DEFAULT_REMINDER_TIME = "21:00";
const TZ = "Europe/Helsinki";
const TIME_RE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export interface ReminderState {
  on: boolean;
  time: string;
}

export type PushFailure = "denied" | "unsupported" | "server" | "invalid" | "limited" | "nocode" | "unauthorized";
export class PushError extends Error {
  constructor(readonly code: PushFailure) {
    super(code);
  }
}

/** The reminder server and key this build was made for, or undefined: then reminders are off and nothing is ever called. */
export function pushConfig(): { origin: string; vapidKey: string } | undefined {
  const origin = import.meta.env.VITE_PUSH_ORIGIN;
  const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  return origin && vapidKey ? { origin, vapidKey } : undefined;
}

/** Push needs a service worker, the Push API and notifications. On iPhone that means Pact opened from its Home Screen icon. */
export function pushSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && typeof Notification !== "undefined";
}

export function isValidTime(time: string): boolean {
  return TIME_RE.test(time);
}

export async function readReminder(): Promise<ReminderState> {
  const v = await getMeta<Partial<ReminderState>>(REMINDER_META_KEY);
  return { on: v?.on === true, time: typeof v?.time === "string" && isValidTime(v.time) ? v.time : DEFAULT_REMINDER_TIME };
}

/** The saved setup code (owner token), or undefined. Never logged, never exported, not part of backups. */
async function readSetupCode(): Promise<string | undefined> {
  const v = await getMeta<unknown>(SETUP_CODE_META_KEY);
  return typeof v === "string" && v.length > 0 ? v : undefined;
}

export async function hasSetupCode(): Promise<boolean> {
  return (await readSetupCode()) !== undefined;
}

/** Saves the code (whitespace trimmed); an empty value removes it. */
export async function saveSetupCode(code: string): Promise<void> {
  const clean = code.trim();
  if (clean) await setMeta(SETUP_CODE_META_KEY, clean);
  else await deleteMeta(SETUP_CODE_META_KEY);
}

async function saveReminder(state: ReminderState): Promise<void> {
  await setMeta(REMINDER_META_KEY, { on: state.on, time: state.time });
}

function keyBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64url.replaceAll("-", "+").replaceAll("_", "/") + "=".repeat((4 - (b64url.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function registration(): Promise<ServiceWorkerRegistration> {
  return navigator.serviceWorker.ready;
}

/** The browser's current push subscription, or null. Used to reconcile the saved state (the phone can revoke it). */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  return (await registration()).pushManager.getSubscription();
}

async function call(method: "PUT" | "PATCH" | "DELETE" | "POST", path: "/sub" | "/test", body: unknown): Promise<number> {
  const cfg = pushConfig();
  if (!cfg) throw new PushError("unsupported");
  const code = await readSetupCode();
  if (!code) throw new PushError("nocode"); // no code, no call: nothing leaves the phone
  let res: Response;
  try {
    res = await fetch(cfg.origin + path, {
      method,
      headers: { "content-type": "application/json", authorization: `Bearer ${code}` },
      body: JSON.stringify(body),
      credentials: "omit",
      cache: "no-store",
    });
  } catch {
    throw new PushError("server");
  }
  if (res.status === 401) throw new PushError("unauthorized");
  return res.status;
}

/** The only subscription field the server stores is the endpoint; keys and expirationTime are never copied. */
function subscriptionBody(sub: PushSubscription, time: string) {
  const endpoint = sub.toJSON().endpoint;
  if (!endpoint) throw new PushError("invalid");
  return { endpoint, time, tz: TZ };
}

const ok = (status: number) => status >= 200 && status < 300;

/** Asks for permission (a tap is needed), subscribes, registers the subscription and time with the server, remembers it. */
export async function enableReminder(time: string): Promise<void> {
  const cfg = pushConfig();
  if (!cfg || !pushSupported()) throw new PushError("unsupported");
  if (!isValidTime(time)) throw new PushError("invalid");
  if (!(await hasSetupCode())) throw new PushError("nocode");
  const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") throw new PushError("denied");
  const reg = await registration();
  const existing = await reg.pushManager.getSubscription();
  const sub = existing ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(cfg.vapidKey) }));
  try {
    if (!ok(await call("PUT", "/sub", subscriptionBody(sub, time)))) throw new PushError("server");
  } catch (e) {
    if (!existing) await sub.unsubscribe().catch(() => false); // leave nothing behind that the server does not know about
    throw e;
  }
  await saveReminder({ on: true, time });
}

/** New reminder time. If the server lost the record (404), registers the subscription again. */
export async function changeReminderTime(time: string): Promise<void> {
  if (!isValidTime(time)) throw new PushError("invalid");
  const sub = await currentSubscription();
  if (!sub) throw new PushError("unsupported");
  const endpoint = sub.toJSON().endpoint;
  if (!endpoint) throw new PushError("invalid");
  const status = await call("PATCH", "/sub", { endpoint, time });
  if (status === 404) {
    if (!ok(await call("PUT", "/sub", subscriptionBody(sub, time)))) throw new PushError("server");
  } else if (!ok(status)) throw new PushError("server");
  await saveReminder({ on: true, time });
}

/** One immediate push (the server limits this to one per minute). */
export async function sendTestNudge(): Promise<void> {
  const sub = await currentSubscription();
  const endpoint = sub?.toJSON().endpoint;
  if (!endpoint) throw new PushError("unsupported");
  const status = await call("POST", "/test", { endpoint });
  if (status === 429) throw new PushError("limited");
  if (!ok(status)) throw new PushError("server");
}

/**
 * Turns reminders off: tells the server to delete the record, then drops the browser subscription either way.
 * Returns whether the server confirmed. If it could not be reached the subscription is gone anyway, so no nudge can
 * arrive; the server forgets the dead record at its next send (404/410).
 */
export async function disableReminder(): Promise<{ serverConfirmed: boolean }> {
  const state = await readReminder();
  const sub = await currentSubscription();
  let serverConfirmed = true;
  const endpoint = sub?.toJSON().endpoint;
  if (endpoint) {
    try {
      serverConfirmed = ok(await call("DELETE", "/sub", { endpoint }));
    } catch {
      serverConfirmed = false;
    }
  }
  await sub?.unsubscribe().catch(() => false);
  await saveReminder({ on: false, time: state.time });
  return { serverConfirmed };
}

/** Saved "on" but the phone dropped the subscription (permission revoked, app data cleared): record that it is off. */
export async function markOff(time: string): Promise<void> {
  await saveReminder({ on: false, time });
}
