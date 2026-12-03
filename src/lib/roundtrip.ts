/**
 * Round trip (Phase 4c): a prompt the owner copies into his own Claude Project, and a parser for the JSON he pastes back.
 * Pasted text is untrusted (safety rule 5): size-capped in UTF-8 bytes before parsing, every item validated with the
 * Benefit schema, everything rendered as text. Nothing here touches the network.
 */
import { Benefit, CLAIM_TAGS, DIMENSIONS, MAX_IMPORT_BYTES, type Pact } from "../shared/types";

export const ROUNDTRIP_NOT_CHECKED = "From your Claude Project: source not checked by Pact";
export const ROUNDTRIP_EXPORT_NOTE = "(from Claude Project, not checked)";
export const WINDOW_SLACK_DAYS = 60;

export function withRoundtripExport(text: string, origin: Benefit["origin"]): string {
  return origin === "roundtrip" ? `${text} ${ROUNDTRIP_EXPORT_NOTE}` : text;
}

export function buildPrompt(p: Pick<Pact, "name" | "mode" | "ruleText" | "lengthDays">): string {
  const maxDay = p.lengthDays + WINDOW_SLACK_DAYS;
  const rule = p.mode === "abstain" ? `abstain completely from: ${p.name}` : `limit: ${p.name}. My rule: ${p.ruleText}`;
  return [
    "I am making a habit pact and want a list of expected returns (benefits I might notice) for it.",
    "",
    `Habit: ${p.name}`,
    `Mode: ${p.mode} (${rule})`,
    `Pact length: ${p.lengthDays} days`,
    "",
    "Reply with a JSON array of benefit objects. Each object has exactly these fields:",
    "{",
    '  "id": "short-unique-id",',
    `  "dimension": one of ${DIMENSIONS.join(" | ")},`,
    '  "text": "what I may notice, one sentence (max 300 characters)",',
    `  "windowStartDay": whole number from 1 to ${maxDay},`,
    `  "windowEndDay": whole number from windowStartDay to ${maxDay},`,
    `  "tag": one of ${CLAIM_TAGS.join(" | ")},`,
    '  "source": { "title": "name of the source", "url": "the full https link" }   (only when you have a real source),',
    '  "howItFeels": "how it feels (max 600 characters)",',
    '  "lookFor": "what to look for (max 600 characters)",',
    '  "helpIt": "how to help it show up (max 600 characters)",',
    '  "whatItAdds": "what it adds to my life (max 600 characters)"',
    "}",
    "",
    "Tags: VER = checked against a source, INF = you concluded it, UNV = not confirmed, P = I said it.",
    "",
    "Rules:",
    "- Tag every item.",
    "- Use VER only with a real https source URL that you have checked. Otherwise use INF or UNV.",
    "- No medical advice. Do not diagnose or tell me to change medication or treatment.",
    `- Give 10 to 16 items, spread across the ${p.lengthDays} days, covering at least 6 of the 10 dimensions.`,
    "- Every item has howItFeels, lookFor, helpIt and whatItAdds filled in.",
    "- Reply with ONLY the JSON array. No other text.",
  ].join("\n");
}

export interface RoundtripProblem {
  /** 1-based position of the item in the pasted list. */
  index: number;
  errors: string[];
}

export type RoundtripResult =
  | { ok: false; error: string }
  | { ok: true; valid: Benefit[]; problems: RoundtripProblem[] };

const TOO_BIG = `This is too big to be a list of benefits (limit ${MAX_IMPORT_BYTES / 1024} KB).`;

/** The text of the first fenced block, if there is one. */
function unfence(text: string): string {
  const m = /```[a-zA-Z]*[ \t]*\r?\n?([\s\S]*?)```/.exec(text);
  return m?.[1] ?? text;
}

