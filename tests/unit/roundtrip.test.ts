import { describe, expect, it } from "vitest";
import { buildPrompt, parseRoundtrip, ROUNDTRIP_NOT_CHECKED, withRoundtripExport } from "../../src/lib/roundtrip";
import { CLAIM_TAGS, DIMENSIONS, MAX_IMPORT_BYTES } from "../../src/shared/types";

const item = (over: Record<string, unknown> = {}) => ({
  id: "x1",
  dimension: "mood",
  text: "Calmer evenings",
  windowStartDay: 3,
  windowEndDay: 14,
  tag: "INF",
  howItFeels: "Less wound up",
  lookFor: "Easier time winding down",
  helpIt: "Keep a fixed bedtime",
  whatItAdds: "Better evenings",
  ...over,
});
const without = (o: Record<string, unknown>, key: string): Record<string, unknown> =>
  Object.fromEntries(Object.entries(o).filter(([k]) => k !== key));
const ctx = { lengthDays: 30, takenIds: new Set<string>() };
const run = (text: string, c = ctx) => parseRoundtrip(text, c);

describe("buildPrompt", () => {
  const p = buildPrompt({ name: "Evening phone", mode: "limit", ruleText: "Only before 21:00", lengthDays: 45 });
  it("contains the pact values", () => {
    expect(p).toContain("Evening phone");
    expect(p).toContain("Only before 21:00");
    expect(p).toContain("45");
    expect(p).toMatch(/limit/i);
  });
  it("mentions every dimension and every tag, and the window bound", () => {
    for (const d of DIMENSIONS) expect(p).toContain(d);
    for (const t of CLAIM_TAGS) expect(p).toContain(t);
    expect(p).toContain("105"); // 45 + 60
    expect(p).toMatch(/ONLY the JSON array/i);
    expect(p).toMatch(/https/);
    expect(p).toMatch(/medical advice/i);
  });
  it("abstain mode says abstain", () => {
    expect(buildPrompt({ name: "Wine", mode: "abstain", ruleText: "", lengthDays: 30 })).toMatch(/abstain/i);
  });
});

