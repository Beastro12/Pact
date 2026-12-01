# Brief — Phase 3 (content): Finnish aliases

Author: orchestrator. For: content lead, in its own worktree from `main`.
You own only `src/content/library/*.json` (not `_fixture/`), `tests/unit/library-content.test.ts` and `docs/sources.md`.

## Why
The owner lives in Finland and will type habit names in Finnish ("Olutta", "Ei tupakkaa", "Nuuskaa", "Vähemmän somea"). Finnish inflects words, so whole-word aliases miss them. The code lead is adding **stem aliases**: an alias ending in `*` prefix-matches a word (stem ≥ 4 letters before `*`). A stem alias match PREFILLS that habit's returns, so a wrong stem puts the wrong benefits in front of him. Be precise, not greedy.

## Task
Add Finnish aliases (plain words and `*` stems) to each habit. Rules:
1. Every stem must be at least 4 letters before `*`, and must not prefix-match common unrelated Finnish words.
   - For each stem, list in `docs/sources.md` (new section "Finnish aliases") 3 unrelated words you checked that it does NOT match, plus the words it is meant to catch.
   - Examples of traps: `viin*` catches viinimarja (currant) and viinietikka (vinegar), so prefer `viinaa`/`viina*` and the plain words `viini`, `viiniä`, `viinit`. `pilve*` is "cloud", so not cannabis. `peli*` catches pelikaani (pelican) and pelisilmä; `pelaa*` is safer.
2. Suggested coverage (adjust, and check each stem):
   - alcohol: alkoholi*, olut*, oluen, kalja*, viina*, viini, viiniä, kossu*, lonkero*, siideri*, bisse*, skump*, viski*, juominen, juomista, tipaton, raittius
   - nicotine: tupak*, nuusk*, röök*, savuk*, sätkä*, nikotiini*, sähkötupak*
   - cannabis: kannabi*, ruoho* (check: ruohonleikkuri!) or avoid it, pössy*, gandza*
   - gaming: pelaa*, pelaaminen, videopeli*, konsolipeli*, pleikkari*
   - social: some, somea, somen, sosiaalinen media, instagrami*, tiktoki*, facebooki*
   - phone: puhelin*, puhelime*, kännykk*, kännykä*, älypuhelin*, ruutuaika*, ruutuaikaa
3. No alias (plain or stem) may match an alias of another habit. Extend the overlap test to stems: a stem in one entry must not prefix-match any alias word of another entry.
4. Add a test listing ~20 owner-style names and the expected habit, using a simple local re-implementation of the rule in the test (whole word, or prefix for `*` aliases, after lowercase + NFC):
   - "Olutta" → alcohol, "Ei tupakkaa" → nicotine, "Nuuskaa" → nicotine, "Vähemmän somea" → social, "Ruutuaika alas" → phone, "Ei pelaamista arkena" → gaming
   - and ~8 that must match nothing: "Viinimarjat", "Pelikaani", "Ruohonleikkuu", "Puhelinmyyjä"?
   - Decide `puhelin*` honestly: if "Puhelinmyyjä" would match phone, say whether that is acceptable.
5. Don't change benefits or tags. Aliases only, plus the tests and docs.

## Report (return only this)
BRANCH / FINAL COMMIT, ALIASES ADDED per habit, STEMS REJECTED (and why), TEST exit code, CLAIMS (tagged), OPEN.
Commit in your worktree branch; don't push or merge.
