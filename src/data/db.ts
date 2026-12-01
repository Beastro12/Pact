/**
 * Data layer (Dexie / IndexedDB). Every write validates with the Zod schema first; every read validates
 * too and skips (and reports) invalid records instead of crashing. The lock-in rule lives here.
 */
import Dexie, { type EntityTable } from "dexie";
import { isAlcoholPact } from "../lib/library";
import { daysBetween, helsinkiDate } from "../lib/dates";
import { DailyLog, Pact, SCHEMA_VERSION, migrate, type Benefit } from "../shared/types";

export interface MetaRow {
  key: string;
  value: unknown;
}

export class PactDB extends Dexie {
  pacts!: EntityTable<Pact, "id">;
  logs!: EntityTable<DailyLog, "date">;
  meta!: EntityTable<MetaRow, "key">;

  constructor(name = "pact") {
    super(name);
    this.version(1).stores({ pacts: "id", logs: "date", meta: "key" });
    // v2: same stores. The upgrade runs the shared migrations over the raw records (D-014: identity for 1 to 2),
    // then stamps meta.schemaVersion. Data stamped with a newer schema makes migrate() throw, which aborts the
    // upgrade and leaves the stored data untouched.
    this.version(2)
      .stores({ pacts: "id", logs: "date", meta: "key" })
      .upgrade(async (tx) => {
        const stamp = (await tx.table("meta").get("schemaVersion")) as MetaRow | undefined;
        const from = typeof stamp?.value === "number" ? stamp.value : 1;
        const [pacts, logs] = await Promise.all([tx.table("pacts").toArray(), tx.table("logs").toArray()]);
        const migrated = migrate({ pacts, logs }, from);
        await tx.table("pacts").bulkPut(migrated.pacts);
        await tx.table("logs").bulkPut(migrated.logs);
        await tx.table("meta").put({ key: "schemaVersion", value: SCHEMA_VERSION });
      });
    this.on("populate", (tx) => {
      void tx.table("meta").put({ key: "schemaVersion", value: SCHEMA_VERSION });
    });
  }
}

export const db = new PactDB();

// ---- invalid-record reporting ---------------------------------------------------------------

export interface InvalidReport {
  table: "pacts" | "logs";
  key: string;
  problem: string;
}

let invalidReports: InvalidReport[] = [];

function report(table: InvalidReport["table"], key: unknown, problem: string): void {
  const r = { table, key: String(key), problem };
  invalidReports.push(r);
  console.warn("Skipped an invalid stored record", r);
}

/** Returns and clears the reports collected since the last call. */
export function takeInvalidReports(): InvalidReport[] {
  const out = invalidReports;
  invalidReports = [];
  return out;
}

// ---- meta ------------------------------------------------------------------------------------

export async function getMeta<T = unknown>(key: string): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value });
}

// ---- pacts -----------------------------------------------------------------------------------

export class LockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LockedError";
  }
}

export interface DraftInput {
  name: string;
  mode: Pact["mode"];
  ruleText: string;
  why: string;
  lengthDays: number;
  startDate: string;
}

function newId(): string {
  return globalThis.crypto.randomUUID();
}

export async function createDraft(input: DraftInput): Promise<Pact> {
  // Picked field by field: whatever else a caller passes (safetyAcks, returns, status, ...) never reaches the row.
  const pact = Pact.parse({
    name: input.name,
    mode: input.mode,
    ruleText: input.ruleText,
    why: input.why,
    lengthDays: input.lengthDays,
    startDate: input.startDate,
    id: newId(),
    returns: [],
    amendments: [],
    status: "draft",
  });
  await db.pacts.put(pact);
  return pact;
}

/** Fields that cannot change once a pact is locked (amendments arrive in Phase 3). */
// name is in the contract sentence and startDate drives day N, so both freeze too. `why` stays editable.
const FROZEN_AFTER_LOCK = ["name", "startDate", "ruleText", "returns", "mode", "lengthDays", "dailySpendEur", "libraryKey"] as const;

const EDITABLE_KEYS = new Set<string>([...FROZEN_AFTER_LOCK, "why"]);
/** Never set through updateDraft. On a locked pact, naming one of these is a lock violation. */
const PROTECTED_KEYS = new Set<string>(["id", "status", "lockedAt", "amendments"]);

