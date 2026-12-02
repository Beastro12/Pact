/**
 * Pact data schema. ORCHESTRATOR-OWNED (CLAUDE.md rule 2): build leads read this, never edit it.
 * Every stored record, import and paste-back is validated with these Zod schemas.
 * Bump SCHEMA_VERSION and add a migration in ./migrations.ts for any change to stored shape.
 */
import { z } from "zod";

export const SCHEMA_VERSION = 3 as const;

export const CLAIM_TAGS = ["VER", "INF", "UNV", "P"] as const;
export const ClaimTag = z.enum(CLAIM_TAGS);
export type ClaimTag = z.infer<typeof ClaimTag>;

export const DIMENSIONS = [
  "body", // physical health, fitness, skin, breathing, heart
  "brain", // focus, attention, memory, mental clarity
  "mood", // emotional state, anxiety, calm, patience
  "sleep_energy", // sleep quality, mornings, daytime energy
  "social", // partner, family, friends, presence, conversations
  "work", // output, deep work, decisions, reputation
  "time", // hours back and what they go to
  "money", // direct spend saved and what it can fund
  "self", // self-trust, identity, pride, keeping promises to yourself
  "joy", // pleasure in ordinary things, hobbies, curiosity
] as const;
export const Dimension = z.enum(DIMENSIONS);
export type Dimension = z.infer<typeof Dimension>;

export const LIBRARY_KEYS = ["alcohol", "nicotine", "cannabis", "gaming", "social", "phone"] as const;
export const LibraryKey = z.enum(LIBRARY_KEYS);
export type LibraryKey = z.infer<typeof LibraryKey>;

export const PACT_LENGTH_MIN = 7;
export const PACT_LENGTH_MAX = 90;
export const PACT_LENGTH_DEFAULT = 30;

/** Plain-text field: trimmed, non-empty, bounded. Rendered as text, never HTML (safety rule 5). */
const text = (max: number) => z.string().trim().min(1).max(max);
/** ISO calendar date, Europe/Helsinki (YYYY-MM-DD). */
const isoDate = z.iso.date();
const isoDateTime = z.iso.datetime({ offset: true });
const id = z.string().min(1).max(64);

export const BenefitSource = z.object({
  title: text(300),
  url: z.url({ protocol: /^https$/ }),
});

export const Benefit = z
  .object({
    id,
    dimension: Dimension,
    text: text(300),
    windowStartDay: z.number().int().min(1).max(365),
    windowEndDay: z.number().int().min(1).max(365),
    tag: ClaimTag, // required: a benefit with no tag fails (safety rule 6)
    source: BenefitSource.optional(),
    howItFeels: text(600),
    lookFor: text(600),
    helpIt: text(600),
    whatItAdds: text(600),
    /**
     * Money items (v2): the app shows the amount from the owner's own input, never an invented number.
     * "dailySpend×day" → pact.dailySpendEur × windowEndDay (and × current day while the window is open).
     */
    amountFormula: z.literal("dailySpend×day").optional(),
    /**
     * v3: where the benefit came from. "roundtrip" = pasted back from the owner's Claude Project; its tags and sources
     * were NOT checked by Pact, so the UI and exports must say so ("source not checked by Pact"). Absent = library or
     * typed by the owner (pre-v3 data).
     */
    origin: z.enum(["library", "owner", "roundtrip"]).optional(),
  })
  .superRefine((b, ctx) => {
    if (b.windowEndDay < b.windowStartDay) {
      ctx.addIssue({ code: "custom", path: ["windowEndDay"], message: "Window ends before it starts." });
    }
    if (b.tag === "VER" && !b.source) {
      // safety rule 6
      ctx.addIssue({ code: "custom", path: ["source"], message: "A VER benefit needs a source." });
    }
  });
export type Benefit = z.infer<typeof Benefit>;

export const Amendment = z.object({
  at: isoDateTime,
  reason: text(1000),
  diff: text(4000),
});
export type Amendment = z.infer<typeof Amendment>;

export const PactMode = z.enum(["abstain", "limit"]);
export type PactMode = z.infer<typeof PactMode>;

export const PactStatus = z.enum(["draft", "active", "done", "stopped"]);
export type PactStatus = z.infer<typeof PactStatus>;

