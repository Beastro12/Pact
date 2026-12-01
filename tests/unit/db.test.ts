import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  LockedError,
  createDraft,
  db,
  getLog,
  getMeta,
  listLogs,
  listPacts,
  lockPact,
  saveLog,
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
    expect(persisted === true || persisted === false || persisted === null).toBe(true);
    const meta = await getMeta<{ persisted: boolean | null }>("persistResult");
    expect(meta).toBeDefined();
    expect(meta?.persisted).toBe(persisted);
  });

  it("calls navigator.storage.persist() when locking and records true", async () => {
    let calls = 0;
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
      Object.defineProperty(globalThis, "navigator", { value: undefined, configurable: true });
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
});

describe("meta", () => {
  it("stores the schema version on first open", async () => {
    await db.delete();
    await db.open();
    expect(await getMeta<number>("schemaVersion")).toBe(SCHEMA_VERSION);
  });
});
