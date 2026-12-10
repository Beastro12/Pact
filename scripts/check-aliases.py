#!/usr/bin/env python3
"""Checks Pact's Finnish library aliases and safety fallback words against a dictionary.

Brief: docs/briefs/finnish-aliases-verified.md (and round 2 of its review). Tools: the Kotus nykysuomen sanalista
(scripts/data/kotus-kaikkisanat.txt), the Voikko analyser (libvoikko) and an English word list
(/usr/share/dict/american-english, Debian package wamerican).

1. Stems (false positives). For every "stem*" alias, collect every Kotus headword that starts with the stem and
   every word Voikko accepts of the form stem + up to two letters + a Finnish ending (Voikko cannot generate, so we
   generate candidates and let it accept or reject them). A candidate whose Voikko lemmas are about no habit and
   whose lemma is a Kotus headword fails the stem (no frequency data, so we err toward failing). Productive
   compounds that Kotus does not list are counted, not failed. A stem that starts a common English word (a
   lowercase entry of the English list) that is not one of the habit's English words also fails.
2. Paradigm (recall). For every lemma in scripts/data/alias-vocabulary.json, generate its inflected forms (bases:
   the lemma minus 2 or 3 letters, with consonant-gradation variants; + up to two letters + a case, number, verb,
   participle, comparative or caritive ending), keep the ones Voikko analyses as that lemma, and add compounds of
   the lemma with generic second parts (tauko, vapaa, lakko...). Every kept form must match its habit through the
   library aliases, and every alcohol and nicotine form must also trip the safety fallback words in
   src/lib/library.ts. Exclusions (possessive and clitic forms, forms that are also a Kotus word of another
   meaning) are rule-based and listed in docs/sources.md. The kept forms are written to
   scripts/data/alias-paradigm.json so the vitest suite runs the app's real matcher on them.
3. Corpus. Every name in scripts/data/alias-corpus.json gets its expected habits from Voikko lemmas; they must
   equal the "expect" written in the corpus, unless an "override" gives a reason.

Exit 0 when everything passes, 1 otherwise. --report prints details; --write regenerates alias-paradigm.json.
"""
from __future__ import annotations

import json
import os
import re
import sys
import time
import unicodedata
from functools import lru_cache
from multiprocessing import Pool
from pathlib import Path

import libvoikko

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "scripts" / "data"
LIB = Path(os.environ.get("PACT_ALIAS_LIB_DIR", ROOT / "src" / "content" / "library"))
LIBRARY_TS = ROOT / "src" / "lib" / "library.ts"
ENGLISH_LIST = Path("/usr/share/dict/american-english")
KEYS = ["alcohol", "cannabis", "gaming", "nicotine", "phone", "social"]
MAX_ALIASES = 60  # LibraryEntry.aliases in src/shared/types/schema.ts (D-018)
MAX_EXCEPTIONS = 200  # LibraryEntry.aliasExceptions (D-019)

ALPHABET = "abcdefghijklmnopqrstuvwyzäöå"
# Letters that occur inside Finnish stem changes (used between a paradigm base and an ending).
STEM_LETTERS = "aeiouyäöktpsnmlrhjvd"
# Finnish case, number, verb, participle, comparative, caritive and common derivational endings. Over-generation is
# harmless: Voikko rejects strings that are not words.
ENDINGS = sorted(set("""
_ a ä n t na nä ksi ssa ssä sta stä lla llä lta ltä lle tta ttä ine ineen an en in on un yn än ön hen hin seen
siin ja jä ta tä ita itä ia iä ien jen iden itten ten issa issä ista istä iin ihin illa illä ilta iltä ille ina
inä iksi itta ittä ni si mme nne nsa nsä kin kaan kään ko kö han hän pa pä
ton tön ttoman ttömän ttomana ttömänä tonta töntä ttomia ttömiä ttomuus ttömyys ttomuutta ttömyyttä mainen inen ilu
tte vat vät i it imme itte ivat ivät isi isin isit isimme ut yt nut nyt neet ttu tty tiin ttiin taan tään
ma mä maan mään massa mässä masta mästä matta mättä maton mätön mattomana mättömänä minen mista mistä va vä
essa essä kaa kää koon köön ttava ttävä mpi mpää mpana mman mmat mpia mpiä in impana immat impia
""".split()))
ENDINGS = ["" if e == "_" else e for e in ENDINGS]
GRADATION = [("kk", "k"), ("pp", "p"), ("tt", "t"), ("k", "kk"), ("p", "pp"), ("t", "tt"), ("t", "d"), ("d", "t"),
             ("nt", "nn"), ("nn", "nt"), ("nk", "ng"), ("ng", "nk"), ("mp", "mm"), ("mm", "mp"), ("lt", "ll"),
             ("ll", "lt"), ("rt", "rr"), ("rr", "rt"), ("k", ""), ("ht", "hd"), ("hd", "ht")]
