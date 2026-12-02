import { useEffect, useState } from "preact/hooks";
import { deleteMeta, getMeta, listLogs, listPacts, setMeta } from "../data/db";
import { helsinkiDate } from "../lib/dates";
import { buildSessionExport, exportFilename, journalSnapshot, type LastExport } from "../lib/export";

const DRAFT_KEY = "exportQuestionsDraft";
const LAST_KEY = "lastExport";

/** Hands the file over: share sheet when the browser can share files, else a blob download. Returns false if the owner cancelled. */
async function deliver(file: File): Promise<boolean> {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (typeof nav.share === "function" && typeof nav.canShare === "function" && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file] });
      return true;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return false; // cancelled: not an export
      // Any other share failure: fall through to the download.
    }
  }
  const url = URL.createObjectURL(file); // blob: URL, never leaves the page (safety rule 1)
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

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
