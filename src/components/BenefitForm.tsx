import { useState } from "preact/hooks";
import { DIMENSION_LABEL, EMPTY_BENEFIT_FORM, parseCustomBenefit, type CustomBenefitForm } from "../lib/benefits";
import { CLAIM_TAGS, DIMENSIONS, type Benefit } from "../shared/types";

interface Props {
  title: string;
  submitLabel: string;
  /** Prefill (editing a benefit). */
  initial?: CustomBenefitForm;
  /** Keep this id (editing a benefit). */
  keepId?: string;
  onSubmit: (b: Benefit) => void;
  onCancel: () => void;
}

/** The add-your-own benefit form (Phase 2), shared by the New pact wizard and the amendment sheet. The schema judges. */
export function BenefitForm({ title, submitLabel, initial, keepId, onSubmit, onCancel }: Props) {
  const [form, setForm] = useState<CustomBenefitForm>(initial ?? EMPTY_BENEFIT_FORM);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const set = <K extends keyof CustomBenefitForm>(k: K, v: CustomBenefitForm[K]) => setForm({ ...form, [k]: v });
  const submit = () => {
    const r = parseCustomBenefit(form, keepId);
    if (!r.ok) {
      setFormErrors(r.errors);
      return;
    }
    setFormErrors([]);
    onSubmit(r.benefit);
  };
  return (
    <div class="card">
      <h3>{title}</h3>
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
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" class="primary" onClick={submit}>
          {submitLabel}
        </button>
      </div>
    </div>
  );
}
