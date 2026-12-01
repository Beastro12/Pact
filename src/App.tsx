import { navigate, useRoute } from "./router";
import { NewPact } from "./screens/NewPact";
import { Pacts } from "./screens/Pacts";
import { Settings } from "./screens/Settings";
import { Today } from "./screens/Today";

const TABS = [
  { label: "Today", path: "/today", names: ["today"] },
  { label: "Pacts", path: "/pacts", names: ["pacts", "new"] },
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
