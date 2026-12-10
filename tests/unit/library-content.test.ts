import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildLibrary, isAlcoholPact, isNicotinePact, matchEntries, matchLibrary, normalizeName, type Library } from "../../src/lib/library";
import { LIBRARY_KEYS, LibraryEntry, LibraryGeneral } from "../../src/shared/types/schema";

const DIR = join(__dirname, "../../src/content/library");
const load = (f: string): unknown => JSON.parse(readFileSync(join(DIR, f), "utf8"));
const SOURCES = readFileSync(join(__dirname, "../../docs/sources.md"), "utf8");

const entries = LIBRARY_KEYS.map((k) => ({ key: k, entry: LibraryEntry.parse(load(`${k}.json`)) }));

describe("benefit library", () => {
  it("has exactly one JSON file per habit plus _general.json at the top level", () => {
    const files = readdirSync(DIR).filter((f) => f.endsWith(".json")).sort();
    expect(files).toEqual([...LIBRARY_KEYS.map((k) => `${k}.json`), "_general.json"].sort());
  });

  it("_general.json parses", () => {
    expect(() => LibraryGeneral.parse(load("_general.json"))).not.toThrow();
  });

  it("file key matches file name", () => {
    for (const { key, entry } of entries) expect(entry.key).toBe(key);
  });

  it("ids are unique across all files", () => {
    const ids: string[] = [];
    for (const { entry } of entries) {
      ids.push(...entry.benefits.map((b) => b.id), ...entry.notes.map((n) => n.id));
    }
    ids.push(...LibraryGeneral.parse(load("_general.json")).notes.map((n) => n.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("no two benefits in the library share an identical whatItAdds", () => {
    const seen = new Map<string, string>();
    for (const { entry } of entries) {
      for (const b of entry.benefits) {
        const prev = seen.get(b.whatItAdds);
        expect(prev, `${b.id} repeats the whatItAdds of ${prev}`).toBeUndefined();
        seen.set(b.whatItAdds, b.id);
      }
    }
  });

  it("aliases do not repeat across entries", () => {
    const all = entries.flatMap(({ entry }) => entry.aliases);
    expect(new Set(all).size).toBe(all.length);
  });

  it("raw aliases are already lowercase (before the Zod transform)", () => {
    for (const k of LIBRARY_KEYS) {
      const raw = load(`${k}.json`) as { aliases: string[] };
      for (const a of raw.aliases) expect(a).toBe(a.trim().toLowerCase());
    }
  });

  it("no alias of one entry appears as a whole word inside another entry's alias", () => {
    for (const x of entries) {
      for (const y of entries) {
        if (x.key === y.key) continue;
        for (const a of x.entry.aliases) {
          const re = new RegExp(`(^|\\s)${a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`);
          for (const other of y.entry.aliases) expect(re.test(other), `${a} (${x.key}) in ${other} (${y.key})`).toBe(false);
        }
      }
    }
  });

  describe("Finnish aliases (corpus checked with Voikko by scripts/check-aliases.py)", () => {
    // The corpus: owner-style names with the habits Voikko lemmas say they name. check-aliases.py derives the
    // expectations from Voikko and fails if they drift; here the app's real matcher must agree with them.
    const CORPUS = JSON.parse(readFileSync(join(__dirname, "../../scripts/data/alias-corpus.json"), "utf8")) as {
      names: { name: string; expect: string[]; lang?: string; note?: string }[];
    };
    const libFrom = (dir: string): Library => {
      const files: Record<string, unknown> = {};
      for (const k of LIBRARY_KEYS) files[`${dir}/${k}.json`] = JSON.parse(readFileSync(join(dir, `${k}.json`), "utf8"));
      return buildLibrary(files).library;
    };
    // The habits a name matches through the library's own aliases (no safety fallback words): the real matcher run
    // on a library holding one entry at a time. "one" means the entry's aliases or name matched.
    const strongKeys = (lib: Library, name: string): string[] =>
      LIBRARY_KEYS.filter((k) => {
        const entry = lib.entries[k];
        if (!entry) return false;
        const r = matchEntries({ entries: { [k]: entry }, general: undefined }, name);
        return r.kind === "one" && r.key === k;
      }).sort();
    const lib = libFrom(DIR);
    const stems = entries.flatMap(({ key, entry }) =>
      entry.aliases.filter((a) => a.endsWith("*")).map((a) => ({ key, stem: a.slice(0, -1) })),
    );

    it("the corpus has at least 120 names, 20 per habit and 30 that match nothing", () => {
      expect(CORPUS.names.length).toBeGreaterThanOrEqual(120);
      for (const k of LIBRARY_KEYS) expect(CORPUS.names.filter((n) => n.expect.includes(k)).length, k).toBeGreaterThanOrEqual(20);
      expect(CORPUS.names.filter((n) => n.expect.length === 0).length).toBeGreaterThanOrEqual(30);
    });

    it("every stem is one word of at least 4 letters with the star only at the end", () => {
      for (const { stem } of stems) {
        expect([...stem].length, stem).toBeGreaterThanOrEqual(4);
        expect(stem, stem).toMatch(/^\p{L}+$/u);
      }
    });

    it("no stem prefix-matches a word of another entry's aliases or name, and stems do not nest across entries", () => {
      for (const { key, stem } of stems) {
        for (const { key: otherKey, entry } of entries) {
          if (otherKey === key) continue;
          const words = [...entry.aliases, entry.name].flatMap((a) => normalizeName(a.replace(/\*$/, "")).split(" "));
          for (const w of words) expect(w.startsWith(stem) || stem.startsWith(w), `${stem}* (${key}) vs ${w} (${otherKey})`).toBe(false);
        }
      }
    });

    for (const { name, expect: want } of CORPUS.names) {
      it(`"${name}" → ${want.length ? want.join(" + ") : "nothing"} (library aliases)`, () => {
        expect(strongKeys(lib, name)).toEqual([...want].sort());
      });
    }

    // Every Voikko-accepted form of every habit lemma (scripts/check-aliases.py --write): the real matcher, with the
    // D-019 aliasExceptions applied, must catch each one. Alcohol and nicotine forms must also trip the safety check.
    const PARADIGM = JSON.parse(readFileSync(join(__dirname, "../../scripts/data/alias-paradigm.json"), "utf8")) as Record<
      string,
      { forms: string[] }
    >;
    for (const k of LIBRARY_KEYS) {
      it(`paradigm: the ${k} aliases catch every generated form`, () => {
        const missed = PARADIGM[k]!.forms.filter((f) => !strongKeys(lib, f).includes(k));
        expect(missed, `${k}: ${missed.length} forms missed`).toEqual([]);
      });
    }

    it("D-019: an aliasException stops a stem match, the stem still matches its own forms", () => {
      // The cases live in scripts/data/d019-cases.json, shared with scripts/check-aliases.py.
      const { cases } = JSON.parse(readFileSync(join(__dirname, "../../scripts/data/d019-cases.json"), "utf8")) as {
        cases: { name: string; keys: string[] }[];
      };
      expect(cases.length).toBeGreaterThan(0);
      for (const { name, keys } of cases) expect(strongKeys(lib, name), name).toEqual([...keys].sort());
      expect(matchLibrary("Ei viinaa")).toEqual({ kind: "one", key: "alcohol" });
      expect(matchLibrary("viinakset").kind).not.toBe("one"); // the greedy safety word viin* may still show the guard
    });

    it("every aliasException is used by a stem of its own entry", () => {
      for (const { key, entry } of entries) {
        const stemsOf = entry.aliases.filter((a) => a.endsWith("*")).map((a) => a.slice(0, -1));
        for (const e of entry.aliasExceptions) {
          const w = e.replace(/\*$/, "");
          expect(stemsOf.some((s) => w.startsWith(s)), `${key}: ${e}`).toBe(true);
        }
      }
    });

    it("paradigm: every alcohol form shows the alcohol guard, every nicotine form the quit line", () => {
      const noGuard = PARADIGM.alcohol!.forms.filter((f) => !isAlcoholPact({ name: f }));
      expect(noGuard).toEqual([]);
      const noLine = PARADIGM.nicotine!.forms.filter((f) => !isNicotinePact({ name: f }));
      expect(noLine).toEqual([]);
    });

    it("safety words catch the review-round-2 probes (guard / quit line)", () => {
      for (const n of ["Ei vodkaa", "Ryyppäämätön tammikuu", "Ei konjakkia", "Ei rommia"]) expect(isAlcoholPact({ name: n }), n).toBe(true);
      expect(isNicotinePact({ name: "Ei sätkiä" })).toBe(true);
    });

    it("the app prefills exactly the expected habit, and never prefills a name that should match nothing", () => {
      for (const { name, expect: want } of CORPUS.names) {
        const r = matchLibrary(name);
        // A safety fallback word (alcohol, nicotine only) may add a habit and turn a prefill into a choice that
        // includes it ("Drink some water": "drink" is an alcohol fallback word).
        if (want.length === 1 && r.kind === "many") {
          expect(r.keys, name).toContain(want[0]);
          for (const k of r.keys) if (k !== want[0]) expect(["alcohol", "nicotine"], `${name}: ${k}`).toContain(k);
        } else if (want.length === 1) expect(r, name).toEqual({ kind: "one", key: want[0] });
        else if (want.length === 0) expect(r.kind, name).not.toBe("one");
        else {
          expect(r.kind, name).toBe("many");
          if (r.kind === "many") for (const k of want) expect(r.keys, name).toContain(k);
        }
      }
    });

    // PACT_ALIAS_METRICS=1 [PACT_ALIAS_EVAL_DIR=<dir with the six JSON files>] npx vitest run tests/unit/library-content.test.ts
    it.runIf(process.env.PACT_ALIAS_METRICS === "1")("prints precision and recall per habit", () => {
      const evalLib = process.env.PACT_ALIAS_EVAL_DIR ? libFrom(process.env.PACT_ALIAS_EVAL_DIR) : lib;
      const rows: string[] = [];
      for (const k of LIBRARY_KEYS) {
        let tp = 0, fp = 0, fn = 0;
        const misses: string[] = [], extras: string[] = [];
        for (const { name, expect: want } of CORPUS.names) {
          const got = strongKeys(evalLib, name).includes(k);
          const should = want.includes(k);
          if (got && should) tp++;
          else if (got) { fp++; extras.push(name); }
          else if (should) { fn++; misses.push(name); }
        }
        const p = tp + fp ? tp / (tp + fp) : 1, r = tp + fn ? tp / (tp + fn) : 1;
        rows.push(`${k}: aliases ${evalLib.entries[k]?.aliases.length} precision ${p.toFixed(3)} (${tp}/${tp + fp}) recall ${r.toFixed(3)} (${tp}/${tp + fn})` +
          (misses.length ? `\n  missed: ${misses.join(" | ")}` : "") + (extras.length ? `\n  wrong: ${extras.join(" | ")}` : ""));
      }
      process.stdout.write(rows.join("\n") + "\n");
    });
  });

  for (const { key, entry } of entries) {
    describe(key, () => {
      it("has 10 to 16 benefits", () => {
        expect(entry.benefits.length).toBeGreaterThanOrEqual(10);
        expect(entry.benefits.length).toBeLessThanOrEqual(16);
      });

      it("covers at least 8 of 10 dimensions", () => {
        expect(new Set(entry.benefits.map((b) => b.dimension)).size).toBeGreaterThanOrEqual(8);
      });

      it("every VER has an https source", () => {
        for (const b of entry.benefits.filter((x) => x.tag === "VER")) {
          expect(b.source?.url.startsWith("https://")).toBe(true);
        }
      });

      it("money items use the formula and carry no euro figure", () => {
        const money = entry.benefits.filter((b) => b.dimension === "money");
        expect(money.length).toBeGreaterThan(0);
        for (const b of money) {
          expect(b.amountFormula).toBe("dailySpend×day");
          const all = [b.text, b.howItFeels, b.lookFor, b.helpIt, b.whatItAdds].join(" ");
          expect(all).not.toMatch(/\d|€|euro|\beur\b/i);
        }
      });

      it("at least 2 benefits start on day 15 or later", () => {
        expect(entry.benefits.filter((b) => b.windowStartDay >= 15).length).toBeGreaterThanOrEqual(2);
      });

      it("windows end by day 365", () => {
        for (const b of entry.benefits) expect(b.windowEndDay).toBeLessThanOrEqual(365);
      });

      it("every benefit has all four answers", () => {
        for (const b of entry.benefits) {
          for (const f of [b.howItFeels, b.lookFor, b.helpIt, b.whatItAdds]) expect(f.length).toBeGreaterThan(0);
        }
      });
    });
  }

  it("nicotine links the Stumppi quit line at Hengitysliitto; VER hours are quoted in sources.md", () => {
    // Safety rule 4. stumppi.fi 301-redirects to this Hengitysliitto page (VER, 1 Dec 2026).
    const nic = entries.find((e) => e.key === "nicotine")!.entry;
    const s = nic.support.find((l) => l.url === "https://www.hengitysliitto.fi/elamanlaatu-ja-hyvinvointi/savuttomuus/");
    expect(s).toBeDefined();
    expect(s!.phone).toBe("0800 148 484");
    if (s!.hoursTag === "VER") {
      // The hours must be quoted from the page, in Finnish, in docs/sources.md.
      expect(SOURCES).toContain("Stumppi-neuvontapuhelin 0800 148 484 maanantaisin ja tiistaisin kello 10–18 torstaisin kello 13–16");
      expect(s!.hours).toMatch(/Mon and Tue 10–18, Thu 13–16/);
    }
  });

  it("every VER benefit and note has a source URL that appears in docs/sources.md with a quote block", () => {
    // sources.md is split into "### " sections; the URL's section must hold at least one "> " quote line.
    const sections = SOURCES.split(/\n(?=### )/);
    const items: { id: string; url: string }[] = [];
    for (const { entry } of entries) {
      for (const x of [...entry.benefits, ...entry.notes]) if (x.tag === "VER") items.push({ id: x.id, url: x.source!.url });
    }
    for (const n of LibraryGeneral.parse(load("_general.json")).notes) if (n.tag === "VER") items.push({ id: n.id, url: n.source!.url });
    expect(items.length).toBeGreaterThan(0);
    for (const { id, url } of items) {
      const sec = sections.find((s) => s.startsWith("### ") && s.split("\n").some((l) => l.trim() === `URL: ${url}`));
      expect(sec, `${id}: no "### " section in docs/sources.md with the line "URL: ${url}"`).toBeDefined();
      expect(/^> \S/m.test(sec!), `${id}: the section for ${url} has no "> " quote line`).toBe(true);
    }
  });

  it("alcohol text never calls stopping safe", () => {
    const alc = entries.find((e) => e.key === "alcohol")!.entry;
    const blob = JSON.stringify(alc.benefits).toLowerCase();
    expect(blob).not.toMatch(/safe to (stop|quit)|stopping is safe|cold turkey|on your own|no need to see/);
    expect(alc.notes.some((n) => /doctor/i.test(n.text))).toBe(true);
  });

  it("alcohol shows a day-1 medical warning: shaky/sweaty → doctor within a day; seizure → 112", () => {
    // Wording follows Terveyskirjasto dlk00197/dlk00376 (orchestrator decision, 1 Dec 2026).
    const alc = entries.find((e) => e.key === "alcohol")!.entry;
    const warns = (t: string) =>
      /shaky|sweaty/.test(t) && /doctor, health centre or addiction clinic within a day/.test(t) && /seizure/.test(t) && /112/.test(t);
    expect(alc.notes.some((n) => warns(n.text))).toBe(true);
    expect(alc.benefits.some((b) => b.windowStartDay === 1 && warns(b.howItFeels))).toBe(true);
    // Every benefit that carries the 112 warning carries all of it.
    for (const b of alc.benefits) if (/112/.test(b.howItFeels)) expect(warns(b.howItFeels), b.id).toBe(true);
  });

  it("alcohol links Päihdeneuvonta (EHYT); VER hours are quoted in sources.md", () => {
    const alc = entries.find((e) => e.key === "alcohol")!.entry;
    const s = alc.support.find((l) => l.url === "https://ehyt.fi/paihde-peli-info/paihdeneuvonta/");
    expect(s).toBeDefined();
    expect(s!.phone).toBe("0800 900 45");
    if (s!.hoursTag === "VER") {
      expect(SOURCES).toContain("Päivystämme 24/7, joten voit soittaa meille vuoden jokaisena päivänä");
      expect(s!.hours).toMatch(/24\/7, every day of the year/);
    }
  });

  it("every file carries the full rule-2 sentence", () => {
    const RULE2 =
      "Not medical advice. Talk to a doctor or occupational health (työterveys) about anything health-related.";
    for (const { entry } of entries) expect(entry.notes.some((n) => n.text === RULE2)).toBe(true);
    expect(LibraryGeneral.parse(load("_general.json")).notes.some((n) => n.text === RULE2)).toBe(true);
  });
});
