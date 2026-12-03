import type { DayStatus } from "./dates";
import { Benefit, type ClaimTag, type Dimension } from "../shared/types";

export const DIMENSION_LABEL: Record<Dimension, string> = {
  body: "Body",
  brain: "Brain",
  mood: "Mood",
  sleep_energy: "Sleep and energy",
  social: "People",
  work: "Work",
  time: "Time",
  money: "Money",
  self: "Self-trust",
  joy: "Joy",
};

/** Emoji, no icon font. The label always sits next to it, so the icon is decoration. */
export const DIMENSION_ICON: Record<Dimension, string> = {
  body: "💪",
  brain: "🧠",
  mood: "🌤️",
  sleep_energy: "🌙",
  social: "👥",
  work: "🛠️",
  time: "⏳",
  money: "💶",
  self: "🧭",
  joy: "🎈",
};

export const TAG_MEANING: Record<ClaimTag, string> = {
  VER: "Verified against a source",
  INF: "Concluded, not directly sourced",
  UNV: "Not confirmed",
  P: "You said it",
};

// ---- hand-typed benefit ------------------------------------------------------------------------

export interface CustomBenefitForm {
  dimension: Dimension;
  text: string;
  start: string;
  end: string;
  tag: ClaimTag;
  /** Carried through an edit so the original's origin is never dropped. */
  origin?: Benefit["origin"];
  sourceTitle: string;
  sourceUrl: string;
  howItFeels: string;
  lookFor: string;
  helpIt: string;
  whatItAdds: string;
  money: boolean;
}

export type CustomBenefitResult = { ok: true; benefit: Benefit } | { ok: false; errors: string[] };

const FIELD_NAME: Record<string, string> = {
  text: "Write what you expect to notice.",
  howItFeels: "Fill in how it feels.",
  lookFor: "Fill in what to look for.",
  helpIt: "Fill in how to help it show up.",
  whatItAdds: "Fill in what it adds.",
};

function wholeDay(v: string): number | undefined {
  const n = Number(v);
  return v.trim() !== "" && Number.isInteger(n) && n >= 1 && n <= 365 ? n : undefined;
}

let counter = 0;
function customId(): string {
  const uuid = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${counter++}`;
  return `custom-${uuid}`.slice(0, 64);
}

export const EMPTY_BENEFIT_FORM: CustomBenefitForm = {
  dimension: "mood",
  text: "",
  start: "1",
  end: "7",
  tag: "P",
  sourceTitle: "",
  sourceUrl: "",
  howItFeels: "",
  lookFor: "",
  helpIt: "",
  whatItAdds: "",
  money: false,
};

/** The form values for editing an existing benefit. */
export function benefitToForm(b: Benefit): CustomBenefitForm {
  return {
    dimension: b.dimension,
    text: b.text,
    start: String(b.windowStartDay),
    end: String(b.windowEndDay),
    tag: b.tag,
    sourceTitle: b.source?.title ?? "",
    sourceUrl: b.source?.url ?? "",
    howItFeels: b.howItFeels,
    lookFor: b.lookFor,
    helpIt: b.helpIt,
    whatItAdds: b.whatItAdds,
    money: b.amountFormula === "dailySpend×day",
    ...(b.origin ? { origin: b.origin } : {}),
  };
}

/** Turns the add-your-own form into a Benefit, or says in plain language what to fix. The schema is the judge. */
export function parseCustomBenefit(f: CustomBenefitForm, keepId?: string): CustomBenefitResult {
  const errors: string[] = [];
  const start = wholeDay(f.start);
  const end = wholeDay(f.end);
  if (start === undefined) errors.push("Start day must be a whole number from 1 to 365.");
  if (end === undefined) errors.push("End day must be a whole number from 1 to 365.");
  const title = f.sourceTitle.trim();
  const url = f.sourceUrl.trim();
  const candidate = {
    id: keepId ?? customId(),
    dimension: f.dimension,
    text: f.text,
    windowStartDay: start ?? 0,
    windowEndDay: end ?? 0,
    tag: f.tag,
    ...(title || url ? { source: { title, url } } : {}),
    howItFeels: f.howItFeels,
    lookFor: f.lookFor,
    helpIt: f.helpIt,
    whatItAdds: f.whatItAdds,
    ...(f.money ? { amountFormula: "dailySpend×day" as const } : {}),
    ...(f.origin ? { origin: f.origin } : {}),
  };
  const parsed = Benefit.safeParse(candidate);
  if (parsed.success && errors.length === 0) return { ok: true, benefit: parsed.data };
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const [head, sub] = issue.path;
      if (issue.message.includes("ends before")) {
        errors.push("The window ends before it starts. Check the two days.");
      } else if (head === "windowStartDay" || head === "windowEndDay") {
        if (start !== undefined && end !== undefined) errors.push("Days must be from 1 to 365.");
      } else if (head === "source" && sub === undefined) {
        errors.push("A benefit tagged VER needs a source title and an https link. Add them, or pick another tag.");
      } else if (head === "source" && sub === "url") {
        errors.push("The source link must start with https:// and be a complete web address.");
      } else if (head === "source" && sub === "title") {
        errors.push("Give the source a title, for example the name of the study or page.");
      } else if (typeof head === "string" && FIELD_NAME[head]) {
        errors.push(issue.code === "too_big" ? `${FIELD_NAME[head].replace(/\.$/, "")}, but keep it shorter.` : FIELD_NAME[head]);
      } else {
        errors.push(issue.message);
      }
    }
  }
  return { ok: false, errors: [...new Set(errors)] };
}

// ---- timing and money ----------------------------------------------------------------------------

/** Benefits whose window contains day N, or starts within the next 2 days. Input order is kept. */
export function benefitsDueAround(benefits: Benefit[], day: number): Benefit[] {
  if (day < 1) return [];
  return benefits.filter((b) => b.windowStartDay <= day + 2 && b.windowEndDay >= day);
}

export interface DueItem {
  benefit: Benefit;
  /** Set when the pact has not started yet: the number of days until day 1. */
  startsIn?: number;
}

/** What Today lists for one pact: due around day N, or, for a pact starting within 2 days, its day 1-2 items. */
export function dueItems(returns: Benefit[], status: DayStatus): DueItem[] {
  if (status.kind === "before") {
    if (status.daysUntil > 2) return [];
    return returns.filter((b) => b.windowStartDay <= 2).map((benefit) => ({ benefit, startsIn: status.daysUntil }));
  }
  return benefitsDueAround(returns, status.day).map((benefit) => ({ benefit }));
}

/**
 * "dailySpend×day": the owner's own € per day times min(today's day, the window's last day, the pact length).
 * In limit mode the owner may still spend some, so the figure is an upper bound ("Up to").
 * Null for a benefit with no formula. Never an invented number.
 */
export function moneyText(
  b: Benefit,
  dailySpendEur: number | undefined,
  day: number,
  pact: { lengthDays: number; mode: "abstain" | "limit" },
): string | null {
  if (b.amountFormula !== "dailySpend×day") return null;
  if (dailySpendEur === undefined) return "add your daily spend to see this";
  const days = Math.max(0, Math.min(day, b.windowEndDay, pact.lengthDays));
  const euros = Math.round(dailySpendEur * days * 100) / 100;
  return `${pact.mode === "limit" ? "Up to " : ""}≈ €${euros}`;
}
