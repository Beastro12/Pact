import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LockedError,
  amendPact,
  clearNoticed,
  createDraft,
  db,
  getLog,
  listLogs,
  listPacts,
  lockPact,
  noticedMap,
  saveLog,
  setNoticed,
  updateDraft,
} from "../../src/data/db";
import { planAmendment } from "../../src/lib/amend";
import type { Benefit, Pact } from "../../src/shared/types";

beforeEach(async () => {
  // The real clock is before the dates these tests use; setNoticed refuses future days.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-20T10:00:00Z"));
  await db.open();
  await Promise.all([db.pacts.clear(), db.logs.clear(), db.meta.clear()]);
});

afterEach(() => vi.useRealTimers());

const B1: Benefit = {
  id: "pho-cue",
  dimension: "mood",
  text: "Cravings get shorter",
  windowStartDay: 1,
  windowEndDay: 7,
  tag: "INF",
  howItFeels: "x",
  lookFor: "x",
  helpIt: "x",
  whatItAdds: "x",
};
const B2: Benefit = { ...B1, id: "pho-sleep", dimension: "sleep_energy", text: "Sleep is deeper", windowStartDay: 5, windowEndDay: 14 };

/** A locked 30-day pact starting 2026-12-01 with two returns. */
async function lockedPact(over: { mode?: "abstain" | "limit"; ruleText?: string; dailySpendEur?: number } = {}): Promise<Pact> {
  const d = await createDraft({
    name: "Phone",
    mode: over.mode ?? "limit",
    ruleText: over.ruleText ?? "No mobile internet",
    why: "sleep",
    lengthDays: 30,
    startDate: "2026-12-01",
  });
  await updateDraft(d.id, { returns: [B1, B2], ...(over.dailySpendEur !== undefined ? { dailySpendEur: over.dailySpendEur } : {}) });
  return (await lockPact(d.id)).pact;
}

const DAY3 = new Date("2026-12-03T10:00:00Z");
const stored = async (id: string) => (await listPacts()).find((p) => p.id === id)!;

