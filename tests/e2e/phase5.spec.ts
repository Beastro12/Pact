import { expect, test as base, type Page } from "@playwright/test";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { nav } from "./helpers";
import { watchOutsideRequests, type AllowedCall, type Shape } from "./no-network";

// Phase 5, the one exception to safety rule 1: the app may talk to the reminder server, and only to it, only with
// PUT/PATCH/DELETE /sub and POST /test, and only with exactly the expected body keys. These tests run against
// dist-push/ (built with VITE_PUSH_ORIGIN = the stub below), with a stub worker in place of Cloudflare.

const STUB_PORT = Number(process.env.PACT_STUB_PORT ?? Number(process.env.PACT_E2E_PORT ?? 4174) + 2);
const STUB_ORIGIN = `http://127.0.0.1:${STUB_PORT}`;
const ENDPOINT = "https://web.push.apple.com/E2E-stub-endpoint-0123456789";

const SUB_SHAPE: Shape = { endpoint: null, time: null, tz: null };
const SETUP_CODE = "E2E-setup-code-0123456789abcdefghijklmnop";
const ENDPOINT_TIME_SHAPE: Shape = { endpoint: null, time: null };
const ENDPOINT_SHAPE: Shape = { endpoint: null };
const ALLOWED: AllowedCall[] = [
  { origin: STUB_ORIGIN, method: "PUT", path: "/sub", bodyShape: SUB_SHAPE, bearer: true },
  { origin: STUB_ORIGIN, method: "PATCH", path: "/sub", bodyShape: ENDPOINT_TIME_SHAPE, bearer: true },
  { origin: STUB_ORIGIN, method: "DELETE", path: "/sub", bodyShape: ENDPOINT_SHAPE, bearer: true },
  { origin: STUB_ORIGIN, method: "POST", path: "/test", bodyShape: ENDPOINT_SHAPE, bearer: true },
];

interface Seen {
  method: string;
  path: string;
  body: unknown;
}

/** A stand-in for the Cloudflare worker: keeps records the way the real one does and records every call. */
class Stub {
  readonly seen: Seen[] = [];
  readonly records = new Map<string, { time: string; tz: string }>();
  readonly authOk: boolean[] = []; // one per non-preflight call: did it carry the right bearer?
  testNudges = 0;
  failNext = 0; // answer the next N non-preflight calls with 500
  private server?: Server;

  async start(appOrigin: string) {
    this.server = createServer((req, res) => void this.handle(req, res, appOrigin));
    await new Promise<void>((resolve, reject) => {
      this.server?.once("error", reject);
      this.server?.listen(STUB_PORT, "127.0.0.1", resolve);
    });
    expect((this.server?.address() as AddressInfo).port).toBe(STUB_PORT);
  }
  async stop() {
    await new Promise<void>((resolve) => {
      if (!this.server) return resolve();
      this.server.close(() => resolve());
      this.server.closeAllConnections();
    });
  }
  private async handle(req: IncomingMessage, res: import("node:http").ServerResponse, appOrigin: string) {
    const cors = {
      "access-control-allow-origin": appOrigin,
      "access-control-allow-methods": "PUT, PATCH, DELETE, POST",
      "access-control-allow-headers": "content-type, authorization",
    };
    if (req.method === "OPTIONS") {
      res.writeHead(204, cors).end();
      return;
    }
    let raw = "";
    for await (const chunk of req) raw += String(chunk);
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      body = undefined;
    }
    const path = (req.url ?? "").split("?")[0] ?? "";
    this.seen.push({ method: req.method ?? "", path, body });
    this.authOk.push(req.headers.authorization === `Bearer ${SETUP_CODE}`);
    if (req.headers.authorization !== `Bearer ${SETUP_CODE}`) {
      res.writeHead(401, cors).end();
      return;
    }
    if (this.failNext > 0) {
      this.failNext--;
      res.writeHead(500, cors).end();
      return;
    }
    const b = (body ?? {}) as { endpoint?: string; time?: string; tz?: string };
    if (req.method === "PUT" && path === "/sub" && b.endpoint && b.time && b.tz) this.records.set(b.endpoint, { time: b.time, tz: b.tz });
    else if (req.method === "PATCH" && path === "/sub" && b.endpoint && b.time && this.records.has(b.endpoint)) this.records.set(b.endpoint, { time: b.time, tz: this.records.get(b.endpoint)?.tz ?? "" });
    else if (req.method === "DELETE" && path === "/sub" && b.endpoint) this.records.delete(b.endpoint);
    else if (req.method === "POST" && path === "/test" && b.endpoint && this.records.has(b.endpoint)) this.testNudges++;
    res.writeHead(204, cors).end();
  }
}

