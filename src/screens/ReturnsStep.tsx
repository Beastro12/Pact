import { useEffect, useMemo, useState } from "preact/hooks";
import { BenefitHead } from "../components/BenefitCard";
import { DIMENSION_LABEL, parseCustomBenefit, type CustomBenefitForm } from "../lib/benefits";
import { MIN_COVERED_DIMENSIONS, dimensionCoverage, library, matchLibrary } from "../lib/library";
import { CLAIM_TAGS, DIMENSIONS, type Benefit, type LibraryKey, type Pact } from "../shared/types";

export interface ReturnsValue {
  returns: Benefit[];
  libraryKey: LibraryKey | null;
  /** Euros per day, null when blank or not needed. NaN-free: invalid input is reported through `error`. */
  dailySpendEur: number | null;
  /** Plain-language reason Next must wait, or "". */
  error: string;
}

interface Props {
  pact: Pact;
  name: string;
  /** True when the owner has already been through this step for this draft. */
  visited: boolean;
  onChange: (v: ReturnsValue) => void;
}

const EMPTY_FORM: CustomBenefitForm = {
  dimension: "mood",
  text: "",
  start: "1",
  end: "7",
  tag: "P",
  sourceTitle: "",
  sourceUrl: "",
  howItFeels: "",
  lookFor: "",
  helpIt: "",
  whatItAdds: "",
  money: false,
};

type Choice = LibraryKey | "none" | undefined;

