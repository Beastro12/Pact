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

/** Idle time after the last keystroke before a typed note is saved by itself. */
const NOTE_IDLE_MS = 800;

// A hard reload can cut an IndexedDB write short, so every keystroke is also kept synchronously in localStorage
// (a per-viewer convenience: an unsent draft). It is applied on the next load and removed once the note is stored.
const draftKey = (pactId: string, benefitId: string, date: string) => `pact:note-draft:${pactId}:${benefitId}:${date}`;
function readDraft(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeDraft(key: string, text: string | null): void {
  try {
    if (text === null) localStorage.removeItem(key);
    else localStorage.setItem(key, text);
  } catch {
    // storage blocked: the debounce, blur, unmount and page-hide saves still apply
  }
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
  const key = draftKey(pactId, benefit.id, date);
  const markEdited = (on: boolean) => {
    editedRef.current = on;
    setEdited(on);
    if (!on) writeDraft(key, null);
  };

  // What is stored wins when it changes from elsewhere (the other screen, a reload), unless the owner is mid-edit.
  useEffect(() => {
    if (!editedRef.current) {
      noteRef.current = info?.note ?? "";
      setNote(noteRef.current);
    }
  }, [info?.note, info === undefined]);

  // A draft left by a reload or a closed app: put it back and let autosave store it.
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || info === undefined) return; // only a ticked, stored benefit has a note field
    restored.current = true;
    const draft = readDraft(key);
    if (draft === null || draft === (info.note ?? "") || editedRef.current) {
      if (draft !== null && draft === (info.note ?? "")) writeDraft(key, null);
      return;
    }
    noteRef.current = draft;
    setNote(draft);
    markEdited(true);
    writeDraft(key, draft);
    timer.current = setTimeout(autosave, 0);
  }, [info === undefined]);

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

  // Autosave (the owner's words: a typed note must never be lost by leaving the screen). Values are read from
  // refs, so work started from a timer, an unmount or a page event always uses the latest text.
  const live = useRef({ pactId, benefitId: benefit.id, date, ticked: false });
  live.current = { pactId, benefitId: benefit.id, date, ticked };
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  /** Saves the typed note if the box is ticked and the text is not stored yet. Shows "Saved". */
  const autosave = () => {
    clearTimeout(timer.current);
    const l = live.current;
    if (!editedRef.current || !l.ticked) return;
    const text = noteRef.current;
    void run(() => setNoticed(l.date, l.pactId, l.benefitId, text), text);
  };

  /** Same write with no screen state, for unmount and page-hide, when the component may be gone. */
  const flush = () => {
    clearTimeout(timer.current);
    const l = live.current;
    if (!editedRef.current || !l.ticked) return;
    setNoticed(l.date, l.pactId, l.benefitId, noteRef.current).catch(() => {});
  };

  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") flushRef.current();
    };
    const onPageHide = () => flushRef.current();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
      flushRef.current(); // leaving the screen
    };
  }, []);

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
                writeDraft(key, ev.currentTarget.value);
                setNote(ev.currentTarget.value);
                markEdited(true);
                setStatus(null);
                clearTimeout(timer.current);
                timer.current = setTimeout(autosave, NOTE_IDLE_MS);
              }}
              onBlur={autosave}
            />
            <button type="button" disabled={busy} onClick={() => void run(() => setNoticed(date, pactId, benefit.id, note), note)}>
              Save note
            </button>
          </div>
        </div>
      )}
      {edited && <p class="hint">Note not saved yet. It saves by itself, or tap Save note.</p>}
      {status && (
        <p role="status" class={status.kind === "ok" ? "status ok" : "error"}>
          {status.text}
        </p>
      )}
    </div>
  );
}
