import { describe, expect, it } from "vitest";
import { NOT_MEDICAL_ADVICE } from "../../src/lib/contract";
import { buildSessionExport, journalSnapshot, escapeBlock, escapeInline, exportFilename } from "../../src/lib/export";
import type { Benefit, DailyLog, Dimension, Pact } from "../../src/shared/types";

const b = (id: string, dimension: Dimension, start: number, end = start + 5): Benefit => ({
  id,
  dimension,
  text: `Benefit ${id}`,
  windowStartDay: start,
  windowEndDay: end,
  tag: "INF",
  howItFeels: "x",
  lookFor: "x",
  helpIt: "x",
  whatItAdds: "x",
});

const pact = (over: Partial<Pact> = {}): Pact => ({
  id: "p1",
  name: "Phone",
  mode: "abstain",
  ruleText: "",
  why: "More evening energy",
  lengthDays: 30,
  startDate: "2026-12-01",
  lockedAt: "2026-12-01T08:00:00.000Z",
  returns: [b("a", "body", 1), b("b", "body", 2), b("c", "social", 3), b("d", "social", 20), b("e", "self", 1)],
  amendments: [],
  status: "active",
  ...over,
});

const log = (date: string, over: Partial<DailyLog> = {}): DailyLog => ({ date, pacts: [], benefitsNoticed: [], ...over });
const NOW = new Date("2026-12-06T10:00:00Z"); // day 6, Helsinki 2026-12-06

