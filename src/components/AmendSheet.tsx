import { useState } from "preact/hooks";
import { amendPact } from "../data/db";
import { MIN_REASON_LENGTH, planAmendment, type AmendChange } from "../lib/amend";
import { benefitToForm } from "../lib/benefits";
import { PACT_LENGTH_MAX, PACT_LENGTH_MIN, type Benefit, type Pact } from "../shared/types";
import { BenefitForm } from "./BenefitForm";

type Kind = "" | "rule" | "add" | "remove" | "edit" | "length" | "spend";

interface Props {
  pact: Pact;
  onSaved: () => void | Promise<void>;
  onCancel: () => void;
}

/** The change the sheet currently describes, or null while it is incomplete. */
function buildChange(pact: Pact, s: { kind: Kind; rule: string; pending: Benefit | null; benefitId: string; length: string; spend: string }): AmendChange | null {
  switch (s.kind) {
    case "rule":
      return s.rule.trim() ? { ruleText: s.rule } : null;
    case "add":
      return s.pending ? { returns: [...pact.returns, s.pending] } : null;
    case "remove":
      return s.benefitId ? { returns: pact.returns.filter((b) => b.id !== s.benefitId) } : null;
    case "edit":
      return s.pending && s.benefitId ? { returns: pact.returns.map((b) => (b.id === s.benefitId ? s.pending! : b)) } : null;
    case "length": {
      const n = Number(s.length);
      return s.length.trim() !== "" && Number.isInteger(n) ? { lengthDays: n } : null;
    }
    case "spend": {
      if (s.spend.trim() === "") return { dailySpendEur: null };
      const n = Number(s.spend.replace(",", "."));
      return Number.isFinite(n) ? { dailySpendEur: n } : null;
    }
    default:
      return null;
  }
}

/** Amend a locked pact (D-015): pick what to change, change it, give a reason, check the diff, save. */
export function AmendSheet({ pact, onSaved, onCancel }: Props) {
  const [kind, setKind] = useState<Kind>("");
  const [rule, setRule] = useState(pact.ruleText);
  const [pending, setPending] = useState<Benefit | null>(null);
  const [benefitId, setBenefitId] = useState("");
  const [length, setLength] = useState(String(pact.lengthDays));
  const [spend, setSpend] = useState(pact.dailySpendEur !== undefined ? String(pact.dailySpendEur) : "");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const change = buildChange(pact, { kind, rule, pending, benefitId, length, spend });
  let diff = "";
  let problem = "";
  if (change) {
    try {
      diff = planAmendment(pact, change, new Date()).diff;
    } catch (e) {
      problem = e instanceof Error ? e.message : "This change is not allowed.";
    }
  }

  const choose = (k: Kind) => {
    setKind(k);
    setPending(null);
    setBenefitId("");
    setError("");
  };

  const save = async () => {
    setError("");
    if (!change || !diff) {
      setError(problem || "Choose what to change and make the change first.");
      return;
    }
    if (reason.trim().length < MIN_REASON_LENGTH) {
      setError(`Write a reason for this change (at least ${MIN_REASON_LENGTH} characters).`);
      return;
    }
    setBusy(true);
    try {
      await amendPact(pact.id, change, reason);
      await onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the amendment.");
      setBusy(false);
    }
  };

  const chosen = pact.returns.find((b) => b.id === benefitId);

  return (
    <section class="card" aria-label="Amend pact">
      <h2>Amend pact</h2>
      <p class="muted">A locked pact changes only by a dated amendment with a reason. The name, start date and mode never change.</p>

      <div class="field">
        <label class="field-label" for="am-kind">
          What do you want to change?
        </label>
        <select id="am-kind" value={kind} onChange={(e) => choose(e.currentTarget.value as Kind)}>
          <option value="" disabled>
            Choose
          </option>
          <option value="rule">{pact.mode === "limit" ? "The rule" : "Rule details (optional)"}</option>
          <option value="add">Add a benefit</option>
          <option value="remove">Remove a benefit</option>
          <option value="edit">Edit a benefit</option>
          <option value="length">The length</option>
          <option value="spend">Daily spend</option>
        </select>
      </div>

      {kind === "rule" && (
        <div class="field">
          <label class="field-label" for="am-rule">
            New rule
          </label>
          <input id="am-rule" type="text" maxLength={300} value={rule} onInput={(e) => setRule(e.currentTarget.value)} />
        </div>
      )}

      {kind === "add" && !pending && (
        <BenefitForm idPrefix="am-add" title="Add a benefit" submitLabel="Use this benefit" onSubmit={setPending} onCancel={() => choose("")} />
      )}

      {(kind === "remove" || kind === "edit") && (
        <div class="field">
          <label class="field-label" for="am-benefit">
            Which benefit
          </label>
          <select
            id="am-benefit"
            value={benefitId}
            onChange={(e) => {
              setBenefitId(e.currentTarget.value);
              setPending(null);
            }}
          >
            <option value="" disabled>
              Choose
            </option>
            {pact.returns.map((b) => (
              <option key={b.id} value={b.id}>
                {b.text}
              </option>
            ))}
          </select>
        </div>
      )}

      {kind === "edit" && chosen && !pending && (
        <BenefitForm
          key={chosen.id}
          idPrefix="am-edit"
          title="Edit this benefit"
          submitLabel="Use these changes"
          initial={benefitToForm(chosen)}
          keepId={chosen.id}
          onSubmit={setPending}
          onCancel={() => setBenefitId("")}
        />
      )}

      {(kind === "add" || kind === "edit") && pending && (
        <p>
          Ready: {pending.text}{" "}
          <button type="button" class="link" onClick={() => setPending(null)}>
            Change it
          </button>
        </p>
      )}

      {kind === "length" && (
        <div class="field">
          <label class="field-label" for="am-length">
            New length in days
          </label>
          <input
            id="am-length"
            type="number"
            inputMode="numeric"
            min={PACT_LENGTH_MIN}
            max={PACT_LENGTH_MAX}
            value={length}
            onInput={(e) => setLength(e.currentTarget.value)}
          />
          <p class="hint">
            From {PACT_LENGTH_MIN} to {PACT_LENGTH_MAX}, and never below today's day number.
          </p>
        </div>
      )}

      {kind === "spend" && (
        <div class="field">
          <label class="field-label" for="am-spend">
            Daily spend in euros
          </label>
          <input id="am-spend" type="text" inputMode="decimal" value={spend} onInput={(e) => setSpend(e.currentTarget.value)} />
          <p class="hint">Leave empty to clear it.</p>
        </div>
      )}

      {kind !== "" && (
        <>
          {diff ? (
            <div data-testid="amend-diff" class="diff">
              {diff}
            </div>
          ) : (
            problem && <p class="muted">{problem}</p>
          )}
          <div class="field">
            <label class="field-label" for="am-reason">
              Reason for this change
            </label>
            <textarea id="am-reason" rows={3} maxLength={1000} value={reason} onInput={(e) => setReason(e.currentTarget.value)} />
          </div>
        </>
      )}

      {error && (
        <p role="alert" class="error">
          {error}
        </p>
      )}
      <div class="row">
        <button type="button" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="button" class="primary" onClick={() => void save()} disabled={busy || kind === ""}>
          Save amendment
        </button>
      </div>
    </section>
  );
}