export const Pact = z
  .object({
    id,
    name: text(80), // free text, any habit
    libraryKey: LibraryKey.optional(),
    mode: PactMode,
    ruleText: z.string().trim().max(300), // required non-empty when mode === 'limit'
    why: z.string().trim().max(2000),
    lengthDays: z.number().int().min(PACT_LENGTH_MIN).max(PACT_LENGTH_MAX),
    startDate: isoDate,
    lockedAt: isoDateTime.optional(),
    returns: z.array(Benefit).max(40),
    amendments: z.array(Amendment),
    status: PactStatus,
    /** v2: owner's own estimate of what the habit costs per day, in euros. Feeds money benefits. */
    dailySpendEur: z.number().min(0).max(10000).optional(),
    /** v2: safety acknowledgements, with when they were given. alcoholGuardAt is required to lock an alcohol pact. */
    safetyAcks: z.object({ alcoholGuardAt: isoDateTime.optional() }).optional(),
  })
  .superRefine((p, ctx) => {
    if (p.mode === "limit" && p.ruleText.length === 0) {
      ctx.addIssue({ code: "custom", path: ["ruleText"], message: "A limit pact needs a rule." });
    }
    if (p.status !== "draft" && !p.lockedAt) {
      ctx.addIssue({ code: "custom", path: ["lockedAt"], message: "Only a draft can be unlocked." });
    }
  });
export type Pact = z.infer<typeof Pact>;

const scale1to5 = z.number().int().min(1).max(5);

export const PactDayEntry = z.object({
  pactId: id,
  craving: z.number().int().min(0).max(10),
  slip: z.boolean(),
  slipNote: z.string().trim().max(2000).optional(),
});
export type PactDayEntry = z.infer<typeof PactDayEntry>;

export const BenefitNoticed = z.object({
  pactId: id,
  benefitId: id,
  note: z.string().trim().max(2000).optional(),
});
export type BenefitNoticed = z.infer<typeof BenefitNoticed>;

export const DailyLog = z.object({
  date: isoDate, // one per day (primary key)
  pacts: z.array(PactDayEntry),
  mood: scale1to5.optional(),
  sleep: scale1to5.optional(),
  energy: scale1to5.optional(),
  journal: z.string().max(20000).optional(),
  benefitsNoticed: z.array(BenefitNoticed),
});
export type DailyLog = z.infer<typeof DailyLog>;

/** A plain fact shown with a library entry (not a benefit). Same tag rule: VER needs a source. */
export const LibraryNote = z
  .object({ id, text: text(600), tag: ClaimTag, source: BenefitSource.optional() })
  .superRefine((n, ctx) => {
    if (n.tag === "VER" && !n.source) {
      ctx.addIssue({ code: "custom", path: ["source"], message: "A VER note needs a source." });
    }
  });
export type LibraryNote = z.infer<typeof LibraryNote>;

export const SupportLine = z.object({
  name: text(120),
  url: z.url({ protocol: /^https$/ }),
  phone: z.string().trim().max(40).optional(),
  hours: z.string().trim().max(200).optional(),
  hoursTag: ClaimTag, // nicotine/Stumppi hours stay UNV until rechecked (safety rule 4)
});
export type SupportLine = z.infer<typeof SupportLine>;

/** One file per habit in src/content/library/<key>.json. Validated at build/test time and at load. */
export const LibraryEntry = z.object({
  key: LibraryKey,
  name: text(80),
  /** Lowercase words that match a free-text pact name to this entry (e.g. "beer", "drinking"). */
  aliases: z.array(z.string().trim().toLowerCase().min(2).max(40)).max(60), // raised from 30 (D-018): Finnish inflection needs more verified aliases per habit
  /**
   * D-019: whole words that must NOT match even though a `*` stem alias prefix-matches them
   * (e.g. stem "viina*" with exception "viinakset"). Matched after the same normalisation as names.
   * Every entry must be justified in docs/sources.md and verified by scripts/check-aliases.py.
   */
  aliasExceptions: z.array(z.string().trim().toLowerCase().min(2).max(40)).max(200).default([]),
  benefits: z.array(Benefit).min(10).max(16),
  notes: z.array(LibraryNote).max(10),
  support: z.array(SupportLine).max(5),
  /** When the sources in this file were last opened and checked, ISO date. */
  sourcesCheckedOn: isoDate,
});
export type LibraryEntry = z.infer<typeof LibraryEntry>;

/** Facts that apply to every habit ("All" rows in the build prompt). src/content/library/_general.json */
export const LibraryGeneral = z.object({ notes: z.array(LibraryNote).max(20), sourcesCheckedOn: isoDate });
export type LibraryGeneral = z.infer<typeof LibraryGeneral>;

/** Envelope for backups and any whole-DB export. Version travels with the data. */
export const BackupEnvelope = z.object({
  app: z.literal("pact"),
  schemaVersion: z.number().int().min(1),
  exportedAt: isoDateTime,
  pacts: z.array(z.unknown()),
  logs: z.array(z.unknown()),
});
export type BackupEnvelope = z.infer<typeof BackupEnvelope>;

/** Max size of any untrusted import (backup restore, paste-back JSON). Safety rule 5. */
export const MAX_IMPORT_BYTES = 200 * 1024;
