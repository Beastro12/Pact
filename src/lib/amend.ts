/**
 * Amendments (D-015), pure part: which fields may change, and the plain-text diff. The data layer (db.ts amendPact)
 * runs this inside a transaction and appends {at, reason, diff}; the amend sheet runs it to preview the diff.
 */
import { daysBetween, helsinkiDate } from "./dates";
import type { Benefit, Pact } from "../shared/types";

/** What an amendment may change. `returns` is the full new list; it may differ from the old one by exactly one benefit. */
export interface AmendChange {
  ruleText?: string;
  returns?: Benefit[];
  lengthDays?: number;
  dailySpendEur?: number | null;
}

export const AMENDABLE = new Set<string>(["ruleText", "returns", "lengthDays", "dailySpendEur"]);
export const MIN_REASON_LENGTH = 3;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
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

/** A pact's returns need unique ids: ticks and amendments find a benefit by id. */
export function assertUniqueIds(returns: Benefit[]): void {
  const seen = new Set<string>();
  for (const b of returns) {
    if (seen.has(b.id)) throw new Error(`Two benefits have the same id "${b.id}" (duplicate). Each benefit needs its own id.`);
    seen.add(b.id);
  }
}

/** The diff line for a change of the returns list, null when nothing differs. Throws when more than one benefit differs. */
function returnsDiff(before: Benefit[], after: Benefit[]): string | null {
  const oldById = new Map(before.map((b) => [b.id, b]));
  const newById = new Map(after.map((b) => [b.id, b]));
  const added = after.filter((b) => !oldById.has(b.id));
  const removed = before.filter((b) => !newById.has(b.id));
  const edited = after.flatMap((b) => {
    const old = oldById.get(b.id);
    return old !== undefined && !same(old, b) ? [{ old, now: b }] : [];
  });
  const count = added.length + removed.length + edited.length;
  if (count === 0) return null; // a pure reorder is not an amendment
  if (count > 1) throw new Error("Change one benefit at a time: add, remove or edit one benefit per amendment.");
  const [a] = added;
  if (a) return `returns: added "${a.text}" (${a.id})`;
  const [r] = removed;
  if (r) return `returns: removed "${r.text}" (${r.id})`;
  const [e] = edited;
  return e ? `returns: edited "${e.old.text}" (${e.old.id}): ${editedFields(e.old, e.now)}` : null;
}

/**
 * The pact as it would be after the change, plus the readable diff. Throws a plain-language Error when the change is
 * not allowed (nothing changed, length below today's day N, more than one benefit). Schema validation is the caller's.
 */
export function planAmendment(current: Pact, change: AmendChange, now: Date): { next: Record<string, unknown>; diff: string } {
  const lines: string[] = [];
  const next: Record<string, unknown> = { ...current };

  if (change.ruleText !== undefined && change.ruleText.trim() !== current.ruleText) {
    next.ruleText = change.ruleText;
    lines.push(`ruleText: ${show(current.ruleText)} → ${show(change.ruleText.trim())}`);
  }
  if (change.returns !== undefined) {
    assertUniqueIds(change.returns);
    // An edit that omits `origin` keeps the original's, so no path can drop the "source not checked" marking.
    const oldById = new Map(current.returns.map((b) => [b.id, b]));
    const returns = change.returns.map((b) => {
      const origin = oldById.get(b.id)?.origin;
      return b.origin === undefined && origin !== undefined ? { ...b, origin } : b;
    });
    const line = returnsDiff(current.returns, returns);
    if (line) {
      next.returns = returns;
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
  return { next, diff: lines.join("\n") };
}