type Patchable = Pick<Pact, "why" | (typeof FROZEN_AFTER_LOCK)[number]>;
/** `null` clears an optional field (dailySpendEur, libraryKey). */
export type PactPatch = { [K in keyof Patchable]?: K extends "dailySpendEur" | "libraryKey" ? Patchable[K] | null : Patchable[K] };

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export async function updateDraft(id: string, patch: PactPatch): Promise<Pact> {
  return db.transaction("rw", db.pacts, async () => {
    const current = await readPact(id);
    const locked = current.status !== "draft";
    const clean: Record<string, unknown> = {};
    const drop: string[] = [];
    // Whitelist at runtime: types do not stop a caller that casts.
    for (const [k, v] of Object.entries(patch)) {
      if (PROTECTED_KEYS.has(k) && locked) {
        throw new LockedError(`This pact is locked. "${k}" cannot be changed.`);
      }
      if (!EDITABLE_KEYS.has(k)) throw new Error(`"${k}" is not an editable field.`);
      if (v === undefined) continue;
      const cleared = v === null && (k === "dailySpendEur" || k === "libraryKey");
      const incoming = cleared ? undefined : v;
      if (locked && (FROZEN_AFTER_LOCK as readonly string[]).includes(k) && !same(incoming, current[k as keyof Pact])) {
        throw new LockedError(`This pact is locked. "${k}" can only change by a dated amendment.`);
      }
      if (cleared) drop.push(k);
      else clean[k] = v;
    }
    const base: Record<string, unknown> = { ...current };
    for (const k of drop) delete base[k];
    const next = Pact.parse({ ...base, ...clean });
    await db.pacts.put(next);
    return next;
  });
}

async function readPact(id: string): Promise<Pact> {
  const raw = await db.pacts.get(id);
  if (!raw) throw new Error("Pact not found.");
  const parsed = Pact.safeParse(raw);
  if (!parsed.success) {
    report("pacts", id, parsed.error.message);
    throw new Error("This pact's stored data is invalid.");
  }
  return parsed.data;
}

async function askPersist(): Promise<boolean | null> {
  try {
    const storage = globalThis.navigator?.storage;
    if (!storage || typeof storage.persist !== "function") return null;
    return await storage.persist();
  } catch {
    return null;
  }
}

export interface LockResult {
  pact: Pact;
  /** Answer from navigator.storage.persist(); null when the API is missing or threw. */
  persisted: boolean | null;
}

/** Raised when a safety guard has not been acknowledged (safety rule 3). */
export class GuardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GuardError";
  }
}

export interface LockOptions {
  /** The owner ticked "I've read this" on the alcohol guard. Required to lock a pact that is about alcohol. */
  alcoholGuardAcknowledged?: boolean;
}

export async function lockPact(id: string, opts: LockOptions = {}): Promise<LockResult> {
  // One transaction for read-check-write, so two taps cannot both lock. persist() is asked afterwards:
  // awaiting a non-Dexie promise inside a transaction would let it commit early.
  const pact = await db.transaction("rw", db.pacts, db.meta, async () => {
    const current = await readPact(id);
    if (current.status !== "draft") throw new LockedError("This pact is already locked.");
    const now = new Date().toISOString();
    // Any ack already on the row is ignored: only this call's tick counts, and it is stamped with the lock time.
    const rest: Record<string, unknown> = { ...current };
    delete rest.safetyAcks;
    let safetyAcks: Pact["safetyAcks"];
    if (isAlcoholPact(current)) {
      if (opts.alcoholGuardAcknowledged !== true) {
        throw new GuardError("Read the alcohol warning and tick the box before you lock this pact.");
      }
      safetyAcks = { alcoholGuardAt: now };
    }
    const locked = Pact.parse({ ...rest, ...(safetyAcks ? { safetyAcks } : {}), status: "active", lockedAt: now });
    await db.pacts.put(locked);
    await db.meta.delete(`wizardStep:${id}`);
    return locked;
  });
  const persisted = await askPersist();
  await setMeta("persistResult", { persisted, at: new Date().toISOString() });
  return { pact, persisted };
}

export async function listPacts(): Promise<Pact[]> {
  const rows = await db.pacts.toArray();
  const out: Pact[] = [];
  for (const row of rows) {
    const parsed = Pact.safeParse(row);
    if (parsed.success) out.push(parsed.data);
    else report("pacts", (row as { id?: unknown }).id, parsed.error.message);
  }
  return out.sort((a, b) => a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id));
}

// ---- logs ------------------------------------------------------------------------------------

export async function saveLog(log: DailyLog): Promise<DailyLog> {
  const parsed = DailyLog.parse(log);
  await db.logs.put(parsed); // key = date, so a second save the same day replaces the first
  return parsed;
}