describe("amendPact", () => {
  it("amends the rule, appends {at, reason, diff} and keeps everything else", async () => {
    const p = await lockedPact();
    const out = await amendPact(p.id, { ruleText: "No mobile internet except Maps" }, "Needed for work", DAY3);
    expect(out.ruleText).toBe("No mobile internet except Maps");
    expect(out.amendments).toHaveLength(1);
    expect(out.amendments[0]).toEqual({
      at: DAY3.toISOString(),
      reason: "Needed for work",
      diff: 'ruleText: "No mobile internet" → "No mobile internet except Maps"',
    });
    expect(out.name).toBe(p.name);
    expect(out.lockedAt).toBe(p.lockedAt);
    expect(out.returns).toEqual(p.returns);
    expect((await stored(p.id)).amendments).toHaveLength(1);
  });

  it("describes length and daily spend changes in plain text", async () => {
    const p = await lockedPact({ dailySpendEur: 4 });
    const a = await amendPact(p.id, { lengthDays: 45 }, "Longer is better", DAY3);
    expect(a.amendments[0]?.diff).toBe("lengthDays: 30 → 45");
    const b = await amendPact(p.id, { dailySpendEur: 6.5 }, "Real figure", DAY3);
    expect(b.amendments[1]?.diff).toBe("dailySpendEur: €4 → €6.5");
    const c = await amendPact((await lockedPact()).id, { dailySpendEur: 3 }, "First estimate", DAY3);
    expect(c.amendments[0]?.diff).toBe("dailySpendEur: not set → €3");
  });

  it("describes added, removed and edited benefits", async () => {
    const p = await lockedPact();
    const added: Benefit = { ...B1, id: "custom-1", text: "More patience" };
    const a = await amendPact(p.id, { returns: [...p.returns, added] }, "Add one", DAY3);
    expect(a.amendments[0]?.diff).toBe('returns: added "More patience" (custom-1)');
    const r = await amendPact(p.id, { returns: a.returns.filter((b) => b.id !== "pho-cue") }, "Not true for me", DAY3);
    expect(r.amendments[1]?.diff).toBe('returns: removed "Cravings get shorter" (pho-cue)');
    expect(r.returns.map((b) => b.id)).toEqual(["pho-sleep", "custom-1"]);
    const e = await amendPact(
      p.id,
      { returns: r.returns.map((b) => (b.id === "pho-sleep" ? { ...b, windowEndDay: 20 } : b)) },
      "Slower for me",
      DAY3,
    );
    expect(e.amendments[2]?.diff).toBe('returns: edited "Sleep is deeper" (pho-sleep): windowEndDay 14 → 20');
  });

  it("refuses more than one benefit changed in one amendment", async () => {
    const p = await lockedPact();
    await expect(amendPact(p.id, { returns: [] }, "Clear all", DAY3)).rejects.toThrow(/one benefit/);
    expect((await stored(p.id)).returns).toHaveLength(2);
  });

  it("refuses every forbidden field", async () => {
    const p = await lockedPact();
    for (const change of [
      { name: "Tablet" },
      { startDate: "2026-12-05" },
      { mode: "abstain" },
      { libraryKey: "phone" },
      { safetyAcks: { alcoholGuardAt: "2026-12-02T00:00:00Z" } },
      { status: "stopped" },
      { lockedAt: "2020-01-01T00:00:00Z" },
      { id: "other" },
      { amendments: [] },
      { why: "new words" },
      { surprise: 1 },
    ]) {
      await expect(amendPact(p.id, change as never, "A reason", DAY3), JSON.stringify(change)).rejects.toThrow();
    }
    const now = await stored(p.id);
    expect(now.amendments).toEqual([]);
    expect(now.name).toBe("Phone");
    expect(now.status).toBe("active");
  });

  it("names a forbidden field with a LockedError", async () => {
    const p = await lockedPact();
    await expect(amendPact(p.id, { name: "Tablet" } as never, "A reason", DAY3)).rejects.toBeInstanceOf(LockedError);
  });

  it("refuses an empty or too-short reason", async () => {
    const p = await lockedPact();
    for (const reason of ["", "  ", "ab", "  a "]) {
      await expect(amendPact(p.id, { ruleText: "Changed" }, reason, DAY3)).rejects.toThrow(/reason/i);
    }
    expect((await stored(p.id)).ruleText).toBe("No mobile internet");
  });

  it("refuses a length below today's day N, but allows exactly today's day", async () => {
    const p = await lockedPact();
    const day10 = new Date("2026-12-10T10:00:00Z");
    await expect(amendPact(p.id, { lengthDays: 9 }, "Shorter", day10)).rejects.toThrow(/day 10/);
    await expect(amendPact(p.id, { lengthDays: 10 }, "Shorter", day10)).resolves.toMatchObject({ lengthDays: 10 });
  });

  it("refuses a length outside 7 to 90", async () => {
    const p = await lockedPact();
    await expect(amendPact(p.id, { lengthDays: 6 }, "Too short", DAY3)).rejects.toThrow();
    await expect(amendPact(p.id, { lengthDays: 91 }, "Too long", DAY3)).rejects.toThrow();
    await expect(amendPact(p.id, { lengthDays: 7 }, "Minimum", DAY3)).resolves.toMatchObject({ lengthDays: 7 });
  });

  it("validates the result with the schema (limit pact keeps a rule; a benefit needs its source)", async () => {
    const p = await lockedPact();
    await expect(amendPact(p.id, { ruleText: "" }, "No rule", DAY3)).rejects.toThrow();
    const noSource: Benefit = { ...B1, id: "x1", text: "Study says", tag: "VER" };
    await expect(amendPact(p.id, { returns: [...p.returns, noSource] }, "Add VER", DAY3)).rejects.toThrow();
    expect((await stored(p.id)).amendments).toEqual([]);
  });

  it("refuses an amendment that changes nothing", async () => {
    const p = await lockedPact();
    await expect(amendPact(p.id, { ruleText: "No mobile internet" }, "Same again", DAY3)).rejects.toThrow(/nothing/i);
  });

  it("refuses drafts (updateDraft is for drafts) and unknown pacts", async () => {
    const d = await createDraft({ name: "X", mode: "abstain", ruleText: "", why: "y", lengthDays: 30, startDate: "2026-12-01" });
    await expect(amendPact(d.id, { lengthDays: 40 }, "Draft", DAY3)).rejects.toThrow();
    await expect(amendPact("nope", { lengthDays: 40 }, "Missing", DAY3)).rejects.toThrow();
  });

  it("updateDraft still refuses locked pacts exactly as before", async () => {
    const p = await lockedPact();
    await expect(updateDraft(p.id, { ruleText: "Other" })).rejects.toBeInstanceOf(LockedError);
  });

  it("an alcohol pact amends without being asked for the guard again", async () => {
    const d = await createDraft({ name: "Beer", mode: "abstain", ruleText: "", why: "y", lengthDays: 30, startDate: "2026-12-01" });
    await lockPact(d.id, { alcoholGuardAcknowledged: true });
    const out = await amendPact(d.id, { lengthDays: 40 }, "Longer", DAY3);
    expect(out.lengthDays).toBe(40);
    expect(out.safetyAcks?.alcoholGuardAt).toBeDefined();
  });

  it("two concurrent amendments both land (transaction), none lost", async () => {
    const p = await lockedPact();
    await Promise.all([amendPact(p.id, { lengthDays: 40 }, "First one", DAY3), amendPact(p.id, { ruleText: "Another rule" }, "Second one", DAY3)]);
    const now = await stored(p.id);
    expect(now.amendments).toHaveLength(2);
    expect(now.lengthDays).toBe(40);
    expect(now.ruleText).toBe("Another rule");
  });
});

