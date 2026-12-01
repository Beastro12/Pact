/** Calendar-date helpers. "Today" is always the Europe/Helsinki calendar date, whatever the device time zone. */

const helsinkiFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Helsinki",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** YYYY-MM-DD for `now` in Europe/Helsinki. */
export function helsinkiDate(now: Date = new Date()): string {
  const parts = helsinkiFormat.formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function utcDay(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) / 86_400_000;
}

/** Whole calendar days from a to b (b - a). Uses UTC midnights, so DST never shifts the result. */
export function daysBetween(a: string, b: string): number {
  return Math.round(utcDay(b) - utcDay(a));
}

export type DayStatus =
  | { kind: "before"; daysUntil: number }
  | { kind: "active"; day: number; length: number }
  | { kind: "after"; day: number; length: number };

export function dayStatus(startDate: string, lengthDays: number, today: string): DayStatus {
  const day = daysBetween(startDate, today) + 1;
  if (day < 1) return { kind: "before", daysUntil: 1 - day };
  if (day > lengthDays) return { kind: "after", day, length: lengthDays };
  return { kind: "active", day, length: lengthDays };
}

export function dayLabel(s: DayStatus): string {
  switch (s.kind) {
    case "before":
      return `Starts in ${s.daysUntil} ${s.daysUntil === 1 ? "day" : "days"}`;
    case "active":
      return `Day ${s.day} of ${s.length}`;
    case "after":
      return `Day ${s.day} — pact length was ${s.length}`;
  }
}