/** Like getLog, but says whether a stored entry exists and could not be read. */
export async function getLogResult(date: string): Promise<{ log: DailyLog | undefined; unreadable: boolean }> {
  const raw = await db.logs.get(date);
  if (!raw) return { log: undefined, unreadable: false };
  const parsed = DailyLog.safeParse(raw);
  if (parsed.success) return { log: parsed.data, unreadable: false };
  report("logs", date, parsed.error.message);
  return { log: undefined, unreadable: true };
}

export async function getLog(date: string): Promise<DailyLog | undefined> {
  return (await getLogResult(date)).log;
}

export async function listLogs(): Promise<DailyLog[]> {
  const rows = await db.logs.toArray();
  const out: DailyLog[] = [];
  for (const row of rows) {
    const parsed = DailyLog.safeParse(row);
    if (parsed.success) out.push(parsed.data);
    else report("logs", (row as { date?: unknown }).date, parsed.error.message);
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

// ---- amendments (D-015) -----------------------------------------------------------------------

/** What an amendment may change. `returns` is the full new list; it may differ from the old one by exactly one benefit. */
export interface AmendChange {
  ruleText?: string;
  returns?: Benefit[];
  lengthDays?: number;
  dailySpendEur?: number | null;
}

const AMENDABLE = new Set<string>(["ruleText", "returns", "lengthDays", "dailySpendEur"]);
export const MIN_REASON_LENGTH = 3;

const show = (v: unknown): string => (typeof v === "string" ? `"${v}"` : JSON.stringify(v));
const euro = (v: number | undefined): string => (v === undefined ? "not set" : `€${v}`);

/** Plain-text description of how two versions of one benefit differ, field by field. */
function editedFields(a: Benefit, b: Benefit): string {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const parts: string[] = [];
  for (const k of keys) {
    const x = (a as Record<string, unknown>)[k];
    const y = (b as Record<string, unknown>)[k];
    if (!same(x, y)) parts.push(`${k} ${x === undefined ? "not set" : show(x)} → ${y === undefined ? "not set" : show(y)}`);
  }
  return parts.join(", ");
}

/** Returns the diff line for a change of the returns list, or throws when more than one benefit differs. */
function returnsDiff(before: Benefit[], after: Benefit[]): string | null {
  const oldById = new Map(before.map((b) => [b.id, b]));
  const newById = new Map(after.map((b) => [b.id, b]));
  const added = after.filter((b) => !oldById.has(b.id));
  const removed = before.filter((b) => !newById.has(b.id));
  const edited = after.filter((b) => {
    const old = oldById.get(b.id);
    return old !== undefined && !same(old, b);
  });
  const count = added.length + removed.length + edited.length;
  if (count === 0) {
    // Same members, same content: a pure reorder is not an amendment either.
    return null;
  }
  if (count > 1) throw new Error("Change one benefit at a time: add, remove or edit one benefit per amendment.");
  const [a] = added;
  if (a) return `returns: added "${a.text}" (${a.id})`;
  const [r] = removed;
  if (r) return `returns: removed "${r.text}" (${r.id})`;
  const [e] = edited;
  return `returns: edited "${oldById.get(e!.id)!.text}" (${e!.id}): ${editedFields(oldById.get(e!.id)!, e!)}`;
}

/**
 * The only way to change a locked pact. Allowed: ruleText, returns (one benefit), lengthDays (7 to 90, never below
 * today's day N) and dailySpendEur. Needs a reason of at least 3 characters. Appends {at, reason, diff}. One transaction.
 * The alcohol guard is not asked again: the name cannot change here.
 */
export async function amendPact(id: string, change: AmendChange, reason: string, now: Date = new Date()): Promise<Pact> {
  const why = typeof reason === "string" ? reason.trim() : "";
  if (why.length < MIN_REASON_LENGTH) throw new Error(`Write a reason for the amendment (at least ${MIN_REASON_LENGTH} characters).`);
  for (const k of Object.keys(change)) {
    if (!AMENDABLE.has(k)) throw new LockedError(`"${k}" cannot be amended. Only the rule, the returns, the length and the daily spend can.`);
  }
  return db.transaction("rw", db.pacts, async () => {
    const current = await readPact(id);
    if (current.status !== "active") throw new Error("Only an active pact can be amended.");
    const lines: string[] = [];
    const next: Record<string, unknown> = { ...current };

    if (change.ruleText !== undefined && change.ruleText.trim() !== current.ruleText) {
      next.ruleText = change.ruleText;
      lines.push(`ruleText: ${show(current.ruleText)} → ${show(change.ruleText.trim())}`);
    }
    if (change.returns !== undefined) {
      const line = returnsDiff(current.returns, change.returns);
      if (line) {
        next.returns = change.returns;
        lines.push(line);
      }
    }
    if (change.lengthDays !== undefined && change.lengthDays !== current.lengthDays) {
      const day = daysBetween(current.startDate, helsinkiDate(now)) + 1;
      if (change.lengthDays < day) throw new Error(`The length cannot be shorter than today's day ${day}.`);
      next.lengthDays = change.lengthDays;
      lines.push(`lengthDays: ${current.lengthDays} → ${change.lengthDays}`);
    }
    if (change.dailySpendEur !== undefined) {
      const incoming = change.dailySpendEur === null ? undefined : change.dailySpendEur;
      if (incoming !== current.dailySpendEur) {
        if (incoming === undefined) delete next.dailySpendEur;
        else next.dailySpendEur = incoming;
        lines.push(`dailySpendEur: ${euro(current.dailySpendEur)} → ${euro(incoming)}`);
      }
    }
    if (lines.length === 0) throw new Error("Nothing changed, so there is nothing to amend.");

    next.amendments = [...current.amendments, { at: now.toISOString(), reason: why, diff: lines.join("\n") }];
    const out = Pact.parse(next);
    await db.pacts.put(out);
    return out;
  });
}

// ---- benefits noticed ---------------------------------------------------------------------------

export interface NoticedInfo {
  date: string;
  note?: string;
}

/** benefitId → where it was ticked (earliest day) and its note. Includes benefits since removed from the pact. */
export async function noticedMap(pactId: string): Promise<Record<string, NoticedInfo>> {
  const out: Record<string, NoticedInfo> = {};
  for (const log of await listLogs()) {
    for (const n of log.benefitsNoticed) {
      if (n.pactId !== pactId || out[n.benefitId]) continue; // logs are sorted by date: the earliest wins
      out[n.benefitId] = { date: log.date, ...(n.note ? { note: n.note } : {}) };
    }
  }
  return out;
}

async function readLogStrict(date: string): Promise<DailyLog | undefined> {
  const raw = await db.logs.get(date);
  if (!raw) return undefined;
  const parsed = DailyLog.safeParse(raw);
  if (!parsed.success) {
    report("logs", date, parsed.error.message);
    throw new Error("That day's stored entry could not be read, so it was not changed.");
  }
  return parsed.data;
}

/**
 * Ticks a benefit as noticed in the log of `date` (Helsinki day), with an optional note. Allowed once the benefit's
 * window has opened (day N on `date` is at least windowStartDay). Already noticed: only the note is updated, where it is stored.
 */
export async function setNoticed(date: string, pactId: string, benefitId: string, note?: string): Promise<void> {
  await db.transaction("rw", db.pacts, db.logs, async () => {
    const pact = await readPact(pactId);
    const benefit = pact.returns.find((b) => b.id === benefitId);
    if (!benefit) throw new Error("That benefit is not part of this pact.");
    const day = daysBetween(pact.startDate, date) + 1;
    if (day < benefit.windowStartDay) throw new Error(`This opens on day ${benefit.windowStartDay}.`);
    const cleanNote = note?.trim() ? note.trim() : undefined;
    const entry = { pactId, benefitId, ...(cleanNote ? { note: cleanNote } : {}) };

    // Where is it already stored?
    for (const log of await listLogs()) {
      if (log.benefitsNoticed.some((n) => n.pactId === pactId && n.benefitId === benefitId)) {
        const updated = { ...log, benefitsNoticed: log.benefitsNoticed.map((n) => (n.pactId === pactId && n.benefitId === benefitId ? entry : n)) };
        await db.logs.put(DailyLog.parse(updated));
        return;
      }
    }
    const log = (await readLogStrict(date)) ?? { date, pacts: [], benefitsNoticed: [] };
    await db.logs.put(DailyLog.parse({ ...log, benefitsNoticed: [...log.benefitsNoticed, entry] }));
  });
}

/** Removes the tick from the log where it is stored. A log that held nothing else is deleted. */
export async function clearNoticed(pactId: string, benefitId: string): Promise<void> {
  await db.transaction("rw", db.logs, async () => {
    for (const log of await listLogs()) {
      if (!log.benefitsNoticed.some((n) => n.pactId === pactId && n.benefitId === benefitId)) continue;
      const rest = log.benefitsNoticed.filter((n) => !(n.pactId === pactId && n.benefitId === benefitId));
      const empty =
        rest.length === 0 && log.pacts.length === 0 && log.mood === undefined && log.sleep === undefined && log.energy === undefined && !log.journal;
      if (empty) await db.logs.delete(log.date);
      else await db.logs.put(DailyLog.parse({ ...log, benefitsNoticed: rest }));
    }
  });
}
