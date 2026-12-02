/** JSON backup and restore (Phase 4b). Everything read from a file is untrusted (safety rule 5). */
import type { z } from "zod";
import {
  BackupEnvelope,
  DailyLog,
  MAX_IMPORT_BYTES,
  Pact,
  SCHEMA_VERSION,
  SchemaTooNewError,
  migrate,
} from "../shared/types";

const helsinkiParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Helsinki",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** pact-backup-YYYY-MM-DDTHHmm.json in Helsinki time. */
export function backupFilename(now: Date): string {
  const parts = helsinkiParts.formatToParts(now);
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `pact-backup-${g("year")}-${g("month")}-${g("day")}T${g("hour")}${g("minute")}.json`;
}

/** Validates every record, then builds the envelope. Throws if anything is invalid. */
export function buildBackup(pacts: Pact[], logs: DailyLog[], now: Date): BackupEnvelope {
  return {
    app: "pact",
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    pacts: pacts.map((p) => Pact.parse(p)),
    logs: logs.map((l) => DailyLog.parse(l)),
  };
}

export type ReadResult = { ok: true; pacts: Pact[]; logs: DailyLog[] } | { ok: false; errors: string[] };

const MAX_PROBLEMS = 5;
const fail = (...errors: string[]): ReadResult => ({ ok: false, errors });

function issues(prefix: string, error: z.ZodError): string[] {
  return error.issues.map((i) => {
    const path = i.path.map((k) => (typeof k === "number" ? `[${k}]` : `.${String(k)}`)).join("");
    return `${prefix}${path}: ${i.message}`;
  });
}

/** Checks in the brief's order. Nothing is written here; the caller replaces the data only after confirmation. */
export async function readBackup(file: { size: number; text(): Promise<string> }): Promise<ReadResult> {
  if (file.size > MAX_IMPORT_BYTES) {
    return fail(`This file is too big to be a Pact backup (limit ${MAX_IMPORT_BYTES / 1024} KB).`);
  }
  let raw: unknown;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    return fail("This file is not valid JSON, so it cannot be a Pact backup.");
  }
  const env = BackupEnvelope.safeParse(raw);
  if (!env.success) return fail("This is not a Pact backup file.", ...issues("file", env.error).slice(0, MAX_PROBLEMS - 1));

  let data;
  try {
    data = migrate({ pacts: env.data.pacts, logs: env.data.logs }, env.data.schemaVersion);
  } catch (e) {
    if (e instanceof SchemaTooNewError) return fail(e.message);
    return fail("This backup could not be upgraded to the current format.");
  }

  const problems: string[] = [];
  const pacts: Pact[] = [];
  const logs: DailyLog[] = [];
  data.pacts.forEach((r, i) => {
    const p = Pact.safeParse(r);
    if (p.success) pacts.push(p.data);
    else problems.push(...issues(`pacts[${i}]`, p.error));
  });
  data.logs.forEach((r, i) => {
    const l = DailyLog.safeParse(r);
    if (l.success) logs.push(l.data);
    else problems.push(...issues(`logs[${i}]`, l.error));
  });
  if (new Set(pacts.map((p) => p.id)).size !== pacts.length) problems.push("pacts: the same pact id appears twice.");
  if (new Set(logs.map((l) => l.date)).size !== logs.length) problems.push("logs: the same date appears twice.");
  if (problems.length > 0) return fail(...problems.slice(0, MAX_PROBLEMS));
  return { ok: true, pacts, logs };
}
