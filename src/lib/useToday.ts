import { useCallback, useEffect, useState } from "preact/hooks";
import { helsinkiDate } from "./dates";

/**
 * Today's Helsinki date, kept fresh. A home-screen app can be resumed after midnight without a reload, so the
 * date is re-read when the app becomes visible again (visibilitychange, pageshow) and on demand via `refresh`.
 */
export function useToday(): { today: string; refresh: () => string } {
  const [today, setToday] = useState(() => helsinkiDate());

  const refresh = useCallback(() => {
    const now = helsinkiDate();
    setToday(now);
    return now;
  }, []);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", refresh);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", refresh);
    };
  }, [refresh]);

  return { today, refresh };
}