describe("buildSessionExport", () => {
  it("marks a round-trip benefit as not checked, and only that one", () => {
    const rt: Benefit = { ...b("rt-1", "body", 1), text: "From the project", origin: "roundtrip" };
    const md = buildSessionExport({ pacts: [pact({ returns: [rt, b("a", "body", 1)] })], logs: [], now: NOW });
    expect(md).toContain("From the project (from Claude Project, not checked)");
    expect(md).toContain("not yet: Benefit a, days");
    expect(md.match(/not checked/g)).toHaveLength(1);
  });

  it("with no pacts: exact safety line, header, empty sections", () => {
    const md = buildSessionExport({ pacts: [], logs: [], now: NOW });
    expect(md).toContain(NOT_MEDICAL_ADVICE);
    expect(md.split("\n")).toContain(NOT_MEDICAL_ADVICE);
    expect(md).toContain("Exported: 2026-12-06");
    expect(md).toContain("No active pacts.");
    expect(md).not.toContain("Questions I want to talk about");
  });

  it("mid-way pact: contract, day N, amendments, expected vs noticed by dimension, wheel, craving, slips", () => {
    const p = pact({ amendments: [{ at: "2026-12-04T09:00:00.000Z", reason: "Too strict", diff: 'ruleText: "a" -> "b"' }] });
    const logs = [
      log("2026-12-01", { pacts: [{ pactId: "p1", craving: 4, slip: false }], benefitsNoticed: [{ pactId: "p1", benefitId: "a", note: "Slept better" }], mood: 3, sleep: 4, energy: 2 }),
      log("2026-12-03", { pacts: [{ pactId: "p1", craving: 7, slip: true, slipNote: "Bored at night" }] }),
      log("2026-12-05", { pacts: [{ pactId: "p1", craving: 1, slip: false }] }),
    ];
    const md = buildSessionExport({ pacts: [p], logs, now: NOW });
    expect(md).toContain("I put in 30 days of no Phone");
    expect(md).toContain("Day 6 of 30");
    expect(md).toContain("Why: More evening energy");
    expect(md).toContain("2026-12-04: Too strict");
    expect(md).toContain("ruleText");
    // grouped by dimension; windows not yet open (d on day 20) are left out
    expect(md).toMatch(/### Body\n\n- noticed 2026-12-01: Benefit a.*Note: Slept better\n- not yet: Benefit b/);
    expect(md).toMatch(/### People\n\n- not yet: Benefit c/);
    expect(md).not.toContain("Benefit d");
    expect(md).toContain("Life wheel: body 1/2, social 0/2, self 0/1");
    expect(md).toContain("Craving by day: 2026-12-01 4, 2026-12-03 7, 2026-12-05 1");
    expect(md).toContain("7-day average: 4.0");
    expect(md).toContain("- 2026-12-03: Bored at night");
    expect(md).toContain("| 2026-12-01 | 3 | 4 | 2 |");
  });

  it("journal: first export has everything; later only entries after the last export day; questions included", () => {
    const logs = [log("2026-12-01", { journal: "alpha entry" }), log("2026-12-03", { journal: "bravo entry" }), log("2026-12-05", { journal: "charlie entry" })];
    const first = buildSessionExport({ pacts: [pact()], logs, now: NOW });
    expect(first).toMatch(/alpha entry[\s\S]*bravo entry[\s\S]*charlie entry/);
    const second = buildSessionExport({ pacts: [pact()], logs, now: NOW, lastExport: { date: "2026-12-03", journalByDate: { "2026-12-01": "alpha entry", "2026-12-03": "bravo entry" } }, questions: "Why do I snack?" });
    expect(second).not.toContain("alpha");
    expect(second).not.toContain("bravo");
    expect(second).toContain("charlie entry");
    expect(second).toContain("## Questions I want to talk about\n\nWhy do I snack?");
  });

  it("nasty input cannot restructure the document", () => {
    const nasty = "# Heading\n- item\n1. first\n> quote\n```\ncode\n```\n<script>alert(1)</script> [x](javascript:alert(1)) **b** _i_ a|b";
    const p = pact({ name: "# Evil|name", why: nasty, amendments: [{ at: "2026-12-04T09:00:00.000Z", reason: "# r", diff: "- d" }] });
    const logs = [log("2026-12-01", { journal: nasty, pacts: [{ pactId: "p1", craving: 1, slip: true, slipNote: "## slip" }], benefitsNoticed: [{ pactId: "p1", benefitId: "a", note: "> n" }] })];
    const md = buildSessionExport({ pacts: [p], logs, now: NOW, questions: nasty });
    const lines = md.split("\n");
    // Only our own headings exist.
    const headings = lines.filter((l) => /^#{1,6} /.test(l));
    expect(headings).toEqual([
      "# Pact session export",
      "## Active pacts",
      "### \\# Evil\\|name",
      "## Expected vs noticed",
      "### Body",
      "### People",
      "### Self-trust",
      "## Craving and slips",
      "### \\# Evil\\|name",
      "## Mood, sleep, energy",
      "## Journal",
      "### 2026-12-01",
      "## Questions I want to talk about",
    ]);
    expect(lines.some((l) => /^\s*(>|- item|1\. first|```|<)/.test(l))).toBe(false);
    expect(md).not.toMatch(/(^|[^\\])[<[\]]/m); // every < [ ] is backslash-escaped
    // The pipe in a pact name is escaped.
    expect(md).toContain("\\#");
  });
});

describe("same-day journal after an export", () => {
  const last = { date: "2026-12-03", journalByDate: { "2026-12-03": "bravo entry" } };
  const mk = (j: string) => [log("2026-12-03", { journal: j })];
  it("includes the export day again when its journal changed, marked updated", () => {
    const md = buildSessionExport({ pacts: [pact()], logs: mk("bravo entry\nplus a late addition"), now: NOW, lastExport: last });
    expect(md).toContain("### 2026-12-03 (updated since last export)");
    expect(md).toContain("late addition");
  });
  it("includes a day first written after the export (nothing exported for it)", () => {
    const md = buildSessionExport({ pacts: [pact()], logs: mk("fresh text"), now: NOW, lastExport: { date: "2026-12-03", journalByDate: {} } });
    expect(md).toContain("fresh text");
  });
  it("never includes an unchanged day twice", () => {
    const md = buildSessionExport({ pacts: [pact()], logs: mk("bravo entry"), now: NOW, lastExport: last });
    expect(md).not.toContain("bravo");
    expect(md).toContain("No new entries.");
  });
  it("a backfilled edit to a day 3 days before the export day is included, marked updated, once", () => {
    const before = [log("2026-12-01", { journal: "old" }), log("2026-12-04", { journal: "same" })];
    const lastExport = journalSnapshot(before, "2026-12-04");
    expect(Object.keys(lastExport.journalByDate).sort()).toEqual(["2026-12-01", "2026-12-04"]);
    const after = [log("2026-12-01", { journal: "old, backfilled addition" }), log("2026-12-04", { journal: "same" })];
    const md = buildSessionExport({ pacts: [pact()], logs: after, now: NOW, lastExport });
    expect(md).toContain("### 2026-12-01 (updated since last export)");
    expect(md).toContain("backfilled addition");
    expect(md).not.toContain("same");
    const again = buildSessionExport({ pacts: [pact()], logs: after, now: NOW, lastExport: journalSnapshot(after, "2026-12-06") });
    expect(again).toContain("No new entries.");
  });
  it("a day older than the backfill window is not re-included", () => {
    const logs = [log("2026-11-20", { journal: "ancient" })];
    const md = buildSessionExport({ pacts: [pact()], logs, now: NOW, lastExport: { date: "2026-12-04", journalByDate: {} } });
    expect(md).not.toContain("ancient");
  });
  it("snapshot holds the export day's journal as exported", () => {
    expect(journalSnapshot(mk("bravo entry"), "2026-12-03")).toEqual({ date: "2026-12-03", journalByDate: { "2026-12-03": "bravo entry" } });
    expect(journalSnapshot([], "2026-12-03")).toEqual({ date: "2026-12-03", journalByDate: {} });
  });
});

describe("escaping", () => {
  it("escapes control characters and line-start markers", () => {
    expect(escapeInline("# a")).toBe("\\# a");
    expect(escapeInline("*b* _c_ `d`")).toBe("\\*b\\* \\_c\\_ \\`d\\`");
    expect(escapeInline("a|b")).toBe("a\\|b");
    expect(escapeInline("> q")).toBe("\\> q");
    expect(escapeInline("- x")).toBe("\\- x");
    expect(escapeInline("3. x")).toBe("3\\. x");
    expect(escapeInline("    code")).toBe("code");
    expect(escapeBlock("a\n# b\n2) c")).toBe("a  \n\\# b  \n2\\) c");
  });

  it("filename uses the Helsinki date", () => {
    expect(exportFilename("2026-12-06")).toBe("pact-session-2026-12-06.md");
  });
});

describe("bare URLs and emails stay text (no auto-link)", () => {
  it("breaks scheme, www and email autolinks but keeps the text readable", () => {
    expect(escapeInline("see https://example.com/a now")).toBe("see https\\://example.com/a now");
    expect(escapeInline("http://x.fi")).toBe("http\\://x.fi");
    expect(escapeInline("go to www.example.com")).toBe("go to www\\.example.com");
    expect(escapeInline("WWW.Example.com")).toBe("WWW\\.Example.com");
    expect(escapeInline("mail a@b.co please")).toBe("mail a\\@b.co please");
  });
  it("applies in a built export (journal, why, slip note)", () => {
    const md = buildSessionExport({
      pacts: [pact({ why: "ask a@b.co" })],
      logs: [log("2026-12-05", { journal: "read https://x.fi and www.y.fi", pacts: [{ pactId: "p1", craving: 3, slip: true, slipNote: "mail me@x.fi" }] })],
      now: NOW,
    });
    expect(md).not.toMatch(/https?:\/\//);
    expect(md).not.toMatch(/(^|[^\\])www\./i);
    expect(md).not.toMatch(/[^\\]@[a-z]/i);
  });
});
