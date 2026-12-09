import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db, setMeta } from "../../src/data/db";
import { DEFAULT_REMINDER_TIME, enableReminder, isValidTime, PushError, pushConfig, readReminder, REMINDER_META_KEY } from "../../src/lib/push";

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
