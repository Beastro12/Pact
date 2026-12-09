import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db, getMeta, listLogs, listPacts, replaceAll, setMeta } from "../../src/data/db";
import { backupFilename, buildBackup, readBackup } from "../../src/lib/backup";
import { MAX_IMPORT_BYTES, SCHEMA_VERSION, type DailyLog, type Pact } from "../../src/shared/types";

const pact = (over: Partial<Pact> = {}): Pact => ({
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
  ...over,
});
const log = (over: Partial<DailyLog> = {}): DailyLog => ({
  date: "2026-12-01",
  pacts: [{ pactId: "p1", craving: 4, slip: false }],
  benefitsNoticed: [],
  ...over,
});

const fileOf = (text: string) => ({ size: new TextEncoder().encode(text).length, text: async () => text });
const env = (over: Record<string, unknown> = {}) =>
  JSON.stringify({ app: "pact", schemaVersion: SCHEMA_VERSION, exportedAt: "2026-12-02T10:00:00.000Z", pacts: [pact()], logs: [log()], ...over });

beforeEach(async () => {
  await db.open();
  await Promise.all([db.pacts.clear(), db.logs.clear(), db.meta.clear()]);
});

describe("backup", () => {
  it("filename uses Helsinki time", () => {
    // 08:05Z is 10:05 in Helsinki in December (UTC+2); 21:30Z on 1 July is 00:30 on 2 July (UTC+3).
    expect(backupFilename(new Date("2026-12-02T08:05:00Z"))).toBe("pact-backup-2026-12-02T1005.json");
    expect(backupFilename(new Date("2026-07-01T21:30:00Z"))).toBe("pact-backup-2026-07-02T0030.json");
  });

  it("round trip: backup then restore gives deep-equal data", async () => {
    const pacts = [pact(), pact({ id: "p2", name: "Wine", startDate: "2026-11-20" })];
    const logs = [log(), log({ date: "2026-12-02", journal: "hello", mood: 3 })];
    const b = buildBackup(pacts, logs, new Date("2026-12-02T10:00:00Z"));
    expect(b).toMatchObject({ app: "pact", schemaVersion: SCHEMA_VERSION, exportedAt: "2026-12-02T10:00:00.000Z" });
    const r = await readBackup(fileOf(JSON.stringify(b)));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    await replaceAll(r.pacts, r.logs);
    expect(await listPacts()).toEqual([...pacts].sort((a, c) => a.startDate.localeCompare(c.startDate)));
    expect(await listLogs()).toEqual(logs);
  });

  it("buildBackup refuses an invalid record", () => {
    expect(() => buildBackup([pact({ name: "" })], [], new Date())).toThrow();
  });

  it("oversize (201 KB) is refused before the text is read", async () => {
    let read = false;
    const r = await readBackup({
      size: 201 * 1024,
      text: async () => {
        read = true;
        return "";
      },
    });
    expect(r.ok).toBe(false);
    expect(read).toBe(false);
    expect(MAX_IMPORT_BYTES).toBe(200 * 1024);
  });

  it("bad JSON, not an object, wrong app, malformed envelope", async () => {
    for (const t of ["{nope", "[]", "null", env({ app: "other" }), env({ pacts: "x" }), env({ exportedAt: "yesterday" })]) {
      const r = await readBackup(fileOf(t));
      expect(r.ok, t).toBe(false);
      if (!r.ok) expect(r.errors.length).toBeGreaterThan(0);
    }
  });

  it("a newer schema is refused with the SchemaTooNewError message", async () => {
    const r = await readBackup(fileOf(env({ schemaVersion: SCHEMA_VERSION + 1 })));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]).toContain("newer Pact");
  });

  it("an older (v1) envelope is migrated", async () => {
    const r = await readBackup(fileOf(env({ schemaVersion: 1 })));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.pacts).toHaveLength(1);
  });

  it("a v2 envelope restores (migrated to the current schema)", async () => {
    const r = await readBackup(fileOf(env({ schemaVersion: 2 })));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.pacts).toHaveLength(1);
  });

  it("one invalid record refuses everything, lists at most 5 problems, and leaves the DB untouched", async () => {
    await replaceAll([pact({ id: "old" })], [log({ pacts: [] })]);
    const bad = Array.from({ length: 8 }, (_, i) => pact({ id: `b${i}`, name: "" }));
    const r = await readBackup(fileOf(env({ pacts: [pact(), ...bad] })));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.length).toBeLessThanOrEqual(5);
      expect(r.errors[0]).toMatch(/pacts\[1\]/);
    }
    expect((await listPacts()).map((p) => p.id)).toEqual(["old"]);
  });

  it("duplicate pact ids or log dates are refused", async () => {
    expect((await readBackup(fileOf(env({ pacts: [pact(), pact()] })))).ok).toBe(false);
    expect((await readBackup(fileOf(env({ logs: [log(), log()] })))).ok).toBe(false);
  });

  it("malicious payload restores as literal text; __proto__ and constructor keys do not pollute", async () => {
    const xss = "<img src=x onerror=alert(1)>";
    const text = env({ pacts: [pact({ name: xss, why: xss })], logs: [log({ journal: xss })] }).replace(
      '"pacts":[{',
      '"pacts":[{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}},',
    );
    const r = await readBackup(fileOf(text));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    await replaceAll(r.pacts, r.logs);
    const stored = (await listPacts())[0];
    expect(stored?.name).toBe(xss);
    expect((await listLogs())[0]?.journal).toBe(xss);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.keys(stored as object)).not.toContain("__proto__");
    expect(Object.keys(stored as object)).not.toContain("constructor");
  });

  it("a huge string field within 200 KB is fine", async () => {
    const r = await readBackup(fileOf(env({ logs: [log({ journal: "x".repeat(20000) })] })));
    expect(r.ok).toBe(true);
  });

  it("replaceAll replaces everything, clears lastExport, drafts and wizard steps, keeps persist info", async () => {
    await replaceAll([pact({ id: "old" })], []);
    await setMeta("persistResult", { persisted: true });
    await setMeta("lastExport", { date: "x" });
    await setMeta("exportQuestionsDraft", "q");
    await setMeta("wizardStep:old", 3);
    await replaceAll([pact()], [log()]);
    expect((await listPacts()).map((p) => p.id)).toEqual(["p1"]);
    expect(await getMeta("persistResult")).toEqual({ persisted: true });
    expect(await getMeta("lastExport")).toBeUndefined();
    expect(await getMeta("exportQuestionsDraft")).toBeUndefined();
    expect(await getMeta("wizardStep:old")).toBeUndefined();
    expect(await getMeta("schemaVersion")).toBe(SCHEMA_VERSION);
  });

  it("replaceAll is atomic: a write failing partway leaves the original pacts, logs and lastExport intact", async () => {
    const oldPacts = [pact({ id: "old1" }), pact({ id: "old2", startDate: "2026-11-20" })];
    const oldLogs = [log({ pacts: [{ pactId: "old1", craving: 2, slip: false }] }), log({ date: "2026-12-02", pacts: [] })];
    await replaceAll(oldPacts, oldLogs);
    await setMeta("lastExport", { date: "2026-12-01" });
    const pactsBefore = await listPacts();
    const logsBefore = await listLogs();
    const spy = vi.spyOn(db.logs, "bulkPut").mockRejectedValue(new Error("disk full"));
    try {
      await expect(replaceAll([pact({ id: "new" })], [log()])).rejects.toThrow();
    } finally {
      spy.mockRestore();
    }
    expect(await listPacts()).toEqual(pactsBefore);
    expect(await listLogs()).toEqual(logsBefore);
    expect(pactsBefore.map((p) => p.id).sort()).toEqual(["old1", "old2"]);
    expect(logsBefore).toHaveLength(2);
    expect(await getMeta("lastExport")).toEqual({ date: "2026-12-01" });
  });

  it("an invalid log record (craving 11) makes readBackup refuse the whole file and list a problem", async () => {
    const r = await readBackup(fileOf(env({ logs: [log({ pacts: [{ pactId: "p1", craving: 11, slip: false }] })] })));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.length).toBeGreaterThan(0);
      expect(r.errors[0]).toMatch(/logs\[0\]/);
    }
    expect("pacts" in r).toBe(false);
  });
});

describe("backup never includes the reminder setup code (owner token)", () => {
  const CODE = "Sup3rS3cretSetupCode_abcdefghijklmnopqrstuvwxyz012345";
  it("buildBackup output holds no meta, and a restore keeps the saved code on this phone", async () => {
    await setMeta("setupCode", CODE);
    await setMeta("reminder", { on: true, time: "21:00" });
    const b = buildBackup([pact()], [log()], new Date("2026-12-02T10:00:00Z"));
    expect(Object.keys(b).sort()).toEqual(["app", "exportedAt", "logs", "pacts", "schemaVersion"]);
    expect(JSON.stringify(b)).not.toContain(CODE);
    expect(JSON.stringify(b)).not.toContain("setupCode");
    const r = await readBackup(fileOf(JSON.stringify(b)));
    expect(r.ok).toBe(true);
    if (r.ok) await replaceAll(r.pacts, r.logs);
    expect(await getMeta("setupCode")).toBe(CODE);
  });
});
