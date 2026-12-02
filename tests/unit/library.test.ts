import { describe, expect, it } from "vitest";
import {
  buildLibrary,
  dimensionCoverage,
  isAlcoholPact,
  library as realLibrary,
  isNicotinePact,
  matchEntries,
  matchLibrary,
  nicotineSupport,
  normalizeName,
} from "../../src/lib/library";
import { DIMENSIONS, LIBRARY_KEYS, type Benefit } from "../../src/shared/types";

const fixtureFiles = import.meta.glob("../../src/content/library/_fixture/*.json", { eager: true, import: "default" });
const { library: fx, errors } = buildLibrary(fixtureFiles);

describe("buildLibrary", () => {
  it("loads the six fixture entries and the general notes with no errors", () => {
    expect(errors).toEqual([]);
    expect(Object.keys(fx.entries).sort()).toEqual([...LIBRARY_KEYS].sort());
    expect(fx.general?.notes.length).toBeGreaterThan(0);
  });

  it("skips an invalid file with an error and keeps the rest", () => {
    const bad = { "x/phone.json": { key: "phone", name: "Phone" }, "x/alcohol.json": Object.values(fixtureFiles)[0] };
    const out = buildLibrary(bad);
    expect(out.errors.length).toBeGreaterThanOrEqual(1);
    expect(out.errors.join(" ")).toContain("phone.json");
    expect(out.library.entries.phone).toBeUndefined();
  });

  it("skips a file whose name does not match its key", () => {
    const phone = fixtureFiles["../../src/content/library/_fixture/phone.json"];
    const out = buildLibrary({ "x/gaming.json": phone });
    expect(out.errors.join(" ")).toContain("gaming.json");
    expect(out.library.entries.gaming).toBeUndefined();
  });

  it("an empty library is fine (a real file may be missing)", () => {
    const out = buildLibrary({});
    expect(out.errors).toEqual([]);
    expect(matchEntries(out.library, "Beer")).toEqual({ kind: "none" });
  });
});

describe("matchEntries", () => {
  const one = (n: string) => {
    const m = matchEntries(fx, n);
    return m.kind === "one" ? m.key : m.kind;
  };
  it("matches the brief's examples", () => {
    expect(one("Beer")).toBe("alcohol");
    expect(one("no weed")).toBe("cannabis");
    expect(one("Instagram")).toBe("social");
    expect(one("phone")).toBe("phone");
    expect(one("chess")).toBe("none");
  });
  it("returns all matches when a name hits more than one entry", () => {
    expect(matchEntries(fx, "smoking weed")).toEqual({ kind: "many", keys: ["cannabis", "nicotine"] });
    expect(matchEntries(fx, "Beer and phone")).toEqual({ kind: "many", keys: ["alcohol", "phone"] });
  });
  it("exact key wins alone; case and punctuation do not matter", () => {
    expect(one("PHONE")).toBe("phone");
    expect(one("  Phone!  ")).toBe("phone");
    expect(one("Social-media")).toBe("social");
    expect(one("beer, wine.")).toBe("alcohol");
  });
  it("matches whole words only", () => {
    expect(one("beerhall")).toBe("none");
    expect(one("smokinggun")).toBe("none");
    expect(one("pottery")).toBe("none");
    expect(one("pot")).toBe("cannabis");
    expect(one("hash")).toBe("cannabis");
    expect(one("potato")).toBe("none");
    expect(one("hashtag")).toBe("none");
  });
  it("the real library matches pot and hash only as whole words", () => {
    if (!realLibrary.entries.cannabis) return;
    expect(matchLibrary("pot")).toEqual({ kind: "none" }); // D-018: "pot" dropped (plant/cooking pots); "weed" kept
    expect(matchLibrary("weed")).toEqual({ kind: "one", key: "cannabis" });
    expect(matchLibrary("no hash")).toEqual({ kind: "one", key: "cannabis" });
    expect(matchLibrary("potato")).toEqual({ kind: "none" });
    expect(matchLibrary("hashtag")).toEqual({ kind: "none" });
  });
  it("is tolerant of Finnish letters and punctuation", () => {
    expect(one("Tupakka (ei!)")).toBe("nicotine");
    expect(normalizeName("  Ääni—Työ!  ")).toBe("ääni työ");
  });
  it("only offers entries that are loaded", () => {
    expect(matchEntries(buildLibrary({}).library, "Beer")).toEqual({ kind: "none" });
  });
});

describe("dimensionCoverage", () => {
  const b = (dimension: Benefit["dimension"]) => ({ dimension }) as Benefit;
  it("lists covered and missing dimensions", () => {
    const c = dimensionCoverage([b("body"), b("body"), b("mood")]);
    expect(c.covered).toEqual(["body", "mood"]);
    expect(c.missing).toHaveLength(8);
    expect(c.missing).not.toContain("body");
    expect([...c.covered, ...c.missing].sort()).toEqual([...DIMENSIONS].sort());
  });
  it("empty input misses everything", () => {
    expect(dimensionCoverage([]).covered).toEqual([]);
    expect(dimensionCoverage([]).missing).toEqual([...DIMENSIONS]);
  });
});

