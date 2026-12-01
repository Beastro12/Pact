/**
 * Pact data schema. ORCHESTRATOR-OWNED (CLAUDE.md rule 2): build leads read this, never edit it.
 * Every stored record, import and paste-back is validated with these Zod schemas.
 * Bump SCHEMA_VERSION and add a migration in ./migrations.ts for any change to stored shape.
 */
import { z } from "zod";

export const SCHEMA_VERSION = 1 as const;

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