/** WebKit under test has no real push service: fake PushManager/Notification. State survives reload (sessionStorage). */
async function fakePush(page: Page, opts: { supported?: boolean } = {}) {
  await page.addInitScript(
    ({ endpoint, supported }) => {
      const w = window as unknown as Record<string, unknown>;
      if (!supported) {
        delete w.PushManager;
        Object.defineProperty(window, "Notification", { value: undefined, configurable: true });
        return;
      }
      const KEY = "__fakeSub";
      const make = () => ({
        endpoint,
        toJSON: () => ({ endpoint, expirationTime: null, keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } }),
        unsubscribe: async () => {
          sessionStorage.removeItem(KEY);
          return true;
        },
      });
      const manager = {
        subscribe: async (o: { userVisibleOnly?: boolean; applicationServerKey?: ArrayBuffer | Uint8Array | string }) => {
          const k = o.applicationServerKey;
          const bytes = k && typeof k !== "string" ? Array.from(new Uint8Array(k instanceof Uint8Array ? k : (k as ArrayBuffer))) : [];
          sessionStorage.setItem("__subscribeArgs", JSON.stringify({ userVisibleOnly: o.userVisibleOnly, key: bytes }));
          sessionStorage.setItem(KEY, "1");
          return make();
        },
        getSubscription: async () => (sessionStorage.getItem(KEY) ? make() : null),
        permissionState: async () => "granted",
      };
      w.PushManager = function PushManager() {};
      Object.defineProperty(ServiceWorkerRegistration.prototype, "pushManager", { get: () => manager, configurable: true });
      Object.defineProperty(window, "Notification", {
        value: Object.assign(function Notification() {}, { permission: "granted", requestPermission: async () => "granted" }),
        configurable: true,
      });
    },
    { endpoint: ENDPOINT, supported: opts.supported ?? true },
  );
}

const test = base.extend<{ stub: Stub; watched: { page: Page; outside: string[] } }>({
  stub: async ({ baseURL }, use) => {
    const stub = new Stub();
    await stub.start(new URL(baseURL ?? "").origin);
    await use(stub);
    await stub.stop();
  },
  watched: async ({ page, baseURL }, use) => {
    const outside = await watchOutsideRequests(page, baseURL ?? "", ALLOWED);
    await fakePush(page);
    await use({ page, outside });
    expect(outside, "requests or CSP violations outside the allowed reminder calls").toEqual([]);
  },
});

async function openReminders(page: Page, opts: { code?: boolean } = {}) {
  await page.goto("/");
  await nav(page, "Settings");
  await expect(page.getByRole("heading", { name: "Reminders", level: 2 })).toBeVisible();
  if (opts.code !== false) {
    await page.getByLabel("Setup code").fill(SETUP_CODE);
    await page.getByRole("button", { name: "Save setup code" }).click();
    await expect(page.getByText("Setup code saved on this phone.")).toBeVisible();
  }
}

test("P5-1. the build with a reminder server: CSP allows it and only it, and nothing is called until the owner acts", async ({ watched: { page }, stub }) => {
  await openReminders(page, { code: false });
  const csp = await page.evaluate(() => document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute("content") ?? "");
  expect(csp).toContain(`connect-src 'self' ${STUB_ORIGIN};`);
  await expect(page.getByLabel("Reminder time")).toHaveValue("21:00");
  await expect(page.getByText("Reminders are off.")).toBeVisible();
  expect(stub.seen).toEqual([]);
});

test("P5-2. turn on: subscribes with the VAPID key, sends PUT /sub with exactly the expected body, shows the time", async ({ watched: { page }, stub }) => {
  await openReminders(page);
  await page.getByRole("button", { name: "Turn on reminders" }).click();
  await expect(page.getByTestId("reminder-status")).toHaveText("Reminders are on at 21:00.");
  expect(stub.seen).toEqual([
    {
      method: "PUT",
      path: "/sub",
      body: { endpoint: ENDPOINT, time: "21:00", tz: "Europe/Helsinki" },
    },
  ]);
  expect(stub.authOk).toEqual([true]);
  expect(stub.records.get(ENDPOINT)).toEqual({ time: "21:00", tz: "Europe/Helsinki" });
  const args = await page.evaluate(() => JSON.parse(sessionStorage.getItem("__subscribeArgs") ?? "{}") as { userVisibleOnly: boolean; key: number[] });
  expect(args.userVisibleOnly).toBe(true);
  expect(args.key.length).toBe(65); // the uncompressed P-256 point from VITE_VAPID_PUBLIC_KEY
  expect(args.key[0]).toBe(4);
});