# Generic second parts for compounds of a habit lemma (the lemma first: pelitauko, somepaasto, viinilasillinen).
COMPOUND_HEADS = ["tauko", "vapaa", "lakko", "paasto", "kone", "aika", "kielto", "ilta", "viikko", "lasi",
                  "lasillinen", "riippuvuus", "addiktio", "käyttö"]
PROPER = {"etunimi", "sukunimi", "paikannimi", "nimi"}
PART = re.compile(r"\+([^+(]*)\(([^)]*)\)")

_V = None


def voikko() -> libvoikko.Voikko:
    global _V
    if _V is None:
        _V = libvoikko.Voikko("fi")
    return _V


@lru_cache(maxsize=None)
def raw_analyze(word: str) -> tuple:
    return tuple(tuple(sorted(a.items())) for a in voikko().analyze(word))


def _spell_chunk(words: list[str]) -> list[str]:
    v = voikko()
    return [w for w in words if v.spell(w)]


def spell_many(words: set[str], pool: Pool) -> set[str]:
    """Voikko spell check of many strings, in parallel (the slow part of the check)."""
    ws = sorted(words)
    chunks = [ws[i:i + 20000] for i in range(0, len(ws), 20000)]
    out: set[str] = set()
    for part in pool.map(_spell_chunk, chunks):
        out.update(part)
    return out


def norm(s: str) -> str:
    """Same as normalizeName in src/lib/library.ts."""
    s = unicodedata.normalize("NFC", s).lower()
    return re.sub(r"[^\w]+|_", " ", s).strip()


def load_kotus() -> set[str]:
    text = (DATA / "kotus-kaikkisanat.txt").read_text(encoding="utf-8-sig")
    return {w.strip().lower() for w in text.splitlines() if w.strip()}


def load_english() -> set[str]:
    """Common English words: lowercase entries of the word list (proper nouns and possessives left out)."""
    return {w for w in ENGLISH_LIST.read_text(encoding="utf-8").split() if w[:1].islower() and "'" not in w}


def readings(word: str, proper: bool = True) -> list[dict]:
    out = []
    for items in raw_analyze(word):
        a = dict(items)
        if "WORDBASES" not in a or (not proper and a.get("CLASS") in PROPER):
            continue
        a["_parts"] = [m.group(2).replace("=", "").lower() for m in PART.finditer(a["WORDBASES"])
                       if m.group(2) and not m.group(2).startswith("+")]
        a["_base"] = a.get("BASEFORM", "").lower()
        out.append(a)
    return out


def analyses(word: str, proper: bool = True) -> list[tuple[str, list[str]]]:
    """Voikko readings as (baseform, lexical part lemmas). Readings without WORDBASES are dropped (Voikko's guesses
    at capitalised names); with proper=False so are all proper-name readings (Viinikka, a surname). For one
    baseform, keep the reading with the fewest parts (the lexicalised one: pelikaani, not peli+kaani)."""
    best: dict[str, list[str]] = {}
    for a in readings(word, proper):
        base, parts = a["_base"], a["_parts"]
        if base not in best or len(parts) < len(best[base]):
            best[base] = parts
    return list(best.items())


def seq_in(seq: list[str], parts: list[str]) -> bool:
    n = len(seq)
    return any(parts[i:i + n] == seq for i in range(len(parts) - n + 1))


# ---- the app's matcher, for single words (src/lib/library.ts hasPhrase) ------------------------------------------

def word_hits(word: str, phrase: str) -> bool:
    if phrase.endswith("*"):
        return word.startswith(phrase[:-1])
    if phrase.startswith("*"):
        return phrase[1:] in word
    return word == phrase


def load_fallbacks() -> dict[str, list[str]]:
    ts = LIBRARY_TS.read_text(encoding="utf-8")
    out = {}
    for key, const in (("alcohol", "ALCOHOL_FALLBACK"), ("nicotine", "NICOTINE_FALLBACK")):
        m = re.search(rf"const {const} = \[(.*?)\];", ts, re.S)
        out[key] = [norm(x[:-1]) + "*" if x.endswith("*") else ("*" + norm(x[1:]) if x.startswith("*") else norm(x))
                    for x in re.findall(r'"([^"]*)"', m.group(1))] if m else []
    return out


