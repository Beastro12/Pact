import { useEffect, useState } from "preact/hooks";
import { Badge, SafeLink, SupportLines } from "../components/Badge";
import { AmendSheet } from "../components/AmendSheet";
import { BenefitAnswers, BenefitHead } from "../components/BenefitCard";
import { NoticedBox } from "../components/NoticedBox";
import { listPacts, noticedMap, type NoticedInfo } from "../data/db";
import { DIMENSION_ICON, DIMENSION_LABEL, moneyText } from "../lib/benefits";
import { NOT_MEDICAL_ADVICE, contractSentence } from "../lib/contract";
import { dayLabel, dayStatus, helsinkiDate } from "../lib/dates";
import { shortDate } from "../lib/history";
import { lifeWheel, wheelSummary } from "../lib/wheel";
import { isNicotinePact, library, matchLibrary, nicotineSupport } from "../lib/library";
import { useToday } from "../lib/useToday";
import { navigate } from "../router";
import { DIMENSIONS, type Benefit, type Dimension, type LibraryNote, type Pact } from "../shared/types";

export function Timeline({ id, benefitId }: { id: string; benefitId?: string }) {
  const { today } = useToday();
  const [pact, setPact] = useState<Pact | null | undefined>(undefined); // undefined: loading, null: not found
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Dimension | "all">("all");
  const [view, setView] = useState<"list" | "wheel">("list");
  const [noticed, setNoticed] = useState<Record<string, NoticedInfo>>({});
  const [amending, setAmending] = useState(false);
  const [amended, setAmended] = useState(false);

  const load = async (isCancelled: () => boolean = () => false) => {
    try {
      const [all, map] = await Promise.all([listPacts(), noticedMap(id)]);
      if (isCancelled()) return;
      setNoticed(map);
      setPact(all.find((p) => p.id === id) ?? null);
    } catch {
      if (!isCancelled()) setFailed(true);
    }
  };

  useEffect(() => {
    let cancelled = false;
    void load(() => cancelled);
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
      <p data-testid="contract-sentence" class="contract">
        {contractSentence(pact)}
      </p>
      <p class="muted" data-testid="lock-line">
        {pact.lockedAt ? `Locked on ${shortDate(helsinkiDate(new Date(pact.lockedAt)))}` : "Not locked"}; amended {pact.amendments.length}{" "}
        {pact.amendments.length === 1 ? "time" : "times"}
      </p>
      <p class="disclaimer">{NOT_MEDICAL_ADVICE}</p>

      {isNicotinePact(pact) && <SupportLines lines={nicotineSupport()} />}

      {pact.returns.length === 0 && <p class="muted">No returns were written down for this pact.</p>}

      {pact.status === "active" && !amending && (
        <p>
          <button type="button" onClick={() => setAmending(true)}>
            Amend pact
          </button>
          {amended && (
            <span role="status" class="status ok">
              {" "}
              Amendment saved
            </span>
          )}
        </p>
      )}
      {amending && pact.status === "active" && (
        <AmendSheet
          pact={pact}
          onCancel={() => setAmending(false)}
          onSaved={async () => {
            await load();
            setAmending(false);
            setAmended(true);
          }}
        />
      )}

      {pact.returns.length > 0 && (
        <div class="chips" role="group" aria-label="View">
          <button type="button" class="chip" aria-pressed={view === "list"} onClick={() => setView("list")}>
            List
          </button>
          <button type="button" class="chip" aria-pressed={view === "wheel"} onClick={() => setView("wheel")}>
            Life wheel
          </button>
        </div>
      )}

      {view === "wheel" && <Wheel pact={pact} noticed={noticed} day={dayNow} />}

      {view === "list" && present.length > 1 && (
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

      {view === "list" && (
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
                    <NoticedBox
                      pactId={pact.id}
                      benefit={b}
                      day={dayNow}
                      date={today}
                      info={noticed[b.id]}
                      pactStatus={pact.status}
                      onChanged={() => load()}
                    />
                  </article>
                );
              })}
            </li>
          );
        })}
      </ol>
      )}

      {pact.amendments.length > 0 && (
        <div class="card">
          <h2>Amendments</h2>
          <ul class="plain">
            {[...pact.amendments].reverse().map((a, i) => (
              <li key={`${a.at}-${i}`} data-testid="amendment">
                <p class="muted">{shortDate(helsinkiDate(new Date(a.at)))}</p>
                <p>
                  <strong>Reason:</strong> {a.reason}
                </p>
                <p class="diff">{a.diff}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {notes.length > 0 && (
        <div class="card">
          <h2>Good to know</h2>
          <ul class="plain">
            {notes.map((n) => (
              <li key={n.id} data-testid="library-note" data-note-id={n.id}>
                <p>
                  <span data-testid="note-text">{n.text}</span> <Badge tag={n.tag} />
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

const RING_R = 22;
const RING_C = 2 * Math.PI * RING_R;

/** One ring per area of life in the pact. Fill = noticed / total. The text always says the numbers; colour is never the only signal. */
function Wheel({ pact, noticed, day }: { pact: Pact; noticed: Record<string, NoticedInfo>; day: number }) {
  const rings = lifeWheel(pact.returns, new Set(Object.keys(noticed)), day);
  return (
    <div class="card" data-testid="life-wheel">
      <h2>Life wheel</h2>
      <ul class="plain rings">
        {rings.map((r) => {
          const name = `${DIMENSION_LABEL[r.dimension]}: ${r.label}`;
          return (
            <li key={r.dimension} data-testid={`ring-${r.dimension}`} class={r.open ? "ring" : "ring closed"}>
              <svg viewBox="0 0 56 56" width="56" height="56" role="img" aria-label={name}>
                <circle cx="28" cy="28" r={RING_R} class="ring-track" fill="none" strokeWidth="6" />
                <circle
                  cx="28"
                  cy="28"
                  r={RING_R}
                  class="ring-fill"
                  fill="none"
                  strokeWidth="6"
                  strokeDasharray={`${r.fraction * RING_C} ${RING_C}`}
                  transform="rotate(-90 28 28)"
                />
                <text x="28" y="32" text-anchor="middle" class="ring-num">
                  {r.open ? `${r.noticed}/${r.total}` : "-"}
                </text>
              </svg>
              <span>
                <span aria-hidden="true">{DIMENSION_ICON[r.dimension]}</span> {DIMENSION_LABEL[r.dimension]}
                <br />
                <span class="muted">{r.label}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p data-testid="wheel-summary">{wheelSummary(rings)}</p>
    </div>
  );
}
