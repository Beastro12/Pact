import { helsinkiDate } from "./lib/dates";
import { navigate, useRoute } from "./router";
import { History } from "./screens/History";
import { NewPact } from "./screens/NewPact";
import { Pacts } from "./screens/Pacts";
import { Settings } from "./screens/Settings";
import { Timeline } from "./screens/Timeline";
import { Today } from "./screens/Today";

const TABS = [
  { label: "Today", path: "/today", names: ["today", "day"] },
  { label: "Pacts", path: "/pacts", names: ["pacts", "new", "pact", "history"] },
  { label: "Settings", path: "/settings", names: ["settings"] },
] as const;

export function App() {
  const route = useRoute();
  return (
    <>
      <main>
        {route.name === "today" && <Today />}
        {route.name === "pacts" && <Pacts />}
        {route.name === "new" && <NewPact key={route.draftId ?? "fresh"} {...(route.draftId ? { draftId: route.draftId } : {})} />}
        {route.name === "pact" && <Timeline key={route.id} id={route.id} {...(route.benefitId ? { benefitId: route.benefitId } : {})} />}
        {route.name === "day" &&
          (route.date === helsinkiDate() ? <Today key="today" /> : <Today key={route.date} date={route.date} />)}
        {route.name === "history" && <History />}
        {route.name === "settings" && <Settings />}
      </main>
      <nav class="tabbar" aria-label="Main">
        {TABS.map((t) => (
          <button
            key={t.label}
            type="button"
            aria-current={(t.names as readonly string[]).includes(route.name) ? "page" : undefined}
            onClick={() => navigate(t.path)}
          >
            {t.label}
          </button>
        ))}
      </nav>
    </>
  );
}
