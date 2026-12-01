import { useEffect, useState } from "preact/hooks";

/** Hash-based routes: #/today, #/pacts, #/new, #/new/<draftId>, #/pact/<id>[/<benefitId>], #/settings. */
export type Route =
  | { name: "today" }
  | { name: "pacts" }
  | { name: "new"; draftId?: string }
  | { name: "pact"; id: string; benefitId?: string }
  | { name: "settings" };

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/");
  switch (parts[0]) {
    case "pacts":
      return { name: "pacts" };
    case "settings":
      return { name: "settings" };
    case "pact": {
      const id = parts[1] ? decodeURIComponent(parts[1]) : "";
      if (!id) return { name: "pacts" };
      const benefitId = parts[2] ? decodeURIComponent(parts[2]) : undefined;
      return benefitId ? { name: "pact", id, benefitId } : { name: "pact", id };
    }
    case "new": {
      const draftId = parts[1] ? decodeURIComponent(parts[1]) : undefined;
      return draftId ? { name: "new", draftId } : { name: "new" };
    }
    default:
      return { name: "today" };
  }
}

export function navigate(path: string): void {
  window.location.hash = path;
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const on = () => setRoute(parseHash(window.location.hash));
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}
