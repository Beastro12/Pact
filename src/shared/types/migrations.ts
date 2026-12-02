/**
 * Migration path for stored data. ORCHESTRATOR-OWNED.
 * Rule: data at version N is upgraded by running migrations[N+1], migrations[N+2], ... up to SCHEMA_VERSION.
 * Each migration is a pure function over plain records, so the same code upgrades IndexedDB contents
 * (in the Dexie upgrade hook) and old backup files (on restore). Data from a NEWER version is refused,
 * never guessed at.
 */
import { SCHEMA_VERSION } from "./schema";

export interface RawData {
  pacts: unknown[];
  logs: unknown[];
}

export type Migration = (data: RawData) => RawData;

/** Key = the version a migration upgrades TO. */
export const migrations: Record<number, Migration> = {
  /** v1 → v2: Pact gained optional dailySpendEur and safetyAcks; Benefit gained optional amountFormula.
   *  All optional, so v1 records are valid v2 records unchanged. Kept as an explicit step so the path is exercised. */
  2: (data) => data,
  /** v2 → v3: Benefit gained optional `origin`. Absent on old records = library/owner; nothing to rewrite. */
  3: (data) => data,
};

export class SchemaTooNewError extends Error {
  constructor(found: number) {
    super(`This data is from a newer Pact (schema ${found}). This app understands up to ${SCHEMA_VERSION}.`);
    this.name = "SchemaTooNewError";
  }
}

export function migrate(data: RawData, fromVersion: number): RawData {
  if (!Number.isInteger(fromVersion) || fromVersion < 1) {
    throw new Error(`Unknown schema version: ${String(fromVersion)}`);
  }
  if (fromVersion > SCHEMA_VERSION) throw new SchemaTooNewError(fromVersion);
  let out = data;
  for (let v = fromVersion + 1; v <= SCHEMA_VERSION; v++) {
    const step = migrations[v];
    if (!step) throw new Error(`Missing migration to schema ${v}`);
    out = step(out);
  }
  return out;
}
