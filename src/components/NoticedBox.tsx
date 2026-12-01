import { useEffect, useRef, useState } from "preact/hooks";
import { clearNoticed, setNoticed, type NoticedInfo } from "../data/db";
import type { Benefit, Pact } from "../shared/types";

interface Props {
  pactId: string;
  benefit: Pick<Benefit, "id" | "windowStartDay">;
  /** Pact day N on `date` (0 or less: the pact has not started). */
  day: number;
  /** The Helsinki day a new tick is stored under. */
  date: string;
  info: NoticedInfo | undefined;
  /** The pact's status. Only active and done pacts can have benefits noticed. */
  pactStatus?: Pact["status"];
  /** Called after every successful write, so the screen can re-read what is stored. */
  onChanged: () => void | Promise<void>;
}

/** "Noticed" checkbox plus an optional one-line note. Ticking is allowed once the benefit's window has opened. */
export function NoticedBox({ pactId, benefit, day, date, info, pactStatus = "active", onChanged }: Props) {
  const [note, setNote] = useState(info?.note ?? "");
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  /** The box shows what was just chosen until the write finishes; then storage (`info`) decides again. */
  const [pending, setPending] = useState<boolean | null>(null);

  /** The owner has typed a note that is not stored yet. Storage must not overwrite it when the tick arrives. */
  const [edited, setEdited] = useState(false);
  const editedRef = useRef(false);
  /** What the field shows right now, readable inside async work. */
  const noteRef = useRef(info?.note ?? "");
  const markEdited = (on: boolean) => {
    editedRef.current = on;
    setEdited(on);
  };

  // What is stored wins when it changes from elsewhere (the other screen, a reload), unless the owner is mid-edit.
  useEffect(() => {
    if (!editedRef.current) {
      noteRef.current = info?.note ?? "";
      setNote(noteRef.current);
    }
  }, [info?.note, info === undefined]);

  const pactOpen = pactStatus === "active" || pactStatus === "done";
  const opened = day >= benefit.windowStartDay;
  const ticked = pending ?? info !== undefined;

  /** `stored`: the note text this write stores. The field counts as saved only if it still shows that text afterwards. */
  const run = async (work: () => Promise<void>, stored?: string) => {
    setBusy(true);
    try {
      await work();
      if (stored !== undefined && noteRef.current === stored) markEdited(false);
      await onChanged();
      setStatus({ kind: "ok", text: "Saved" });
    } catch (e) {
      setStatus({ kind: "error", text: e instanceof Error ? e.message : "Could not save." });
    } finally {
      setPending(null);
      setBusy(false);
    }
  };

  const toggle = (on: boolean) => {
    setPending(on);
    if (!on) markEdited(false);
    return run(() => (on ? setNoticed(date, pactId, benefit.id, note) : clearNoticed(pactId, benefit.id)), on ? note : undefined);
  };

  return (
    <div class="noticed">
      <label class="check">
        <input
          type="checkbox"
          checked={ticked}
          disabled={!pactOpen || (!opened && !ticked) || busy}
          onChange={(ev) => void toggle(ev.currentTarget.checked)}
        />
        <span>Noticed</span>
      </label>
      {!pactOpen && <p class="hint">This pact is {pactStatus}</p>}
      {pactOpen && !opened && !ticked && <p class="hint">Opens on day {benefit.windowStartDay}</p>}
      {ticked && (
        <div class="field">
          <label class="field-label" for={`note-${pactId}-${benefit.id}`}>
            Note (optional)
          </label>
          <div class="row">
            <input
              id={`note-${pactId}-${benefit.id}`}
              type="text"
              maxLength={2000}
              value={note}
              onInput={(ev) => {
                noteRef.current = ev.currentTarget.value;
                setNote(ev.currentTarget.value);
                markEdited(true);
                setStatus(null);
              }}
            />
            <button type="button" disabled={busy} onClick={() => void run(() => setNoticed(date, pactId, benefit.id, note), note)}>
              Save note
            </button>
          </div>
        </div>
      )}
      {edited && <p class="hint">Note not saved yet. Tap Save note.</p>}
      {status && (
        <p role="status" class={status.kind === "ok" ? "status ok" : "error"}>
          {status.text}
        </p>
      )}
    </div>
  );
}
