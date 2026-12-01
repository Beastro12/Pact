import { describe, expect, it } from "vitest";
import { contractSentence } from "../../src/lib/contract";
import type { Benefit } from "../../src/shared/types";

const b = (text: string, end: number): Benefit => ({
  id: text,
  dimension: "body",
  text,
  windowStartDay: 1,
  windowEndDay: end,
  tag: "INF",
  howItFeels: "x",
  lookFor: "x",
  helpIt: "x",
  whatItAdds: "x",
});

const base = { lengthDays: 30, mode: "abstain", name: "Beer", ruleText: "" } as const;

describe("contractSentence", () => {
  it("abstain with no returns", () => {
    expect(contractSentence({ ...base, name: "Phone", returns: [] })).toBe(
      "I put in 30 days of no Phone and lock this in. In return I expect the returns I write down as I go by day 30.",
    );
  });
  it("limit uses the rule text", () => {
    expect(
      contractSentence({ lengthDays: 21, mode: "limit", name: "Coffee", ruleText: "two cups before noon", returns: [] }),
    ).toBe(
      "I put in 21 days of two cups before noon and lock this in. In return I expect the returns I write down as I go by day 21.",
    );
  });
  it("one return", () => {
    expect(contractSentence({ ...base, returns: [b("deeper sleep", 7)] })).toBe(
      "I put in 30 days of no Beer and lock this in. In return I expect deeper sleep by day 7.",
    );
  });
  it("two returns join with 'and'", () => {
    expect(contractSentence({ ...base, returns: [b("a", 7), b("b", 14)] })).toContain("I expect a and b by day 14.");
  });
  it("three returns: comma then 'and'", () => {
    expect(contractSentence({ ...base, returns: [b("a", 7), b("b", 14), b("c", 10)] })).toContain(
      "I expect a, b and c by day 14.",
    );
  });
  it("names only the first three returns; D comes from those listed", () => {
    const out = contractSentence({ ...base, lengthDays: 60, returns: [b("a", 7), b("b", 14), b("c", 10), b("d", 50)] });
    expect(out).toContain("I expect a, b and c by day 14.");
  });
  it("caps D at the pact length", () => {
    expect(contractSentence({ ...base, returns: [b("a", 90)] })).toContain("by day 30.");
  });
});