class Vocab:
    def __init__(self, raw: dict):
        self.raw = raw

    def reading_habits(self, base: str, parts: list[str]) -> set[str]:
        out = set()
        for k in KEYS:
            v = self.raw[k]
            b, ps = base, list(parts)
            # notAbout: "viini+marja" (a berry): these parts, in this order, do not count for the habit.
            for seq in v.get("notAbout", {}):
                s = seq.split("+")
                for i in range(len(ps) - len(s) + 1):
                    if ps[i:i + len(s)] == s:
                        ps[i:i + len(s)] = ["-"] * len(s)
                if b == "".join(s):
                    b = "-"
            lemmas = set(v["lemmas"])
            if b in lemmas or any(p in lemmas for p in ps):
                out.add(k)
            elif any(seq_in(c, ps) or b == "".join(c) for c in v.get("compounds", [])):
                out.add(k)
        return out

    def token_readings(self, tok: str) -> list[tuple[str, list[str], set[str]]]:
        return [(b, p, self.reading_habits(b, p)) for b, p in analyses(tok)]

    def unknown_habits(self, tok: str) -> set[str]:
        """For a word Voikko does not know: an unknownStem (slang, brands; UNV), or a habit lemma of 4+ letters it
        starts with (oluttomat: Voikko only knows the standard olueton/oluettomat; INF)."""
        return {k for k in KEYS if any(tok.startswith(s) for s in self.raw[k].get("unknownStems", []))
                or any(len(l) >= 4 and tok.startswith(l) for l in self.raw[k]["lemmas"])}

    def english_related(self, key: str, word: str) -> bool:
        # english: words that name the habit (also labels English corpus names); englishRelated: words about it that
        # do not name it alone (drinker, drinking), used only to tell an English collision from a related word.
        words = self.raw[key].get("english", []) + self.raw[key].get("englishRelated", [])
        return any(word_hits(word, w) for w in words if " " not in w)

    def expected_fi(self, name: str) -> tuple[set[str], list[str]]:
        toks = norm(name).split()
        out: set[str] = set()
        why: list[str] = []
        lemma_per_tok: list[set[str]] = []
        for t in toks:
            rs = self.token_readings(t)
            if rs:
                hs = set().union(*(h for _, _, h in rs))
                lemma_per_tok.append({b for b, _, _ in rs})
                why.append(f"{t}=" + "|".join(f"{b}({'+'.join(p)})" for b, p, _ in rs) + (f"->{sorted(hs)}" if hs else ""))
            else:
                hs = self.unknown_habits(t)
                lemma_per_tok.append(set())
                why.append(f"{t}=UNKNOWN" + (f"->{sorted(hs)} (unknownStems, UNV)" if hs else ""))
            out |= hs
        for k in KEYS:
            for ph in self.raw[k].get("phrases", []):
                for i in range(len(toks) - len(ph) + 1):
                    if all(ph[j] in lemma_per_tok[i + j] for j in range(len(ph))):
                        out.add(k)
                        why.append(f"phrase {'+'.join(ph)}->{k}")
        return out, why

    def expected_en(self, name: str) -> set[str]:
        n = f" {norm(name)} "
        out = set()
        for k in KEYS:
            for w in self.raw[k].get("english", []):
                if w.endswith("*"):
                    if any(t.startswith(w[:-1]) for t in n.split()):
                        out.add(k)
                elif f" {w} " in n:
                    out.add(k)
        return out


# ---- 1. stems ---------------------------------------------------------------------------------------------------

def split_readings(w: str) -> list[tuple[str, list[str]]]:
    """Readings for a word Voikko does not know, as a two-part compound x+y: x a base form Voikko knows
    (its own BASEFORM), y any word Voikko knows. Returns (w, parts of x + parts of y's first reading)."""
    out = []
    for i in range(3, len(w) - 2):
        x, y = w[:i], w[i:]
        xs = [r for r in analyses(x, proper=False) if r[0] == x]
        ys = analyses(y, proper=False)
        if xs and ys:
            out.append((w, xs[0][1] + ys[0][1]))
    return out[-1:]  # the longest first part


BACK, FRONT = set("aou"), set("äöy")


def harmonic(stem: str, suffix: str) -> bool:
    """Finnish vowel harmony: after a stem with back vowels (a o u) an inflectional suffix has no ä ö y, and after
    a front-vowel stem no a o u. Strings that break it are not inflected forms, so they are not sent to Voikko.
    (Compounds can mix; Kotus compounds are checked as headwords, not generated.)"""
    sv = set(stem)
    if sv & BACK and set(suffix) & FRONT:
        return False
    if sv & FRONT and not sv & BACK and set(suffix) & BACK:
        return False
    return True


def suffixes() -> list[str]:
    conts = [""] + list(STEM_LETTERS) + [a + b for a in STEM_LETTERS for b in STEM_LETTERS]
    return sorted({c + e for c in conts for e in ENDINGS})


