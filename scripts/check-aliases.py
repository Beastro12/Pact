#!/usr/bin/env python3
"""Checks Pact's Finnish library aliases against a dictionary (docs/briefs/finnish-aliases-verified.md).

Tools: the Kotus nykysuomen sanalista (scripts/data/kotus-kaikkisanat.txt) and the Voikko analyser (libvoikko).

1. False positives. For every "stem*" alias, collect
   a. every Kotus headword that starts with the stem, and
   b. every word Voikko accepts of the form stem + up to two letters + a Finnish ending
      (this is how inflected forms are reached: Voikko cannot generate, so we generate candidates and let
      Voikko accept or reject them; a lemma whose inflected forms start with the stem but whose headword
      does not, e.g. puhelin -> puhelimen, is found this way).
   Each candidate's Voikko lemmas (BASEFORM and the lemmas in WORDBASES) decide whether it is about the
   alias's habit. A candidate that is about no habit and whose lemma is a Kotus headword is an unrelated
   match, and one unrelated match fails the stem (we have no frequency data, so we err toward failing).
   Productive compounds Voikko accepts but Kotus does not list are counted, not failed.
2. Expected matches. Every name in scripts/data/alias-corpus.json gets its expected habits from Voikko
   lemmas and scripts/data/alias-vocabulary.json; they must equal the "expect" written in the corpus,
   unless an "override" with a reason is given. (tests/unit/library-content.test.ts then runs the app's
   real matcher on the same corpus.)
3. Constraints: stems >= 4 letters, <= 30 aliases per habit, corpus size.

Exit 0 when everything passes, 1 otherwise. --report prints every candidate per stem.
"""
from __future__ import annotations

import json
import os
import re
import sys
import unicodedata
from pathlib import Path

import libvoikko

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "scripts" / "data"
LIB = Path(os.environ.get("PACT_ALIAS_LIB_DIR", ROOT / "src" / "content" / "library"))
KEYS = ["alcohol", "cannabis", "gaming", "nicotine", "phone", "social"]

ALPHABET = "abcdefghijklmnopqrstuvwyzäöå"
# Finnish case, number, possessive, clitic and common derivational endings. Over-generation is harmless:
# Voikko rejects strings that are not words.
ENDINGS = sorted(set("""
_ a ä n t na nä ksi ssa ssä sta stä lla llä lta ltä lle tta ttä ine ineen an en in on un yn än ön hen hin seen
siin ja jä ta tä ita itä ia iä ien jen iden itten ten issa issä ista istä iin ihin illa illä ilta iltä ille ina
inä iksi itta ittä ni si mme nne nsa nsä kin kaan kään ko kö han hän ton tön ttoman ttömän tomuus tömyys
mainen inen ilu illa ksi kse mme mat mät maan mään minen ja jat
""".split()))
ENDINGS = ["" if e == "_" else e for e in ENDINGS]

V = libvoikko.Voikko("fi")
PART = re.compile(r"\+([^+(]*)\(([^)]*)\)")


def norm(s: str) -> str:
    """Same as normalizeName in src/lib/library.ts."""
    s = unicodedata.normalize("NFC", s).lower()
    return re.sub(r"[^\w]+|_", " ", s).strip()


def load_kotus() -> set[str]:
    text = (DATA / "kotus-kaikkisanat.txt").read_text(encoding="utf-8-sig")
    return {w.strip().lower() for w in text.splitlines() if w.strip()}


PROPER = {"etunimi", "sukunimi", "paikannimi", "nimi"}


def analyses(word: str, proper: bool = True) -> list[tuple[str, list[str]]]:
    """Voikko readings as (baseform, lexical part lemmas). Readings without WORDBASES are dropped (Voikko's
    guesses at capitalised names); with proper=False so are all proper-name readings (Viinikka, a surname).
    For one baseform, keep the reading with the fewest parts (the lexicalised one: pelikaani, not peli+kaani)."""
    best: dict[str, list[str]] = {}
    for a in V.analyze(word):
        if "WORDBASES" not in a or (not proper and a.get("CLASS") in PROPER):
            continue
        base = a.get("BASEFORM", "").lower()
        parts = [m.group(2).replace("=", "").lower() for m in PART.finditer(a["WORDBASES"])
                 if m.group(2) and not m.group(2).startswith("+")]
        if base not in best or len(parts) < len(best[base]):
            best[base] = parts
    return list(best.items())


def seq_in(seq: list[str], parts: list[str]) -> bool:
    n = len(seq)
    return any(parts[i:i + n] == seq for i in range(len(parts) - n + 1))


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
        return {k for k in KEYS if any(tok.startswith(s) for s in self.raw[k].get("unknownStems", []))}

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


def candidates(stem: str, kotus: set[str]) -> set[str]:
    found = {w for w in kotus if w.startswith(stem)}
    conts = [""] + list(ALPHABET) + [a + b for a in ALPHABET for b in ALPHABET]
    for c in conts:
        for e in ENDINGS:
            w = stem + c + e
            if w not in found and V.spell(w):
                found.add(w)
    return found