test("P5-3. change the time: PATCH /sub with endpoint and time only; it survives a reload", async ({ watched: { page }, stub }) => {
  await openReminders(page);
  await page.getByRole("button", { name: "Turn on reminders" }).click();
  await expect(page.getByTestId("reminder-status")).toHaveText("Reminders are on at 21:00.");
  await page.getByLabel("Reminder time").fill("20:15");
  await expect(page.getByTestId("reminder-status")).toHaveText("Reminders are on at 20:15.");
  // The status text updates at once; the PATCH follows after the app reads the saved setup code, so wait for it.
  await expect.poll(() => stub.seen.at(-1)).toEqual({ method: "PATCH", path: "/sub", body: { endpoint: ENDPOINT, time: "20:15" } });
  expect(stub.records.get(ENDPOINT)?.time).toBe("20:15");
  await page.reload();
  await nav(page, "Settings");
  await expect(page.getByTestId("reminder-status")).toHaveText("Reminders are on at 20:15.");
  await expect(page.getByLabel("Reminder time")).toHaveValue("20:15");
});

test("P5-4. test nudge: POST /test with the endpoint only", async ({ watched: { page }, stub }) => {
  await openReminders(page);
  await page.getByRole("button", { name: "Turn on reminders" }).click();
  await expect(page.getByTestId("reminder-status")).toBeVisible();
  await page.getByRole("button", { name: "Send a test nudge now" }).click();
  await expect(page.getByText("Test nudge sent.")).toBeVisible();
  expect(stub.seen.at(-1)).toEqual({ method: "POST", path: "/test", body: { endpoint: ENDPOINT } });
  expect(stub.testNudges).toBe(1);
});

test("P5-5. turn off: DELETE /sub, the record is gone on the server, the browser subscription is gone, UI is off", async ({ watched: { page }, stub }) => {
  await openReminders(page);
  await page.getByRole("button", { name: "Turn on reminders" }).click();
  await expect(page.getByTestId("reminder-status")).toHaveText("Reminders are on at 21:00."); // "off" also uses this test id
  expect(stub.records.size).toBe(1);
  await page.getByRole("button", { name: "Turn off reminders" }).click();
  await expect(page.getByText("Reminders are off.")).toBeVisible();
  expect(stub.seen.at(-1)).toEqual({ method: "DELETE", path: "/sub", body: { endpoint: ENDPOINT } });
  expect(stub.records.size).toBe(0);
  expect(await page.evaluate(() => sessionStorage.getItem("__fakeSub"))).toBeNull();
  await page.reload();
  await nav(page, "Settings");
  await expect(page.getByText("Reminders are off.")).toBeVisible();
});

test("P5-6. server error on turn on: says so, stays off, and leaves no browser subscription behind", async ({ watched: { page }, stub }) => {
  stub.failNext = 1;
  await openReminders(page);
  await page.getByRole("button", { name: "Turn on reminders" }).click();
  await expect(page.getByRole("alert")).toContainText("Couldn't reach the reminder server");
  await expect(page.getByText("Reminders are off.")).toBeVisible();
  expect(stub.records.size).toBe(0);
  expect(await page.evaluate(() => sessionStorage.getItem("__fakeSub"))).toBeNull();
});

