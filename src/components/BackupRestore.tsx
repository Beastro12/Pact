import { useState } from "preact/hooks";
import { listLogs, listPacts, replaceAll } from "../data/db";
import { backupFilename, buildBackup, readBackup } from "../lib/backup";
import { deliver } from "../lib/delivery";
import type { DailyLog, Pact } from "../shared/types";

interface Pending {
  pacts: Pact[];
  logs: DailyLog[];
}

/** Settings: JSON backup and restore. File content is untrusted: everything below renders as text only (safety rule 5). */
export function BackupRestore() {
  const [status, setStatus] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, setPending] = useState<Pending | undefined>();
  const [busy, setBusy] = useState(false);

  async function backup() {
    setBusy(true);
    setStatus("");
    setErrors([]);
    try {
      const now = new Date();
      const env = buildBackup(await listPacts(), await listLogs(), now);
      const file = new File([JSON.stringify(env)], backupFilename(now), { type: "application/json" });
      setStatus((await deliver(file)) ? `Backed up to ${file.name}.` : "Backup cancelled.");
    } catch {
      setStatus("The backup failed. Nothing was changed.");
    } finally {
      setBusy(false);
    }
  }

  async function pick(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = ""; // the same file can be picked again
    setStatus("");
    setErrors([]);
    setPending(undefined);
    if (!file) return;
    const r = await readBackup(file);
    if (r.ok) setPending({ pacts: r.pacts, logs: r.logs });
    else setErrors(r.errors);
  }

  async function replace() {
    if (!pending) return;
    setBusy(true);
    try {
      await replaceAll(pending.pacts, pending.logs);
      setStatus(`Restored ${pending.pacts.length} pacts and ${pending.logs.length} days.`);
      setPending(undefined);
    } catch {
      setErrors(["The restore failed. Nothing was changed."]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="backup-h">
      <h2 id="backup-h">Backup and restore</h2>
      <p>Saves everything on this phone to one file. It goes only where you send it.</p>
      <p>
        <button type="button" disabled={busy} onClick={() => void backup()}>
          Back up everything
        </button>
      </p>
      <label>
        Restore from a backup file
        <input type="file" accept="application/json,.json" onChange={(e) => void pick(e.currentTarget as HTMLInputElement)} />
      </label>
      {pending && (
        <div>
          <p>
            This replaces everything on this phone: {pending.pacts.length} pacts, {pending.logs.length} days. Export a backup first if unsure.
          </p>
          <p>
            <button type="button" disabled={busy} onClick={() => void replace()}>
              Replace
            </button>{" "}
            <button type="button" disabled={busy} onClick={() => setPending(undefined)}>
              Cancel
            </button>
          </p>
        </div>
      )}
      {errors.length > 0 && (
        <div role="alert">
          <p>This file was not restored. Nothing on this phone changed.</p>
          <ul>
            {errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      <p role="status">{status}</p>
    </section>
  );
}
