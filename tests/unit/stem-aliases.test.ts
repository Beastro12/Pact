import { describe, expect, it } from "vitest";
import { buildLibrary, matchEntries } from "../../src/lib/library";

const fixtureFiles = import.meta.glob("../../src/content/library/_fixture/*.json", { eager: true, import: "default" });

/** Fixture library with the alcohol and nicotine aliases replaced. */
function withAliases(alcohol: string[], tobacco: string[] = []) {
  const files = structuredClone(fixtureFiles) as Record<string, { key: string; aliases: string[] }>;
  for (const f of Object.values(files)) {
    if (f.key === "alcohol") f.aliases = alcohol;
    if (f.key === "nicotine") f.aliases = tobacco;
  }
  return buildLibrary(files).library;
}

function kind(lib: ReturnType<typeof withAliases>, name: string) {
  const m = matchEntries(lib, name);
  return m.kind === "one" ? m.key : m.kind;
}

describe("stem aliases (a trailing * in a library alias)", () => {
  it("olut* prefix-matches inflected forms and prefills like a normal alias", () => {
    const lib = withAliases(["olut*", "oluen"]);
    expect(kind(lib, "Olutta")).toBe("alcohol");
    expect(kind(lib, "ei olutta")).toBe("alcohol");
    // "oluen" (genitive) does not start with "olut", so the content lead lists it as a whole-word alias.
    expect(kind(lib, "oluen")).toBe("alcohol");
  });
  it("tupak* matches Tupakoinnin", () => {
    expect(kind(withAliases([], ["tupak*"]), "Tupakoinnin")).toBe("nicotine");
  });
  it("an alias without * never prefix-matches", () => {
    const lib = withAliases(["olut"]);
    // Only the safety fallback word catches it: a chooser, never a prefill.
    expect(kind(lib, "Olutta")).toBe("many");
    expect(kind(lib, "olut")).toBe("alcohol");
  });
  it("a stem needs at least 4 letters before the *", () => {
    expect(kind(withAliases(["olu*"]), "oluet")).toBe("many"); // too short to count; the fallback only asks
    expect(kind(withAliases(["oluet*"]), "oluet")).toBe("alcohol");
  });
  it("a star alias matches at the start of a word only", () => {
    expect(kind(withAliases(["olut*"]), "kolutta")).toBe("none");
  });
  it("fallback words still never prefill", () => {
    expect(matchEntries(withAliases([]), "Olutta").kind).toBe("many");
  });
});
