import { useRef, useState } from "preact/hooks";
import { benefitToForm } from "../lib/benefits";
import { buildPrompt, parseRoundtrip, type RoundtripProblem } from "../lib/roundtrip";
import type { Benefit, Pact } from "../shared/types";
import { BenefitHead } from "./BenefitCard";
import { BenefitForm } from "./BenefitForm";

interface Props {
  pact: Pick<Pact, "mode" | "ruleText" | "lengthDays">;
  name: string;
  /** Ids already in use in this pact's returns (library and typed). */
  takenIds: () => Set<string>;
  onAccept: (b: Benefit) => void;
}

/** "Ask my Claude Project": copy a prompt out, paste the JSON reply back in, review each item, accept what you want. */
export function RoundtripPanel({ pact, name, takenIds, onAccept }: Props) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [pasted, setPasted] = useState("");
  const [error, setError] = useState("");
  const [review, setReview] = useState<Benefit[]>([]);
  const [problems, setProblems] = useState<RoundtripProblem[]>([]);
  const [checked, setChecked] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const fallback = useRef<HTMLTextAreaElement>(null);

  const prompt = () => buildPrompt({ name, mode: pact.mode, ruleText: pact.ruleText, lengthDays: pact.lengthDays });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt());
      setCopyState("copied");
    } catch {
      setCopyState("failed");
      setTimeout(() => {
        fallback.current?.focus();
        fallback.current?.select();
      }, 0);
    }
  };

  const check = () => {
    const taken = takenIds();
    const r = parseRoundtrip(pasted, { lengthDays: pact.lengthDays, takenIds: taken });
    setEditing(null);
    if (!r.ok) {
      setError(r.error);
      setReview([]);
      setProblems([]);
      setChecked(false);
      return;
    }
    setError("");
    setReview(r.valid);
    setProblems(r.problems);
    setChecked(true);
  };

  const editingItem = review.find((b) => b.id === editing);

  return (
    <section class="card" aria-labelledby="rt-h" data-testid="roundtrip">
      <h3 id="rt-h">Ask my Claude Project</h3>
      <p class="muted">
        Copy this prompt into your own Claude Project, then paste its reply below. Nothing is sent from this app.
      </p>
      <button type="button" onClick={() => void copy()}>
        Copy prompt
      </button>
      {copyState === "copied" && (
        <p role="status" class="hint">
          Prompt copied.
        </p>
      )}
      {copyState === "failed" && (
        <div>
          <p role="status" class="warning">
            Copy failed, select and copy
          </p>
          <textarea ref={fallback} readOnly rows={6} aria-label="Prompt to copy" value={prompt()} onFocus={(e) => e.currentTarget.select()} />
        </div>
      )}

      <div class="field">
        <label class="field-label" for="rt-paste">
          Paste the reply (JSON)
        </label>
        <textarea id="rt-paste" rows={5} value={pasted} onInput={(e) => setPasted(e.currentTarget.value)} />
      </div>
      <button type="button" onClick={check}>
        Check
      </button>

      {error && (
        <p role="alert" class="error" data-testid="rt-error">
          {error}
        </p>
      )}

      {checked && (
        <div data-testid="rt-summary">
          <p role="status">
            {review.length} {review.length === 1 ? "item" : "items"} ready to review
            {problems.length > 0 ? `, ${problems.length} could not be used` : ""}.
          </p>
          {problems.map((p) => (
            <div key={p.index} role="alert" class="error" data-testid="rt-problem">
              <p>Item {p.index} cannot be used:</p>
              {p.errors.map((m) => (
                <p key={m}>{m}</p>
              ))}
            </div>
          ))}
        </div>
      )}

      {review.length > 0 && (
        <ul class="plain">
          {review.map((b) => (
            <li key={b.id} class="card" data-testid="rt-item">
              <BenefitHead b={b} />
              <div class="row">
                <button type="button" class="primary" aria-label={`Accept: ${b.text}`} onClick={() => {
                  onAccept(b);
                  setReview(review.filter((x) => x.id !== b.id));
                }}>
                  Accept
                </button>
                <button type="button" aria-label={`Edit: ${b.text}`} onClick={() => setEditing(b.id)}>
                  Edit
                </button>
                <button type="button" aria-label={`Delete: ${b.text}`} onClick={() => setReview(review.filter((x) => x.id !== b.id))}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editingItem && (
        <BenefitForm
          idPrefix="rt-edit"
          title="Edit this return"
          submitLabel="Save changes"
          initial={benefitToForm(editingItem)}
          keepId={editingItem.id}
          onCancel={() => setEditing(null)}
          onSubmit={(b) => {
            setReview(review.map((x) => (x.id === editingItem.id ? { ...b, origin: "roundtrip" as const } : x)));
            setEditing(null);
          }}
        />
      )}
    </section>
  );
}
