import { describe, expect, it } from "vitest";
import { handleFetch, runCron, type Deps } from "../src/handler";
import { APP_ORIGIN, ENDPOINT, makeEnv, putBody, req, sha256hex, TOKEN } from "./helpers";

function deps(now = "2026-01-15T19:30:00Z"): Deps & { sent: string[] } {
  const sent: string[] = [];
  return {
    sent,
    now: () => new Date(now),
    send: async (e) => {
      sent.push(e);
      return 201;
    },
  };
}

/** A KV that records every touch, to prove a refused request does no work. */
function spyEnv() {
  const env = makeEnv();
  const touched: string[] = [];
  for (const m of ["get", "put", "delete", "list"] as const) {
    const orig = (env.SUBS[m] as (...a: unknown[]) => unknown).bind(env.SUBS);
    (env.SUBS as unknown as Record<string, unknown>)[m] = (...a: unknown[]) => {
      touched.push(m);
      return orig(...a);
    };
  }
  return { env, touched };
}

const noAuth = (method: string, path: string, body: unknown, authorization?: string) => {
  const r = req(method, path, body);
  r.headers.delete("authorization");
  if (authorization !== undefined) r.headers.set("authorization", authorization);
  return r;
};

const ROUTES: [string, string, unknown][] = [
  ["PUT", "/sub", putBody()],
  ["PATCH", "/sub", { endpoint: ENDPOINT, time: "20:00" }],
  ["DELETE", "/sub", { endpoint: ENDPOINT }],
  ["POST", "/test", { endpoint: ENDPOINT }],
  ["PUT", "/nope", {}],
  ["GET", "/sub", undefined],
];

describe("owner token", () => {
  it.each(ROUTES)("%s %s: missing, wrong, wrong scheme and near-miss tokens get 401 and no KV access", async (method, path, body) => {
    for (const auth of [undefined, "", "Bearer ", "Bearer wrong", `Bearer ${TOKEN}x`, `Bearer ${TOKEN.slice(0, -1)}`, TOKEN, `Basic ${TOKEN}`, `bearer ${TOKEN}`]) {
      const { env, touched } = spyEnv();
      const res = await handleFetch(noAuth(method, path, body, auth), env, deps());
      expect(res.status, String(auth)).toBe(401);
      expect(touched, String(auth)).toEqual([]);
    }
  });
  it("an unset OWNER_TOKEN refuses everything (fail closed), even an empty bearer", async () => {
    const env = { ...makeEnv(), OWNER_TOKEN: "" };
    expect((await handleFetch(noAuth("PUT", "/sub", putBody(), "Bearer "), env, deps())).status).toBe(401);
    expect((await handleFetch(req("PUT", "/sub", putBody()), env, deps())).status).toBe(401);
  });
  it("the right token is accepted on every route", async () => {
    const env = makeEnv();
    for (const [m, p, b] of ROUTES.slice(0, 4)) expect([204, 404]).toContain((await handleFetch(req(m, p, b), env, deps())).status);
  });
  it("the preflight needs no token (browsers never attach one) and allows the Authorization header", async () => {
    const r = new Request("https://worker.example.test/sub", { method: "OPTIONS", headers: { origin: APP_ORIGIN } });
    const res = await handleFetch(r, makeEnv(), deps());
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-headers")).toBe("content-type, authorization");
  });
  it("the attack test: a forged allowed Origin without the token cannot fill the index", async () => {
    const { env, touched } = spyEnv();
    for (let i = 0; i < 60; i++) {
      const r = noAuth("PUT", "/sub", putBody({ endpoint: `https://fcm.googleapis.com/fcm/send/a${i}` }));
      expect((await handleFetch(r, env, deps())).status).toBe(401);
    }
    expect(touched).toEqual([]);
    expect(env.SUBS.data.size).toBe(0);
  });
});

describe("data minimisation", () => {
  it("the stored record is exactly {endpoint, time, tz, lastSentDate}", async () => {
    const env = makeEnv();
    await handleFetch(req("PUT", "/sub", putBody({ time: "22:00" })), env, deps());
    const key = [...env.SUBS.data.keys()].find((k) => k.startsWith("sub:")) as string;
    const rec = JSON.parse(env.SUBS.data.get(key) as string);
    expect(Object.keys(rec).sort()).toEqual(["endpoint", "lastSentDate", "time", "tz"]);
    expect(rec).toEqual({ endpoint: ENDPOINT, time: "22:00", tz: "Europe/Helsinki", lastSentDate: null });
    expect(env.SUBS.data.get(key)).not.toMatch(/p256dh|auth/);
  });
  it("a PUT that still carries keys is refused, nothing stored", async () => {
    const env = makeEnv();
    const body = { subscription: { endpoint: ENDPOINT, keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } }, time: "21:00", tz: "Europe/Helsinki" };
    expect((await handleFetch(req("PUT", "/sub", body), env, deps())).status).toBe(400);
    expect([...env.SUBS.data.keys()]).toEqual([]);
  });
});

