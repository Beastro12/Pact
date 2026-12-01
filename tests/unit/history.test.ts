import { describe, expect, it } from "vitest";
import { BACKFILL_DAYS, cravingAverage, cravingSeries, dayAccess, dayTitle, historyDates, removedBenefitText } from "../../src/lib/history";
import type { DailyLog, Pact } from "../../src/shared/types";

const log = (date: string, craving?: number, pactId = "p1"): DailyLog => ({
  date,
  pacts: craving === undefined ? [] : [{ pactId, craving, slip: false }],
  benefitsNoticed: [],
});

describe("dayAccess", () => {
  const today = "2026-12-10";
  it("today, the last 7 days editable, older read-only, future refused", () => {
    expect(dayAccess("2026-12-10", today)).toBe("today");
    expect(dayAccess("2026-12-09", today)).toBe("editable");
    expect(dayAccess("2026-12-03", today)).toBe("editable"); // 7 days back
    expect(dayAccess("2026-12-02", today)).toBe("readonly"); // 8 days back
    expect(dayAccess("2026-12-11", today)).toBe("future");
    expect(BACKFILL_DAYS).toBe(7);
  });
});

describe("dayTitle", () => {
  it("is 'Tue 1 Dec'", () => {
    expect(dayTitle("2026-12-01")).toBe("Tue 1 Dec");
    expect(dayTitle("2026-11-30")).toBe("Mon 30 Nov");
  });
});

describe("historyDates", () => {
  it("lists today and the last 7 days plus any logged date, newest first, no duplicates", () => {
    const d = historyDates(["2026-12-10", "2026-11-20"], "2026-12-10");
    expect(d[0]).toBe("2026-12-10");
    expect(d).toContain("2026-12-03");
    expect(d).not.toContain("2026-12-02");
    expect(d[d.length - 1]).toBe("2026-11-20");
    expect(new Set(d).size).toBe(d.length);
    expect([...d].sort().reverse()).toEqual(d);
  });
});

describe("craving series and average", () => {
  const logs = [log("2026-12-04", 2), log("2026-12-06", 4), log("2026-12-09", 6), log("2026-12-10", 8), log("2026-12-08", undefined), log("2026-11-01", 9)];
  it("series covers the last n days with gaps as null", () => {
    expect(cravingSeries(logs, "p1", "2026-12-10", 7)).toEqual([2, null, 4, null, null, 6, 8]);
  });
  it("series excludes other pacts and days outside the window", () => {
    const s = cravingSeries([log("2026-12-10", 5, "other")], "p1", "2026-12-10", 3);
    expect(s).toEqual([null, null, null]);
  });
  it("the 7-day average is over logged days only, today included", () => {
    expect(cravingAverage(logs, "p1", "2026-12-10")).toBeCloseTo((2 + 4 + 6 + 8) / 4);
    expect(cravingAverage([], "p1", "2026-12-10")).toBeNull();
  });
});

describe("removedBenefitText", () => {
  const pact = {
    amendments: [
      { at: "2026-12-03T10:00:00.000Z", reason: "x", diff: 'returns: removed "Cravings get shorter" (pho-cue)' },
      { at: "2026-12-04T10:00:00.000Z", reason: "y", diff: 'ruleText: "a" → "b"\nreturns: removed "Sleep deeper" (pho-sleep)' },
    ],
  } as unknown as Pact;
  it("finds the text of a removed benefit from the amendment diffs", () => {
    expect(removedBenefitText(pact, "pho-cue")).toBe("Cravings get shorter");
    expect(removedBenefitText(pact, "pho-sleep")).toBe("Sleep deeper");
    expect(removedBenefitText(pact, "nope")).toBeUndefined();
  });
});
