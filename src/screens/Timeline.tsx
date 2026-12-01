import { useEffect, useState } from "preact/hooks";
import { Badge, SafeLink, SupportLines } from "../components/Badge";
import { BenefitAnswers, BenefitHead } from "../components/BenefitCard";
import { listPacts } from "../data/db";
import { DIMENSION_ICON, DIMENSION_LABEL, moneyText } from "../lib/benefits";
import { NOT_MEDICAL_ADVICE } from "../lib/contract";
import { dayLabel, dayStatus } from "../lib/dates";
import { isNicotinePact, library, matchLibrary, nicotineSupport } from "../lib/library";
import { useToday } from "../lib/useToday";
import { navigate } from "../router";
import { DIMENSIONS, type Benefit, type Dimension, type LibraryNote, type Pact } from "../shared/types";

export function Timeline({ id, benefitId }: { id: string; benefitId?: string }) {
  const { today } = useToday();
  const [pact, setPact] = useState<Pact | null | undefined>(undefined); // undefined: loading, null: not found
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Dimension | "all">("all");

  useEffect(() => {
    let cancelled = false;
    listPacts().then(
      (all) => {
        if (!cancelled) setPact(all.find((p) => p.id === id) ?? null);
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Scroll to the card a link pointed at.
  useEffect(() => {
    if (!pact || !benefitId) return;
    document.getElementById(`b-${benefitId}`)?.scrollIntoView({ block: "center" });
  }, [pact, benefitId]);

  if (failed) {
    return (
      <section>
        <h1>Timeline</h1>
        <p role="alert" class="error">
          Could not load this pact. Close the app and open it again.
        </p>
      </section>
    );
  }
  if (pact === undefined) return <p class="muted">Loading</p>;
  if (pact === null) {
    return (
      <section>
        <h1>Timeline</h1>
        <p>That pact was not found.</p>
        <button type="button" onClick={() => navigate("/pacts")}>
          Back to Pacts
        </button>
      </section>
    );
  }

  const status = dayStatus(pact.startDate, pact.lengthDays, today);
  const dayNow = status.kind === "before" ? 0 : status.day;
  const match = matchLibrary(pact.name);
  const key = pact.libraryKey ?? (match.kind === "one" ? match.key : undefined);
  const notes: LibraryNote[] = [...(key ? (library.entries[key]?.notes ?? []) : []), ...(library.general?.notes ?? [])];

  const present = DIMENSIONS.filter((d) => pact.returns.some((b) => b.dimension === d));
  const shown = pact.returns.filter((b) => filter === "all" || b.dimension === filter);
  const lastDay = Math.min(365, Math.max(pact.lengthDays, dayNow, ...pact.returns.map((b) => b.windowStartDay)));
  const days = Array.from({ length: lastDay }, (_, i) => i + 1);
  const startingOn = (d: number): Benefit[] => shown.filter((b) => b.windowStartDay === d);

  return (
    <section>
      <button type="button" class="link" onClick={() => navigate("/pacts")}>
        Back to Pacts
      </button>
      <h1>{pact.name}</h1>
      <p class="day">{dayLabel(status)}</p>
      {dayNow > 365 && (
        <p class="muted" data-testid="past-end">
          Today is day {dayNow}, past the end of this timeline (day 365).
        </p>
      )}
      <p class="disclaimer">{NOT_MEDICAL_ADVICE}</p>

      {isNicotinePact(pact) && <SupportLines lines={nicotineSupport()} />}

      {pact.returns.length === 0 && <p class="muted">No returns were written down for this pact.</p>}

      {present.length > 1 && (
        <div class="chips" role="group" aria-label="Filter by area of life">
          <button type="button" class="chip" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
            All
          </button>
          {present.map((d) => (
            <button key={d} type="button" class="chip" aria-pressed={filter === d} onClick={() => setFilter(d)}>
              <span aria-hidden="true">{DIMENSION_ICON[d]}</span> {DIMENSION_LABEL[d]}
            </button>
          ))}
        </div>
      )}

      <ol class="timeline" aria-label="Days">
        {days.map((d) => {
          const here = startingOn(d);
          const isToday = d === dayNow;
          const quiet = here.length === 0 && !isToday && d !== 1 && d !== pact.lengthDays;
          return (
            <li key={d} class={`tl-day${isToday ? " now" : ""}${quiet ? " quiet" : ""}`} id={`day-${d}`}>
              <span class="tl-label">
                Day {d}
                {isToday && (
                  <strong data-testid="today-marker" class="today-pill">
                    {" "}
                    Today
                  </strong>
                )}
                {d === pact.lengthDays && <span class="muted"> last day</span>}
              </span>
              {here.map((b) => {
                const money = moneyText(b, pact.dailySpendEur, dayNow, pact);
                return (
                  <article
                    key={b.id}
                    id={`b-${b.id}`}
                    class={`card${b.id === benefitId ? " focus" : ""}`}
                    data-testid="benefit-card"
                  >
                    <BenefitHead b={b} />
                    {money && <p class="money">{money}</p>}
                    <BenefitAnswers b={b} />
                    <label class="check muted">
                      <input type="checkbox" disabled />
                      <span>I noticed this (ticking arrives in the next update)</span>
                    </label>
                  </article>
                );
              })}
            </li>
          );
        })}
      </ol>

      {notes.length > 0 && (
        <div class="card">
          <h2>Good to know</h2>
          <ul class="plain">
            {notes.map((n) => (
              <li key={n.id}>
                <p>
                  {n.text} <Badge tag={n.tag} />
                </p>
                {n.source && (
                  <p class="hint">
                    Source: <SafeLink href={n.source.url}>{n.source.title}</SafeLink>
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
