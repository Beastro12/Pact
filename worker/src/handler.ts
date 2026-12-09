import { helsinkiNow } from "./schedule";
import type { Env, SubRecord } from "./types";
import { MAX_BODY_BYTES, validateEndpointOnly, validateEndpointTime, validatePut, type Result } from "./validate";

export interface Deps {
  /** Sends one empty Web Push to the endpoint; resolves to the push service's HTTP status. */
  send: (endpoint: string) => Promise<number>;
  now: () => Date;
}

const RATE_LIMIT_TTL_S = 60; // Workers KV's minimum expirationTtl, which is also the 1 per minute limit

async function sha256hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const subKey = async (endpoint: string) => `sub:${await sha256hex(endpoint)}`;

/** The index key: a JSON array of record hashes (the part after "sub:"), nothing else. Lets the cron skip KV list. */
export const INDEX_KEY = "idx";
export const MAX_RECORDS = 50;
const CATCH_UP_MIN = 180;

async function readIndex(env: Env): Promise<string[]> {
  const raw = await env.SUBS.get(INDEX_KEY);
  if (raw === null) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Read-modify-write (KV has no transactions; with one or two phones a lost update is not a real risk, and the cron prunes stale hashes). */
async function updateIndex(env: Env, change: (ids: string[]) => string[]): Promise<void> {
  const before = await readIndex(env);
  const after = change(before);
  if (after.length !== before.length) await env.SUBS.put(INDEX_KEY, JSON.stringify(after));
}
const addToIndex = (env: Env, id: string) => updateIndex(env, (ids) => (ids.includes(id) ? ids : [...ids, id]));
const removeFromIndex = (env: Env, id: string) => updateIndex(env, (ids) => ids.filter((x) => x !== id));
const hashOf = (key: string) => key.slice("sub:".length);

/** Constant-time check of `Authorization: Bearer <OWNER_TOKEN>`: compares SHA-256 digests, so length is not leaked either. */
async function authorized(request: Request, env: Env): Promise<boolean> {
  const expected = env.OWNER_TOKEN;
  const header = request.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice(7) : "";
  const [a, b] = await Promise.all([sha256hex(given), sha256hex(typeof expected === "string" ? expected : "")]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0 && typeof expected === "string" && expected.length > 0 && given.length > 0;
}

/** True when `time` (HH:MM) is not later than the Helsinki clock at `now`: sending "now" would fire at once. */
function alreadyPassed(time: string, now: Date): { passed: boolean; date: string } {
  const h = helsinkiNow(now);
  return { passed: minutes(time) <= minutes(h.time), date: h.date };
}

/**
 * What lastSentDate becomes when a time is set on PUT/PATCH. A time already passed today is suppressed with "skip:<date>"
 * (distinct from a real send, which writes the plain date). A real send today is kept. A skip mark is cleared when the new
 * time is still ahead today, so moving the time later the same evening still gives one nudge.
 */
function afterTimeChange(prev: string | null | undefined, time: string, now: Date): string | null {
  const p = alreadyPassed(time, now);
  if (prev === p.date) return prev; // really sent today: never a second nudge
  if (p.passed) return `skip:${p.date}`;
  return prev === `skip:${p.date}` ? null : (prev ?? null);
}

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const rlKey = async (endpoint: string) => `rl:${await sha256hex(endpoint)}`;

function respond(env: Env, status: number, body?: unknown): Response {
  const headers: Record<string, string> = { "access-control-allow-origin": env.ALLOWED_ORIGIN, vary: "Origin" };
  if (body !== undefined) headers["content-type"] = "application/json";
  return new Response(status === 204 ? null : body === undefined ? null : JSON.stringify(body), { status, headers });
}

const fail = (env: Env, status: number, error: string) => respond(env, status, { error });

/** Reads at most MAX_BODY_BYTES + 1 bytes, whatever content-length claims. Returns undefined when over the limit. */
async function readLimited(request: Request): Promise<string | undefined> {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel();
      return undefined;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    all.set(c, at);
    at += c.byteLength;
  }
  return new TextDecoder().decode(all);
}

async function readRecord(env: Env, key: string): Promise<SubRecord | undefined> {
  const raw = await env.SUBS.get(key);
  if (raw === null) return undefined;
  try {
    return JSON.parse(raw) as SubRecord;
  } catch {
    return undefined;
  }
}

export async function handleFetch(request: Request, env: Env, deps: Deps): Promise<Response> {
  // Two gates: the Origin check (CORS, cheap, not authentication) and then the owner token (real auth). Nothing below runs, and KV is not touched, before both pass.
  if (request.headers.get("origin") !== env.ALLOWED_ORIGIN) return new Response(JSON.stringify({ error: "origin" }), { status: 403, headers: { "content-type": "application/json" } });

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": env.ALLOWED_ORIGIN,
        "access-control-allow-methods": "PUT, PATCH, DELETE, POST",
        "access-control-allow-headers": "content-type, authorization",
        "access-control-max-age": "600",
        vary: "Origin",
      },
    });
  }

  if (!(await authorized(request, env))) return fail(env, 401, "unauthorized");

  const path = new URL(request.url).pathname;
  const allowed: Record<string, string[]> = { "/sub": ["PUT", "PATCH", "DELETE"], "/test": ["POST"] };
  const methods = allowed[path];
  if (!methods) return fail(env, 404, "not found");
  if (!methods.includes(request.method)) return fail(env, 405, "method");

  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return fail(env, 415, "content-type");
  const text = await readLimited(request);
  if (text === undefined) return fail(env, 413, "too large");
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return fail(env, 400, "json");
  }
  const bad = (r: Result<unknown>) => fail(env, 400, r.ok ? "invalid" : r.error);

  if (path === "/sub" && request.method === "PUT") {
    const v = validatePut(json);
    if (!v.ok) return bad(v);
    const key = await subKey(v.value.endpoint);
    const prev = await readRecord(env, key);
    if (!prev) {
      const ids = await readIndex(env);
      if (!ids.includes(hashOf(key)) && ids.length >= MAX_RECORDS) return fail(env, 507, "full");
    }
    // A time that has already passed today must not fire at the next cron run: the first nudge is tomorrow.
    const rec: SubRecord = { endpoint: v.value.endpoint, time: v.value.time, tz: v.value.tz, lastSentDate: afterTimeChange(prev?.lastSentDate, v.value.time, deps.now()) };
    await env.SUBS.put(key, JSON.stringify(rec));
    await addToIndex(env, hashOf(key));
    return respond(env, 204);
  }

  if (path === "/sub" && request.method === "PATCH") {
    const v = validateEndpointTime(json);
    if (!v.ok) return bad(v);
    const key = await subKey(v.value.endpoint);
    const prev = await readRecord(env, key);
    if (!prev) return fail(env, 404, "unknown subscription");
    const next: SubRecord = { endpoint: prev.endpoint, time: v.value.time, tz: prev.tz, lastSentDate: afterTimeChange(prev.lastSentDate, v.value.time, deps.now()) };
    await env.SUBS.put(key, JSON.stringify(next));
    return respond(env, 204);
  }

  if (path === "/sub" && request.method === "DELETE") {
    const v = validateEndpointOnly(json);
    if (!v.ok) return bad(v);
    const k = await subKey(v.value.endpoint);
    await env.SUBS.delete(k);
    await removeFromIndex(env, hashOf(k));
    return respond(env, 204);
  }

  // POST /test
  const v = validateEndpointOnly(json);
  if (!v.ok) return bad(v);
  const key = await subKey(v.value.endpoint);
  if (!(await readRecord(env, key))) return fail(env, 404, "unknown subscription");
  const limit = await rlKey(v.value.endpoint);
  if ((await env.SUBS.get(limit)) !== null) return fail(env, 429, "one test per minute");
  await env.SUBS.put(limit, "1", { expirationTtl: RATE_LIMIT_TTL_S });
  let status: number;
  try {
    status = await deps.send(v.value.endpoint);
  } catch {
    return fail(env, 502, "push failed");
  }
  if (status === 404 || status === 410) {
    await env.SUBS.delete(key);
    await removeFromIndex(env, hashOf(key));
    return fail(env, 410, "subscription expired");
  }
  return status >= 200 && status < 300 ? respond(env, 204) : fail(env, 502, "push failed");
}

