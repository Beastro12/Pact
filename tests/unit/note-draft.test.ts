import { describe, expect, it } from "vitest";
import { MAX_NOTE_LENGTH, draftKey, draftToRestore, parseDraft } from "../../src/lib/noteDraft";

describe("draftKey", () => {
  it("belongs to the pact and the benefit, never to a screen date", () => {
    expect(draftKey("p1", "b1")).toBe("pact:note-draft:p1:b1");
  });
});

describe("parseDraft", () => {
  it("reads {text, base}", () => {
    expect(parseDraft(JSON.stringify({ text: "a", base: "" }))).toEqual({ text: "a", base: "" });
  });
  it("rejects null, bad JSON, the wrong shape, non-strings and over-long text", () => {
    for (const raw of [null, "", "not json", "[]", "null", "5", JSON.stringify({ text: 1, base: "" }), JSON.stringify({ text: "a" }), JSON.stringify({ base: "" })]) {
      expect(parseDraft(raw), String(raw)).toBeNull();
    }
    expect(parseDraft(JSON.stringify({ text: "x".repeat(MAX_NOTE_LENGTH + 1), base: "" }))).toBeNull();
    expect(parseDraft(JSON.stringify({ text: "a", base: "y".repeat(MAX_NOTE_LENGTH + 1) }))).toBeNull();
    expect(parseDraft(JSON.stringify({ text: "x".repeat(MAX_NOTE_LENGTH), base: "" }))).not.toBeNull();
  });
});

describe("draftToRestore", () => {
  it("restores only while the stored note still equals the base the owner started from", () => {
    expect(draftToRestore({ text: "new words", base: "" }, "")).toEqual({ text: "new words", base: "" });
    expect(draftToRestore({ text: "edit", base: "first" }, "first")).toEqual({ text: "edit", base: "first" });
  });
  it("drops a draft when the stored note has moved on (a newer note wins)", () => {
    expect(draftToRestore({ text: "old", base: "" }, "new")).toBeNull();
    expect(draftToRestore({ text: "old", base: "first" }, "second")).toBeNull();
  });
  it("drops a draft that equals what is stored, and a missing draft", () => {
    expect(draftToRestore({ text: "same", base: "" }, "same")).toBeNull();
    expect(draftToRestore(null, "x")).toBeNull();
  });
});
