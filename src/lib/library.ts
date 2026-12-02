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
/** A library alias ending in * needs a stem of at least this many letters (Phase 3). Fallback words are exempt. */
export const MIN_STEM_LETTERS = 4;

export interface RejectedAlias {
  file: string;
  alias: string;
  why: string;
}

/** Why a library alias is not allowed, or undefined. Star rules: a stem of at least 4 letters, one word, star at the end only. */
function aliasProblem(alias: string): string | undefined {
  if (alias.startsWith("*")) return "an alias may not start with *";
  if (alias.endsWith("*")) {
    const stem = alias.slice(0, -1);
    if (/\s/.test(stem)) return "a * alias must be one word (no space before the *)";
    if ([...stem].length < MIN_STEM_LETTERS) return `a * alias needs a stem of at least ${MIN_STEM_LETTERS} letters`;
  }
  return undefined;
}

export function buildLibrary(files: Record<string, unknown>): { library: Library; errors: string[]; rejected: RejectedAlias[] } {
  const library: Library = { entries: {}, general: undefined };
  const errors: string[] = [];
  const rejected: RejectedAlias[] = [];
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
    const aliases = parsed.data.aliases.filter((alias) => {
      const why = aliasProblem(normalizePhrase(alias)); // as the matcher will see it
      if (why) {
        rejected.push({ file, alias, why });
        errors.push(`${file}: alias "${alias}" skipped: ${why}`);
      }
      return why === undefined;
    });
    library.entries[parsed.data.key] = { ...parsed.data, aliases };
  }
  return { library, errors, rejected };
}

// `@library` is an alias (vite.config.ts, vitest.config.ts) for src/content/library, or for the directory in
// PACT_LIBRARY_DIR when a test build sets it. A glob over an empty or missing directory is simply empty.
const loaded = buildLibrary(import.meta.glob("@library/*.json", { eager: true, import: "default" }));
for (const e of loaded.errors) console.error("Library file skipped:", e);
/** Aliases dropped at load because they break the star rules. A test requires this to be empty for the real files. */
export const rejectedAliases: RejectedAlias[] = loaded.rejected;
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

/**
 * D-019: a word that a library `*` stem must not match. "viinakset" excepts that word; "viinakse*" excepts every word
 * starting with it (the unrelated word's inflected forms: viinakset, viinaksien, viinakseen...), which keeps the
 * list short. scripts/check-aliases.py verifies that each exception hides only words of another meaning and no
 * habit form. Exceptions never apply to the safety fallback words.
 */
function isException(word: string, exceptions: readonly string[]): boolean {
  return exceptions.some((e) => (e.endsWith("*") ? word.startsWith(e.slice(0, -1)) : word === e));
}

/**
 * True when `phrase` (already normalised) occurs in `haystack` (already normalised).
 * "x*" matches any word that starts with x, unless the word is one of the entry's `exceptions`; "*x" matches x
 * anywhere inside a word (Finnish compounds such as punaviiniä); anything else must match as whole words.
 */
function hasPhrase(haystack: string, phrase: string, exceptions: readonly string[] = []): boolean {
  if (phrase.length === 0) return false;
  if (phrase.endsWith("*")) {
    const stem = phrase.slice(0, -1);
    return stem.length > 0 && haystack.split(" ").some((w) => w.startsWith(stem) && !isException(w, exceptions));
  }
  if (phrase.startsWith("*")) {
    const part = phrase.slice(1);
    return part.length > 0 && haystack.includes(part);
  }
  return ` ${haystack} `.includes(` ${phrase} `);
}

/**
 * Detection words for the SAFETY checks only (isAlcoholPact, isNicotinePact): the alcohol guard (safety rule 3)
 * and the Stumppi line (safety rule 4) must show even if a library file is missing or lacks an alias. They are
 * never used to pick or prefill a library entry (see matchEntries). A trailing "*" means "any word starting with
 * this" (olutta, tupakkaa); a leading "*" means "inside a word too" (punaviiniä). Stems avoid common words
 * (no bare "juo*": juoksu is running). A false positive only shows a warning or a support line.
 * "vape*" already covers vapettaa and vapeilla.
 */
const ALCOHOL_FALLBACK = [
  "alcohol", "alcoholic", "drink", "drinks", "drinking", "booze", "beer", "beers", "wine", "wines", "liquor",
  "spirits", "vodka", "whisky", "whiskey", "cider", "cocktail", "cocktails", "dry january", "kuiva tammikuu",
  "sober", "raitis", "juomatta", "drunk*", "hangover*", "alkohol*", "olu*", "kalja*", "viin*", "kossu*", "alko",
  "tipaton", "krapula*", "humala*", "juomi*", "juoda", "juon", "bisse*", "siideri*", "lonkero*", "skump*",
  "viski*", "raitt*", "*viini", "*viina", "*alkohol",
  // Paradigm check (scripts/check-aliases.py, review round 2): every form of every alcohol lemma must trip these.
  "vodk*", "konjak*", "romm*", "liköör*", "samppanj*", "ryyp*", "juopot*", "drinkk*", "drinke*", "drinki*",
  "kaljo*", "siider*", "viske*", "känni*", "känne*", "tipato*", "tipatto*", "raitis*", "krapul*", "juopo*", "juopp*",
  // Reviewer round: drinks and phrases that no library alias names. Greedy on purpose (a false positive is a warning).
  "gin", "gini*", "gin tonic", "shotti*", "shotit", "shott*", "sahti*", "grogi*", "absint*", "cider*", "dry month",
  "sober month",
];
const NICOTINE_FALLBACK = [
  "nicotine", "smoking", "smoke", "cigarette", "cigarettes", "cigs", "vaping", "snus", "tobacco", "tupak*",
  "nuusk*", "röök*", "savuk*", "sätkä*", "vape*", "nikotiini*", "sikar*", "cigar*", "savuton", "*tupak",
  // Paradigm check (review round 2): plural sätkiä, nikotiineja, savuttomana. sätk* also catches sätkiä "to twitch".
  "sätk*", "nikotii*", "savuto*", "savutto*",
  // Reviewer round: pouches, vapes, pipes and the verb "to smoke". Greedy on purpose (a false positive is a support line).
  "zyn*", "pouch*", "juul*", "piippu*", "piipu*", "vesipiipu*", "hookah*", "polttam*", "poltel*",
];