describe("alcohol and nicotine detection", () => {
  it("detects alcohol by library key or by name, even with no library files", () => {
    expect(isAlcoholPact({ name: "Wine" })).toBe(true);
    expect(isAlcoholPact({ name: "Drinking less" })).toBe(true);
    expect(isAlcoholPact({ name: "Evening beers" })).toBe(true);
    expect(isAlcoholPact({ name: "social drinking" })).toBe(true);
    expect(isAlcoholPact({ name: "Beer and phone" })).toBe(true);
    expect(isAlcoholPact({ name: "Anything", libraryKey: "alcohol" })).toBe(true);
    expect(isAlcoholPact({ name: "Phone" })).toBe(false);
    expect(isAlcoholPact({ name: "Chess", libraryKey: "phone" })).toBe(false);
  });
  it("detects Finnish and slang alcohol names (stem matching)", () => {
    for (const n of ["Ei alkoholia", "alkoholiton tammikuu", "Olutta", "Kaljaa", "Alko", "Kossu", "Tipaton tammikuu", "viinaa", "Dry January", "Sober October", "Drunk", "krapula", "juoda vähemmän"]) {
      expect(isAlcoholPact({ name: n }), n).toBe(true);
    }
  });
  it("detects the reviewer's last miss list: drinks, pouches, pipes and smoking verbs", () => {
    for (const n of ["No gin", "Ei sahtia", "Ei shotteja", "Dry month"]) expect(isAlcoholPact({ name: n }), n).toBe(true);
    for (const n of ["Ei zynejä", "No juul", "Ei piippua", "Ei polttamista"]) expect(isNicotinePact({ name: n }), n).toBe(true);
  });
  it("does not flag unrelated Finnish words; viinimarja is a known, accepted false positive", () => {
    for (const n of ["juoksu", "Juusto", "olohuone", "Chess"]) expect(isAlcoholPact({ name: n }), n).toBe(false);
    // viin* stem: a known false positive. It only shows the guard. The Returns step does not prefill from a
    // fallback word (see "fallback words never prefill"), so the owner is asked, not assumed.
    expect(isAlcoholPact({ name: "viinimarja" })).toBe(true);
    expect(isAlcoholPact({ name: "Energy drinks" })).toBe(true);
    expect(isAlcoholPact({ name: "Soft drinks" })).toBe(true);
    expect(isAlcoholPact({ name: "Juon vettä" })).toBe(true);
  });
  it("detects the reviewer's second miss list (stems and compounds)", () => {
    for (const n of ["Kuiva tammikuu", "Raitis", "Raittius", "Ei bissee", "Ei siideriä", "Lonkero", "Ei skumppaa", "Juomatta", "Ei viskiä", "Ei punaviiniä", "kotiviinaa", "Wine gums"]) {
      expect(isAlcoholPact({ name: n }), n).toBe(true);
    }
    for (const n of ["Ei sähkötupakkaa", "Savuton", "Ei sikareita", "No cigars", "vapeilla"]) {
      expect(isNicotinePact({ name: n }), n).toBe(true);
    }
  });
  it("fallback words never prefill: the chooser lists the entry plus None, the guard still applies", () => {
    for (const n of ["Energy drinks", "Soft drinks", "Juon vettä", "Viinikumit", "Ei bissee"]) {
      expect(matchEntries(fx, n), n).toEqual({ kind: "many", keys: ["alcohol"] });
      expect(isAlcoholPact({ name: n }), n).toBe(true);
    }
    expect(matchEntries(fx, "Beer")).toEqual({ kind: "one", key: "alcohol" });
    expect(matchEntries(fx, "Savuton")).toEqual({ kind: "many", keys: ["nicotine"] });
    // With no library file loaded there is nothing to offer, but the guard still works.
    expect(matchEntries(buildLibrary({}).library, "Energy drinks")).toEqual({ kind: "none" });
  });
  it("detects Finnish nicotine names (stem matching)", () => {
    for (const n of ["Ei tupakkaa", "Nuuskaa", "Tupakoinnin lopetus", "Röökit", "sätkät", "vapettaminen", "nikotiini"]) {
      expect(isNicotinePact({ name: n }), n).toBe(true);
    }
    expect(isNicotinePact({ name: "juoksu" })).toBe(false);
  });
  it("normalizes decomposed (NFD) input the same as composed input", () => {
    const nfd = "Ro\u0308o\u0308kit".normalize("NFD");
    expect(nfd).not.toBe("Röökit");
    expect(normalizeName(nfd)).toBe("röökit");
    expect(isNicotinePact({ name: nfd })).toBe(true);
    expect(isAlcoholPact({ name: "Ka\u0308lja".normalize("NFD") })).toBe(false); // not a word; must not crash
  });
  it("detects nicotine by key or by name", () => {
    expect(isNicotinePact({ name: "Snus" })).toBe(true);
    expect(isNicotinePact({ name: "smoking weed" })).toBe(true);
    expect(isNicotinePact({ name: "x", libraryKey: "nicotine" })).toBe(true);
    expect(isNicotinePact({ name: "Chess" })).toBe(false);
  });
  it("nicotine support falls back to the Stumppi line when the library has none", () => {
    const lines = nicotineSupport(buildLibrary({}).library);
    expect(lines[0]?.url).toBe("https://www.hengitysliitto.fi/elamanlaatu-ja-hyvinvointi/savuttomuus/");
    expect(lines[0]?.name).toBe("Stumppi quit line (Hengitysliitto), free");
    expect(lines[0]?.phone).toBe("0800 148 484");
    expect(lines[0]?.hours).toBe("Mon and Tue 10–18, Thu 13–16 (checked 1 Dec 2026)");
    expect(lines[0]?.hoursTag).toBe("VER");
    expect(nicotineSupport(fx)[0]?.name).toBe("Fixture Stumppi");
  });
});

describe("the real library files (src/content/library/*.json)", () => {
  it("every real file present is valid", () => {
    const real = import.meta.glob("@library/*.json", { eager: true, import: "default" });
    const out = buildLibrary(real);
    expect(out.errors).toEqual([]);
    // What the app actually loaded is the same set.
    expect(Object.keys(realLibrary.entries).sort()).toEqual(Object.keys(out.library.entries).sort());
  });
});
