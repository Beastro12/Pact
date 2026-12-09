import { describe, expect, it } from "vitest";
import { helsinkiNow } from "../src/schedule";

describe("helsinkiNow (DST aware)", () => {
  it("winter: 19:00 UTC is 21:00 in Helsinki (UTC+2)", () => {
    expect(helsinkiNow(new Date("2026-01-15T19:00:00Z"))).toEqual({ date: "2026-01-15", time: "21:00" });
    expect(helsinkiNow(new Date("2026-01-15T18:00:00Z"))).toEqual({ date: "2026-01-15", time: "20:00" });
  });
  it("summer: 18:00 UTC is 21:00 in Helsinki (UTC+3)", () => {
    expect(helsinkiNow(new Date("2026-07-15T18:00:00Z"))).toEqual({ date: "2026-07-15", time: "21:00" });
    expect(helsinkiNow(new Date("2026-07-15T19:00:00Z"))).toEqual({ date: "2026-07-15", time: "22:00" });
  });
  it("the date is the Helsinki date, not the UTC date", () => {
    expect(helsinkiNow(new Date("2026-01-15T22:30:00Z"))).toEqual({ date: "2026-01-16", time: "00:30" });
    expect(helsinkiNow(new Date("2026-07-15T21:05:00Z"))).toEqual({ date: "2026-07-16", time: "00:05" });
  });
  it("switches at the real transitions (29 Mar 2026 01:00 UTC, 25 Oct 2026 01:00 UTC)", () => {
    expect(helsinkiNow(new Date("2026-03-29T00:59:00Z"))).toEqual({ date: "2026-03-29", time: "02:59" });
    expect(helsinkiNow(new Date("2026-03-29T01:00:00Z"))).toEqual({ date: "2026-03-29", time: "04:00" });
    expect(helsinkiNow(new Date("2026-10-25T00:59:00Z"))).toEqual({ date: "2026-10-25", time: "03:59" });
    expect(helsinkiNow(new Date("2026-10-25T01:00:00Z"))).toEqual({ date: "2026-10-25", time: "03:00" });
  });
  it("midnight is 00:00, never 24:00", () => {
    expect(helsinkiNow(new Date("2026-01-14T22:00:00Z"))).toEqual({ date: "2026-01-15", time: "00:00" });
  });
});
