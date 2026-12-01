import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  GuardError,
  LockedError,
  createDraft,
  db,
  getLog,
  getLogResult,
  getMeta,
  listLogs,
  listPacts,
  lockPact,
  saveLog,
  setMeta,
  takeInvalidReports,
  updateDraft,
} from "../../src/data/db";
import { SCHEMA_VERSION } from "../../src/shared/types";

beforeEach(async () => {
  await db.open();
  await Promise.all([db.pacts.clear(), db.logs.clear(), db.meta.clear()]);
  takeInvalidReports();
});

const RETURN = {
  id: "r1",
  dimension: "body",
  text: "deeper sleep",
  windowStartDay: 1,
  windowEndDay: 7,
  tag: "INF",
  howItFeels: "x",
  lookFor: "x",
  helpIt: "x",
  whatItAdds: "x",
} as const;

const draft = { name: "Phone", mode: "abstain", ruleText: "", why: "sleep", lengthDays: 30, startDate: "2026-12-01" } as const;

describe("pacts", () => {
  it("creates a draft with empty returns and amendments", async () => {
    const p = await createDraft(draft);
    expect(p.status).toBe("draft");
    expect(p.lockedAt).toBeUndefined();
    expect(p.returns).toEqual([]);
    expect(await listPacts()).toHaveLength(1);
  });

  it("rejects an invalid draft (length out of range)", async () => {
    await expect(createDraft({ ...draft, lengthDays: 3 })).rejects.toThrow();
    expect(await listPacts()).toHaveLength(0);
  });

  it("a draft can be edited and resumed", async () => {
    const p = await createDraft(draft);
    const u = await updateDraft(p.id, { lengthDays: 21, why: "more energy" });
    expect(u.lengthDays).toBe(21);
    expect((await listPacts())[0]?.why).toBe("more energy");
  });

  it("locks: sets lockedAt, status active, records the persist() answer", async () => {
    const p = await createDraft(draft);
    const { pact, persisted } = await lockPact(p.id);
    expect(pact.status).toBe("active");
    expect(pact.lockedAt).toMatch(/^\d{4}-\d\d-\d\dT/);
    // Node has no navigator.storage, so the honest answer here is "unknown".
    expect(persisted).toBeNull();
    const meta = await getMeta<{ persisted: boolean | null }>("persistResult");
    expect(meta?.persisted).toBeNull();
  });

  it("deletes the wizardStep bookkeeping row when locking", async () => {
    const p = await createDraft(draft);
    await setMeta(`wizardStep:${p.id}`, 3);
    await lockPact(p.id);
    expect(await getMeta(`wizardStep:${p.id}`)).toBeUndefined();
  });

  it("two concurrent locks: exactly one wins", async () => {
    const p = await createDraft(draft);
    const results = await Promise.allSettled([lockPact(p.id), lockPact(p.id)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const lost = results.find((r) => r.status === "rejected");
    expect(lost?.status === "rejected" && lost.reason).toBeInstanceOf(LockedError);
  });

  it("refuses status, lockedAt and id changes on a locked pact, and unknown keys always", async () => {
    const p = await createDraft(draft);
    await lockPact(p.id);
    await expect(updateDraft(p.id, { status: "draft" } as never)).rejects.toBeInstanceOf(LockedError);
    await expect(updateDraft(p.id, { lockedAt: "2020-01-01T00:00:00Z" } as never)).rejects.toBeInstanceOf(LockedError);
    await expect(updateDraft(p.id, { id: "other" } as never)).rejects.toBeInstanceOf(LockedError);
    await expect(updateDraft(p.id, { amendments: [] } as never)).rejects.toBeInstanceOf(LockedError);
    await expect(updateDraft(p.id, { surprise: 1 } as never)).rejects.toThrow(/not an editable field/);
    const d = await createDraft(draft);
    await expect(updateDraft(d.id, { status: "active" } as never)).rejects.toThrow();
    const stored = (await listPacts()).find((x) => x.id === p.id);
    expect(stored?.status).toBe("active");
    expect(stored?.id).toBe(p.id);
  });

  it("calls navigator.storage.persist() when locking and records true", async () => {
    let calls = 0;
    const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    Object.defineProperty(globalThis, "navigator", {
      value: { storage: { persist: async () => (calls++, true) } },
      configurable: true,
    });
    try {
      const p = await createDraft(draft);
      const r = await lockPact(p.id);
      expect(calls).toBe(1);
      expect(r.persisted).toBe(true);
    } finally {
      if (original) Object.defineProperty(globalThis, "navigator", original);
      else delete (globalThis as { navigator?: unknown }).navigator;
    }
  });

  it("cannot store, so cannot lock, a limit pact with an empty rule", async () => {
    // The schema rejects a limit pact with no rule, so such a pact never reaches the table.
    await expect(createDraft({ ...draft, mode: "limit", ruleText: "" })).rejects.toThrow();
    expect(await listPacts()).toHaveLength(0);
  });

  it("refuses ruleText, returns, mode and lengthDays changes after lock", async () => {
    const p = await createDraft({ ...draft, mode: "limit", ruleText: "one hour" });
    await lockPact(p.id);
    await expect(updateDraft(p.id, { ruleText: "two hours" })).rejects.toBeInstanceOf(LockedError);
    await expect(updateDraft(p.id, { mode: "abstain" })).rejects.toBeInstanceOf(LockedError);
    await expect(updateDraft(p.id, { lengthDays: 60 })).rejects.toBeInstanceOf(LockedError);
    await expect(updateDraft(p.id, { returns: [RETURN] })).rejects.toBeInstanceOf(LockedError);
    const stored = (await listPacts())[0];
    expect(stored?.ruleText).toBe("one hour");
    expect(stored?.lengthDays).toBe(30);
    expect(stored?.mode).toBe("limit");
  });

  it("also refuses name and startDate changes after lock, but why stays editable", async () => {
    const p = await createDraft(draft);
    await lockPact(p.id);
    await expect(updateDraft(p.id, { name: "Tablet" })).rejects.toBeInstanceOf(LockedError);
    await expect(updateDraft(p.id, { startDate: "2026-12-05" })).rejects.toBeInstanceOf(LockedError);
    await expect(updateDraft(p.id, { why: "new words" })).resolves.toMatchObject({ why: "new words" });
    const stored = (await listPacts())[0];
    expect(stored?.name).toBe("Phone");
    expect(stored?.startDate).toBe("2026-12-01");
  });

  it("an unchanged value after lock is not an edit", async () => {
    const p = await createDraft(draft);
    await lockPact(p.id);
    await expect(updateDraft(p.id, { lengthDays: 30, why: "still sleep" })).resolves.toMatchObject({ why: "still sleep" });
  });

  it("refuses locking twice", async () => {
    const p = await createDraft(draft);
    await lockPact(p.id);
    await expect(lockPact(p.id)).rejects.toBeInstanceOf(LockedError);
  });
});

describe("logs", () => {
  const entry = { pactId: "p1", craving: 6, slip: true, slipNote: "after lunch" };

  it("saves and reads a log", async () => {
    await saveLog({ date: "2026-12-01", pacts: [entry], mood: 3, sleep: 4, energy: 2, journal: "hi", benefitsNoticed: [] });
    const l = await getLog("2026-12-01");
    expect(l?.pacts[0]?.craving).toBe(6);
    expect(l?.mood).toBe(3);
  });

  it("saving twice the same day upserts, never duplicates", async () => {
    await saveLog({ date: "2026-12-01", pacts: [entry], benefitsNoticed: [] });
    await saveLog({ date: "2026-12-01", pacts: [{ ...entry, craving: 4 }], benefitsNoticed: [] });
    const all = await listLogs();
    expect(all).toHaveLength(1);
    expect(all[0]?.pacts[0]?.craving).toBe(4);
  });

  it("rejects mood outside 1 to 5", async () => {
    await expect(saveLog({ date: "2026-12-01", pacts: [], mood: 6, benefitsNoticed: [] })).rejects.toThrow();
    expect(await listLogs()).toHaveLength(0);
  });
});

describe("reads validate", () => {
  it("skips an invalid stored pact and reports it, without crashing", async () => {
    const good = await createDraft(draft);
    await db.pacts.put({ id: "bad", name: "", status: "active" } as never);
    const list = await listPacts();
    expect(list.map((p) => p.id)).toEqual([good.id]);
    const reports = takeInvalidReports();
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({ table: "pacts", key: "bad" });
  });

  it("skips an invalid stored log", async () => {
    await db.logs.put({ date: "not-a-date" } as never);
    await saveLog({ date: "2026-12-01", pacts: [], benefitsNoticed: [] });
    expect(await listLogs()).toHaveLength(1);
    expect(takeInvalidReports()).toHaveLength(1);
    expect(await getLog("not-a-date")).toBeUndefined();
  });

  it("getLogResult tells a missing entry from an unreadable one", async () => {
    expect(await getLogResult("2026-12-01")).toEqual({ log: undefined, unreadable: false });
    await db.logs.put({ date: "2026-12-01", junk: true } as never);
    expect(await getLogResult("2026-12-01")).toEqual({ log: undefined, unreadable: true });
    expect(takeInvalidReports()).toHaveLength(1);
  });
});

describe("meta", () => {
  it("stores the schema version on first open", async () => {
    await db.delete();
    await db.open();
    expect(await getMeta<number>("schemaVersion")).toBe(SCHEMA_VERSION);
  });
});

describe("returns, daily spend and the alcohol guard (Phase 2)", () => {
  it("dailySpendEur and libraryKey are editable in a draft and frozen after lock", async () => {
    const p = await createDraft(draft);
    const u = await updateDraft(p.id, { dailySpendEur: 12.5, libraryKey: "phone", returns: [RETURN] });
    expect(u.dailySpendEur).toBe(12.5);
    expect(u.libraryKey).toBe("phone");
    await lockPact(p.id);
    await expect(updateDraft(p.id, { dailySpendEur: 20 })).rejects.toBeInstanceOf(LockedError);
    await expect(updateDraft(p.id, { libraryKey: "gaming" })).rejects.toBeInstanceOf(LockedError);
    await expect(updateDraft(p.id, { dailySpendEur: null })).rejects.toBeInstanceOf(LockedError);
    // Same value is not an edit.
    await expect(updateDraft(p.id, { dailySpendEur: 12.5 })).resolves.toMatchObject({ dailySpendEur: 12.5 });
    expect((await listPacts())[0]?.dailySpendEur).toBe(12.5);
  });

  it("null clears dailySpendEur and libraryKey on a draft", async () => {
    const p = await createDraft(draft);
    await updateDraft(p.id, { dailySpendEur: 5, libraryKey: "phone" });
    const u = await updateDraft(p.id, { dailySpendEur: null, libraryKey: null });
    expect(u.dailySpendEur).toBeUndefined();
    expect(u.libraryKey).toBeUndefined();
  });

  it("refuses to lock an alcohol pact without the acknowledgement, by name or by library key", async () => {
    for (const name of ["Wine", "Drinking less", "Evening beers", "social drinking"]) {
      const p = await createDraft({ ...draft, name });
      await expect(lockPact(p.id)).rejects.toBeInstanceOf(GuardError);
      expect((await listPacts()).find((x) => x.id === p.id)?.status).toBe("draft");
    }
    const k = await createDraft({ ...draft, name: "Sundays" });
    await updateDraft(k.id, { libraryKey: "alcohol" });
    await expect(lockPact(k.id)).rejects.toBeInstanceOf(GuardError);
  });

  it("locks an alcohol pact with the acknowledgement and stores when it was given", async () => {
    const p = await createDraft({ ...draft, name: "Wine" });
    const { pact } = await lockPact(p.id, { alcoholGuardAcknowledged: true });
    expect(pact.status).toBe("active");
    expect(pact.safetyAcks?.alcoholGuardAt).toMatch(/^\d{4}-\d\d-\d\dT/);
  });

  it("a pact that is not about alcohol locks without it and stores no ack", async () => {
    const p = await createDraft(draft);
    const { pact } = await lockPact(p.id);
    expect(pact.safetyAcks).toBeUndefined();
  });

  it("safetyAcks cannot be set through updateDraft", async () => {
    const p = await createDraft({ ...draft, name: "Wine" });
    await expect(updateDraft(p.id, { safetyAcks: { alcoholGuardAt: "2026-12-01T10:00:00.000Z" } } as never)).rejects.toThrow(/not an editable field/);
  });

  it("createDraft drops forged fields: safetyAcks, libraryKey, returns, status, lockedAt", async () => {
    const forged = {
      ...draft,
      name: "Wine",
      safetyAcks: { alcoholGuardAt: "2026-12-01T10:00:00.000Z" },
      libraryKey: "phone",
      returns: [RETURN],
      status: "active",
      lockedAt: "2026-12-01T10:00:00.000Z",
      dailySpendEur: 99,
    };
    const p = await createDraft(forged as never);
    expect(p.status).toBe("draft");
    expect(p.safetyAcks).toBeUndefined();
    expect(p.libraryKey).toBeUndefined();
    expect(p.returns).toEqual([]);
    expect(p.lockedAt).toBeUndefined();
    expect(p.dailySpendEur).toBeUndefined();
    await expect(lockPact(p.id)).rejects.toBeInstanceOf(GuardError);
  });

  it("the ack must be exactly true; truthy values and a stored ack do not count, and the time is the lock time", async () => {
    const p = await createDraft({ ...draft, name: "Wine" });
    await expect(lockPact(p.id, { alcoholGuardAcknowledged: "yes" as never })).rejects.toBeInstanceOf(GuardError);
    // A stored ack on the draft row (forged straight into the table) is ignored.
    await db.pacts.put({ ...(await db.pacts.get(p.id))!, safetyAcks: { alcoholGuardAt: "2020-01-01T00:00:00.000Z" } });
    await expect(lockPact(p.id)).rejects.toBeInstanceOf(GuardError);
    const { pact } = await lockPact(p.id, { alcoholGuardAcknowledged: true });
    expect(pact.safetyAcks?.alcoholGuardAt).not.toBe("2020-01-01T00:00:00.000Z");
    expect(Date.now() - Date.parse(pact.safetyAcks!.alcoholGuardAt!)).toBeLessThan(10_000);
  });
});
