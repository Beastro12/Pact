import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  amendPact,
  createDraft,
  db,
  getLog,
  lockPact,
  noticedMap,
  saveDayForm,
  saveLog,
  setNoticed,
  updateDraft,
} from "../../src/data/db";
import { buildLibrary, rejectedAliases } from "../../src/lib/library";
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
  id: "b1",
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
const B2: Benefit = { ...B1, id: "b2", text: "Sleep is deeper" };
const NOW = new Date("2026-12-03T10:00:00Z");

async function locked(over: { lengthDays?: number; mode?: "abstain" | "limit"; ruleText?: string } = {}): Promise<Pact> {
  const d = await createDraft({
    name: "Phone",
    mode: over.mode ?? "abstain",
    ruleText: over.ruleText ?? "",
    why: "w",
    lengthDays: over.lengthDays ?? 30,
    startDate: "2026-12-01",
  });
  await updateDraft(d.id, { returns: [B1, B2] });
  return (await lockPact(d.id)).pact;
}

describe("1. the Today form and ticks do not overwrite each other", () => {
  it("saveDayForm keeps ticks made before, and concurrently with, the save", async () => {
    const p = await locked();
    const fields = { pacts: [{ pactId: p.id, craving: 5, slip: false }], mood: 3 };
    await setNoticed("2026-12-02", p.id, "b1", "first");
    await Promise.all([saveDayForm("2026-12-02", fields, [p.id]), setNoticed("2026-12-02", p.id, "b2")]);
    const log = await getLog("2026-12-02");
    expect(log?.benefitsNoticed.map((n) => n.benefitId).sort()).toEqual(["b1", "b2"]);
    expect(log?.pacts[0]?.craving).toBe(5);
    expect(log?.mood).toBe(3);
  });

  it("saveDayForm and setNoticed in the other order also keep both", async () => {
    const p = await locked();
    await Promise.all([setNoticed("2026-12-02", p.id, "b1"), saveDayForm("2026-12-02", { pacts: [{ pactId: p.id, craving: 2, slip: false }] }, [p.id])]);
    const log = await getLog("2026-12-02");
    expect(log?.benefitsNoticed).toHaveLength(1);
    expect(log?.pacts).toHaveLength(1);
  });

  it("saveDayForm keeps other pacts' entries and drops cleared fields", async () => {
    const p = await locked();
    await saveLog({
      date: "2026-12-02",
      pacts: [
        { pactId: "other", craving: 7, slip: true, slipNote: "n" },
        { pactId: p.id, craving: 1, slip: false },
      ],
      mood: 4,
      journal: "j",
      benefitsNoticed: [],
    });
    await saveDayForm("2026-12-02", { pacts: [{ pactId: p.id, craving: 9, slip: false }] }, [p.id]);
    const log = await getLog("2026-12-02");
    expect(log?.pacts.map((e) => [e.pactId, e.craving]).sort()).toEqual([["other", 7], [p.id, 9]].sort());
    expect(log?.mood).toBeUndefined();
    expect(log?.journal).toBeUndefined();
  });

  it("saveDayForm validates with the schema", async () => {
    await expect(saveDayForm("2026-12-02", { pacts: [], mood: 9 }, [])).rejects.toThrow();
  });
});

describe("2. duplicate benefit ids", () => {
  it("an amendment with a duplicate id is refused", async () => {
    const p = await locked();
    await expect(amendPact(p.id, { returns: [B1, B2, { ...B1, text: "Changed" }] }, "Dup", NOW)).rejects.toThrow(/duplicate|same id/i);
    expect((await db.pacts.get(p.id))?.amendments).toEqual([]);
  });
  it("a draft with duplicate return ids is refused, and so is locking one", async () => {
    const d = await createDraft({ name: "Phone", mode: "abstain", ruleText: "", why: "w", lengthDays: 30, startDate: "2026-12-01" });
    await expect(updateDraft(d.id, { returns: [B1, { ...B1, text: "Changed" }] })).rejects.toThrow(/duplicate|same id/i);
    // a stored row that already has duplicates cannot be locked
    await db.pacts.put({ ...d, returns: [B1, { ...B1, text: "Changed" }] });
    await expect(lockPact(d.id)).rejects.toThrow(/duplicate|same id/i);
  });
});

