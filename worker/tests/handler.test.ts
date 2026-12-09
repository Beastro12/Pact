import { describe, expect, it } from "vitest";
import { handleFetch, runCron, type Deps } from "../src/handler";
import { APP_ORIGIN, ENDPOINT, KEYS, makeEnv, putBody, req, sha256hex } from "./helpers";

function deps(over: Partial<Deps> = {}): Deps & { sent: string[] } {
  const sent: string[] = [];
  return {
    sent,
    now: () => new Date("2026-01-15T19:00:00Z"),
    send: async (endpoint) => {
      sent.push(endpoint);
      return 201;
    },
    ...over,
  };
}

const keyOf = async (endpoint = ENDPOINT) => `sub:${await sha256hex(endpoint)}`;

describe("PUT /sub", () => {
  it("stores exactly {subscription, time, tz, lastSentDate} under the SHA-256 of the endpoint", async () => {
    const env = makeEnv();
    const res = await handleFetch(req("PUT", "/sub", putBody()), env, deps());
    expect(res.status).toBe(204);
    expect([...env.SUBS.data.keys()]).toEqual([await keyOf()]);
    const rec = JSON.parse(env.SUBS.data.get(await keyOf()) as string);
    expect(rec).toEqual({ subscription: { endpoint: ENDPOINT, keys: KEYS }, time: "21:00", tz: "Europe/Helsinki", lastSentDate: null });
    expect(Object.keys(rec).sort()).toEqual(["lastSentDate", "subscription", "time", "tz"]);
  });

  it("upsert: same endpoint replaces the record, keeps lastSentDate, never duplicates", async () => {
    const env = makeEnv();
    await handleFetch(req("PUT", "/sub", putBody()), env, deps());
    const k = await keyOf();
    env.SUBS.data.set(k, JSON.stringify({ ...JSON.parse(env.SUBS.data.get(k) as string), lastSentDate: "2026-01-15" }));
    await handleFetch(req("PUT", "/sub", putBody({ time: "20:30" })), env, deps());
    expect(env.SUBS.data.size).toBe(1);
    const rec = JSON.parse(env.SUBS.data.get(k) as string);
    expect(rec.time).toBe("20:30");
    expect(rec.lastSentDate).toBe("2026-01-15");
  });

  it.each([
    ["bad host", putBody({ subscription: { endpoint: "https://evil.example/x", keys: KEYS } })],
    ["unknown field", putBody({ extra: "x" })],
    ["bad tz", putBody({ tz: "UTC" })],
    ["bad time", putBody({ time: "25:00" })],
  ])("rejects %s with 400 and stores nothing", async (_n, body) => {
    const env = makeEnv();
    const res = await handleFetch(req("PUT", "/sub", body), env, deps());
    expect(res.status).toBe(400);
    expect(env.SUBS.data.size).toBe(0);
  });

  it("rejects an oversize body (> 2 KB) with 413", async () => {
    const env = makeEnv();
    const big = putBody({ subscription: { endpoint: ENDPOINT, keys: KEYS }, pad: "x".repeat(3000) });
    const res = await handleFetch(req("PUT", "/sub", big), env, deps());
    expect(res.status).toBe(413);
    expect(env.SUBS.data.size).toBe(0);
  });

  it("rejects an oversize body even when content-length is missing or lies", async () => {
    const env = makeEnv();
    const r = new Request("https://worker.example.test/sub", { method: "PUT", body: "x".repeat(3000), headers: { origin: APP_ORIGIN, "content-type": "application/json", "content-length": "10" } });
    expect((await handleFetch(r, env, deps())).status).toBe(413);
  });

  it("rejects non-JSON and wrong content-type", async () => {
    const env = makeEnv();
    expect((await handleFetch(req("PUT", "/sub", "{not json"), env, deps())).status).toBe(400);
    const r = new Request("https://worker.example.test/sub", { method: "PUT", body: JSON.stringify(putBody()), headers: { origin: APP_ORIGIN, "content-type": "text/plain" } });
    expect((await handleFetch(r, env, deps())).status).toBe(415);
  });
});

describe("PATCH /sub", () => {
  it("updates only the time", async () => {
    const env = makeEnv();
    await handleFetch(req("PUT", "/sub", putBody()), env, deps());
    const res = await handleFetch(req("PATCH", "/sub", { endpoint: ENDPOINT, time: "08:15" }), env, deps());
    expect(res.status).toBe(204);
    const rec = JSON.parse(env.SUBS.data.get(await keyOf()) as string);
    expect(rec).toEqual({ subscription: { endpoint: ENDPOINT, keys: KEYS }, time: "08:15", tz: "Europe/Helsinki", lastSentDate: null });
  });
  it("404 for an unknown endpoint, 400 for an extra field", async () => {
    const env = makeEnv();
    expect((await handleFetch(req("PATCH", "/sub", { endpoint: ENDPOINT, time: "08:15" }), env, deps())).status).toBe(404);
    await handleFetch(req("PUT", "/sub", putBody()), env, deps());
    expect((await handleFetch(req("PATCH", "/sub", { endpoint: ENDPOINT, time: "08:15", tz: "UTC" }), env, deps())).status).toBe(400);
  });
});

