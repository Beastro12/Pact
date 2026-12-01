import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * The library the app under test was built from: PACT_LIBRARY_DIR (the test fixtures, in a worktree without
 * the real files) or src/content/library. Tests derive their expectations from it, so they pass on both.
 */
export const LIBRARY_DIR = resolve(process.env.PACT_LIBRARY_DIR ?? "src/content/library");

export interface LBenefit {
  id: string;
  dimension: string;
  text: string;
  windowStartDay: number;
  windowEndDay: number;
  tag: string;
  amountFormula?: string;
}
export interface LEntry {
  key: string;
  name: string;
  benefits: LBenefit[];
  notes: { id: string; text: string; tag: string }[];
  support: { name: string; url: string; phone?: string }[];
}

export function entry(key: string): LEntry {
  const files = readdirSync(LIBRARY_DIR).filter((f) => f === `${key}.json`);
  if (files.length === 0) throw new Error(`library file ${key}.json is missing in ${LIBRARY_DIR}`);
  return JSON.parse(readFileSync(join(LIBRARY_DIR, `${key}.json`), "utf8")) as LEntry;
}

export const phoneEntry = (): LEntry => entry("phone");

/** The contract sentence the app should show for a 30-day abstain pact with the given returns (D-013). */
export function contractFor(name: string, returns: LBenefit[], length = 30): string {
  const listed = returns.slice(0, 3).map((r) => r.text);
  const joined = listed.length <= 1 ? (listed[0] ?? "") : `${listed.slice(0, -1).join(", ")} and ${listed[listed.length - 1]}`;
  const what = listed.length > 0 ? joined : "the returns I write down as I go";
  const day = listed.length > 0 ? Math.min(length, Math.max(...returns.slice(0, 3).map((r) => r.windowEndDay))) : length;
  return `I put in ${length} days of no ${name} and lock this in. In return I expect ${what} by day ${day}.`;
}
