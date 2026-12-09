import { getMeta, setMeta } from "../data/db";

// Phase 5, the one exception to safety rule 1 (no data leaves the device). The evening nudge needs a push server, so
// this file may send exactly these calls to exactly one origin (VITE_PUSH_ORIGIN, also the only extra connect-src in the CSP):
//   PUT    /sub   { subscription: { endpoint, keys: { p256dh, auth } }, time, tz }
//   PATCH  /sub   { endpoint, time }
//   DELETE /sub   { endpoint }
//   POST   /test  { endpoint }
// Nothing about pacts, logs, journals or benefits is ever sent. The bodies are built field by field below (never by
// spreading an object), and the E2E watcher fails on any other method, path, origin or body key.
// This is the only file in src/ allowed to use the network API (scripts/check-no-urls.mjs).

export const REMINDER_META_KEY = "reminder";
export const DEFAULT_REMINDER_TIME = "21:00";
const TZ = "Europe/Helsinki";
const TIME_RE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export interface ReminderState {
  on: boolean;
  time: string;
}

export type PushFailure = "denied" | "unsupported" | "server" | "invalid" | "limited";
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
  try {
    const res = await fetch(cfg.origin + path, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      credentials: "omit",
      cache: "no-store",
    });
    return res.status;
  } catch {
    throw new PushError("server");
  }
}

/** The subscription fields the server stores, copied one by one so nothing else (expirationTime, extras) can ride along. */
function subscriptionBody(sub: PushSubscription, time: string) {
  const j = sub.toJSON();
  const endpoint = j.endpoint;
  const p256dh = j.keys?.p256dh;
  const auth = j.keys?.auth;
  if (!endpoint || !p256dh || !auth) throw new PushError("invalid");
  return { subscription: { endpoint, keys: { p256dh, auth } }, time, tz: TZ };
}

const ok = (status: number) => status >= 200 && status < 300;

/** Asks for permission (a tap is needed), subscribes, registers the subscription and time with the server, remembers it. */
export async function enableReminder(time: string): Promise<void> {
  const cfg = pushConfig();
  if (!cfg || !pushSupported()) throw new PushError("unsupported");
  if (!isValidTime(time)) throw new PushError("invalid");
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