describe("DELETE /sub", () => {
  it("removes the record, 204, and is idempotent", async () => {
    const env = makeEnv();
    await handleFetch(req("PUT", "/sub", putBody()), env, deps());
    expect((await handleFetch(req("DELETE", "/sub", { endpoint: ENDPOINT }), env, deps())).status).toBe(204);
    expect(env.SUBS.data.size).toBe(0);
    expect((await handleFetch(req("DELETE", "/sub", { endpoint: ENDPOINT }), env, deps())).status).toBe(204);
  });
  it("400 on extra fields and keeps the record", async () => {
    const env = makeEnv();
    await handleFetch(req("PUT", "/sub", putBody()), env, deps());
    expect((await handleFetch(req("DELETE", "/sub", { endpoint: ENDPOINT, all: true }), env, deps())).status).toBe(400);
    expect(env.SUBS.data.size).toBe(1);
  });
});

describe("POST /test", () => {
  it("sends one push now and returns 204", async () => {
    const env = makeEnv();
    const d = deps();
    await handleFetch(req("PUT", "/sub", putBody()), env, d);
    expect((await handleFetch(req("POST", "/test", { endpoint: ENDPOINT }), env, d)).status).toBe(204);
    expect(d.sent).toEqual([ENDPOINT]);
  });
  it("is limited to 1 per minute per endpoint (429), the limit marker expires and holds only the hash", async () => {
    const env = makeEnv();
    const d = deps();
    await handleFetch(req("PUT", "/sub", putBody()), env, d);
    await handleFetch(req("POST", "/test", { endpoint: ENDPOINT }), env, d);
    const second = await handleFetch(req("POST", "/test", { endpoint: ENDPOINT }), env, d);
    expect(second.status).toBe(429);
    expect(d.sent.length).toBe(1);
    const rl = [...env.SUBS.data.keys()].filter((k) => k.startsWith("rl:"));
    expect(rl).toEqual([`rl:${await sha256hex(ENDPOINT)}`]);
    expect(env.SUBS.ttls.get(rl[0] as string)).toBeGreaterThanOrEqual(60);
  });
  it("404 for an unknown endpoint, nothing sent", async () => {
    const d = deps();
    expect((await handleFetch(req("POST", "/test", { endpoint: ENDPOINT }), makeEnv(), d)).status).toBe(404);
    expect(d.sent).toEqual([]);
  });
  it("410 from the push service deletes the record and answers 410", async () => {
    const env = makeEnv();
    const d = deps({ send: async () => 410 });
    await handleFetch(req("PUT", "/sub", putBody()), env, d);
    expect((await handleFetch(req("POST", "/test", { endpoint: ENDPOINT }), env, d)).status).toBe(410);
    expect(env.SUBS.data.has(await keyOf())).toBe(false);
  });
  it("other push failures answer 502 and keep the record", async () => {
    const env = makeEnv();
    const d = deps({ send: async () => 500 });
    await handleFetch(req("PUT", "/sub", putBody()), env, d);
    expect((await handleFetch(req("POST", "/test", { endpoint: ENDPOINT }), env, d)).status).toBe(502);
    expect(env.SUBS.data.has(await keyOf())).toBe(true);
  });
});

describe("CORS and routing", () => {
  it("answers the preflight for the app origin only", async () => {
    const ok = await handleFetch(req("OPTIONS", "/sub", undefined, { "access-control-request-method": "PUT" }), makeEnv(), deps());
    expect(ok.status).toBe(204);
    expect(ok.headers.get("access-control-allow-origin")).toBe(APP_ORIGIN);
    expect(ok.headers.get("access-control-allow-methods")).toBe("PUT, PATCH, DELETE, POST");
    expect(ok.headers.get("access-control-allow-headers")).toBe("content-type");
    const bad = await handleFetch(req("OPTIONS", "/sub", undefined, { origin: "https://evil.example" }), makeEnv(), deps());
    expect(bad.status).toBe(403);
    expect(bad.headers.get("access-control-allow-origin")).toBeNull();
  });
  it("refuses other origins and a missing origin without touching storage", async () => {
    const env = makeEnv();
    expect((await handleFetch(req("PUT", "/sub", putBody(), { origin: "https://evil.example" }), env, deps())).status).toBe(403);
    const noOrigin = new Request("https://worker.example.test/sub", { method: "PUT", body: JSON.stringify(putBody()), headers: { "content-type": "application/json" } });
    expect((await handleFetch(noOrigin, env, deps())).status).toBe(403);
    expect(env.SUBS.data.size).toBe(0);
  });
  it("answers allowed responses with the allow-origin header; 404 and 405 for the rest", async () => {
    const env = makeEnv();
    const ok = await handleFetch(req("PUT", "/sub", putBody()), env, deps());
    expect(ok.headers.get("access-control-allow-origin")).toBe(APP_ORIGIN);
    expect((await handleFetch(req("PUT", "/nope", putBody()), env, deps())).status).toBe(404);
    expect((await handleFetch(req("GET", "/sub"), env, deps())).status).toBe(405);
  });
});

