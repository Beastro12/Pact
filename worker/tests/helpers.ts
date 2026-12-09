import type { Env, KV } from "../src/types";

/** In-memory stand-in for a Workers KV namespace (list with prefix and cursor, put with optional TTL, which is recorded only). */
export class MemoryKV implements KV {
  readonly data = new Map<string, string>();
  listCalls = 0;
  readonly ttls = new Map<string, number | undefined>();
  async get(key: string): Promise<string | null> {
    return this.data.get(key) ?? null;
  }
  async put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void> {
    this.data.set(key, value);
    this.ttls.set(key, opts?.expirationTtl);
  }
  async delete(key: string): Promise<void> {
    this.data.delete(key);
    this.ttls.delete(key);
  }
  async list(opts?: { prefix?: string; cursor?: string; limit?: number }) {
    this.listCalls++;
    const prefix = opts?.prefix ?? "";
    const limit = opts?.limit ?? 2; // tiny pages on purpose: forces the cursor loop to work
    const all = [...this.data.keys()].filter((k) => k.startsWith(prefix)).sort();
    const start = opts?.cursor ? Number(opts.cursor) : 0;
    const page = all.slice(start, start + limit);
    const done = start + limit >= all.length;
    return { keys: page.map((name) => ({ name })), list_complete: done, cursor: done ? undefined : String(start + limit) };
  }
}

export const APP_ORIGIN = "https://app.example.test";
export const TOKEN = "T0kenForTests_abcdefghijklmnopqrstuvwxyz0123456789";

export function makeEnv(kv = new MemoryKV()): Env & { SUBS: MemoryKV } {
  return { SUBS: kv, ALLOWED_ORIGIN: APP_ORIGIN, VAPID_PUBLIC_KEY: "", VAPID_PRIVATE_KEY: "", VAPID_SUBJECT: "mailto:owner@example.test", OWNER_TOKEN: TOKEN };
}

export const ENDPOINT = "https://web.push.apple.com/QAbCdEf123-_";

export function putBody(over: Record<string, unknown> = {}) {
  return { endpoint: ENDPOINT, time: "21:00", tz: "Europe/Helsinki", ...over };
}

export function req(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
  const raw = body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body);
  return new Request(`https://worker.example.test${path}`, {
    method,
    body: raw,
    headers: { origin: APP_ORIGIN, authorization: `Bearer ${TOKEN}`, ...(raw === undefined ? {} : { "content-type": "application/json" }), ...headers },
  });
}

export async function sha256hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
