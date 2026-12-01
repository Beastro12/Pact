import { useEffect, useRef, useState } from "preact/hooks";
import { SupportLines } from "../components/Badge";
import { createDraft, getMeta, listPacts, lockPact, setMeta, updateDraft } from "../data/db";
import { NOT_MEDICAL_ADVICE, contractSentence } from "../lib/contract";
import { helsinkiDate } from "../lib/dates";
import { isAlcoholPact, isNicotinePact, nicotineSupport } from "../lib/library";
import { navigate } from "../router";
import { ReturnsStep, type ReturnsValue } from "./ReturnsStep";
import { PACT_LENGTH_DEFAULT, PACT_LENGTH_MAX, PACT_LENGTH_MIN, type Pact, type PactMode } from "../shared/types";

const STEPS = ["Name", "Mode", "Why", "Returns", "Length", "Start", "Review"] as const;
const RETURNS = 3;
export const ALCOHOL_GUARD =
  "If you drink heavily every day, stopping suddenly can cause dangerous withdrawal, including seizures. Talk to a doctor before you start.";
const REVIEW = STEPS.length - 1;

interface Props {
  draftId?: string;
}

export function NewPact({ draftId }: Props) {
  const [loading, setLoading] = useState(draftId !== undefined);
  const [loadFailed, setLoadFailed] = useState(false);
  const [pact, setPact] = useState<Pact | undefined>();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [mode, setMode] = useState<PactMode>("abstain");
  const [rule, setRule] = useState("");
  const [why, setWhy] = useState("");
  const [length, setLength] = useState(String(PACT_LENGTH_DEFAULT));
  const [start, setStart] = useState(() => helsinkiDate());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [guardRead, setGuardRead] = useState(false);
  const [returnsVisited, setReturnsVisited] = useState(false);
  const returnsValue = useRef<ReturnsValue | undefined>(undefined);

  // Resume a saved draft.
  useEffect(() => {
    if (!draftId) return;
    void (async () => {
      let found: Pact | undefined;
      try {
        found = (await listPacts()).find((p) => p.id === draftId);
      } catch {
        setLoadFailed(true);
        setLoading(false);
        return;
      }
      if (!found || found.status !== "draft") {
        navigate("/pacts");
        return;
      }
      setPact(found);
      setName(found.name);
      setMode(found.mode);
      setRule(found.ruleText);
      setWhy(found.why);
      setLength(String(found.lengthDays));
      setStart(found.startDate);
      let saved: number | undefined;
      try {
        saved = await getMeta<number>(`wizardStep:${found.id}`);
      } catch {
        saved = undefined; // the draft itself loaded; start it from the first step
      }
      const resumeAt = typeof saved === "number" && saved >= 0 && saved <= REVIEW ? saved : 0;
      setReturnsVisited(resumeAt > RETURNS);
      setStep(resumeAt);
      setLoading(false);
    })();
  }, [draftId]);

  if (loadFailed) {
    return (
      <section>
        <h1>New pact</h1>
        <p role="alert" class="error">
          Could not load this draft. Close the app and open it again. If it keeps happening, your phone may be blocking storage.
        </p>
      </section>
    );
  }
  if (loading) return <p class="muted">Loading</p>;

  const lengthNumber = Number(length);
  const guard = pact ? isAlcoholPact(pact) : false;
  const nicotine = pact ? isNicotinePact(pact) : false;

  /** Validates the current step. Returns an error message in plain language, or "" when fine. */
  const check = (): string => {
    if (step === 0 && name.trim().length === 0) return "Give the pact a name, for example Phone or Coffee.";
    if (step === 0 && name.trim().length > 80) return "Keep the name under 80 characters.";
    if (step === 1 && mode === "limit" && rule.trim().length === 0) {
      return "Write the rule you will keep, for example: two cups of coffee a day, none after noon.";
    }
    if (step === RETURNS && returnsValue.current?.error) return returnsValue.current.error;
    if (step === 4 && !(Number.isInteger(lengthNumber) && lengthNumber >= PACT_LENGTH_MIN && lengthNumber <= PACT_LENGTH_MAX)) {
      return `Pick a length from ${PACT_LENGTH_MIN} to ${PACT_LENGTH_MAX} days.`;
    }
    if (step === 5 && !/^\d{4}-\d{2}-\d{2}$/.test(start)) return "Pick a start date.";
    return "";
  };

  const persistStep = async (current: Pact | undefined): Promise<Pact> => {
    if (step === 0) {
      if (!current) {
        return createDraft({
          name: name.trim(),
          mode: "abstain",
          ruleText: "",
          why: "",
          lengthDays: PACT_LENGTH_DEFAULT,
          startDate: helsinkiDate(),
        });
      }
      return updateDraft(current.id, { name: name.trim() });
    }
    if (!current) throw new Error("Start with the name.");
    if (step === 1) return updateDraft(current.id, { mode, ruleText: mode === "limit" ? rule.trim() : "" });
    if (step === 2) return updateDraft(current.id, { why: why.trim() });
    if (step === RETURNS) {
      const v = returnsValue.current;
      if (!v) return current;
      const money = v.returns.some((b) => b.amountFormula);
      setReturnsVisited(true);
      return updateDraft(current.id, {
        returns: v.returns,
        libraryKey: v.libraryKey,
        dailySpendEur: money ? v.dailySpendEur : null,
      });
    }
    if (step === 4) return updateDraft(current.id, { lengthDays: lengthNumber });
    if (step === 5) return updateDraft(current.id, { startDate: start });
    return current;
  };

  const goNext = async () => {
    const problem = check();
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      const saved = await persistStep(pact);
      setPact(saved);
      await setMeta(`wizardStep:${saved.id}`, step + 1);
      setStep(step + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save this step.");
    } finally {
      setBusy(false);
    }
  };

  const goBack = () => {
    setError("");
    setStep(Math.max(0, step - 1));
  };

  const lock = async () => {
    if (!pact) return;
    setBusy(true);
    setError("");
    try {
      await lockPact(pact.id, { alcoholGuardAcknowledged: guardRead });
      navigate("/today");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not lock this pact.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section>
      <h1>New pact</h1>
      <p class="muted" aria-label="Progress">
        Step {step + 1} of {STEPS.length}: {STEPS[step]}
      </p>

      {step === 0 && (
        <div class="field">
          <label class="field-label" for="np-name">
            Name
          </label>
          <input id="np-name" type="text" maxLength={80} value={name} onInput={(e) => setName(e.currentTarget.value)} />
          <p class="hint">What are you giving up or limiting? One or two words.</p>
        </div>
      )}

      {step === 1 && (
        <div class="field">
          <span class="field-label" id="np-mode">
            How strict is it?
          </span>
          <div class="choices" role="radiogroup" aria-labelledby="np-mode">
            <button type="button" role="radio" aria-checked={mode === "abstain"} class={mode === "abstain" ? "choice on" : "choice"} onClick={() => setMode("abstain")}>
              Abstain: none at all
            </button>
            <button type="button" role="radio" aria-checked={mode === "limit"} class={mode === "limit" ? "choice on" : "choice"} onClick={() => setMode("limit")}>
              Limit: stay within a rule
            </button>
          </div>
          {mode === "limit" && (
            <div class="field">
              <label class="field-label" for="np-rule">
                Rule
              </label>
              <input id="np-rule" type="text" maxLength={300} value={rule} onInput={(e) => setRule(e.currentTarget.value)} />
              <p class="hint">Written so you can tell at the end of the day whether you kept it.</p>
            </div>
          )}
        </div>
      )}

      {step === 2 && (
        <div class="field">
          <label class="field-label" for="np-why">
            Why
          </label>
          <textarea id="np-why" rows={5} maxLength={2000} value={why} onInput={(e) => setWhy(e.currentTarget.value)} />
          <p class="hint">Optional, but this is the sentence you will want to read on a bad day.</p>
        </div>
      )}

      {step === RETURNS && pact && (
        <ReturnsStep
          pact={pact}
          name={name.trim()}
          visited={returnsVisited}
          onChange={(v) => {
            returnsValue.current = v;
          }}
        />
      )}

      {step === 4 && (
        <div class="field">
          <label class="field-label" for="np-length">
            Length in days
          </label>
          <input
            id="np-length"
            type="number"
            inputMode="numeric"
            min={PACT_LENGTH_MIN}
            max={PACT_LENGTH_MAX}
            value={length}
            onInput={(e) => setLength(e.currentTarget.value)}
          />
          <p class="hint">
            From {PACT_LENGTH_MIN} to {PACT_LENGTH_MAX}.
          </p>
        </div>
      )}

      {step === 5 && (
        <div class="field">
          <label class="field-label" for="np-start">
            Start date
          </label>
          <input id="np-start" type="date" value={start} onInput={(e) => setStart(e.currentTarget.value)} />
          <p class="hint">Day 1 is this date (Helsinki time).</p>
        </div>
      )}

      {step === REVIEW && pact && (
        <div>
          <p class="muted">Read it out loud. Locking sets the rule: after this the rule, length and returns change only by a dated amendment.</p>
          <blockquote class="contract" data-testid="contract-sentence">
            {contractSentence(pact)}
          </blockquote>
          <p class="disclaimer">{NOT_MEDICAL_ADVICE}</p>
          {guard && (
            <div class="card warn">
              <p>{ALCOHOL_GUARD}</p>
              <label class="check">
                <input type="checkbox" checked={guardRead} onChange={(e) => setGuardRead(e.currentTarget.checked)} />
                <span>I've read this</span>
              </label>
            </div>
          )}
          {nicotine && <SupportLines lines={nicotineSupport()} />}
          <button type="button" class="primary" disabled={busy || (guard && !guardRead)} onClick={() => void lock()}>
            Lock in
          </button>
        </div>
      )}

      {error && (
        <p role="alert" class="error">
          {error}
        </p>
      )}

      <div class="row">
        {step > 0 && (
          <button type="button" onClick={goBack}>
            Back
          </button>
        )}
        {step < REVIEW && (
          <button type="button" class="primary" disabled={busy} onClick={() => void goNext()}>
            Next
          </button>
        )}
      </div>
    </section>
  );
}
