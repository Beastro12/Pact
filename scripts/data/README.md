# Data for scripts/check-aliases.py

## kotus-kaikkisanat.txt
- What: the Kotus *nykysuomen sanalista* (Kotimaisten kielten keskus, Institute for the Languages of Finland) as a plain list of headwords, one per line. 93,086 lines: the original list has 94,110 records; this copy drops the suffix entries (e.g. `-aatteinen`) and duplicate homonyms.
- Source: https://raw.githubusercontent.com/hugovk/everyfinnishword/master/kaikkisanat.txt (repository hugovk/everyfinnishword, built from the Kotus XML `kotus-sanalista_v1.xml`; original at http://kaino.kotus.fi/sanat/nykysuomi/).
- Downloaded: 1 Dec 2026. SHA-256 `8bad281ebb184dbddec9113e7af5e9bf21c05505d10d2484ec523a556a7b5db8`. The file starts with a UTF-8 byte-order mark; the script strips it.
- Licence (quoted from the source README): "Files are licensed under GNU LGPL (Lesser General Public License), EUPL v.1.1 (European Union Public Licence) and CC Attribution 3.0 Unported." Attribution: Kotimaisten kielten keskus, Nykysuomen sanalista.

## alias-vocabulary.json
Per habit: the Finnish lemmas (as Voikko gives them in BASEFORM and WORDBASES) that name the habit, compound lemma sequences, multi-word lemma phrases, stems for words Voikko does not know (slang, brands; UNV, no dictionary has them), English words for English names, and `notAbout`: Kotus compounds that contain a habit lemma but are not about the habit (INF, see docs/sources.md "Finnish aliases").

## alias-corpus.json
Owner-style pact names with the habits each should match. `scripts/check-aliases.py` derives the habits from Voikko and fails when they differ from `expect`; `tests/unit/library-content.test.ts` runs the app's matcher on the same names.
