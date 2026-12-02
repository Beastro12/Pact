/**
 * Unsent note drafts. A hard reload can cut an IndexedDB write short, so each keystroke is also kept synchronously
 * in localStorage (a per-viewer convenience). A note belongs to (pact, benefit), not to a screen date, so the key has
 * no date. The draft remembers `base`, the stored note when editing began: it is restored only while the stored note
 * still equals `base`, so an old draft can never overwrite newer text.
 */

export const MAX_NOTE_LENGTH = 2000;

export interface Draft {
  text: string;
  base: string;
}

export const draftKey = (pactId: string, benefitId: string): string => `pact:note-draft:${pactId}:${benefitId}`;

/** A draft from storage, or null when it is missing, not JSON, the wrong shape or too long. */
export function parseDraft(raw: string | null): Draft | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const { text, base } = value as Record<string, unknown>;
  if (typeof text !== "string" || typeof base !== "string") return null;
  if (text.length > MAX_NOTE_LENGTH || base.length > MAX_NOTE_LENGTH) return null;
  return { text, base };
}

/** The draft to put back into the field, or null to drop it. `stored` is the note stored now ("" when none). */
export function draftToRestore(draft: Draft | null, stored: string): Draft | null {
  if (!draft) return null;
  if (draft.base !== stored) return null; // the stored note moved on since this draft began: the newer note wins
  if (draft.text === stored) return null; // nothing left to save
  return draft;
}

export function readDraft(key: string): Draft | null {
  try {
    return parseDraft(localStorage.getItem(key));
  } catch {
    return null;
  }
}

/** `null` removes the draft. A blocked or full storage is ignored: the other save paths still apply. */
export function writeDraft(key: string, draft: Draft | null): void {
  try {
    if (draft === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // storage blocked
  }
}