/**
 * Every minute: one `get` of the index, then one `get` per listed record. Sends one empty push to each record whose
 * reminder time has passed today (Helsinki), is at most 3 hours past, and that was not sent today. Catching up (not matching
 * the exact minute) survives a late cron and the skipped hour on the spring-forward day. Never calls KV `list`.
 */
export async function runCron(env: Env, now: Date, send: Deps["send"]): Promise<void> {
  const { date, time } = helsinkiNow(now);
  const nowMin = minutes(time);
  for (const id of await readIndex(env)) {
    const name = `sub:${id}`;
    const rec = await readRecord(env, name);
    if (!rec) {
      await removeFromIndex(env, id);
      continue;
    }
    const late = nowMin - minutes(rec.time);
    if (late < 0 || late > CATCH_UP_MIN || rec.lastSentDate === date || rec.lastSentDate === `skip:${date}`) continue;
    let status: number;
    try {
      status = await send(rec.endpoint);
    } catch {
      continue;
    }
    if (status === 404 || status === 410) {
      await env.SUBS.delete(name);
      await removeFromIndex(env, id);
    } else if (status >= 200 && status < 300) await env.SUBS.put(name, JSON.stringify({ endpoint: rec.endpoint, time: rec.time, tz: rec.tz, lastSentDate: date } satisfies SubRecord));
  }
}
