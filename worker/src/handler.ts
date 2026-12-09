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
  // CORS is the only gate on who may call (no accounts): the endpoint URL itself is the secret that names a record.
  if (request.headers.get("origin") !== env.ALLOWED_ORIGIN) return new Response(JSON.stringify({ error: "origin" }), { status: 403, headers: { "content-type": "application/json" } });

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": env.ALLOWED_ORIGIN,
        "access-control-allow-methods": "PUT, PATCH, DELETE, POST",
        "access-control-allow-headers": "content-type",
        "access-control-max-age": "600",
        vary: "Origin",
      },
    });
  }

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
    const key = await subKey(v.value.subscription.endpoint);
    const prev = await readRecord(env, key);
    const rec: SubRecord = { subscription: v.value.subscription, time: v.value.time, tz: v.value.tz, lastSentDate: prev?.lastSentDate ?? null };
    await env.SUBS.put(key, JSON.stringify(rec));
    return respond(env, 204);
  }

  if (path === "/sub" && request.method === "PATCH") {
    const v = validateEndpointTime(json);
    if (!v.ok) return bad(v);
    const key = await subKey(v.value.endpoint);
    const prev = await readRecord(env, key);
    if (!prev) return fail(env, 404, "unknown subscription");
    await env.SUBS.put(key, JSON.stringify({ ...prev, time: v.value.time } satisfies SubRecord));
    return respond(env, 204);
  }

  if (path === "/sub" && request.method === "DELETE") {
    const v = validateEndpointOnly(json);
    if (!v.ok) return bad(v);
    await env.SUBS.delete(await subKey(v.value.endpoint));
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
    return fail(env, 410, "subscription expired");
  }
  return status >= 200 && status < 300 ? respond(env, 204) : fail(env, 502, "push failed");
}

/**
 * Every minute: send one empty push to each record whose time is the current Helsinki HH:MM and that was not sent today.
 * A missed minute means no nudge that day (we match the minute exactly so changing the time never fires a late push).
 */
export async function runCron(env: Env, now: Date, send: Deps["send"]): Promise<void> {
  const { date, time } = helsinkiNow(now);
  let cursor: string | undefined;
  do {
    const page = await env.SUBS.list(cursor ? { prefix: "sub:", cursor } : { prefix: "sub:" });
    for (const { name } of page.keys) {
      const rec = await readRecord(env, name);
      if (!rec || rec.time !== time || rec.lastSentDate === date) continue;
      let status: number;
      try {
        status = await send(rec.subscription.endpoint);
      } catch {
        continue;
      }
      if (status === 404 || status === 410) await env.SUBS.delete(name);
      else if (status >= 200 && status < 300) await env.SUBS.put(name, JSON.stringify({ ...rec, lastSentDate: date } satisfies SubRecord));
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
}