describe("no immediate fire when the chosen time has already passed today", () => {
  const T2130 = "2026-01-15T19:30:00Z"; // 21:30 Helsinki
  it("PUT at 21:30 for 21:00: cron at 21:31 sends nothing, next day 21:00 sends once", async () => {
    const env = makeEnv();
    const d = deps(T2130);
    expect((await handleFetch(req("PUT", "/sub", putBody({ time: "21:00" })), env, d)).status).toBe(204);
    await runCron(env, new Date("2026-01-15T19:31:00Z"), d.send);
    expect(d.sent).toEqual([]);
    await runCron(env, new Date("2026-01-16T19:00:00Z"), d.send);
    expect(d.sent).toEqual([ENDPOINT]);
  });
  it("PATCH at 21:30 to 21:00 behaves the same", async () => {
    const env = makeEnv();
    const d = deps("2026-01-15T10:00:00Z");
    await handleFetch(req("PUT", "/sub", putBody({ time: "23:00" })), env, d);
    const later = deps(T2130);
    expect((await handleFetch(req("PATCH", "/sub", { endpoint: ENDPOINT, time: "21:00" }), env, later)).status).toBe(204);
    await runCron(env, new Date("2026-01-15T19:31:00Z"), later.send);
    expect(later.sent).toEqual([]);
    await runCron(env, new Date("2026-01-16T19:00:00Z"), later.send);
    expect(later.sent.length).toBe(1);
  });
  it("a time still ahead today is not suppressed", async () => {
    const env = makeEnv();
    const d = deps(T2130);
    await handleFetch(req("PUT", "/sub", putBody({ time: "22:00" })), env, d);
    await runCron(env, new Date("2026-01-15T20:00:00Z"), d.send); // 22:00
    expect(d.sent.length).toBe(1);
  });
  it("suppressed at 21:30 for 21:00, then PATCH to 22:00 the same evening: one nudge at 22:00", async () => {
    const env = makeEnv();
    const d = deps(T2130);
    await handleFetch(req("PUT", "/sub", putBody({ time: "21:00" })), env, d);
    await handleFetch(req("PATCH", "/sub", { endpoint: ENDPOINT, time: "22:00" }), env, d);
    await runCron(env, new Date("2026-01-15T19:45:00Z"), d.send); // 21:45
    expect(d.sent).toEqual([]);
    await runCron(env, new Date("2026-01-15T20:00:00Z"), d.send); // 22:00
    await runCron(env, new Date("2026-01-15T20:01:00Z"), d.send);
    expect(d.sent).toEqual([ENDPOINT]);
  });
  it("suppressed, then PATCH to a time already passed: still 0 sends today, 1 tomorrow", async () => {
    const env = makeEnv();
    const d = deps(T2130);
    await handleFetch(req("PUT", "/sub", putBody({ time: "21:00" })), env, d);
    await handleFetch(req("PATCH", "/sub", { endpoint: ENDPOINT, time: "20:00" }), env, d);
    await runCron(env, new Date("2026-01-15T20:30:00Z"), d.send);
    expect(d.sent).toEqual([]);
    await runCron(env, new Date("2026-01-16T18:00:00Z"), d.send); // 20:00 next day
    expect(d.sent.length).toBe(1);
  });
  it("a real send today, then PATCH to later today: no second send", async () => {
    const env = makeEnv();
    const d = deps("2026-01-15T10:00:00Z");
    await handleFetch(req("PUT", "/sub", putBody({ time: "21:00" })), env, d);
    await runCron(env, new Date("2026-01-15T19:00:00Z"), d.send);
    expect(d.sent.length).toBe(1);
    const later = deps("2026-01-15T19:10:00Z");
    await handleFetch(req("PATCH", "/sub", { endpoint: ENDPOINT, time: "22:00" }), env, later);
    await runCron(env, new Date("2026-01-15T20:00:00Z"), d.send);
    expect(d.sent.length).toBe(1);
    expect(Object.keys(JSON.parse(env.SUBS.data.get(`sub:${await sha256hex(ENDPOINT)}`) as string)).sort()).toEqual(["endpoint", "lastSentDate", "time", "tz"]);
  });
});
