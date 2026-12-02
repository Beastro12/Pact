import { useEffect, useRef, useState } from "preact/hooks";
import { clearNoticed, setNoticed, type NoticedInfo } from "../data/db";
import { MAX_NOTE_LENGTH, draftKey, draftToRestore, readDraft, writeDraft } from "../lib/noteDraft";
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

/**
 * "Noticed" checkbox plus an optional one-line note. Ticking is allowed once the benefit's window has opened.
 *
 * A typed note is never lost: it is saved after an idle pause, on blur, when the screen is left (unmount), and when
 * the page is hidden. Each keystroke is also kept as a draft in localStorage, keyed by (pact, benefit) with the stored
 * note it started from, so a hard reload or a closed app can restore it, but never over a newer stored note.
 */
export function NoticedBox({ pactId, benefit, day, date, info, pactStatus = "active", onChanged }: Props) {
  const key = draftKey(pactId, benefit.id);
  const [note, setNote] = useState(info?.note ?? "");
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  /** The tick's own write is running: only this disables the checkbox. */
  const [toggling, setToggling] = useState(false);
  /** A note write is running: only this disables the Save note button. */
  const [saving, setSaving] = useState(false);
  /** The box shows what was just chosen until the write finishes; then storage (`info`) decides again. */
  const [pending, setPending] = useState<boolean | null>(null);
  /** The owner has typed a note that is not stored yet. Storage must not overwrite it. */
  const [edited, setEdited] = useState(false);

  const editedRef = useRef(false);
  /** What the field shows right now, readable inside async work. */
  const noteRef = useRef(info?.note ?? "");
  /** The stored note when this edit began (goes into the draft). */
  const baseRef = useRef(info?.note ?? "");
  const storedRef = useRef(info?.note ?? "");
  storedRef.current = info?.note ?? "";
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Writes run one after another, so an untick can never be overtaken by an autosave that started first. */
  const chain = useRef<Promise<unknown>>(Promise.resolve());

  const pactOpen = pactStatus === "active" || pactStatus === "done";
  const opened = day >= benefit.windowStartDay;
  const ticked = pending ?? info !== undefined;

  const live = useRef({ pactId, benefitId: benefit.id, date, ticked, key });
  live.current = { pactId, benefitId: benefit.id, date, ticked, key };

  const markEdited = (on: boolean) => {
    editedRef.current = on;
    setEdited(on);
    if (!on) writeDraft(live.current.key, null);
  };

  const enqueue = <T,>(work: () => Promise<T>): Promise<T> => {
    const next = chain.current.then(work, work);
    chain.current = next.catch(() => undefined);
    return next;
  };

  // What is stored wins when it changes from elsewhere (the other screen, a reload), unless the owner is mid-edit.
  useEffect(() => {
    if (!editedRef.current) {
      noteRef.current = info?.note ?? "";
      setNote(noteRef.current);
    }
  }, [info?.note, info === undefined]);

  /** Stores the typed note (if the box is ticked and the text is not stored yet) and shows the result. */
  const autosave = () => {
    clearTimeout(timer.current);
    const l = live.current;
    if (!editedRef.current || !l.ticked) return;
    const text = noteRef.current;
    setSaving(true);
    void enqueue(async () => {
      if (!live.current.ticked) return; // unticked while this waited its turn: the untick wins
      try {
        await setNoticed(l.date, l.pactId, l.benefitId, text);
        if (noteRef.current === text) markEdited(false); // only if nothing newer was typed meanwhile
        await onChanged();
        setStatus({ kind: "ok", text: "Saved" });
      } catch (e) {
        setStatus({ kind: "error", text: e instanceof Error ? e.message : "Could not save." });
      }
    }).finally(() => setSaving(false));
  };

  // A draft left by a reload or a closed app: put it back, but only while the stored note is still the one it began from.
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || info === undefined) return; // only a ticked, stored benefit has a note field
    restored.current = true;
    const draft = readDraft(key);
    const keep = draftToRestore(draft, info.note ?? "");
    if (!keep) {
      if (draft) writeDraft(key, null);
      return;
    }
    noteRef.current = keep.text;
    baseRef.current = keep.base;
    setNote(keep.text);
    editedRef.current = true;
    setEdited(true);
    timer.current = setTimeout(autosave, 0);
  }, [info === undefined]);

  /** The same write with no screen state, for unmount and page-hide, when the component may be gone. */
  const flushRef = useRef(() => {});
  flushRef.current = () => {
    clearTimeout(timer.current);
    const l = live.current;
    if (!editedRef.current || !l.ticked) return;
    const text = noteRef.current;
    chain.current = chain.current.then(
      () =>
        setNoticed(l.date, l.pactId, l.benefitId, text).then(() => {
          // Clear the draft only if it is still the text just stored (a newer draft must stay).
          if (readDraft(l.key)?.text === text) writeDraft(l.key, null);
        }),
      () => undefined,
    ).catch(() => undefined);
  };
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
    clearTimeout(timer.current); // an autosave that has not started yet is cancelled; one in flight finishes first
    setPending(on);
    setToggling(true);
    if (!on) {
      editedRef.current = false;
      setEdited(false);
      writeDraft(key, null);
    }
    const text = note;
    return enqueue(async () => {
      try {
        if (on) await setNoticed(date, pactId, benefit.id, text);
        else await clearNoticed(pactId, benefit.id);
        if (on && noteRef.current === text) markEdited(false);
        await onChanged();
        setStatus({ kind: "ok", text: "Saved" });
      } catch (e) {
        setStatus({ kind: "error", text: e instanceof Error ? e.message : "Could not save." });
      } finally {
        setPending(null);
        setToggling(false);
      }
    });
  };

  return (
    <div class="noticed">
      <label class="check">
        <input
          type="checkbox"
          checked={ticked}
          disabled={!pactOpen || (!opened && !ticked) || toggling}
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
              maxLength={MAX_NOTE_LENGTH}
              value={note}
              onInput={(ev) => {
                const text = ev.currentTarget.value;
                if (!editedRef.current) baseRef.current = storedRef.current; // a new edit starts from what is stored now
                editedRef.current = true;
                noteRef.current = text;
                writeDraft(key, { text, base: baseRef.current });
                setNote(text);
                setEdited(true);
                setStatus(null);
                clearTimeout(timer.current);
                timer.current = setTimeout(autosave, NOTE_IDLE_MS);
              }}
              onBlur={autosave}
            />
            <button type="button" disabled={saving} onClick={() => autosaveNow()}>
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

  /** The Save note button: store the text as it is, even when it equals what the field started with. */
  function autosaveNow() {
    editedRef.current = true;
    autosave();
  }
}
