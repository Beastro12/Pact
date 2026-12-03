import "fake-indexeddb/auto";
import Dexie from "dexie";
import { describe, expect, it } from "vitest";
import { PactDB } from "../../src/data/db";
import { Pact, SCHEMA_VERSION } from "../../src/shared/types";

const v1Pact = {
  id: "p1",
  name: "Phone",
  mode: "abstain",
  ruleText: "",
  why: "sleep",
  lengthDays: 30,
  startDate: "2026-12-01",
  lockedAt: "2026-12-01T08:00:00.000Z",
  returns: [],
  amendments: [],
  status: "active",
};
const v1Log = { date: "2026-12-01", pacts: [{ pactId: "p1", craving: 4, slip: false }], benefitsNoticed: [] };

async function makeOld(name: string, schemaVersion: number, dexieVersion: 1 | 2 = 1): Promise<void> {
  const old = new Dexie(name);
  old.version(1).stores({ pacts: "id", logs: "date", meta: "key" });
  if (dexieVersion === 2) old.version(2).stores({ pacts: "id", logs: "date", meta: "key" });
  await old.open();
  await old.table("pacts").put(v1Pact);
  await old.table("logs").put(v1Log);
  await old.table("meta").put({ key: "schemaVersion", value: schemaVersion });
  await old.table("meta").put({ key: "persistResult", value: { persisted: true } });
  old.close();
}

describe("Dexie version 3", () => {
  it("opens a v1 database, keeps its data and moves meta.schemaVersion to 3", async () => {
    await makeOld("pact-migration-test", 1);
    const current = new PactDB("pact-migration-test");
    await current.open();
    expect(SCHEMA_VERSION).toBe(3);
    expect((await current.meta.get("schemaVersion"))?.value).toBe(3);
    expect((await current.meta.get("persistResult"))?.value).toEqual({ persisted: true });
    const stored = await current.pacts.get("p1");
    expect(Pact.safeParse(stored).success).toBe(true);
    expect(stored?.name).toBe("Phone");
    expect((await current.logs.get("2026-12-01"))?.pacts[0]?.craving).toBe(4);
    current.close();
  });

  it("opens a v2 database, keeps its data and moves meta.schemaVersion to 3", async () => {
    await makeOld("pact-migration-test-v2", 2, 2);
    const current = new PactDB("pact-migration-test-v2");
    await current.open();
    expect((await current.meta.get("schemaVersion"))?.value).toBe(3);
    expect((await current.meta.get("persistResult"))?.value).toEqual({ persisted: true });
    const stored = await current.pacts.get("p1");
    expect(Pact.safeParse(stored).success).toBe(true);
    expect(stored?.name).toBe("Phone");
    expect((await current.logs.get("2026-12-01"))?.pacts[0]?.craving).toBe(4);
    current.close();
  });

  it("a brand new database starts at the current schema version", async () => {
    const fresh = new PactDB("pact-fresh-test");
    await fresh.open();
    expect((await fresh.meta.get("schemaVersion"))?.value).toBe(SCHEMA_VERSION);
    fresh.close();
  });

  it("refuses data stamped with a newer schema instead of guessing", async () => {
    await makeOld("pact-newer-test", 99);
    const current = new PactDB("pact-newer-test");
    await expect(current.open()).rejects.toThrow();
    current.close();
    // The stored version is untouched.
    const probe = new Dexie("pact-newer-test");
    probe.version(1).stores({ pacts: "id", logs: "date", meta: "key" });
    expect((await probe.table("meta").get("schemaVersion"))?.value).toBe(99);
    probe.close();
  });
});