test("P5-7. no push support (a Safari tab): explains, makes no calls", async ({ page, baseURL, stub }) => {
  const outside = await watchOutsideRequests(page, baseURL ?? "", ALLOWED);
  await fakePush(page, { supported: false });
  await openReminders(page, { code: false }); // an unsupported browser shows no setup-code field
  await expect(page.getByText(/Home Screen icon/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Turn on reminders" })).toHaveCount(0);
  expect(stub.seen).toEqual([]);
  expect(outside).toEqual([]);
});

test("P5-8. the no-network watcher fails on an extra body field, a wrong method, a wrong path and a wrong origin", async ({ page, baseURL, stub }) => {
  const outside = await watchOutsideRequests(page, baseURL ?? "", ALLOWED);
  await page.goto("/");
  const call = (method: string, url: string, body: unknown) =>
    page.evaluate(
      async ([m, u, b]) => {
        try {
          await fetch(u as string, { method: m as string, headers: { "content-type": "application/json", authorization: "Bearer E2E-watcher-test-code" }, body: JSON.stringify(b) });
        } catch {
          /* blocked or refused: the watcher is what is under test */
        }
      },
      [method, url, body],
    );
  // A clean call is allowed.
  await call("PATCH", `${STUB_ORIGIN}/sub`, { endpoint: ENDPOINT, time: "20:00" });
  expect(outside).toEqual([]);
  // The planted extra field.
  await call("PATCH", `${STUB_ORIGIN}/sub`, { endpoint: ENDPOINT, time: "20:00", pacts: ["Phone"] });
  expect(outside.length).toBe(1);
  expect(outside[0]).toContain("PATCH");
  expect(outside[0]).toContain("not the allowed shape");
  // Missing key, wrong method, wrong path, another origin.
  await call("PATCH", `${STUB_ORIGIN}/sub`, { endpoint: ENDPOINT });
  await call("DELETE", `${STUB_ORIGIN}/test`, { endpoint: ENDPOINT });
  await call("PUT", `${STUB_ORIGIN}/other`, { endpoint: ENDPOINT });
  await call("PATCH", `http://localhost:${STUB_PORT}/sub`, { endpoint: ENDPOINT, time: "20:00" });
  expect(outside.length).toBeGreaterThanOrEqual(5);
  expect(stub.seen.length).toBeGreaterThanOrEqual(1);
});

test("P5-9. no setup code saved: the reminder controls are disabled and nothing is called; the code field is a password field", async ({ watched: { page }, stub }) => {
  await openReminders(page, { code: false });
  await expect(page.getByLabel("Setup code")).toHaveAttribute("type", "password");
  await expect(page.getByRole("button", { name: "Turn on reminders" })).toBeDisabled();
  await expect(page.getByLabel("Reminder time")).toBeDisabled();
  await expect(page.getByTestId("reminder-nocode")).toBeVisible();
  expect(stub.seen).toEqual([]);
});

test("P5-10. a wrong setup code: the server says 401, the app says so, stays off", async ({ watched: { page }, stub }) => {
  await openReminders(page, { code: false });
  await page.getByLabel("Setup code").fill("wrong-code-0123456789");
  await page.getByRole("button", { name: "Save setup code" }).click();
  await page.getByRole("button", { name: "Turn on reminders" }).click();
  await expect(page.getByRole("alert")).toContainText("did not accept the setup code");
  await expect(page.getByText("Reminders are off.")).toBeVisible();
  expect(stub.authOk).toEqual([false]);
  expect(stub.records.size).toBe(0);
});

test("P5-11. the watcher fails an allowed call that has no Bearer Authorization header", async ({ page, baseURL, stub }) => {
  const outside = await watchOutsideRequests(page, baseURL ?? "", ALLOWED);
  await page.goto("/");
  const patch = (headers: Record<string, string>) =>
    page.evaluate(
      async ([url, h]) => {
        try {
          await fetch(url as string, { method: "PATCH", headers: h as Record<string, string>, body: JSON.stringify({ endpoint: "https://web.push.apple.com/x", time: "20:00" }) });
        } catch {
          /* refused by the stub's CORS or 401: only the watcher matters */
        }
      },
      [`${STUB_ORIGIN}/sub`, headers],
    );
  await patch({ "content-type": "application/json", authorization: `Bearer ${SETUP_CODE}` });
  expect(outside).toEqual([]);
  await patch({ "content-type": "application/json" });
  expect(outside.length).toBe(1);
  expect(outside[0]).toContain("no Bearer Authorization header");
  expect(stub.seen.length).toBeGreaterThanOrEqual(1);
});

test("P5-12. the watcher checks values, not only keys: a wrong tz, a bad time, a non-push endpoint and an oversize body fail", async ({ page, baseURL, stub }) => {
  const outside = await watchOutsideRequests(page, baseURL ?? "", ALLOWED);
  await page.goto("/");
  const put = (body: unknown) =>
    page.evaluate(
      async ([url, b]) => {
        try {
          await fetch(url as string, { method: "PUT", headers: { "content-type": "application/json", authorization: "Bearer E2E-watcher-test-code" }, body: JSON.stringify(b) });
        } catch {
          /* the stub's CORS or the watcher decides; only the watcher is under test */
        }
      },
      [`${STUB_ORIGIN}/sub`, body],
    );
  const good = { endpoint: ENDPOINT, time: "21:00", tz: "Europe/Helsinki" };
  await put(good);
  expect(outside).toEqual([]);
  await put({ ...good, tz: "UTC" });
  expect(outside.length).toBe(1);
  expect(outside[0]).toContain("tz");
  expect(outside[0]).not.toContain("UTC"); // values stay out of the report
  await put({ ...good, time: "24:00" });
  expect(outside[1]).toContain("time");
  await put({ ...good, time: "9:00" });
  expect(outside[2]).toContain("time");
  await put({ ...good, endpoint: "http://web.push.apple.com/x" });
  expect(outside[3]).toContain("endpoint");
  await put({ ...good, endpoint: "https://evil.example.com/x" });
  expect(outside[4]).toContain("endpoint");
  await put({ ...good, endpoint: `${ENDPOINT}/${"a".repeat(2100)}` });
  expect(outside[5]).toMatch(/endpoint|size/);
  expect(outside.length).toBe(6);
  expect(stub.seen.length).toBeGreaterThanOrEqual(1);
});
