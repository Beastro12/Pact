/** The slice of the Workers KV API this worker uses (so tests can use an in-memory stand-in). */
export interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
  list(opts?: { prefix?: string; cursor?: string }): Promise<{ keys: { name: string }[]; list_complete: boolean; cursor?: string }>;
}

export interface Env {
  SUBS: KV;
  /** The app's origin, e.g. https://beastro12.github.io (a var in wrangler.toml). */
  ALLOWED_ORIGIN: string;
  /** Worker secrets. Never in the repo. */
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string;
  VAPID_SUBJECT: string;
  /** The owner token: every request must carry `Authorization: Bearer <this>`. Unset or empty refuses everything. */
  OWNER_TOKEN: string;
}

/**
 * Everything the worker stores about a person, under the key `sub:<SHA-256 hex of the endpoint>`.
 * Exactly these four fields. No p256dh/auth keys: the push body is empty, so they are never needed.
 * `lastSentDate` (Helsinki date YYYY-MM-DD, or null) is the only bookkeeping field.
 */
export interface SubRecord {
  endpoint: string;
  time: string;
  tz: "Europe/Helsinki";
  lastSentDate: string | null;
}