/** From each "[" in turn, the matching "]" (string-aware); the first slice that parses to an array wins. */
function extractArray(text: string): unknown[] | undefined {
  let tries = 0;
  for (let start = text.indexOf("["); start !== -1 && tries < 20; start = text.indexOf("[", start + 1), tries++) {
    let depth = 0;
    let inStr = false;
    for (let i = start; i < text.length; i++) {
      const c = text[i];
      if (inStr) {
        if (c === "\\") i++;
        else if (c === '"') inStr = false;
      } else if (c === '"') inStr = true;
      else if (c === "[") depth++;
      else if (c === "]" && --depth === 0) {
        try {
          const v: unknown = JSON.parse(text.slice(start, i + 1));
          if (Array.isArray(v)) return v;
        } catch {
          /* try the next "[" */
        }
        break;
      }
    }
  }
  return undefined;
}

function freshId(taken: Set<string>): string {
  let n = 1;
  while (taken.has(`rt-${n}`)) n++;
  return `rt-${n}`;
}

const FIELD_LABEL: Record<string, string> = {
  id: "id",
  dimension: "area of life (dimension)",
  text: "text",
  windowStartDay: "start day",
  windowEndDay: "end day",
  tag: "tag",
  howItFeels: "howItFeels",
  lookFor: "lookFor",
  helpIt: "helpIt",
  whatItAdds: "whatItAdds",
};

function describeIssue(issue: { path: PropertyKey[]; message: string; code: string }): string {
  const [head, sub] = issue.path;
  if (head === "source" && sub === undefined && issue.message.includes("VER")) {
    return "VER needs a source: change the tag or add an https link.";
  }
  if (head === "source" && sub === "url") return "The source link must start with https:// and be a complete web address.";
  if (head === "source" && sub === "title") return "The source needs a title.";
  if (head === "source") return "The source must have a title and an https link.";
  if (issue.message.includes("ends before")) return "The window ends before it starts.";
  const label = typeof head === "string" ? (FIELD_LABEL[head] ?? head) : "item";
  if (head === "tag") return "Missing or unknown tag: use one of VER, INF, UNV, P.";
  if (head === "dimension") return `Unknown area of life: use one of ${DIMENSIONS.join(", ")}.`;
  return `${label}: ${issue.message}`;
}

export function parseRoundtrip(text: string, ctx: { lengthDays: number; takenIds: ReadonlySet<string> }): RoundtripResult {
  if (new TextEncoder().encode(text).length > MAX_IMPORT_BYTES) return { ok: false, error: TOO_BIG };
  if (text.trim() === "") return { ok: false, error: "Paste the JSON list from your Claude Project first." };
  const arr = extractArray(unfence(text)) ?? extractArray(text);
  if (!arr) return { ok: false, error: "Could not find a JSON list in this text. It should start with [ and end with ]." };
  if (arr.length === 0) return { ok: false, error: "The list is empty." };

  const maxDay = ctx.lengthDays + WINDOW_SLACK_DAYS;
  const taken = new Set(ctx.takenIds);
  const valid: Benefit[] = [];
  const problems: RoundtripProblem[] = [];
  arr.forEach((raw, i) => {
    const index = i + 1;
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
      problems.push({ index, errors: ["This item is not an object with the benefit fields."] });
      return;
    }
    const rec = raw as Record<string, unknown>;
    const given = typeof rec["id"] === "string" ? rec["id"].trim() : "";
    const id = given !== "" && given.length <= 64 && !taken.has(given) ? given : freshId(taken);
    const parsed = Benefit.safeParse({ ...rec, id, origin: "roundtrip" });
    const errors: string[] = [];
    if (!parsed.success) for (const issue of parsed.error.issues) errors.push(describeIssue(issue));
    else if (parsed.data.windowEndDay > maxDay) errors.push(`The window must be within days 1 to ${maxDay}.`);
    if (parsed.success && errors.length === 0) {
      taken.add(id);
      valid.push(parsed.data);
    } else problems.push({ index, errors: [...new Set(errors)] });
  });
  return { ok: true, valid, problems };
}