describe("noticed", () => {
  it("ticks into the log of the day ticked, with a note, and reads back", async () => {
    const p = await lockedPact();
    await setNoticed("2026-12-02", p.id, "pho-cue", "Short ones today");
    expect((await getLog("2026-12-02"))?.benefitsNoticed).toEqual([{ pactId: p.id, benefitId: "pho-cue", note: "Short ones today" }]);
    expect(await noticedMap(p.id)).toEqual({ "pho-cue": { date: "2026-12-02", note: "Short ones today" } });
  });

  it("keeps the rest of an existing log", async () => {
    const p = await lockedPact();
    await saveLog({ date: "2026-12-02", pacts: [{ pactId: p.id, craving: 5, slip: true, slipNote: "late" }], mood: 3, journal: "j", benefitsNoticed: [] });
    await setNoticed("2026-12-02", p.id, "pho-cue");
    const log = await getLog("2026-12-02");
    expect(log?.pacts[0]?.slipNote).toBe("late");
    expect(log?.mood).toBe(3);
    expect(log?.benefitsNoticed).toHaveLength(1);
  });

  it("is idempotent, and re-ticking updates the note where it is stored", async () => {
    const p = await lockedPact();
    await setNoticed("2026-12-02", p.id, "pho-cue", "one");
    await setNoticed("2026-12-04", p.id, "pho-cue", "two");
    expect(await noticedMap(p.id)).toEqual({ "pho-cue": { date: "2026-12-02", note: "two" } });
    expect((await listLogs()).flatMap((l) => l.benefitsNoticed)).toHaveLength(1);
  });

  it("unticking on a later day removes the tick from the log where it is stored", async () => {
    const p = await lockedPact();
    await setNoticed("2026-12-02", p.id, "pho-cue");
    await saveLog({ date: "2026-12-04", pacts: [], mood: 2, benefitsNoticed: [] });
    await clearNoticed(p.id, "pho-cue");
    expect(await noticedMap(p.id)).toEqual({});
    expect(await getLog("2026-12-02")).toBeUndefined(); // the log held only the tick, so it goes
    expect(await getLog("2026-12-04")).toBeDefined(); // other logs untouched
  });

  it("unticking keeps a log that holds other data", async () => {
    const p = await lockedPact();
    await saveLog({ date: "2026-12-02", pacts: [], mood: 4, benefitsNoticed: [] });
    await setNoticed("2026-12-02", p.id, "pho-cue");
    await clearNoticed(p.id, "pho-cue");
    expect((await getLog("2026-12-02"))?.mood).toBe(4);
  });

  it("refuses a tick before the window opens (day N below windowStartDay), allows it on the opening day", async () => {
    const p = await lockedPact();
    await expect(setNoticed("2026-12-04", p.id, "pho-sleep")).rejects.toThrow(/opens on day 5/i);
    expect(await listLogs()).toEqual([]);
    await expect(setNoticed("2026-12-05", p.id, "pho-sleep")).resolves.toBeUndefined();
  });

  it("refuses a tick for a benefit the pact does not have, or a pact that does not exist", async () => {
    const p = await lockedPact();
    await expect(setNoticed("2026-12-02", p.id, "nope")).rejects.toThrow();
    await expect(setNoticed("2026-12-02", "nope", "pho-cue")).rejects.toThrow();
  });

  it("a removed benefit's ticks stay in the logs and in noticedMap", async () => {
    const p = await lockedPact();
    await setNoticed("2026-12-02", p.id, "pho-cue");
    await amendPact(p.id, { returns: p.returns.filter((b) => b.id !== "pho-cue") }, "Not for me", DAY3);
    expect((await noticedMap(p.id))["pho-cue"]?.date).toBe("2026-12-02");
    expect((await getLog("2026-12-02"))?.benefitsNoticed).toHaveLength(1);
  });

  it("noticedMap is per pact", async () => {
    const a = await lockedPact();
    const b = await lockedPact();
    await setNoticed("2026-12-02", a.id, "pho-cue");
    expect(Object.keys(await noticedMap(b.id))).toEqual([]);
  });

  it("slips never change day N: a slip entry leaves the pact's start date and length alone", async () => {
    const p = await lockedPact();
    await saveLog({ date: "2026-12-02", pacts: [{ pactId: p.id, craving: 9, slip: true, slipNote: "bad night" }], benefitsNoticed: [] });
    const now = await stored(p.id);
    expect(now.startDate).toBe("2026-12-01");
    expect(now.lengthDays).toBe(30);
    expect(now.status).toBe("active");
  });
});

describe("planAmendment origin", () => {
  it("an edit that omits origin keeps the original's origin", async () => {
    const p = await lockedPact();
    const rt: Benefit = { ...B1, origin: "roundtrip" };
    const current: Pact = { ...p, returns: [rt, B2] };
    const edited = { ...rt, text: "Cravings fade" } as Benefit;
    delete (edited as { origin?: unknown }).origin;
    const { next } = planAmendment(current, { returns: [edited, B2] }, DAY3);
    expect((next.returns as Benefit[])[0]?.origin).toBe("roundtrip");
    expect((next.returns as Benefit[])[0]?.text).toBe("Cravings fade");
  });
});
