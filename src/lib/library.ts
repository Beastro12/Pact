/**
 * The benefit library: one JSON file per habit (src/content/library/<key>.json) plus _general.json.
 * Files are bundled at build time and validated at load. An invalid or missing file is skipped (with a console
 * error for an invalid one); the app keeps working with what it has. Nothing here touches the network.
 */
import {
  DIMENSIONS,
  LIBRARY_KEYS,
  LibraryEntry,
  LibraryGeneral,
  type Benefit,
  type Dimension,
  type LibraryKey,
  type Pact,
  type SupportLine,
} from "../shared/types";

export interface Library {
  entries: Partial<Record<LibraryKey, LibraryEntry>>;
  general: LibraryGeneral | undefined;
}

/** Validates the raw JSON of every library file. `files` maps a path to its parsed JSON. */
export function buildLibrary(files: Record<string, unknown>): { library: Library; errors: string[] } {
  const library: Library = { entries: {}, general: undefined };
  const errors: string[] = [];
  for (const [path, raw] of Object.entries(files)) {
    const file = path.split("/").pop() ?? path;
    if (file === "_general.json") {
      const parsed = LibraryGeneral.safeParse(raw);
      if (parsed.success) library.general = parsed.data;
      else errors.push(`${file}: ${parsed.error.message}`);
      continue;
    }
    const parsed = LibraryEntry.safeParse(raw);
    if (!parsed.success) {
      errors.push(`${file}: ${parsed.error.message}`);
      continue;
    }
    if (file !== `${parsed.data.key}.json`) {
      errors.push(`${file}: the file name does not match its key "${parsed.data.key}"`);
      continue;
    }
    library.entries[parsed.data.key] = parsed.data;
  }
  return { library, errors };
}

// `@library` is an alias (vite.config.ts, vitest.config.ts) for src/content/library, or for the directory in
// PACT_LIBRARY_DIR when a test build sets it. A glob over an empty or missing directory is simply empty.
const loaded = buildLibrary(import.meta.glob("@library/*.json", { eager: true, import: "default" }));
for (const e of loaded.errors) console.error("Library file skipped:", e);
export const library: Library = loaded.library;

// ---- matching -----------------------------------------------------------------------------------

/** Lowercase, punctuation to single spaces. Letters keep their accents (Finnish ä, ö). */
export function normalizeName(name: string): string {
  return name
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** True when `phrase` (already normalised) appears in `haystack` (already normalised) as whole words. */
function hasWholeWords(haystack: string, phrase: string): boolean {
  if (phrase.length === 0) return false;
  if (phrase.endsWith("*")) {
    const stem = phrase.slice(0, -1);
    return stem.length > 0 && haystack.split(" ").some((w) => w.startsWith(stem));
  }
  return ` ${haystack} `.includes(` ${phrase} `);
}

/**
 * Words that mark an alcohol or nicotine pact even if the library file is missing or has no such alias
 * (safety rules 3 and 4). A trailing "*" means "any word starting with this" (Finnish word forms:
 * alkoholia, olutta, tupakkaa). Stems are chosen so common words stay clear (no bare "juo*": juoksu is running).
 * A false positive only shows a warning or a support line, which is acceptable.
 */
const ALCOHOL_FALLBACK = [
  "alcohol", "alcoholic", "drink", "drinks", "drinking", "booze", "beer", "beers", "wine", "wines", "liquor",
  "spirits", "vodka", "whisky", "whiskey", "cider", "cocktail", "cocktails", "dry january", "sober", "drunk*",
  "hangover*", "alkohol*", "olu*", "kalja*", "viin*", "kossu*", "alko", "tipaton", "krapula*", "humala*",
  "juomi*", "juoda", "juon",
];
const NICOTINE_FALLBACK = [
  "nicotine", "smoking", "smoke", "cigarette", "cigarettes", "cigs", "vaping", "snus", "tobacco", "tupak*",
  "nuusk*", "röök*", "savuk*", "sätkä*", "vape*", "vapett*", "nikotiini*",
];

const FALLBACKS: Partial<Record<LibraryKey, string[]>> = { alcohol: ALCOHOL_FALLBACK, nicotine: NICOTINE_FALLBACK };

function phrasesFor(lib: Library, key: LibraryKey): string[] {
  const entry = lib.entries[key];
  return [...(entry?.aliases ?? []), ...(entry?.name ? [entry.name] : []), ...(FALLBACKS[key] ?? [])]
    .map((p) => (p.endsWith("*") ? `${normalizeName(p.slice(0, -1))}*` : normalizeName(p)))
    .filter((p) => p.length > 0 && p !== "*");
}

export type LibraryMatch = { kind: "none" } | { kind: "one"; key: LibraryKey } | { kind: "many"; keys: LibraryKey[] };

/** Every key whose exact name, alias or fallback word appears in `name` as whole words, loaded or not. Sorted. */
function matchedKeys(lib: Library, name: string): LibraryKey[] {
  const n = normalizeName(name);
  if (!n) return [];
  const exact = LIBRARY_KEYS.find((k) => n === k);
  if (exact) return [exact];
  return LIBRARY_KEYS.filter((k) => phrasesFor(lib, k).some((phrase) => hasWholeWords(n, phrase))).sort();
}

/**
 * Matches a free-text pact name against the loaded entries: whole words, case and punctuation ignored.
 * The exact key wins alone. Otherwise ALL entries that match are returned: one prefills, many make the owner choose.
 */
export function matchEntries(lib: Library, name: string): LibraryMatch {
  const keys = matchedKeys(lib, name).filter((k) => lib.entries[k] !== undefined);
  if (keys.length === 0) return { kind: "none" };
  const [first] = keys;
  return keys.length === 1 && first ? { kind: "one", key: first } : { kind: "many", keys };
}

export function matchLibrary(name: string): LibraryMatch {
  return matchEntries(library, name);
}

/** Safety rule 3: any matched entry being alcohol, or the stored choice, counts. Works with no library file at all. */
export function isAlcoholPact(p: Pick<Pact, "name" | "libraryKey">): boolean {
  return p.libraryKey === "alcohol" || matchedKeys(library, p.name).includes("alcohol");
}

export function isNicotinePact(p: Pick<Pact, "name" | "libraryKey">): boolean {
  return p.libraryKey === "nicotine" || matchedKeys(library, p.name).includes("nicotine");
}

/** Safety rule 4: Stumppi. The library's own support lines win; otherwise this one stands in. UNV hours until rechecked. */
export const STUMPPI_FALLBACK: SupportLine = {
  name: "Stumppi (stop smoking support)",
  url: "https://stumppi.fi",
  phone: "0800 148 484",
  hoursTag: "UNV",
};

export function nicotineSupport(lib: Library = library): SupportLine[] {
  const own = lib.entries.nicotine?.support ?? [];
  return own.length > 0 ? own : [STUMPPI_FALLBACK];
}

// ---- coverage -----------------------------------------------------------------------------------

export const MIN_COVERED_DIMENSIONS = 5;

export function dimensionCoverage(benefits: Pick<Benefit, "dimension">[]): { covered: Dimension[]; missing: Dimension[] } {
  const have = new Set(benefits.map((b) => b.dimension));
  return {
    covered: DIMENSIONS.filter((d) => have.has(d)),
    missing: DIMENSIONS.filter((d) => !have.has(d)),
  };
}
