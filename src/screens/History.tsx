import { useEffect, useState } from "preact/hooks";
import { listLogs, listPacts } from "../data/db";
import { cravingAverage, cravingSeries, dayAccess, dayTitle, historyDates, removedBenefitText } from "../lib/history";
import { useToday } from "../lib/useToday";
import { navigate } from "../router";
import type { DailyLog, Pact } from "../shared/types";

const SPARK_DAYS = 14;

/** Inline SVG sparkline of craving (0 to 10). A gap in the data breaks the line. The text equivalent is the label. */
function Sparkline({ values, label }: { values: (number | null)[]; label: string }) {
  const w = 140;
  const h = 32;
  const x = (i: number) => 4 + (i * (w - 8)) / Math.max(1, values.length - 1);
  const y = (v: number) => h - 4 - (v / 10) * (h - 8);
  const runs: [number, number][][] = [];
  values.forEach((v, i) => {
    if (v === null) return;
    const last = runs[runs.length - 1];
    if (last && values[i - 1] !== null && values[i - 1] !== undefined) last.push([x(i), y(v)]);
    else runs.push([[x(i), y(v)]]);
  });
  return (
    <svg class="spark" viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={label}>
      <line x1="0" y1={h - 4} x2={w} y2={h - 4} class="spark-base" />
      {runs.map((r, i) => (
        <polyline key={i} points={r.map((p) => p.join(",")).join(" ")} class="spark-line" fill="none" />
      ))}
      {runs.flat().map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="2" class="spark-dot" />
      ))}
    </svg>
  );
}

function firstLine(text: string): string {
  return text.split("\n").find((l) => l.trim() !== "") ?? "";
}

export function History() {
  const { today } = useToday();
  const [data, setData] = useState<{ pacts: Pact[]; logs: DailyLog[] } | null | "error">(null);
  const [open, setOpen] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    Promise.all([listPacts(), listLogs()]).then(
      ([pacts, logs]) => {
        if (!cancelled) setData({ pacts, logs });
      },
      () => {
        if (!cancelled) setData("error");
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  if (data === "error") {
    return (
      <section>
        <h1>History</h1>
        <p role="alert" class="error">
          Could not load your history. Close the app and open it again.
        </p>
      </section>
    );
  }
  if (data === null) return <p class="muted">Loading</p>;

  const { pacts, logs } = data;
  const locked = pacts.filter((p) => p.status !== "draft");
  const byDate = new Map(logs.map((l) => [l.date, l]));
  const dates = historyDates(
    logs.map((l) => l.date),
    today,
  );
  const pactById = new Map(pacts.map((p) => [p.id, p]));
  const toggle = (date: string) => {
    const next = new Set(open);
    if (next.has(date)) next.delete(date);
    else next.add(date);
    setOpen(next);
  };

  return (
    <section>
      <button type="button" class="link" onClick={() => navigate("/pacts")}>
        Back to Pacts
      </button>
      <h1>History</h1>

      {locked
        .filter((p) => logs.some((l) => l.pacts.some((e) => e.pactId === p.id)))
        .map((p) => {
          const series = cravingSeries(logs, p.id, today, SPARK_DAYS);
          const avg = cravingAverage(logs, p.id, today);
          const shown = series.map((v) => (v === null ? "no entry" : String(v))).join(", ");
          return (
            <div class="card" key={p.id}>
              <h2>{p.name}</h2>
              <Sparkline values={series} label={`Craving over the last ${SPARK_DAYS} days, oldest first: ${shown}`} />
              <p data-testid="average-7">7-day average craving: {avg === null ? "no entries" : Number(avg.toFixed(1))}</p>
            </div>
          );
        })}

      <ul class="plain">
        {dates.map((date) => {
          const log = byDate.get(date);
          const access = dayAccess(date, today);
          const journal = log?.journal?.trim() ?? "";
          const isOpen = open.has(date);
          const scales = [
            log?.mood !== undefined ? `Mood ${log.mood}` : "",
            log?.sleep !== undefined ? `Sleep ${log.sleep}` : "",
            log?.energy !== undefined ? `Energy ${log.energy}` : "",
          ].filter(Boolean);
          return (
            <li class="card" key={date} data-testid="history-day">
              <h2>
                {dayTitle(date)}
                {access === "today" && <span class="muted"> (today)</span>}
              </h2>
              {!log && <p class="muted">No entry.</p>}
              {log?.pacts.map((e) => (
                <div key={e.pactId} class="hist-pact">
                  <p>
                    <strong>{pactById.get(e.pactId)?.name ?? "A pact"}</strong>: Craving {e.craving} of 10
                  </p>
                  {e.slip && <p class="slip">Slipped{e.slipNote ? `: ${e.slipNote}` : "."}</p>}
                </div>
              ))}
              {scales.length > 0 && <p>{scales.join(", ")} (of 5)</p>}
              {journal && (
                <div>
                  <p class="journal-line">{isOpen ? "" : firstLine(journal)}</p>
                  {isOpen && <p class="journal-full">{journal}</p>}
                  <button type="button" class="link" aria-expanded={isOpen} onClick={() => toggle(date)}>
                    {isOpen ? "Hide journal" : "Show journal"}
                  </button>
                </div>
              )}
              {log && log.benefitsNoticed.length > 0 && (
                <ul class="plain">
                  {log.benefitsNoticed.map((n) => {
                    const pact = pactById.get(n.pactId);
                    const current = pact?.returns.find((b) => b.id === n.benefitId);
                    const text = current?.text ?? (pact ? removedBenefitText(pact, n.benefitId) : undefined) ?? "A benefit";
                    return (
                      <li key={`${n.pactId}:${n.benefitId}`}>
                        Noticed: {text}
                        {!current && <span class="muted"> (removed from pact)</span>}
                        {n.note && <span class="muted">. Note: {n.note}</span>}
                      </li>
                    );
                  })}
                </ul>
              )}
              {access === "today" && (
                <button type="button" onClick={() => navigate("/today")}>
                  Open today's form
                </button>
              )}
              {access === "editable" && (
                <button type="button" onClick={() => navigate(`/day/${date}`)}>
                  Edit this day
                </button>
              )}
              {access === "readonly" && <p class="hint">Read only (more than 7 days ago).</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