SUFFIXES = suffixes()


def stem_strings(stem: str) -> set[str]:
    return {stem + x for x in SUFFIXES if harmonic(stem, x)}


def exc_hits(word: str, e: str) -> bool:
    """D-019 aliasExceptions: a whole word, or "x*" for every word starting with x (the inflected forms of the
    unrelated word: viinakse* = viinakset, viinaksien, viinakseen...)."""
    return word.startswith(e[:-1]) if e.endswith("*") else word == e


def lib_hits(word: str, aliases: list[str], exceptions: list[str]) -> bool:
    """The app's library matcher for one word (src/lib/library.ts): a whole-word alias, or a stem alias whose match
    is not an exception."""
    for a in aliases:
        if a.endswith("*"):
            if word.startswith(a[:-1]) and not any(exc_hits(word, e) for e in exceptions):
                return True
        elif word == a:
            return True
    return False


# The D-019 cases, shared with tests/unit/library-content.test.ts (scripts/data/d019-cases.json), so a stem that
# catches an unrelated word fails here too.
D019_CASES = [
    (c["name"], sorted(c["keys"]))
    for c in json.loads((Path(__file__).parent / "data" / "d019-cases.json").read_text(encoding="utf-8"))["cases"]
]


def lib_keys(name: str, entries: dict, aliases: dict, exceptions: dict) -> list[str]:
    """src/lib/library.ts libraryKeys for a whole pact name (aliases and entry name, exceptions applied, no
    fallbacks): the exact key wins alone; else every key with a matching phrase."""
    n = norm(name)
    if n in KEYS:
        return [n]
    toks = n.split()
    hits = []
    for k in KEYS:
        phrases = [a for a in aliases[k]] + [entries[k]["name"]]
        for ph in phrases:
            ph = norm(ph[:-1]) + "*" if ph.endswith("*") else ("*" + norm(ph[1:]) if ph.startswith("*") else norm(ph))
            if not ph or ph == "*":
                continue
            if ph.endswith("*"):
                ok = any(t.startswith(ph[:-1]) and not any(exc_hits(t, e) for e in exceptions[k]) for t in toks)
            elif ph.startswith("*"):
                ok = ph[1:] in n
            else:
                ok = f" {ph} " in f" {n} "
            if ok:
                hits.append(k)
                break
    return sorted(hits)


def classify(key: str, w: str, kotus: set[str], vocab: Vocab) -> tuple[str, str]:
    """(kind, other lemma) of a candidate word for habit key: related, unrelated, ambiguous or productive."""
    if w in vocab.raw[key]["lemmas"]:
        return "related", ""  # a listed habit lemma that Voikko does not know (ryyppyveikko)
    rs = analyses(w, proper=False)
    if w in kotus:
        own = [r for r in rs if r[0] == w]
        rs = own or rs
    # A productive compound reading (several parts, baseform not in Kotus) gives way to any other reading:
    # krapulasta is krapula, not krapu+lasta.
    lexical = [r for r in rs if len(r[1]) < 2 or r[0] in kotus]
    rs = lexical or rs
    if not rs and w in kotus:
        # A Kotus headword Voikko does not know (tupakkamassi): split it into two words that Voikko knows, the
        # first in its base form. With no such split, it is unrelated (err toward failing).
        rs = split_readings(w)
    if not rs:
        return ("unrelated", w) if w in kotus else ("productive", "")
    about = [key in vocab.reading_habits(b, p) for b, p in rs]
    # An unrelated reading counts when it is a Kotus word: the headword itself, or an inflected form of one.
    # A word of a corpus pact name that Voikko reads as a single lexical word counts as a real word even when Kotus
    # lacks it (Konsolidointi: why the stem konsol* was not flagged before). Other non-Kotus words stay "productive".
    others = [b for (b, p), ab in zip(rs, about)
              if not ab and (b in kotus or w in kotus or (w in EXTRA_WORDS and len(p) < 2))]
    if all(about):
        return "related", ""
    if any(about):
        return ("ambiguous", others[0]) if others else ("related", "")
    return ("unrelated", others[0]) if others else ("productive", "")


# Words of the corpus names (Finnish), so a stem is also checked against real pact-name words that neither Kotus nor
# the generated strings reach (Konsolidointi: Kotus has no konsolidoida).
EXTRA_WORDS: set[str] = set()


HW_OTHER: dict[str, set[str]] = {}  # stem -> Kotus headwords it prefix-matches that are not about the habit


def headword_strings(hw: str) -> set[str]:
    """Lean paradigm of an unrelated headword: bases lemma-0..3 letters (+ gradation), one stem letter, an ending."""
    return {b + x for b in paradigm_bases(hw, (0, 1, 2, 3)) for x in SHORT_SUFFIXES if harmonic(hw, x)} | {hw}


