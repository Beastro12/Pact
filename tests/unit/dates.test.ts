import { describe, expect, it } from "vitest";
import { daysBetween, dayLabel, dayStatus, helsinkiDate } from "../../src/lib/dates";

describe("helsinkiDate", () => {
  it("23:30 UTC on 31 Dec is already 1 Jan in Helsinki", () => {
    expect(helsinkiDate(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
  });
  it("21:30 UTC on 31 Dec is 23:30 in Helsinki (UTC+2), still 31 Dec", () => {
    expect(helsinkiDate(new Date("2026-12-31T21:30:00Z"))).toBe("2026-12-31");
  });
  it("summer time (UTC+3): 21:30 UTC on 30 Jun is 1 Jul", () => {
    expect(helsinkiDate(new Date("2026-06-30T21:30:00Z"))).toBe("2026-07-01");
  });
  it("ignores the device time zone", () => {
    const prev = process.env.TZ;
    process.env.TZ = "America/Los_Angeles";
    try {
      expect(helsinkiDate(new Date("2026-12-01T05:00:00Z"))).toBe("2026-12-01");
    } finally {
      if (prev === undefined) delete process.env.TZ;
      else process.env.TZ = prev;
    }
  });
});

describe("daysBetween (calendar days, DST-safe)", () => {
  it("is 0 for the same day", () => expect(daysBetween("2026-12-01", "2026-12-01")).toBe(0));
  it("spans the spring DST change (29 Mar 2026, 23-hour day)", () => {
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
    expect(daysBetween("2026-03-01", "2026-04-01")).toBe(31);
  });
  it("spans the autumn DST change (25 Oct 2026, 25-hour day)", () => {
    expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2);
    expect(daysBetween("2026-10-01", "2026-11-01")).toBe(31);
  });
  it("is negative when b is before a", () => expect(daysBetween("2026-12-05", "2026-12-01")).toBe(-4));
});

describe("dayStatus and dayLabel", () => {
  it("start day is day 1", () => {
    const s = dayStatus("2026-12-01", 30, "2026-12-01");
    expect(s).toEqual({ kind: "active", day: 1, length: 30 });
    expect(dayLabel(s)).toBe("Day 1 of 30");
  });
  it("day N is right across the spring DST change", () => {
    expect(dayStatus("2026-03-25", 30, "2026-03-31")).toEqual({ kind: "active", day: 7, length: 30 });
    expect(dayStatus("2026-03-25", 30, "2026-03-29")).toEqual({ kind: "active", day: 5, length: 30 });
  });
  it("day N is right across the autumn DST change", () => {
    expect(dayStatus("2026-10-20", 30, "2026-10-26")).toEqual({ kind: "active", day: 7, length: 30 });
    expect(dayStatus("2026-10-20", 30, "2026-10-25")).toEqual({ kind: "active", day: 6, length: 30 });
  });
  it("last day is still active", () => {
    expect(dayStatus("2026-12-01", 30, "2026-12-30")).toEqual({ kind: "active", day: 30, length: 30 });
  });
  it("before the start reads 'starts in K days'", () => {
    const s = dayStatus("2026-12-05", 30, "2026-12-01");
    expect(s).toEqual({ kind: "before", daysUntil: 4 });
    expect(dayLabel(s)).toBe("Starts in 4 days");
    expect(dayLabel(dayStatus("2026-12-02", 30, "2026-12-01"))).toBe("Starts in 1 day");
  });
  it("after the length reads 'day N — pact length was L'", () => {
    const s = dayStatus("2026-12-01", 30, "2027-01-05");
    expect(s).toEqual({ kind: "after", day: 36, length: 30 });
    expect(dayLabel(s)).toBe("Day 36 — pact length was 30");
  });
});
