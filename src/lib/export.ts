import { DIMENSIONS, type DailyLog, type Pact } from "../shared/types";
import { DIMENSION_LABEL } from "./benefits";
import { NOT_MEDICAL_ADVICE, contractSentence } from "./contract";
import { dayLabel, dayStatus, helsinkiDate } from "./dates";
import { cravingAverage, dayAccess } from "./history";
import { withRoundtripExport } from "./roundtrip";
import { lifeWheel } from "./wheel";

/**
 * Escapes user text so it stays text in Markdown (safety rule 5). Backslash-escapes the characters that start or change
 * structure, HTML and links, and neutralises list/heading/quote/number-dot markers at the start of a line.
 */
export function escapeInline(s: string): string {
  return s
    .replace(/[\\`*_{}[\]<>#|~!&]/g, (c) => `\\${c}`)
    // Bare URLs and emails must not auto-link: break "scheme://", "www." and "@" with a backslash (still reads the same).
    .replace(/:\/\//g, "\\://")
    .replace(/\bwww\./gi, (m) => `${m.slice(0, 3)}\\.`)
    .replace(/@/g, "\\@")
    .replace(/^\s+/, "")
    .replace(/^([-+=:])/, "\\$1")
    .replace(/^(\d+)([.)])/, "$1\\$2");
}

/** Multi-line user text: each line escaped on its own, lines joined with a hard break. */
export function escapeBlock(s: string): string {
  return s
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map(escapeInline)
    .join("  \n");
}

/** User text on one line (newlines become spaces). */
const oneLine = (s: string): string => escapeInline(s.replace(/\s*[\r\n]+\s*/g, " "));

/** A table cell: single line, pipes escaped. */
const cell = (v: string | number | undefined): string => (v === undefined ? "" : oneLine(String(v)));

export function exportFilename(today: string): string {
  return `pact-session-${today}.md`;
}

export interface LastExport {
  date: string;
  journalByDate: Record<string, string>;
}

/** Could this day's entry still be edited on `today`? The day itself and the backfill window before it (dayAccess). */
const editable = (date: string, today: string): boolean => {
  const a = dayAccess(date, today);
  return a === "today" || a === "editable";
};

/** What to store after a successful export on `today`: the journal text of every day still editable then, as exported. */
export function journalSnapshot(logs: DailyLog[], today: string): LastExport {
  const journalByDate: Record<string, string> = {};
  for (const l of logs) {
    const j = l.journal?.trim();
    if (j && editable(l.date, today)) journalByDate[l.date] = j;
  }
  return { date: today, journalByDate };
}

export interface ExportInput {
  pacts: Pact[];
  logs: DailyLog[];
  now: Date;
  /** The last successful export, if any: its Helsinki date and the journal text exported for that day. */
  lastExport?: LastExport | undefined;
  questions?: string | undefined;
}

function noticedFor(logs: DailyLog[], pactId: string): Map<string, { date: string; note?: string }> {
  const out = new Map<string, { date: string; note?: string }>();
  for (const log of [...logs].sort((a, b) => a.date.localeCompare(b.date))) {
    for (const n of log.benefitsNoticed) {
      if (n.pactId === pactId && !out.has(n.benefitId)) out.set(n.benefitId, { date: log.date, ...(n.note ? { note: n.note } : {}) });
    }
  }
  return out;
}

/** The session export as Markdown. Pure. User text is escaped; the structure is ours only. */
export function buildSessionExport(input: ExportInput): string {
  const { logs, now } = input;
  const today = helsinkiDate(now);
  const active = input.pacts.filter((p) => p.status === "active");
  const last = input.lastExport;
  const lastDate = last?.date;
  const dates = [...logs.map((l) => l.date), ...active.map((p) => p.startDate)].sort();
  const from = dates[0] ?? today;
  const out: string[] = [];

  out.push("# Pact session export", "", NOT_MEDICAL_ADVICE, "", `Exported: ${today}`, `Covers: ${from} to ${today}`, "");

  out.push("## Active pacts", "");
  if (active.length === 0) out.push("No active pacts.", "");
  for (const p of active) {
    const status = dayStatus(p.startDate, p.lengthDays, today);
    out.push(`### ${oneLine(p.name)}`, "");
    out.push(`- Contract: ${oneLine(contractSentence(p))}`);
    out.push(`- Rule: ${p.mode === "abstain" ? `no ${oneLine(p.name)}` : oneLine(p.ruleText)}`);
    out.push(`- Why: ${p.why ? oneLine(p.why) : "(not written)"}`);
    out.push(`- ${oneLine(dayLabel(status))}`);
    if (p.amendments.length === 0) out.push("- Amendments: none");
    else {
      out.push("- Amendments:");
      for (const a of p.amendments) {
        out.push(`  - ${helsinkiDate(new Date(a.at))}: ${oneLine(a.reason)}`);
        for (const line of a.diff.split("\n")) out.push(`    - ${oneLine(line)}`);
      }
    }
    out.push("");
  }

  out.push("## Expected vs noticed", "");
  if (active.length === 0) out.push("Nothing to compare.", "");
  else {
    const many = active.length > 1;
    const perPact = active.map((p) => {
      const day = dayStatus(p.startDate, p.lengthDays, today);
      const dayN = day.kind === "before" ? 0 : day.day;
      return { p, dayN, noticed: noticedFor(logs, p.id) };
    });
    for (const dimension of DIMENSIONS) {
      const rows = perPact.flatMap(({ p, dayN, noticed }) =>
        p.returns
          .filter((b) => b.dimension === dimension && dayN >= b.windowStartDay)
          .map((b) => {
            const n = noticed.get(b.id);
            const who = many ? ` (${oneLine(p.name)})` : "";
            const note = n?.note ? ` Note: ${oneLine(n.note)}` : "";
            return `- ${n ? `noticed ${n.date}` : "not yet"}: ${oneLine(withRoundtripExport(b.text, b.origin))}${who}, days ${b.windowStartDay}-${b.windowEndDay}.${note}`;
          }),
      );
      if (rows.length === 0) continue;
      out.push(`### ${DIMENSION_LABEL[dimension]}`, "", ...rows, "");
    }
    for (const { p, dayN, noticed } of perPact) {
      const rings = lifeWheel(p.returns, new Set(noticed.keys()), dayN);
      const parts = rings.map((r) => `${r.dimension === "sleep_energy" ? "sleep/energy" : r.dimension} ${r.open ? `${r.noticed}/${r.total}` : "not yet open"}`);
      out.push(`Life wheel${many ? ` (${oneLine(p.name)})` : ""}: ${parts.length > 0 ? parts.join(", ") : "no returns"}`, "");
    }
  }

  out.push("## Craving and slips", "");
  if (active.length === 0) out.push("No active pacts.", "");
  for (const p of active) {
    const entries = logs
      .flatMap((l) => {
        const e = l.pacts.find((x) => x.pactId === p.id);
        return e ? [{ date: l.date, e }] : [];
      })
      .sort((a, b) => a.date.localeCompare(b.date));
    const avg = cravingAverage(logs, p.id, today);
    out.push(`### ${oneLine(p.name)}`, "");
    out.push(entries.length === 0 ? "Craving by day: nothing logged." : `Craving by day: ${entries.map((x) => `${x.date} ${x.e.craving}`).join(", ")}`);
    out.push(`7-day average: ${avg === null ? "no data" : avg.toFixed(1)}`);
    const slips = entries.filter((x) => x.e.slip);
    if (slips.length === 0) out.push("Slips: none");
    else {
      out.push("Slips:");
      for (const s of slips) out.push(`- ${s.date}${s.e.slipNote ? `: ${oneLine(s.e.slipNote)}` : ""}`);
    }
    out.push("");
  }

  out.push("## Mood, sleep, energy", "");
  const scored = logs.filter((l) => l.mood || l.sleep || l.energy).sort((a, b) => a.date.localeCompare(b.date));
  if (scored.length === 0) out.push("Nothing logged.", "");
  else {
    out.push("| Date | Mood | Sleep | Energy |", "| --- | --- | --- | --- |");
    for (const l of scored) out.push(`| ${l.date} | ${cell(l.mood)} | ${cell(l.sleep)} | ${cell(l.energy)} |`);
    out.push("");
  }

  out.push("## Journal", "", lastDate ? `Entries after ${lastDate} (since the last export).` : "All entries (first export).", "");
  const journal = logs
    .filter((l) => l.journal?.trim())
    .map((l) => {
      const text = (l.journal ?? "").trim();
      if (!lastDate || l.date > lastDate) return { date: l.date, text, updated: false };
      // The export day itself: again only if it now differs from what was exported.
      if (last && editable(l.date, last.date) && last.journalByDate[l.date] !== text) return { date: l.date, text, updated: true };
      return undefined;
    })
    .filter((e): e is { date: string; text: string; updated: boolean } => e !== undefined)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (journal.length === 0) out.push("No new entries.", "");
  for (const e of journal) out.push(`### ${e.date}${e.updated ? " (updated since last export)" : ""}`, "", escapeBlock(e.text), "");

  const q = input.questions?.trim();
  if (q) out.push("## Questions I want to talk about", "", escapeBlock(q), "");

  return out.join("\n");
}