def shares_lemma(f: str, hw: str) -> bool:
    """A Kotus headword that is itself an inflected form (viinakset, lemma viinas): f has that same Voikko lemma."""
    lemmas = {a["_base"] for a in readings(hw)} - {hw}
    return any(a["_base"] in lemmas for a in readings(f))


HW_FORMS: dict[str, set[str]] = {}  # stem -> inflected forms of the Kotus headwords it prefix-matches


def headword_forms(stem: str, accepted: set[str], kotus: set[str]) -> set[str]:
    """The word's OWN inflected forms (viinas -> viinaksia), generated from the lemma and accepted by Voikko with
    that lemma as baseform, that the stem still prefix-matches. stem+2 letters alone cannot reach them."""
    if stem not in HW_FORMS:
        out = set()
        for hw in HW_OTHER.get(stem, ()):
            for f in headword_strings(hw) & accepted:
                if f.startswith(stem) and (is_form_of(f, hw)[0] or shares_lemma(f, hw)):
                    out.add(f)
        HW_FORMS[stem] = out
    return HW_FORMS[stem]


def stem_candidates(stem: str, accepted: set[str], kotus: set[str]) -> set[str]:
    return ({w for w in kotus if w.startswith(stem)} | (stem_strings(stem) & accepted)
            | {w for w in EXTRA_WORDS if w.startswith(stem) and voikko().spell(w)}
            | headword_forms(stem, accepted, kotus))


def check_stem(key: str, stem: str, accepted: set[str], kotus: set[str], english: set[str], vocab: Vocab,
               exceptions: list[str] = ()) -> tuple[bool, dict]:
    """A stem passes when every Kotus collision (unrelated or ambiguous word) is hidden by an aliasException and no
    common English word starts with it (English words cannot be exceptions: they are not Kotus/Voikko words)."""
    d = {"related": [], "unrelated": [], "ambiguous": [], "productive": [], "excepted": [], "collisions": []}
    for w in sorted(stem_candidates(stem, accepted, kotus)):
        kind, other = classify(key, w, kotus, vocab)
        if kind == "productive" and w in HW_FORMS.get(stem, ()):
            kind, other = "unrelated", "form of a Kotus headword"  # viinaksia: Kotus has viinakset, not the form
        if kind in ("unrelated", "ambiguous"):
            d["collisions"].append((w, other))
            if any(exc_hits(w, e) for e in exceptions):
                d["excepted"].append(w)
                continue
            d[kind].append(f"{w} ({other})")
        else:
            d[kind].append(w)
    d["english"] = sorted(w for w in english if w.startswith(stem) and not vocab.english_related(key, w))
    ok = not d["unrelated"] and not d["ambiguous"] and not d["english"]
    return ok, d


# ---- 2. paradigm ------------------------------------------------------------------------------------------------

def paradigm_bases(lemma: str, ks: tuple[int, ...] = (2, 3)) -> set[str]:
    out = set()
    for k in ks:
        b = lemma[: len(lemma) - k] if k else lemma
        if len(b) < 2:
            b = lemma[:2]
        out.add(b)
        for x, y in GRADATION:
            i = b.rfind(x)
            if i >= 0 and i >= len(b) - 3:
                out.add(b[:i] + y + b[i + len(x):])
    return out


SHORT_SUFFIXES = sorted({c + e for c in [""] + list(STEM_LETTERS) for e in ENDINGS})


def paradigm_strings(lemma: str) -> set[str]:
    """Bases lemma-2/-3 letters (+ gradation) with up to two stem letters, and the lemma itself or minus one letter
    (+ gradation: savuke -> savukke-et) with up to one, each followed by an ending."""
    return ({b + x for b in paradigm_bases(lemma) for x in SUFFIXES if harmonic(lemma, x)}
            | {b + x for b in paradigm_bases(lemma, (0, 1)) for x in SHORT_SUFFIXES if harmonic(lemma, x)} | {lemma})


def is_form_of(word: str, lemma: str) -> tuple[bool, str]:
    """(kept, why-not). Kept: a reading whose baseform is the lemma, or whose only lexical part is the lemma
    (pelaamaton = pelaa(pelata)+ma+ton), without a possessive suffix or clitic."""
    rs = readings(word)
    mine = [a for a in rs if a["_base"] == lemma or a["_parts"] == [lemma]]
    if not mine:
        return False, ""
    plain = [a for a in mine if "POSSESSIVE" not in a and "FOCUS" not in a and "KYSYMYSLIITE" not in a]
    if not plain:
        return False, "possessive/clitic"
    # Voikko folds the clitics -hAn and -pA into the form without a tag: pelihän = peli + -hän.
    for cl in ("han", "hän", "pa", "pä"):
        if word.endswith(cl) and len(word) > len(cl) + 2 and is_form_of(word[: -len(cl)], lemma)[0]:
            return False, "possessive/clitic"
    return True, ""