describe("cron (runCron)", () => {
  async function seed(time = "21:00", endpoint = ENDPOINT) {
    const env = makeEnv();
    await handleFetch(req("PUT", "/sub", putBody({ time, subscription: { endpoint, keys: KEYS } })), env, deps());
    return env;
  }
  const rec = (env: ReturnType<typeof makeEnv>, k: string) => JSON.parse(env.SUBS.data.get(k) as string);

  it("winter: sends at 19:00 UTC (21:00 Helsinki), not at 18:00 UTC", async () => {
    const env = await seed();
    const d = deps();
    await runCron(env, new Date("2026-01-15T18:00:00Z"), d.send);
    expect(d.sent).toEqual([]);
    await runCron(env, new Date("2026-01-15T19:00:00Z"), d.send);
    expect(d.sent).toEqual([ENDPOINT]);
  });
  it("summer: sends at 18:00 UTC (21:00 Helsinki), not at 19:00 UTC", async () => {
    const env = await seed();
    const d = deps();
    await runCron(env, new Date("2026-07-15T19:00:00Z"), d.send);
    expect(d.sent).toEqual([]);
    await runCron(env, new Date("2026-07-15T18:00:00Z"), d.send);
    expect(d.sent).toEqual([ENDPOINT]);
  });
  it("sends once per Helsinki day, and again the next day; records lastSentDate", async () => {
    const env = await seed();
    const d = deps();
    const at = new Date("2026-01-15T19:00:00Z");
    await runCron(env, at, d.send);
    await runCron(env, at, d.send); // same minute again (retry, overlapping run)
    expect(d.sent.length).toBe(1);
    expect(rec(env, await keyOf()).lastSentDate).toBe("2026-01-15");
    await runCron(env, new Date("2026-01-16T19:00:00Z"), d.send);
    expect(d.sent.length).toBe(2);
    expect(Object.keys(rec(env, await keyOf())).sort()).toEqual(["lastSentDate", "subscription", "time", "tz"]);
  });
  it("fall-back hour (03:30 happens twice on 25 Oct 2026) still sends once", async () => {
    const env = await seed("03:30");
    const d = deps();
    await runCron(env, new Date("2026-10-24T23:30:00Z"), d.send); // 02:30 EEST... not a match
    await runCron(env, new Date("2026-10-25T00:30:00Z"), d.send); // 03:30 EEST (first)
    await runCron(env, new Date("2026-10-25T01:30:00Z"), d.send); // 03:30 EET (second)
    expect(d.sent.length).toBe(1);
  });
  it("only sends to records whose time matches", async () => {
    const env = await seed("21:00");
    await handleFetch(req("PUT", "/sub", putBody({ time: "07:00", subscription: { endpoint: "https://fcm.googleapis.com/fcm/send/other", keys: KEYS } })), env, deps());
    const d = deps();
    await runCron(env, new Date("2026-01-15T19:00:00Z"), d.send);
    expect(d.sent).toEqual([ENDPOINT]);
  });
  it("404 and 410 delete the record; other failures keep it and do not mark it sent", async () => {
    for (const status of [404, 410]) {
      const env = await seed();
      await runCron(env, new Date("2026-01-15T19:00:00Z"), async () => status);
      expect(env.SUBS.data.size).toBe(0);
    }
    const env = await seed();
    await runCron(env, new Date("2026-01-15T19:00:00Z"), async () => 503);
    expect(rec(env, await keyOf()).lastSentDate).toBeNull();
    await runCron(env, new Date("2026-01-15T19:00:00Z"), async () => {
      throw new Error("network");
    });
    expect(env.SUBS.data.size).toBe(1);
  });
  it("walks every page of the list and ignores rate-limit markers", async () => {
    const env = makeEnv();
    const d = deps();
    for (let i = 0; i < 5; i++) {
      await handleFetch(req("PUT", "/sub", putBody({ subscription: { endpoint: `https://fcm.googleapis.com/fcm/send/n${i}`, keys: KEYS } })), env, d);
    }
    env.SUBS.data.set("rl:abc", "1");
    await runCron(env, new Date("2026-01-15T19:00:00Z"), d.send);
    expect(d.sent.length).toBe(5);
  });
});