describe("3. setNoticed date rules (N1: benefits can show up after the pact ends)", () => {
  it("refuses a date before the benefit's window opens, including before the pact starts", async () => {
    const p = await locked();
    await expect(setNoticed("2026-11-30", p.id, "b1")).rejects.toThrow(/opens on day 1/i);
    const late: Benefit = { ...B1, id: "late", windowStartDay: 10, windowEndDay: 14 };
    await db.pacts.put({ ...p, returns: [B1, late] });
    await expect(setNoticed("2026-12-09", p.id, "late")).rejects.toThrow(/opens on day 10/i); // day 9
    await expect(setNoticed("2026-12-10", p.id, "late")).resolves.toBeUndefined(); // day 10
  });
  it("allows a tick after the pact's last day, once the window has opened", async () => {
    const p = await locked({ lengthDays: 7 });
    const late: Benefit = { ...B1, id: "late", windowStartDay: 10, windowEndDay: 14 };
    await db.pacts.put({ ...p, returns: [B1, late] });
    await expect(setNoticed("2026-12-08", p.id, "b1")).resolves.toBeUndefined(); // day 8, pact length 7
    await expect(setNoticed("2026-12-12", p.id, "late", "showed up late")).resolves.toBeUndefined(); // day 12
    expect((await noticedMap(p.id)).late).toEqual({ date: "2026-12-12", note: "showed up late" });
  });
  it("refuses a future date", async () => {
    const p = await locked();
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-12-03T10:00:00Z"));
      await expect(setNoticed("2026-12-04", p.id, "b1")).rejects.toThrow(/not happened/i);
      await expect(setNoticed("2026-12-03", p.id, "b1")).resolves.toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });
  it("refuses a draft or stopped pact; a done pact counts as active", async () => {
    const d = await createDraft({ name: "X", mode: "abstain", ruleText: "", why: "w", lengthDays: 30, startDate: "2026-12-01" });
    await updateDraft(d.id, { returns: [B1] });
    await expect(setNoticed("2026-12-02", d.id, "b1")).rejects.toThrow(/active|done/i);
    const p = await locked();
    await db.pacts.put({ ...p, status: "stopped" });
    await expect(setNoticed("2026-12-02", p.id, "b1")).rejects.toThrow(/active|done/i);
    await db.pacts.put({ ...p, status: "done" });
    await expect(setNoticed("2026-12-02", p.id, "b1")).resolves.toBeUndefined();
  });
});

describe("4. library validation of star aliases", () => {
  const entry = (aliases: string[]) => ({
    key: "alcohol",
    name: "Alcohol",
    aliases,
    benefits: Array.from({ length: 10 }, (_, i) => ({ ...B1, id: `a${i}` })),
    notes: [],
    support: [],
    sourcesCheckedOn: "2026-12-01",
  });
  it("rejects short stems, a leading *, and a space before *, keeps the rest, and reports them", () => {
    const out = buildLibrary({ "x/alcohol.json": entry(["olut*", "olu*", "*viini", "pun viin*", "beer", "ab*"]) });
    expect(out.library.entries.alcohol?.aliases).toEqual(["olut*", "beer"]);
    expect(out.rejected.map((r) => r.alias).sort()).toEqual(["*viini", "ab*", "olu*", "pun viin*"]);
    expect(out.errors.join(" ")).toContain("olu*");
  });
  it("judges the alias as the matcher will see it: olu-* is reported, not silently dropped", () => {
    const out = buildLibrary({ "x/alcohol.json": entry(["olu-*", "olut-*", "beer"]) });
    expect(out.rejected.map((r) => r.alias)).toEqual(["olu-*"]);
    expect(out.errors.join(" ")).toContain("olu-*");
    expect(out.library.entries.alcohol?.aliases).toEqual(["olut-*", "beer"]);
  });
  it("accepts a clean list with no rejections", () => {
    const out = buildLibrary({ "x/alcohol.json": entry(["olut*", "beer"]) });
    expect(out.rejected).toEqual([]);
    expect(out.errors).toEqual([]);
  });
  it("the library the app loaded has no rejected aliases", () => {
    expect(rejectedAliases).toEqual([]);
  });
});
