import { useEffect, useState } from "preact/hooks";
import { deleteMeta, getMeta, listLogs, listPacts, setMeta } from "../data/db";
import { helsinkiDate } from "../lib/dates";
import { deliver } from "../lib/delivery";
import { buildSessionExport, exportFilename, journalSnapshot, type LastExport } from "../lib/export";

const DRAFT_KEY = "exportQuestionsDraft";
const LAST_KEY = "lastExport";

export function ExportSession() {
  const [questions, setQuestions] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void getMeta<string>(DRAFT_KEY).then((d) => typeof d === "string" && setQuestions(d));
  }, []);

  function edit(v: string) {
    setQuestions(v);
    void setMeta(DRAFT_KEY, v);
  }

  async function run() {
    setBusy(true);
    setStatus("");
    try {
      const now = new Date();
      const [pacts, logs, last] = await Promise.all([listPacts(), listLogs(), getMeta<LastExport>(LAST_KEY)]);
      const md = buildSessionExport({ pacts, logs, now, lastExport: last, questions });
      const file = new File([md], exportFilename(helsinkiDate(now)), { type: "text/markdown" });
      if (await deliver(file)) {
        await setMeta(LAST_KEY, journalSnapshot(logs, helsinkiDate(now)));
        await deleteMeta(DRAFT_KEY);
        setQuestions("");
        setStatus(`Exported ${file.name}.`);
      } else setStatus("Export cancelled. Nothing was marked as exported.");
    } catch {
      setStatus("The export failed. Nothing was marked as exported.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="export-h">
      <h2 id="export-h">Export session</h2>
      <p>Makes a Markdown file of your pacts, cravings, mood and new journal entries to share with your sponsor chat. It goes only where you send it.</p>
      <label>
        Questions I want to talk about
        <textarea rows={4} value={questions} onInput={(e) => edit((e.currentTarget as HTMLTextAreaElement).value)} />
      </label>
      <p>
        <button type="button" disabled={busy} onClick={() => void run()}>
          Export session
        </button>
      </p>
      <p role="status">{status}</p>
    </section>
  );
}
