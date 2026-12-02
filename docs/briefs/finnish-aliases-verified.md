# Brief — Finnish aliases, verified with a dictionary (audit item D)

Author: orchestrator. For: content lead, in its own worktree based on `origin/claude/research-merge` (research content merged; not yet on main).
You own: the `aliases` arrays in `src/content/library/*.json` (touch nothing else in those files), `tests/unit/library-content.test.ts` (alias tests), a new `scripts/check-aliases.py` plus its data, and the "Finnish aliases" section of `docs/sources.md`.

## Why this is being redone
The first Finnish alias set (branch `worktree-agent-a33af5abfc7d9df72`, commit 4a7bc8f, not merged) and its review were judged from memory (INF). The owner's standard (CLAUDE.md rule 9): check against a real dictionary. Start from 4a7bc8f's alias lists and its reviewer's findings (below) as the hypothesis, then verify everything.

## Tools (both VER available)
- **Kotus nykysuomen sanalista** (94,110 headwords; LGPL/EUPL/CC-BY): `https://raw.githubusercontent.com/hugovk/everyfinnishword/master/kaikkisanat.txt`. Commit a copy under `scripts/data/kotus-kaikkisanat.txt`, with a README noting the source and licence.
- **Voikko** morphological analyser: `apt-get install -y voikko-fi python3-libvoikko` (root; already installed in this container). In Python: `libvoikko.Voikko('fi').analyze(word)` gives BASEFORM and WORDBASES (compound parts), e.g. tupakeittiö → `+tupa+keittiö`.
- **Inflected forms**: Kotus gives headwords only. To test a stem against inflected forms, generate them. Either use Voikko's analysis in reverse (check whether a candidate word's BASEFORM/WORDBASES begin with the target lemma), or build a corpus of inflected forms for common lemmas. Explain your method.

## Method (all scripted in `scripts/check-aliases.py`, runnable in CI)
1. **False positives**: for each `*` stem, list every Kotus headword starting with it. For each, use Voikko's WORDBASES to decide whether it is the target lemma (or a compound whose first part is), or an unrelated word (tupa+keittiö, viini+marja, nuuskia, pelikaani…). A stem whose unrelated matches include common words fails. Judge "common" from the list itself (no frequency data); err toward failing. Record the decision per stem in sources.md.
2. **False negatives**: build an owner-name corpus of ≥ 120 realistic Finnish pact names (≥ 20 per habit, plus ≥ 30 names that must match nothing). Include inflection, consonant gradation, compounds and negation: "Ei tupakkaa", "Kaljoitta", "Somepaasto", "Pelitauko", "Ei kännykkää sängyssä", "Raittiusviikko", and the reviewer's list below. Check each name's words with Voikko too, so the expected habit is derived from lemmas, not from your intuition.
3. **Expected results** come from Voikko lemmas: a name should match habit H if any word's lemma (or the first compound part) is a lemma of H's vocabulary. The alias list must make the app's real matcher (`src/lib/library.ts` → `matchLibrary`, run via `npx tsx` or a vitest test) agree with that expectation on the whole corpus. Report precision and recall.
4. **Constraints**: stems ≥ 4 letters; no cross-habit overlap (existing test); ≤ 30 aliases per habit (schema). If 30 isn't enough, report it rather than dropping coverage. The orchestrator can raise the schema limit.

Reviewer findings on 4a7bc8f (hypotheses to verify, not facts): tupak* catches tupakeittiö; social misses somepaasto/somettomuus/somevapaa/some-tauko; gaming misses pelitauko/pelikonsoli/tietokonepelit/nettipelit/mobiilipelit/konsolit/pleikka; raitis catches "raitis ilma"; kalja* misses kaljoja/kaljoitta; jointti* misses jointit; kännyk* misses känny; no veip*/vape* for nicotine; weed/pot catch gardening and plant pots.

## Gate integration
- `scripts/check-aliases.py` exits non-zero on any stem with a failing false-positive verdict, or any corpus mismatch.
- Add it to `scripts/gate.sh` as a step that runs only when python3 + libvoikko are available. When they aren't, print a loud "SKIPPED — install voikko-fi python3-libvoikko" line.
- Add the apt install to `.github/workflows/pact.yml` so CI always runs it.
- Unit tests stay in vitest for the TS matcher on the corpus (no Python needed).

## Report (return only this)
BRANCH / FINAL COMMIT; METHOD (short); PER HABIT: aliases (final list), corpus size, precision/recall before (4a7bc8f) → after; STEMS REJECTED with the Kotus/Voikko evidence; REVIEWER HYPOTHESES confirmed/refuted; GATE/CI changes; TEST + script exit codes; CLAIMS (tagged); OPEN.
Commit per step in your worktree branch. Don't push or merge.
