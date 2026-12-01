import { useEffect, useState } from "preact/hooks";
import { Badge } from "../components/Badge";
import { Segmented } from "../components/Segmented";
import { getLogResult, listPacts, saveLog } from "../data/db";
import { dueItems } from "../lib/benefits";
import { dayLabel, dayStatus } from "../lib/dates";
import { useToday } from "../lib/useToday";
import { navigate } from "../router";
import type { DailyLog, Pact } from "../shared/types";

interface Entry {
  craving: number;
  slip: boolean;
  slipNote: string;
}

type SaveState = "loading" | "saved" | "dirty" | "error";

export function Today() {
  const { today, refresh } = useToday();
  const [pacts, setPacts] = useState<Pact[] | null>(null);
  const [existing, setExisting] = useState<DailyLog | undefined>(undefined);
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [mood, setMood] = useState<number | undefined>();
  const [sleep, setSleep] = useState<number | undefined>();
  const [energy, setEnergy] = useState<number | undefined>();
  const [journal, setJournal] = useState("");
  const [state, setState] = useState<SaveState>("loading");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [unreadable, setUnreadable] = useState(false);
  /** The date the form fields were loaded for. Save requires it to equal the current date. */
  const [loadedDate, setLoadedDate] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setPacts(null); // a new date means a new form
    setLoadedDate(null);
    setLoadError(false);
    void (async () => {
      let all: Pact[];
      let result: Awaited<ReturnType<typeof getLogResult>>;
      try {
        [all, result] = await Promise.all([listPacts(), getLogResult(today)]);
      } catch {
        if (!cancelled) setLoadError(true);
        return;
      }
      if (cancelled) return;
      const log = result.log;
      setLoadedDate(today);
      setUnreadable(result.unreadable);
      setPacts(all.filter((p) => p.status === "active"));
      setExisting(log);
      const map: Record<string, Entry> = {};
      for (const e of log?.pacts ?? []) map[e.pactId] = { craving: e.craving, slip: e.slip, slipNote: e.slipNote ?? "" };
      setEntries(map);
      setMood(log?.mood);
      setSleep(log?.sleep);
      setEnergy(log?.energy);
      setJournal(log?.journal ?? "");
      setState(log ? "saved" : "dirty");
    })();
    return () => {
      cancelled = true;
    };
  }, [today]);

  if (loadError) {
    return (
      <section>
        <h1>Today</h1>
        <p role="alert" class="error">
          Could not load your pacts. Close the app and open it again. If it keeps happening, your phone may be blocking storage.
        </p>
      </section>
    );
  }
  if (pacts === null) return <p class="muted">Loading</p>;

  if (pacts.length === 0) {
    return (
      <section>
        <h1>Today</h1>
        <p>
          No active pact yet.{" "}
          <button type="button" class="link" onClick={() => navigate("/new")}>
            Start a new pact
          </button>
        </p>
      </section>
    );
  }

  const entryFor = (id: string): Entry => entries[id] ?? { craving: 0, slip: false, slipNote: "" };
  const patch = (id: string, change: Partial<Entry>) => {
    setEntries({ ...entries, [id]: { ...entryFor(id), ...change } });
    setState("dirty");
  };
  const touch = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setState("dirty");
  };

  const due = pacts.flatMap((p) =>
    dueItems(p.returns, dayStatus(p.startDate, p.lengthDays, today)).map((item) => ({ pact: p, ...item })),
  );

  const loggable = pacts.filter((p) => dayStatus(p.startDate, p.lengthDays, today).kind !== "before");

  const save = async () => {
    setError("");
    // Never write to a date that has passed: re-read the date first. If it moved on, reload for the new day instead.
    // The form must have been loaded for the date it is about to be saved under. `today` can already be new
    // for one render while the fields still hold the previous day's values.
    const now = refresh();
    if (now !== today || loadedDate !== now) {
      setNotice("The date changed while this screen was open. Today's form is new; check it and save again.");
      return;
    }
    setNotice("");
    try {
      const kept = (existing?.pacts ?? []).filter((e) => !loggable.some((p) => p.id === e.pactId));
      const log: DailyLog = {
        date: today,
        pacts: [
          ...kept,
          ...loggable.map((p) => {
            const e = entryFor(p.id);
            return {
              pactId: p.id,
              craving: e.craving,
              slip: e.slip,
              ...(e.slip && e.slipNote.trim() ? { slipNote: e.slipNote.trim() } : {}),
            };
          }),
        ],
        ...(mood !== undefined ? { mood } : {}),
        ...(sleep !== undefined ? { sleep } : {}),
        ...(energy !== undefined ? { energy } : {}),
        ...(journal.trim() ? { journal } : {}),
        benefitsNoticed: existing?.benefitsNoticed ?? [],
      };
      const saved = await saveLog(log);
      setExisting(saved);
      setUnreadable(false);
      setState("saved");
    } catch (e) {
      setState("error");
      setError(e instanceof Error ? e.message : "Could not save.");
    }
  };

  return (
    <section>
      <h1>Today</h1>
      <p class="muted">{today}</p>
      {notice && (
        <p role="alert" class="error">
          {notice}
        </p>
      )}
      {unreadable && state !== "saved" && (
        <p role="alert" class="error">
          Today's saved entry couldn't be read; saving will replace it.
        </p>
      )}

      {pacts.map((p) => {
        const s = dayStatus(p.startDate, p.lengthDays, today);
        const e = entryFor(p.id);
        return (
          <div class="card" key={p.id}>
            <h2>{p.name}</h2>
            <p class="day">{dayLabel(s)}</p>
            <button type="button" class="link" onClick={() => navigate(`/pact/${encodeURIComponent(p.id)}`)}>
              Timeline
            </button>
            {s.kind !== "before" && (
              <>
                <div class="field">
                  <label class="field-label" for={`craving-${p.id}`}>
                    Craving for {p.name}: <span data-testid="craving-value">{e.craving}</span> of 10
                  </label>
                  <input
                    id={`craving-${p.id}`}
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={e.craving}
                    onInput={(ev) => patch(p.id, { craving: Number(ev.currentTarget.value) })}
                  />
                </div>
                <label class="check">
                  <input
                    type="checkbox"
                    checked={e.slip}
                    onChange={(ev) => patch(p.id, { slip: ev.currentTarget.checked })}
                  />
                  <span>I slipped today</span>
                </label>
                {e.slip && (
                  <div class="field">
                    <label class="field-label" for={`slip-${p.id}`}>
                      Slip note
                    </label>
                    <textarea
                      id={`slip-${p.id}`}
                      rows={3}
                      value={e.slipNote}
                      onInput={(ev) => patch(p.id, { slipNote: ev.currentTarget.value })}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        );
      })}

      {due.length > 0 && (
        <div class="card">
          <h2>Benefits due around now</h2>
          <ul class="plain" data-testid="due-list">
            {due.map(({ pact, benefit, startsIn }) => (
              <li key={`${pact.id}:${benefit.id}`} data-testid="due-item" class="due">
                <p class="muted">
                  {pact.name}
                  {startsIn !== undefined && ` — starts in ${startsIn} ${startsIn === 1 ? "day" : "days"}`}
                </p>
                <p class="benefit-text">
                  {benefit.text} <Badge tag={benefit.tag} />
                </p>
                <p>
                  <span class="muted">What to look for: </span>
                  {benefit.lookFor}
                </p>
                <a href={`#/pact/${encodeURIComponent(pact.id)}/${encodeURIComponent(benefit.id)}`}>See on timeline</a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div class="card">
        <Segmented label="Mood" value={mood} onChange={touch(setMood)} />
        <Segmented label="Sleep" value={sleep} onChange={touch(setSleep)} />
        <Segmented label="Energy" value={energy} onChange={touch(setEnergy)} />
        <div class="field">
          <label class="field-label" for="journal">
            Journal
          </label>
          <textarea id="journal" rows={6} value={journal} onInput={(ev) => touch(setJournal)(ev.currentTarget.value)} />
        </div>
      </div>

      <button type="button" class="primary" onClick={() => void save()}>
        Save
      </button>
      <p role="status" class={state === "saved" ? "status ok" : "status"}>
        {state === "saved" && "Saved"}
        {state === "dirty" && existing && "Unsaved changes"}
        {state === "error" && error}
      </p>
    </section>
  );
}
