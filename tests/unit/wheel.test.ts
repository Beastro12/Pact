import { describe, expect, it } from "vitest";
import { lifeWheel, wheelSummary } from "../../src/lib/wheel";
import type { Benefit, Dimension } from "../../src/shared/types";

const b = (id: string, dimension: Dimension, start: number, end = start + 5): Benefit => ({
  id,
  dimension,
  text: id,
  windowStartDay: start,
  windowEndDay: end,
  tag: "INF",
  howItFeels: "x",
  lookFor: "x",
  helpIt: "x",
  whatItAdds: "x",
});

const returns = [b("a", "sleep_energy", 1), b("b", "body", 1), b("c", "body", 3), b("d", "body", 9), b("e", "social", 10), b("f", "joy", 20)];

describe("lifeWheel", () => {
  it("has one ring per dimension present, in schema order, with noticed / total", () => {
    const rings = lifeWheel(returns, new Set(["b", "c"]), 4);
    expect(rings.map((r) => r.dimension)).toEqual(["body", "sleep_energy", "social", "joy"]);
    const body = rings[0]!;
    expect(body).toMatchObject({ total: 3, noticed: 2, open: true, label: "2 of 3" });
    expect(body.fraction).toBeCloseTo(2 / 3);
  });

  it("a dimension with nothing opened yet says 'not yet open'", () => {
    const rings = lifeWheel(returns, new Set(), 4);
    expect(rings.find((r) => r.dimension === "social")).toMatchObject({ open: false, label: "not yet open", fraction: 0 });
    expect(rings.find((r) => r.dimension === "sleep_energy")).toMatchObject({ open: true, label: "0 of 1" });
  });

  it("a dimension opens on the first day any of its benefits opens", () => {
    expect(lifeWheel(returns, new Set(), 10).find((r) => r.dimension === "social")?.open).toBe(true);
    expect(lifeWheel(returns, new Set(), 9).find((r) => r.dimension === "social")?.open).toBe(false);
  });

  it("noticed ids that are not in the pact (removed benefits) are ignored", () => {
    const rings = lifeWheel(returns, new Set(["gone", "a"]), 4);
    expect(rings.find((r) => r.dimension === "sleep_energy")?.noticed).toBe(1);
    expect(rings.reduce((n, r) => n + r.noticed, 0)).toBe(1);
  });

  it("before day 1 nothing is open; no returns means no rings", () => {
    expect(lifeWheel(returns, new Set(), 0).every((r) => !r.open)).toBe(true);
    expect(lifeWheel([], new Set(), 5)).toEqual([]);
  });
});

describe("wheelSummary", () => {
  it("lists areas paying off and not yet, from the data", () => {
    const rings = lifeWheel(returns, new Set(["b", "a"]), 4);
    expect(wheelSummary(rings)).toBe("Paying off: body, sleep and energy. Not yet: people, joy.");
  });
  it("says so when nothing is paying off yet, or everything is", () => {
    expect(wheelSummary(lifeWheel(returns, new Set(), 4))).toBe("Paying off: nothing yet. Not yet: body, sleep and energy, people, joy.");
    expect(wheelSummary(lifeWheel([b("x", "body", 1)], new Set(["x"]), 4))).toBe("Paying off: body. Every area has something noticed.");
    expect(wheelSummary([])).toBe("");
  });
});
