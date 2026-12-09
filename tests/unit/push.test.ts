import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db, setMeta } from "../../src/data/db";
import {
  changeReminderTime,
  DEFAULT_REMINDER_TIME,
  disableReminder,
  enableReminder,
  hasSetupCode,
  isValidTime,
  PushError,
  pushConfig,
  readReminder,
  REMINDER_META_KEY,
  saveSetupCode,
  sendTestNudge,
  SETUP_CODE_META_KEY,
} from "../../src/lib/push";

beforeEach(async () => {
  await db.delete();
  await db.open();
});
afterEach(() => vi.unstubAllGlobals());

describe("push client without a reminder server (VITE_PUSH_ORIGIN unset)", () => {
  it("has no config, and turning on throws without a single network call", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    expect(pushConfig()).toBeUndefined();
    await expect(enableReminder("21:00")).rejects.toMatchObject({ code: "unsupported" });
    expect(await enableReminder("21:00").catch((e: unknown) => e)).toBeInstanceOf(PushError);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("reminder state in meta", () => {
  it("defaults to off at 21:00", async () => {
    expect(await readReminder()).toEqual({ on: false, time: DEFAULT_REMINDER_TIME });
    expect(DEFAULT_REMINDER_TIME).toBe("21:00");
  });
  it("reads a saved state and ignores junk", async () => {
    await setMeta(REMINDER_META_KEY, { on: true, time: "20:15" });
    expect(await readReminder()).toEqual({ on: true, time: "20:15" });
    await setMeta(REMINDER_META_KEY, { on: "yes", time: "25:99" });
    expect(await readReminder()).toEqual({ on: false, time: "21:00" });
  });
  it("validates HH:MM", () => {
    for (const t of ["00:00", "07:05", "21:00", "23:59"]) expect(isValidTime(t)).toBe(true);
    for (const t of ["", "24:00", "7:05", "21:60", "21:00:00", "2100"]) expect(isValidTime(t)).toBe(false);
  });
});

// ---- owner token (setup code) ------------------------------------------------------------------------------------

const ENDPOINT = "https://web.push.apple.com/unit-endpoint-0123456789";
const SECRET = "Sup3rS3cretSetupCode_abcdefghijklmnopqrstuvwxyz012345";

/** A node-side stand-in for a phone with a push subscription whose JSON still carries keys (the app must not send them). */
function stubPhone() {
  const sub = { toJSON: () => ({ endpoint: ENDPOINT, expirationTime: null, keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } }), unsubscribe: async () => true };
  const reg = { pushManager: { getSubscription: async () => sub, subscribe: async () => sub } };
  vi.stubGlobal("window", { PushManager: function PushManager() {} });
  vi.stubGlobal("navigator", { serviceWorker: { ready: Promise.resolve(reg) } });
  vi.stubGlobal("Notification", Object.assign(function Notification() {}, { permission: "granted", requestPermission: async () => "granted" }));
  vi.stubEnv("VITE_PUSH_ORIGIN", "https://push.example.test");
  vi.stubEnv("VITE_VAPID_PUBLIC_KEY", "BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");
}
afterEach(() => vi.unstubAllEnvs());

describe("setup code (owner token)", () => {
  it("is stored in meta, trimmed, and can be cleared", async () => {
    expect(await hasSetupCode()).toBe(false);
    await saveSetupCode(`  ${SECRET}\n`);
    expect(await hasSetupCode()).toBe(true);
    expect((await db.meta.get(SETUP_CODE_META_KEY))?.value).toBe(SECRET);
    await saveSetupCode("");
    expect(await hasSetupCode()).toBe(false);
  });

  it("without a code, every reminder action throws 'nocode' and makes no network call", async () => {
    stubPhone();
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    for (const act of [() => enableReminder("21:00"), () => changeReminderTime("20:00"), () => sendTestNudge()]) {
      await expect(act()).rejects.toMatchObject({ code: "nocode" });
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("every call carries Authorization: Bearer <code>, and the PUT body is only {endpoint, time, tz} (no keys)", async () => {
    stubPhone();
    await saveSetupCode(SECRET);
    const calls: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return { status: 204 };
    });
    await enableReminder("21:00");
    await changeReminderTime("20:30");
    await sendTestNudge();
    await disableReminder();
    expect(calls.map((c) => `${c.init.method} ${new URL(c.url).pathname}`)).toEqual(["PUT /sub", "PATCH /sub", "POST /test", "DELETE /sub"]);
    for (const c of calls) expect((c.init.headers as Record<string, string>).authorization).toBe(`Bearer ${SECRET}`);
    expect(JSON.parse(calls[0]?.init.body as string)).toEqual({ endpoint: ENDPOINT, time: "21:00", tz: "Europe/Helsinki" });
    for (const c of calls) expect(c.init.body as string).not.toMatch(/p256dh|auth|keys/);
  });

  it("a 401 from the server becomes 'unauthorized' (wrong code), not a generic server error", async () => {
    stubPhone();
    await saveSetupCode(SECRET);
    vi.stubGlobal("fetch", async () => ({ status: 401 }));
    await expect(sendTestNudge()).rejects.toMatchObject({ code: "unauthorized" });
  });
});