export function ReturnsStep({ pact, name, visited, onChange }: Props) {
  const match = useMemo(() => matchLibrary(name), [name]);

  const initialChoice = (): Choice => {
    if (pact.libraryKey && library.entries[pact.libraryKey]) return pact.libraryKey;
    if (visited) return "none";
    if (match.kind === "one") return match.key;
    return undefined; // none: nothing to choose; many: the owner chooses
  };
  const [choice, setChoice] = useState<Choice>(initialChoice);
  const entry = choice && choice !== "none" ? library.entries[choice] : undefined;
  const libraryIds = new Set(entry?.benefits.map((b) => b.id) ?? []);

  // Benefits the owner typed in (or kept from an earlier visit) that are not from the library entry.
  const [custom, setCustom] = useState<Benefit[]>(() => {
    const ownEntry = initialChoice();
    const ids = new Set(
      (ownEntry && ownEntry !== "none" ? library.entries[ownEntry]?.benefits : undefined)?.map((b) => b.id) ?? [],
    );
    return pact.returns.filter((b) => !ids.has(b.id));
  });
  const [excluded, setExcluded] = useState<Set<string>>(() => {
    const first = initialChoice();
    const firstEntry = first && first !== "none" ? library.entries[first] : undefined;
    if (!visited || !firstEntry) return new Set();
    const kept = new Set(pact.returns.map((b) => b.id));
    return new Set(firstEntry.benefits.filter((b) => !kept.has(b.id)).map((b) => b.id));
  });
  const [spend, setSpend] = useState(pact.dailySpendEur !== undefined ? String(pact.dailySpendEur) : "");
  const [form, setForm] = useState<CustomBenefitForm>(EMPTY_FORM);
  const [formOpen, setFormOpen] = useState(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);

  const candidates: Benefit[] = [...(entry?.benefits ?? []), ...custom];
  const selected = candidates.filter((b) => !excluded.has(b.id));
  const hasMoney = selected.some((b) => b.amountFormula);

  let spendValue: number | null = null;
  let spendError = "";
  if (hasMoney && spend.trim() !== "") {
    const n = Number(spend.replace(",", "."));
    if (Number.isFinite(n) && n >= 0 && n <= 10000) spendValue = n;
    else spendError = "Write the euros per day as a number from 0 to 10000, or leave it empty.";
  }
  const pending = match.kind === "many" && choice === undefined;
  const error = pending ? "Pick which habit this is, or choose None." : spendError;

  useEffect(() => {
    onChange({
      returns: selected,
      libraryKey: choice && choice !== "none" ? choice : null,
      dailySpendEur: spendValue,
      error,
    });
  }, [choice, custom, excluded, spend]);

  const choose = (c: Choice) => {
    setChoice(c);
    setExcluded(new Set());
  };
  const toggle = (id: string) => {
    const next = new Set(excluded);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExcluded(next);
  };

  const addOwn = () => {
    const r = parseCustomBenefit(form);
    if (!r.ok) {
      setFormErrors(r.errors);
      return;
    }
    setFormErrors([]);
    setCustom([...custom, r.benefit]);
    setForm(EMPTY_FORM);
    setFormOpen(false);
  };
  const set = <K extends keyof CustomBenefitForm>(k: K, v: CustomBenefitForm[K]) => setForm({ ...form, [k]: v });

  const coverage = dimensionCoverage(selected);

  return (
    <div>
      <h2>Returns</h2>
      <p class="muted">What do you expect to get back for these days? Each one has a tag that says how sure it is.</p>

      {match.kind === "many" && (
        <div class="field">
          <span class="field-label" id="np-which">
            Which of these fits?
          </span>
          <div class="choices" role="radiogroup" aria-labelledby="np-which">
            {match.keys.map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={choice === k}
                class={choice === k ? "choice on" : "choice"}
                onClick={() => choose(k)}
              >
                {library.entries[k]?.name ?? k}
              </button>
            ))}
            <button
              type="button"
              role="radio"
              aria-checked={choice === "none"}
              class={choice === "none" ? "choice on" : "choice"}
              onClick={() => choose("none")}
            >
              None, I'll add my own
            </button>
          </div>
        </div>
      )}

      {candidates.length > 0 && (
        <ul class="plain">
          {candidates.map((b) => {
            const off = excluded.has(b.id);
            return (
              <li key={b.id} class={off ? "card off" : "card"} data-testid="return-card" data-removed={off ? "true" : "false"}>
                <BenefitHead b={b} />
                <button
                  type="button"
                  aria-label={`${off ? "Add back" : "Remove"}: ${b.text}`}
                  onClick={() => (libraryIds.has(b.id) ? toggle(b.id) : setCustom(custom.filter((c) => c.id !== b.id)))}
                >
                  {off ? "Add back" : "Remove"}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {!pending && !formOpen && (
        <button type="button" onClick={() => setFormOpen(true)}>
          Add your own
        </button>
      )}

      {formOpen && (
        <div class="card">
          <h3>Add your own return</h3>
          <div class="field">
            <label class="field-label" for="rb-text">
              What you expect
            </label>
            <input id="rb-text" type="text" maxLength={300} value={form.text} onInput={(e) => set("text", e.currentTarget.value)} />
          </div>
          <div class="field">
            <label class="field-label" for="rb-dim">
              Area of life
            </label>
            <select id="rb-dim" value={form.dimension} onChange={(e) => set("dimension", e.currentTarget.value as CustomBenefitForm["dimension"])}>
              {DIMENSIONS.map((d) => (
                <option key={d} value={d}>
                  {DIMENSION_LABEL[d]}
                </option>
              ))}
            </select>
          </div>
          <div class="two">
            <div class="field">
              <label class="field-label" for="rb-start">
                Starts on day
              </label>
              <input id="rb-start" type="number" inputMode="numeric" min={1} max={365} value={form.start} onInput={(e) => set("start", e.currentTarget.value)} />
            </div>
            <div class="field">
              <label class="field-label" for="rb-end">
                Ends on day
              </label>
              <input id="rb-end" type="number" inputMode="numeric" min={1} max={365} value={form.end} onInput={(e) => set("end", e.currentTarget.value)} />
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="rb-tag">
              Claim tag
            </label>
            <select id="rb-tag" value={form.tag} onChange={(e) => set("tag", e.currentTarget.value as CustomBenefitForm["tag"])}>
              {CLAIM_TAGS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <p class="hint">VER: checked against a source. INF: you concluded it. UNV: not confirmed. P: you said it.</p>
          </div>
          <div class="field">
            <label class="field-label" for="rb-st">
              Source title
            </label>
            <input id="rb-st" type="text" maxLength={300} value={form.sourceTitle} onInput={(e) => set("sourceTitle", e.currentTarget.value)} />
          </div>
          <div class="field">
            <label class="field-label" for="rb-su">
              Source link (https://)
            </label>
            <input id="rb-su" type="text" inputMode="url" autoCapitalize="none" value={form.sourceUrl} onInput={(e) => set("sourceUrl", e.currentTarget.value)} />
          </div>
          {(
            [
              ["howItFeels", "How it feels", "rb-f"],
              ["lookFor", "What to look for", "rb-l"],
              ["helpIt", "How to help it show up", "rb-h"],
              ["whatItAdds", "What it adds", "rb-a"],
            ] as const
          ).map(([k, label, id]) => (
            <div class="field" key={k}>
              <label class="field-label" for={id}>
                {label}
              </label>
              <textarea id={id} rows={2} maxLength={600} value={form[k]} onInput={(e) => set(k, e.currentTarget.value)} />
            </div>
          ))}
          <label class="check">
            <input type="checkbox" checked={form.money} onChange={(e) => set("money", e.currentTarget.checked)} />
            <span>This is about money kept (daily spend times days)</span>
          </label>
          {formErrors.length > 0 && (
            <div role="alert" class="error">
              {formErrors.map((m) => (
                <p key={m}>{m}</p>
              ))}
            </div>
          )}
          <div class="row">
            <button type="button" onClick={() => setFormOpen(false)}>
              Cancel
            </button>
            <button type="button" class="primary" onClick={addOwn}>
              Add this return
            </button>
          </div>
        </div>
      )}

      {hasMoney && (
        <div class="field">
          <label class="field-label" for="np-spend">
            Roughly what does this habit cost you per day, in euros? Include things it leads you to buy.
          </label>
          <input id="np-spend" type="text" inputMode="decimal" value={spend} onInput={(e) => setSpend(e.currentTarget.value)} />
          <p class="hint">Used only to show money kept. Stays on this phone.</p>
        </div>
      )}

      {!pending && coverage.covered.length < MIN_COVERED_DIMENSIONS && (
        <p class="warning" data-testid="coverage-warning" role="note">
          Your returns cover only {coverage.covered.length} of {DIMENSIONS.length} areas of life. Missing:{" "}
          {coverage.missing.map((d) => DIMENSION_LABEL[d]).join(", ")}. You can still lock in.
        </p>
      )}
    </div>
  );
}