describe("parseRoundtrip", () => {
  it("accepts a valid payload and marks it roundtrip", () => {
    const r = run(JSON.stringify([item(), item({ id: "x2" })]));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valid).toHaveLength(2);
    expect(r.problems).toEqual([]);
    expect(r.valid.every((b) => b.origin === "roundtrip")).toBe(true);
  });
  it("overrides an origin the payload claims", () => {
    const r = run(JSON.stringify([item({ origin: "library" })]));
    expect(r.ok && r.valid[0]?.origin).toBe("roundtrip");
  });
  it("accepts a fenced payload (with and without json)", () => {
    for (const fence of ["```json", "```"]) {
      const r = run(`${fence}\n${JSON.stringify([item()])}\n\`\`\``);
      expect(r.ok && r.valid.length).toBe(1);
    }
  });
  it("finds the array in prose, including brackets inside strings", () => {
    const arr = JSON.stringify([item({ text: "Calmer [evenings] ok" })]);
    const r = run(`Sure! Here you go:\n${arr}\nHope this helps.`);
    expect(r.ok && r.valid[0]?.text).toBe("Calmer [evenings] ok");
  });
  it("garbage gives a plain message", () => {
    for (const t of ["", "hello", "[1,", '{"a":1}', "[not json]"]) {
      const r = run(t);
      expect(r.ok, t).toBe(false);
      if (!r.ok) expect(r.error.length).toBeGreaterThan(5);
    }
  });
  it("an empty list is an error", () => {
    expect(run("[]").ok).toBe(false);
  });
  it("missing tag: that item gets an error, the others are still accepted", () => {
    const noTag = without(item({ id: "bad" }), "tag");
    const r = run(JSON.stringify([item(), noTag, item({ id: "x3" })]));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valid.map((b) => b.id)).toEqual(["x1", "x3"]);
    expect(r.problems).toHaveLength(1);
    expect(r.problems[0]?.index).toBe(2);
    expect(r.problems[0]?.errors.join(" ")).toMatch(/tag/i);
  });
  it("VER without a source gives the plain message", () => {
    const r = run(JSON.stringify([item({ tag: "VER" })]));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valid).toHaveLength(0);
    expect(r.problems[0]?.errors).toContain("VER needs a source: change the tag or add an https link.");
  });
  it("VER with an https source is accepted", () => {
    const r = run(JSON.stringify([item({ tag: "VER", source: { title: "A study", url: "https://example.org/s" } })]));
    expect(r.ok && r.valid).toHaveLength(1);
  });
  it("an http (not https) source is refused for that item only", () => {
    const bad = item({ id: "h1", tag: "VER", source: { title: "A study", url: "http://example.org/s" } });
    const r = run(JSON.stringify([item(), bad]));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valid.map((b) => b.id)).toEqual(["x1"]);
    expect(r.problems).toHaveLength(1);
    expect(r.problems[0]?.index).toBe(2);
    expect(r.problems[0]?.errors.join(" ")).toMatch(/https/);
  });
  it("uses the fenced block, not a valid array in the prose before it", () => {
    const r = run(`I rated it [1,2] out of 5.\n\`\`\`json\n${JSON.stringify([item({ id: "real" })])}\n\`\`\``);
    expect(r.ok && r.valid.map((b) => b.id)).toEqual(["real"]);
  });
  it("oversize: 200 KB + 1 byte is refused before parsing; exactly the limit is not refused for size", () => {
    const over = run(" ".repeat(MAX_IMPORT_BYTES + 1));
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.error).toMatch(/too big/i);
    const at = run(" ".repeat(MAX_IMPORT_BYTES));
    if (!at.ok) expect(at.error).not.toMatch(/too big/i);
  });
  it("oversize counts UTF-8 bytes, not characters", () => {
    const text = "ä".repeat(MAX_IMPORT_BYTES / 2 + 1); // 102401 characters, 204802 bytes
    expect(text.length).toBeLessThan(MAX_IMPORT_BYTES);
    const r = run(text);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/too big/i);
  });
  it("script injection stays literal text; javascript: source is refused", () => {
    const xss = "<img src=x onerror=alert(1)>";
    const r = run(JSON.stringify([item({ text: xss }), item({ id: "j", tag: "VER", source: { title: "t", url: "javascript:alert(1)" } })]));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valid).toHaveLength(1);
    expect(r.valid[0]?.text).toBe(xss);
    expect(r.problems).toHaveLength(1);
    expect(r.problems[0]?.errors.join(" ")).toMatch(/https/);
  });
  it("duplicate and missing ids are renumbered rt-<n>, avoiding taken ids", () => {
    const noId = without(item(), "id");
    const r = run(JSON.stringify([item({ id: "dup" }), item({ id: "dup" }), noId]), { lengthDays: 30, takenIds: new Set(["rt-1", "dup"]) });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const ids = r.valid.map((b) => b.id);
    expect(new Set(ids).size).toBe(3);
    expect(ids).not.toContain("dup");
    expect(ids).not.toContain("rt-1");
    expect(ids.every((i) => /^rt-\d+$/.test(i))).toBe(true);
  });
  it("items outside the window range are refused (1 .. length+60)", () => {
    const r = run(JSON.stringify([item({ windowEndDay: 90 }), item({ id: "b", windowEndDay: 91 }), item({ id: "c", windowStartDay: 0 })]));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valid.map((b) => b.id)).toEqual(["x1"]);
    expect(r.problems.map((p) => p.index)).toEqual([2, 3]);
  });
  it("a non-object item is an error for that item", () => {
    const r = run(JSON.stringify([item(), "text", null]));
    expect(r.ok && r.valid).toHaveLength(1);
    if (r.ok) expect(r.problems).toHaveLength(2);
  });
  it("__proto__ keys do not pollute", () => {
    run(`[{"__proto__":{"polluted":true},"id":"a"}]`);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });
});

describe("withRoundtripExport", () => {
  it("appends the note only to roundtrip items", () => {
    expect(withRoundtripExport("Calmer", "roundtrip")).toBe("Calmer (from Claude Project, not checked)");
    expect(withRoundtripExport("Calmer", undefined)).toBe("Calmer");
    expect(withRoundtripExport("Calmer", "library")).toBe("Calmer");
    expect(ROUNDTRIP_NOT_CHECKED).toBe("From your Claude Project: source not checked by Pact");
  });
});
