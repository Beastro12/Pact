import { daysBetween } from "./dates";
import type { DailyLog, Pact } from "../shared/types";

/** How many days back (not counting today) can still be edited (D-015). */
export const BACKFILL_DAYS = 7;

export type DayAccess = "today" | "editable" | "readonly" | "future";

export function dayAccess(date: string, today: string): DayAccess {
  const back = daysBetween(date, today);
  if (back < 0) return "future";
  if (back === 0) return "today";
  return back <= BACKFILL_DAYS ? "editable" : "readonly";
}

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Tue 1 Dec". Calendar arithmetic only; no time zone involved. */
export function dayTitle(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const wd = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)).getUTCDay();
  return `${WEEKDAY[wd] ?? ""} ${d} ${MONTH[(m ?? 1) - 1] ?? ""}`;
}

function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + days)).toISOString().slice(0, 10);
}

/** "1 Dec 2026". */
export function shortDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return `${d} ${MONTH[(m ?? 1) - 1] ?? ""} ${y}`;
}

/** Today, the last 7 days, and every logged date; newest first, no duplicates. */
export function historyDates(logged: string[], today: string): string[] {
  const set = new Set<string>(logged);
  for (let i = 0; i <= BACKFILL_DAYS; i++) set.add(shiftDate(today, -i));
  return [...set].sort().reverse();
}

/** Craving per day for the last `n` days ending today, oldest first; null where nothing was logged for the pact. */
export function cravingSeries(logs: DailyLog[], pactId: string, today: string, n: number): (number | null)[] {
  const byDate = new Map(logs.map((l) => [l.date, l]));
  return Array.from({ length: n }, (_, i) => {
    const entry = byDate.get(shiftDate(today, i - (n - 1)))?.pacts.find((p) => p.pactId === pactId);
    return entry ? entry.craving : null;
  });
}

/** Mean craving over the last 7 days (today included), logged days only. Null when there are none. */
export function cravingAverage(logs: DailyLog[], pactId: string, today: string): number | null {
  const values = cravingSeries(logs, pactId, today, 7).filter((v): v is number => v !== null);
  return values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;
}

/** The text of a benefit that was removed by an amendment, read back from the amendment diffs. */
export function removedBenefitText(pact: Pick<Pact, "amendments">, benefitId: string): string | undefined {
  for (const a of pact.amendments) {
    for (const line of a.diff.split("\n")) {
      const m = /^returns: removed "(.*)" \((.+)\)$/.exec(line);
      if (m && m[2] === benefitId) return m[1];
    }
  }
  return undefined;
}