def check_stem(key: str, stem: str, kotus: set[str], vocab: Vocab, report: bool) -> tuple[bool, dict]:
    related, unrelated, productive, ambiguous = [], [], [], []
    for w in sorted(candidates(stem, kotus)):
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
            # first in its base form (tupakka + massi). With no such split, it is unrelated (err toward failing).
            rs = split_readings(w)
        if not rs:
            (unrelated if w in kotus else productive).append(f"{w} (no Voikko reading)")
            continue
        hits = [vocab.reading_habits(b, p) for b, p in rs]
        about = [key in h for h in hits]
        desc = w + " = " + " | ".join(f"{b}:{'+'.join(p)}" for b, p in rs)
        # An unrelated reading counts when it is a Kotus word: the headword itself, or an inflected form of one.
        listed_other = any(not ab and (b in kotus or w in kotus) for (b, _), ab in zip(rs, about))
        if all(about):
            related.append(desc)
        elif any(about):
            # Some reading is about the habit, another is a Kotus word that is not (nuuskia: nuuska pl. / to sniff).
            (ambiguous if listed_other else related).append(desc)
        else:
            (unrelated if listed_other else productive).append(desc)
    ok = not unrelated and not ambiguous
    detail = {"related": related, "unrelated": unrelated, "ambiguous": ambiguous, "productive": productive}
    if report:
        print(f"\n--- {key}: {stem}*  {'PASS' if ok else 'FAIL'}  related {len(related)}, unrelated {len(unrelated)}, "
              f"ambiguous {len(ambiguous)}, productive-only {len(productive)}")
        for label in ("unrelated", "ambiguous"):
            for d in detail[label]:
                print(f"   {label.upper()}: {d}")
        for d in related[:12]:
            print(f"   related: {d}")
    return ok, detail


def main() -> int:
    report = "--report" in sys.argv
    kotus = load_kotus()
    vocab = Vocab(json.loads((DATA / "alias-vocabulary.json").read_text(encoding="utf-8")))
    corpus = json.loads((DATA / "alias-corpus.json").read_text(encoding="utf-8"))
    failures: list[str] = []

    print(f"Kotus headwords: {len(kotus)}; Voikko dictionary: {V.getDictionary() if hasattr(V, 'getDictionary') else 'fi'}")

    # 1. stems
    print("\n== 1. stems (false positives) ==")
    for key in KEYS:
        aliases = json.loads((LIB / f"{key}.json").read_text(encoding="utf-8"))["aliases"]
        if len(aliases) > 60:
            failures.append(f"{key}: {len(aliases)} aliases (schema max 60, D-018)")
        # overflowAliases: verified aliases that do not fit under the schema limit; checked too (none since D-018).
        overflow = vocab.raw[key].get("overflowAliases", [])
        for a in aliases + [f"(overflow) {x}" for x in overflow]:
            tag = ""
            if a.startswith("(overflow) "):
                tag, a = "(overflow) ", a[len("(overflow) "):]
            if not a.endswith("*"):
                # A whole-word Finnish alias must have a Voikko reading about its habit (English words: no check).
                if " " not in a and a not in vocab.raw[key].get("english", []):
                    rs = vocab.token_readings(a)
                    if rs and not any(key in h for _, _, h in rs):
                        failures.append(f"{key}: {tag}{a} has no Voikko reading about {key}: {rs}")
                    elif not rs and not vocab.unknown_habits(a) & {key}:
                        print(f"note {key:9} {tag}{a}: unknown to Voikko and not under an unknownStem (UNV)")
                continue
            stem = a[:-1]
            a = tag + a
            if len(stem) < 4:
                failures.append(f"{key}: {a} stem shorter than 4 letters")
            ok, d = check_stem(key, stem, kotus, vocab, report)
            line = (f"{'PASS' if ok else 'FAIL'} {key:9} {a:27} related {len(d['related']):3}  unrelated {len(d['unrelated'])}"
                    f"  ambiguous {len(d['ambiguous'])}  productive-only {len(d['productive'])}")
            print(line)
            if not ok:
                failures.append(f"{key}: {a} catches " + "; ".join((d["unrelated"] + d["ambiguous"])[:6]))

    # 2. corpus
    print("\n== 2. corpus (expected habits from Voikko lemmas) ==")
    per = {k: 0 for k in KEYS}
    negatives = 0
    for item in corpus["names"]:
        name, lang = item["name"], item.get("lang", "fi")
        written = sorted(item["expect"])
        if lang == "fi":
            derived, why = vocab.expected_fi(name)
        else:
            derived, why = vocab.expected_en(name), ["english list"]
        derived_s = sorted(derived)
        ov = item.get("override")
        if ov is not None:
            if not ov.get("reason"):
                failures.append(f"corpus: override without reason for {name!r}")
            target = sorted(ov["expect"])
            note = f" (Voikko says {derived_s}; override: {ov['reason']})"
        else:
            target, note = derived_s, ""
        if target != written:
            failures.append(f"corpus: {name!r} written {written}, derived {target}: {'; '.join(why)}")
            print(f"MISMATCH {name!r}: written {written}, derived {target}  [{'; '.join(why)}]")
        elif report:
            print(f"ok {name!r} -> {written}{note}  [{'; '.join(why)}]")
        for k in written:
            per[k] += 1
        if not written:
            negatives += 1
    total = len(corpus["names"])
    print(f"corpus: {total} names; per habit {per}; must-match-nothing {negatives}")
    if total < 120:
        failures.append(f"corpus has {total} names (< 120)")
    for k, n in per.items():
        if n < 20:
            failures.append(f"corpus: {k} has {n} names (< 20)")
    if negatives < 30:
        failures.append(f"corpus: {negatives} must-match-nothing names (< 30)")

    print()
    if failures:
        print(f"check-aliases: FAIL ({len(failures)})")
        for f in failures:
            print(" -", f)
        return 1
    print("check-aliases: PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
