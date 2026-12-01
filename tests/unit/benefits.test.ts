import { describe, expect, it } from "vitest";
import { benefitsDueAround, dueItems, moneyText, parseCustomBenefit, type CustomBenefitForm } from "../../src/lib/benefits";
import type { DayStatus } from "../../src/lib/dates";
import type { Benefit } from "../../src/shared/types";

const base: Benefit = {
  id: "b",
  dimension: "body",
  text: "t",
  windowStartDay: 5,
  windowEndDay: 9,
  tag: "INF",
  howItFeels: "a",
  lookFor: "b",
  helpIt: "c",
  whatItAdds: "d",
};

const form: CustomBenefitForm = {
  dimension: "mood",
  text: "Calmer evenings",
  start: "3",
  end: "10",
  tag: "INF",
  sourceTitle: "",
  sourceUrl: "",
  howItFeels: "Quieter",
  lookFor: "Less tension",
  helpIt: "Walk after dinner",
  whatItAdds: "Patience",
  money: false,
};

describe("parseCustomBenefit", () => {
  it("accepts a complete form", () => {
    const r = parseCustomBenefit(form);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.benefit.windowStartDay).toBe(3);
      expect(r.benefit.id).toMatch(/^custom-/);
      expect(r.benefit.source).toBeUndefined();
    }
  });
  it("a VER benefit without a source says so in plain language", () => {
    const r = parseCustomBenefit({ ...form, tag: "VER" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join(" ")).toMatch(/needs a source title and an https link/i);
  });
  it("a VER benefit with an http link is refused with a plain message", () => {
    const r = parseCustomBenefit({ ...form, tag: "VER", sourceTitle: "Study", sourceUrl: "http://example.org/x" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join(" ")).toContain("https://");
  });
  it("a VER benefit with title and https link passes", () => {
    const r = parseCustomBenefit({ ...form, tag: "VER", sourceTitle: "Study", sourceUrl: "https://example.org/x" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.benefit.source?.url).toBe("https://example.org/x");
  });
  it("explains empty fields, bad windows and a window that ends early", () => {
    const r = parseCustomBenefit({ ...form, text: " ", howItFeels: "", start: "x" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      const all = r.errors.join(" | ");
      expect(all).toMatch(/what you expect/i);
      expect(all).toMatch(/how it feels/i);
      expect(all).toMatch(/start day/i);
    }
    const e = parseCustomBenefit({ ...form, start: "10", end: "3" });
    expect(e.ok).toBe(false);
    if (!e.ok) expect(e.errors.join(" ")).toMatch(/ends before it starts/i);
  });
  it("the money switch sets the formula", () => {
    const r = parseCustomBenefit({ ...form, money: true, dimension: "money" });
    expect(r.ok && r.benefit.amountFormula).toBe("dailySpend×day");
  });
});

describe("benefitsDueAround", () => {
  const mk = (id: string, s: number, e: number): Benefit => ({ ...base, id, windowStartDay: s, windowEndDay: e });
  const all = [mk("a", 1, 3), mk("b", 5, 9), mk("c", 8, 12), mk("d", 9, 20), mk("e", 7, 7)];
  it("returns windows that contain today or start within 2 days", () => {
    expect(benefitsDueAround(all, 7).map((b) => b.id)).toEqual(["b", "c", "d", "e"]);
    expect(benefitsDueAround(all, 6).map((b) => b.id)).toEqual(["b", "c", "e"]);
  });
  it("day 7 includes the one starting on day 9 (2 days ahead) and excludes day 10 starts", () => {
    expect(benefitsDueAround(all, 7).map((b) => b.id)).toContain("d");
    expect(benefitsDueAround([mk("x", 10, 11)], 7)).toEqual([]);
  });
  it("nothing before day 1", () => {
    expect(benefitsDueAround(all, 0)).toEqual([]);
  });
});

describe("moneyText", () => {
  const m: Benefit = { ...base, amountFormula: "dailySpend×day", windowStartDay: 3, windowEndDay: 10 };
  const abstain = { lengthDays: 30, mode: "abstain" } as const;
  it("multiplies by min(today, window end, pact length)", () => {
    expect(moneyText(m, 12.5, 20, abstain)).toBe("≈ €125"); // window end
    expect(moneyText(m, 12.5, 4, abstain)).toBe("≈ €50"); // today
    expect(moneyText(m, 12.5, 1, abstain)).toBe("≈ €12.5"); // before the window: only the days so far
    expect(moneyText(m, 12.5, 20, { lengthDays: 7, mode: "abstain" })).toBe("≈ €87.5"); // pact length caps it
  });
  it("limit mode says 'Up to'", () => {
    expect(moneyText(m, 12.5, 20, { lengthDays: 30, mode: "limit" })).toBe("Up to ≈ €125");
  });
  it("rounds to cents and asks for the input when it is missing", () => {
    expect(moneyText(m, 3.333, 20, abstain)).toBe("≈ €33.33");
    expect(moneyText(m, undefined, 20, abstain)).toBe("add your daily spend to see this");
  });
  it("is null for a benefit without the formula", () => {
    expect(moneyText(base, 5, 5, abstain)).toBeNull();
  });
});

describe("dueItems", () => {
  const mk = (id: string, s: number, e: number): Benefit => ({ ...base, id, windowStartDay: s, windowEndDay: e });
  const all = [mk("a", 1, 3), mk("b", 2, 9), mk("c", 3, 12)];
  const before = (daysUntil: number): DayStatus => ({ kind: "before", daysUntil });
  it("an active pact uses its day", () => {
    expect(dueItems(all, { kind: "active", day: 10, length: 30 }).map((x) => x.benefit.id)).toEqual(["c"]);
  });
  it("a pact starting in 1 or 2 days shows its day 1-2 items with startsIn", () => {
    expect(dueItems(all, before(2)).map((x) => [x.benefit.id, x.startsIn])).toEqual([["a", 2], ["b", 2]]);
    expect(dueItems(all, before(1)).map((x) => x.startsIn)).toEqual([1, 1]);
  });
  it("a pact starting in 3 or more days shows nothing", () => {
    expect(dueItems(all, before(3))).toEqual([]);
  });
});
