import { useEffect, useState } from "preact/hooks";
import { db, getMeta, takeInvalidReports } from "../data/db";
import { BackupRestore } from "../components/BackupRestore";
import { ExportSession } from "../components/ExportSession";
import { ReminderSettings } from "../components/ReminderSettings";
import { navigate } from "../router";
import { SCHEMA_VERSION } from "../shared/types";

type Persist = "checking" | "yes" | "no" | "unavailable";

export function Settings() {
  const [persist, setPersist] = useState<Persist>("checking");
  const [stored, setStored] = useState<number | undefined>();
  const [skipped, setSkipped] = useState(0);

  useEffect(() => {
    void (async () => {
      try {
        const storage = navigator.storage;
        if (!storage || typeof storage.persisted !== "function") setPersist("unavailable");
        else setPersist((await storage.persisted()) ? "yes" : "no");
      } catch {
        setPersist("unavailable");
      }
      await db.open();
      setStored(await getMeta<number>("schemaVersion"));
      setSkipped(takeInvalidReports().length);
    })();
  }, []);

  const persistText: Record<Persist, string> = {
    checking: "Checking",
    yes: "Yes. The browser will not clear your data to free space.",
    no: "No. Locking a pact asks for it. The browser may clear data if the phone runs very low on space.",
    unavailable: "Not available in this browser.",
  };

  return (
    <section>
      <h1>Settings</h1>
      <p>
        <button type="button" onClick={() => navigate("/history")}>
          History
        </button>
      </p>
      <ExportSession />
      <BackupRestore />
      <ReminderSettings />
      <dl class="facts">
        <dt>Storage kept</dt>
        <dd data-testid="persisted">{persistText[persist]}</dd>
        <dt>App version</dt>
        <dd>{__APP_VERSION__}</dd>
        <dt>Build time</dt>
        <dd>{__BUILD_TIME__}</dd>
        <dt>Data format (schema)</dt>
        <dd>
          app {SCHEMA_VERSION}, stored {stored ?? "?"}
        </dd>
        {skipped > 0 && (
          <>
            <dt>Skipped records</dt>
            <dd>{skipped} stored record(s) were unreadable and were left out.</dd>
          </>
        )}
      </dl>
    </section>
  );
}