def compound_forms(lemma: str, forms: set[str], accepted: set[str]) -> set[str]:
    """lemma (or its genitive singular) + a generic head, accepted by Voikko with the lemma as first part."""
    if not any(a["_base"] == lemma and a.get("CLASS") in ("nimisana", "nimi") for a in readings(lemma)):
        return set()  # compounds only for nouns (adjectives and verbs do not start compounds this way)
    firsts = {lemma}
    for w in forms:
        for a in readings(w):
            if a["_base"] == lemma and a.get("SIJAMUOTO") == "omanto" and a.get("NUMBER") == "singular" \
                    and "POSSESSIVE" not in a and "FOCUS" not in a and a.get("COMPARISON", "positive") == "positive":
                firsts.add(w)
    out = set()
    for f in firsts:
        for h in COMPOUND_HEADS:
            w = f + h
            if w in accepted and any(a["_parts"][:1] == [lemma] and len(a["_parts"]) > 1 for a in readings(w)):
                out.add(w)
    return out


def main() -> int:
    t0 = time.time()
    report = "--report" in sys.argv
    write = "--write" in sys.argv
    failures: list[str] = []
    kotus = load_kotus()
    if not ENGLISH_LIST.exists():
        print(f"check-aliases: FAIL: {ENGLISH_LIST} missing (apt-get install -y wamerican)")
        return 1
    english = load_english()
    vocab = Vocab(json.loads((DATA / "alias-vocabulary.json").read_text(encoding="utf-8")))
    corpus = json.loads((DATA / "alias-corpus.json").read_text(encoding="utf-8"))
    entries = {k: json.loads((LIB / f"{k}.json").read_text(encoding="utf-8")) for k in KEYS}
    aliases = {k: entries[k]["aliases"] for k in KEYS}
    exceptions = {k: [norm(e[:-1]) + "*" if e.endswith("*") else norm(e) for e in entries[k].get("aliasExceptions", [])]
                  for k in KEYS}
    fallbacks = load_fallbacks()
    for item in corpus["names"]:
        if item.get("lang", "fi") == "fi":
            EXTRA_WORDS.update(norm(item["name"]).split())
    print(f"Kotus headwords {len(kotus)}; English words {len(english)}")

    # Generate every candidate string once and spell-check them in parallel.
    stems = sorted({(k, a[:-1]) for k in KEYS for a in aliases[k] if a.endswith("*")})
    lemmas = [(k, l) for k in KEYS for l in vocab.raw[k]["lemmas"]]
    strings: set[str] = set()
    for _, s in stems:
        strings |= stem_strings(s)
    for k, s in stems:
        HW_OTHER.setdefault(s, set()).update(
            w for w in kotus if w.startswith(s) and classify(k, w, kotus, vocab)[0] in ("unrelated", "ambiguous"))
    for hws in HW_OTHER.values():
        for hw in hws:
            strings |= headword_strings(hw)
    for _, l in lemmas:
        strings |= paradigm_strings(l)
        strings |= {l + h for h in COMPOUND_HEADS}
    with Pool(os.cpu_count() or 2) as pool:
        accepted = spell_many(strings, pool)
        # genitive + head compounds (tupakanpoltto) need the genitives first; spell them in a second, small round
        gen_strings = set()
        for _, l in lemmas:
            for w in paradigm_strings(l) & accepted:
                if any(a["_base"] == l and a.get("SIJAMUOTO") == "omanto" for a in readings(w)):
                    gen_strings |= {w + h for h in COMPOUND_HEADS}
        accepted |= spell_many(gen_strings - accepted, pool)
    print(f"Voikko spell-checked {len(strings) + len(gen_strings)} generated strings, accepted {len(accepted)} "
          f"({time.time() - t0:.0f} s)")

    # 1. stems
    print("\n== 1. stems (false positives: Kotus, Voikko, English; D-019 exceptions applied) ==")
    hidden: dict[str, dict[str, set[str]]] = {k: {e: set() for e in exceptions[k]} for k in KEYS}
    for key in KEYS:
        if len(aliases[key]) > MAX_ALIASES:
            failures.append(f"{key}: {len(aliases[key])} aliases (schema max {MAX_ALIASES})")
        if len(exceptions[key]) > MAX_EXCEPTIONS:
            failures.append(f"{key}: {len(exceptions[key])} aliasExceptions (schema max {MAX_EXCEPTIONS})")
        for a in aliases[key]:
            if not a.endswith("*"):
                if " " in a or vocab.english_related(key, a):
                    continue
                rs = vocab.token_readings(a)
                if rs and not any(key in h for _, _, h in rs):
                    failures.append(f"{key}: {a} has no Voikko reading about {key}: {rs}")
                if a in english and a not in vocab.raw[key].get("englishOk", {}):
                    failures.append(f"{key}: whole word {a} is also a common English word")
                continue
            stem = a[:-1]
            if len(stem) < 4:
                failures.append(f"{key}: {a} stem shorter than 4 letters")
            ok, d = check_stem(key, stem, accepted, kotus, english, vocab, exceptions[key])
            for w in stem_candidates(stem, accepted, kotus):
                for e in exceptions[key]:
                    if exc_hits(w, e):
                        hidden[key][e].add(w)
            print(f"{'PASS' if ok else 'FAIL'} {key:9} {a:18} related {len(d['related']):4}  excepted "
                  f"{len(d['excepted']):3}  unrelated {len(d['unrelated'])}  ambiguous {len(d['ambiguous'])}  "
                  f"English {len(d['english'])}  productive-only {len(d['productive'])}")
            if not ok:
                failures.append(f"{key}: {a} catches " + "; ".join((d["unrelated"] + d["ambiguous"])[:40] + d["english"][:5]))
        # An exception must hide Kotus/Voikko words whose lemma is not a habit lemma, and nothing about the habit.
        for e, ws in hidden[key].items():
            if not ws:
                failures.append(f"{key}: aliasException {e} hides no Kotus/Voikko word under any stem alias")
                continue
            # Listed words about the habit may not be hidden. A hidden ad-hoc compound (kalja+asema under kaljaas*,
            # baseform not in Kotus) is not a listed word; the paradigm check below guards the required forms.
            bad = []
            for w in ws:
                kind, _ = classify(key, w, kotus, vocab)
                if kind == "related" and (w in kotus or any(b in kotus for b, _ in analyses(w, proper=False))):
                    bad.append(w)
            if bad:
                failures.append(f"{key}: aliasException {e} hides words about {key}: " + ", ".join(sorted(bad)[:8]))

    # 2. paradigm
    print("\n== 2. paradigm (every form of every habit lemma) ==")
    exclude = {k: vocab.raw[k].get("paradigmExclude", {}) for k in KEYS}
    paradigm: dict[str, dict] = {}
    dump: dict = {}
    coverage: dict[str, str] = {}
    for key in KEYS:
        kept_all: set[str] = set()
        total = caught = fb_total = fb_caught = 0
        for lemma in vocab.raw[key]["lemmas"]:
            if lemma in exclude[key]:
                print(f"skip     {key:9} {lemma}: {exclude[key][lemma]}")
                continue
            forms, skipped_clitic, skipped_ambiguous = set(), 0, []
            for w in sorted({s for s in paradigm_strings(lemma) if s in accepted}):
                ok, why = is_form_of(w, lemma)
                if not ok:
                    skipped_clitic += why == "possessive/clitic"
                    continue
                # A form that is also a Kotus word with another meaning (kaljaasi: your beer / a galleass) is left
                # to the corpus: an alias for it would catch the other word too.
                other = [b for b, p in analyses(w, proper=False) if key not in vocab.reading_habits(b, p) and b in kotus]
                if other:
                    skipped_ambiguous.append(f"{w}({other[0]})")
                    continue
                forms.add(w)
            comps = compound_forms(lemma, forms, accepted)
            forms |= comps
            forms -= set(exclude[key])
            missed = sorted(w for w in forms if not lib_hits(w, aliases[key], exceptions[key]))
            hiding = sorted(f"{w}<-{e}" for w in forms for e in exceptions[key] if exc_hits(w, e))
            dump.setdefault(key, {})[lemma] = {"missed": missed, "fallback_missed": sorted(
                w for w in forms if key in fallbacks and not any(word_hits(w, f) for f in fallbacks[key]))}
            total += len(forms)
            caught += len(forms) - len(missed)
            if key in fallbacks:
                fb_missed = sorted(w for w in forms if not any(word_hits(w, f) for f in fallbacks[key]))
                fb_total += len(forms)
                fb_caught += len(forms) - len(fb_missed)
                if fb_missed:
                    failures.append(f"fallback {key}: {lemma}: {len(fb_missed)} forms do not trip the safety words: "
                                    + ", ".join(fb_missed[:12]))
            if missed:
                failures.append(f"paradigm {key}: {lemma}: {len(missed)}/{len(forms)} forms missed: " + ", ".join(missed[:15]))
            if hiding:
                failures.append(f"paradigm {key}: {lemma}: aliasExceptions hide required forms: " + ", ".join(hiding[:10]))
            if report or missed or hiding:
                print(f"{'PASS' if not (missed or hiding) else 'FAIL'} {key:9} {lemma:16} forms {len(forms):4} "
                      f"(compounds {len(comps)}) missed {len(missed)}  [skipped: possessive/clitic {skipped_clitic}, "
                      f"other Kotus word {len(skipped_ambiguous)}"
                      f"{': ' + ', '.join(skipped_ambiguous[:6]) if skipped_ambiguous else ''}]")
            kept_all |= forms
        paradigm[key] = {"forms": sorted(kept_all)}
        fb = f"; safety fallback {fb_caught}/{fb_total}" if key in fallbacks else ""
        coverage[key] = f"{caught}/{total} forms caught by the library aliases{fb}"
        print(f"paradigm {key:9}: {coverage[key]} (aliases {len(aliases[key])}, exceptions {len(exceptions[key])})")

    # What the greedy safety words catch besides the habit (informational: they only show the guard or quit line).
    for key, words in fallbacks.items():
        extra = []
        for f in words:
            if f.endswith("*") or f.startswith("*"):
                hits = [w for w in kotus if word_hits(w, f) and not any(key in vocab.reading_habits(b, p)
                                                                         for b, p in analyses(w, proper=False))]
                if hits:
                    extra.append(f"{f} ({len(hits)}: {', '.join(sorted(hits)[:4])})")
        print(f"fallback {key}: also catches Kotus words Voikko does not tie to {key}: " + "; ".join(extra))

    if os.environ.get("PACT_ALIAS_DUMP"):
        Path(os.environ["PACT_ALIAS_DUMP"]).write_text(json.dumps(dump, ensure_ascii=False, indent=1), encoding="utf-8")
    pfile = DATA / "alias-paradigm.json"
    text = json.dumps({"_about": "Generated by scripts/check-aliases.py --write: every checked form per habit.",
                       **paradigm}, ensure_ascii=False, indent=0) + "\n"
    if write:
        pfile.write_text(text, encoding="utf-8")
        print(f"wrote {pfile.relative_to(ROOT)}")
    elif not pfile.exists() or pfile.read_text(encoding="utf-8") != text:
        failures.append("scripts/data/alias-paradigm.json is stale: run scripts/check-aliases.py --write")

    # 3. corpus
    print("\n== 3. corpus (expected habits from Voikko lemmas) ==")
    per = {k: 0 for k in KEYS}
    negatives = 0
    for item in corpus["names"]:
        name, lang = item["name"], item.get("lang", "fi")
        written = sorted(item["expect"])
        derived, why = (vocab.expected_fi(name) if lang == "fi" else (vocab.expected_en(name), ["english list"]))
        ov = item.get("override")
        if ov is not None:
            if not ov.get("reason"):
                failures.append(f"corpus: override without reason for {name!r}")
            target = sorted(ov["expect"])
        else:
            target = sorted(derived)
        if target != written:
            failures.append(f"corpus: {name!r} written {written}, derived {target}: {'; '.join(why)}")
            print(f"MISMATCH {name!r}: written {written}, derived {target}  [{'; '.join(why)}]")
        elif report:
            print(f"ok {name!r} -> {written}  [{'; '.join(why)}]")
        got = lib_keys(name, entries, aliases, exceptions)
        if got != written:
            failures.append(f"corpus: the app matcher gives {got} for {name!r}, expected {written}")
            print(f"APP MISMATCH {name!r}: library aliases give {got}, expected {written}")
        for k in written:
            per[k] += 1
        negatives += not written
    for name, want in D019_CASES:
        got = lib_keys(name, entries, aliases, exceptions)
        if got != want:
            failures.append(f"D-019 case: the app matcher gives {got} for {name!r}, expected {want}")
            print(f"APP MISMATCH {name!r}: library aliases give {got}, expected {want}")
    total = len(corpus["names"])
    print(f"corpus: {total} names; per habit {per}; must-match-nothing {negatives}")
    if total < 120:
        failures.append(f"corpus has {total} names (< 120)")
    for k, n in per.items():
        if n < 20:
            failures.append(f"corpus: {k} has {n} names (< 20)")
    if negatives < 30:
        failures.append(f"corpus: {negatives} must-match-nothing names (< 30)")

    print(f"\nruntime {time.time() - t0:.0f} s")
    if failures:
        print(f"check-aliases: FAIL ({len(failures)})")
        for f in failures:
            print(" -", f)
        return 1
    print("check-aliases: PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