const FALLBACKS: Partial<Record<LibraryKey, string[]>> = { alcohol: ALCOHOL_FALLBACK, nicotine: NICOTINE_FALLBACK };

function normalizePhrase(p: string): string {
  if (p.endsWith("*")) return `${normalizeName(p.slice(0, -1))}*`;
  if (p.startsWith("*")) return `*${normalizeName(p.slice(1))}`;
  return normalizeName(p);
}

function usable(p: string): boolean {
  return p.length > 0 && p !== "*" && !p.startsWith("* ");
}

/** A library alias ending in * needs a stem of at least 4 letters, with no spaces (Phase 3). Fallback words are exempt. */
function stemOk(p: string): boolean {
  if (!p.endsWith("*")) return true;
  const stem = p.slice(0, -1);
  return [...stem].length >= MIN_STEM_LETTERS && !stem.includes(" ");
}

/** The library's own words for a key: its aliases and its name. */
function libraryPhrases(lib: Library, key: LibraryKey): string[] {
  const entry = lib.entries[key];
  return [...(entry?.aliases ?? []), ...(entry?.name ? [entry.name] : [])].map(normalizePhrase).filter(usable).filter(stemOk);
}

function fallbackPhrases(key: LibraryKey): string[] {
  return (FALLBACKS[key] ?? []).map(normalizePhrase).filter(usable);
}

export type LibraryMatch = { kind: "none" } | { kind: "one"; key: LibraryKey } | { kind: "many"; keys: LibraryKey[] };

/** Keys the library itself claims for this name: the exact key, or one of its aliases or its name as whole words. */
function libraryKeys(lib: Library, n: string): LibraryKey[] {
  if (!n) return [];
  const exact = LIBRARY_KEYS.find((k) => n === k);
  if (exact) return [exact];
  return LIBRARY_KEYS.filter((k) => {
    const exceptions = (lib.entries[k]?.aliasExceptions ?? []).map(normalizePhrase);
    return libraryPhrases(lib, k).some((phrase) => hasPhrase(n, phrase, exceptions));
  });
}

function fallbackKeys(n: string): LibraryKey[] {
  if (!n) return [];
  return LIBRARY_KEYS.filter((k) => fallbackPhrases(k).some((phrase) => hasPhrase(n, phrase)));
}

/**
 * Matches a free-text pact name against the loaded entries, using the library's keys and aliases only
 * (whole words, case and punctuation ignored). The exact key wins alone.
 * - one library match: prefill.
 * - several, or a name that only a safety fallback word catches (energy drinks, viinikumit): the owner chooses,
 *   with None as an option. Nothing is prefilled from a fallback word.
 */
export function matchEntries(lib: Library, name: string): LibraryMatch {
  const n = normalizeName(name);
  const strong = libraryKeys(lib, n);
  const weak = fallbackKeys(n).filter((k) => !strong.includes(k));
  const keys = [...strong, ...weak].filter((k) => lib.entries[k] !== undefined).sort();
  const hasWeak = weak.some((k) => lib.entries[k] !== undefined);
  if (keys.length === 0) return { kind: "none" };
  const [first] = keys;
  return keys.length === 1 && first && !hasWeak ? { kind: "one", key: first } : { kind: "many", keys };
}

export function matchLibrary(name: string): LibraryMatch {
  return matchEntries(library, name);
}

function detected(lib: Library, name: string): LibraryKey[] {
  const n = normalizeName(name);
  return [...libraryKeys(lib, n), ...fallbackKeys(n)];
}

/** Safety rule 3: the stored key, a library alias or a fallback word. Works with no library file at all. */
export function isAlcoholPact(p: Pick<Pact, "name" | "libraryKey">): boolean {
  return p.libraryKey === "alcohol" || detected(library, p.name).includes("alcohol");
}

export function isNicotinePact(p: Pick<Pact, "name" | "libraryKey">): boolean {
  return p.libraryKey === "nicotine" || detected(library, p.name).includes("nicotine");
}

/**
 * Safety rule 4: the Finnish quit line. The library's own support lines win; otherwise this one stands in.
 * VER: name, number and hours quoted from this page on 1 Dec 2026 (stumppi.fi now redirects to Hengitysliitto).
 */
export const STUMPPI_FALLBACK: SupportLine = {
  name: "Stumppi quit line (Hengitysliitto), free",
  url: "https://www.hengitysliitto.fi/elamanlaatu-ja-hyvinvointi/savuttomuus/",
  phone: "0800 148 484",
  hours: "Mon and Tue 10–18, Thu 13–16 (checked 1 Dec 2026)",
  hoursTag: "VER",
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
