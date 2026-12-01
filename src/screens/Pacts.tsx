import { useEffect, useState } from "preact/hooks";
import { listPacts } from "../data/db";
import { dayLabel, dayStatus } from "../lib/dates";
import { useToday } from "../lib/useToday";
import { navigate } from "../router";
import type { Pact } from "../shared/types";

export function Pacts() {
  const [pacts, setPacts] = useState<Pact[] | null>(null);
  const { today } = useToday();

  useEffect(() => {
    void listPacts().then(setPacts);
  }, []);

  return (
    <section>
      <h1>Pacts</h1>
      <button type="button" class="primary" onClick={() => navigate("/new")}>
        New pact
      </button>{" "}
      <button type="button" onClick={() => navigate("/history")}>
        History
      </button>
      {pacts === null && <p class="muted">Loading</p>}
      {pacts?.length === 0 && <p class="muted">No pacts yet.</p>}
      {pacts?.map((p) => (
        <div class="card" key={p.id}>
          <h2>{p.name}</h2>
          <p class="muted">{p.status === "draft" ? "Draft, not locked" : p.status}</p>
          {p.status === "draft" ? (
            <button type="button" onClick={() => navigate(`/new/${encodeURIComponent(p.id)}`)}>
              Resume
            </button>
          ) : (
            <>
              <p class="day">{dayLabel(dayStatus(p.startDate, p.lengthDays, today))}</p>
              <button type="button" onClick={() => navigate(`/pact/${encodeURIComponent(p.id)}`)}>
                Timeline
              </button>
            </>
          )}
        </div>
      ))}
    </section>
  );
}
