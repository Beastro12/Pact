import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

// public/push-sw.js is imported into the Workbox service worker. Whatever the push carries, the notification is
// the fixed text, and tapping it opens Today. Run the real file in a sandbox with a fake service-worker scope.
const source = readFileSync(new URL("../../public/push-sw.js", import.meta.url), "utf8");

type Handler = (event: unknown) => void;

function load(clientsList: unknown[] = []) {
  const handlers: Record<string, Handler> = {};
  const shown: [string, Record<string, unknown>][] = [];
  const opened: string[] = [];
  const self = {
    addEventListener: (type: string, h: Handler) => void (handlers[type] = h),
    registration: {
      scope: "https://example.test/Pact/",
      showNotification: async (title: string, opts: Record<string, unknown>) => void shown.push([title, opts]),
    },
    clients: {
      matchAll: async () => clientsList,
      openWindow: async (url: string) => void opened.push(url),
    },
  };
  runInNewContext(source, { self, URL, Promise });
  return { handlers, shown, opened };
}

async function fire(handler: Handler | undefined, event: Record<string, unknown>) {
  const waits: Promise<unknown>[] = [];
  handler?.({ ...event, waitUntil: (p: Promise<unknown>) => void waits.push(p) });
  await Promise.all(waits);
}

describe("push-sw.js", () => {
  it("shows exactly 'Pact' / 'Check-in time' for an empty push", async () => {
    const { handlers, shown } = load();
    await fire(handlers.push, { data: null });
    expect(shown).toEqual([["Pact", { body: "Check-in time", tag: "pact-checkin" }]]);
  });

  it("ignores whatever the push carries: text, JSON, or a different title", async () => {
    const { handlers, shown } = load();
    const payloads = [
      { text: () => "Your streak is at risk" },
      { json: () => ({ title: "Evil", body: "Pay now", url: "https://evil.example" }) },
      { arrayBuffer: () => new ArrayBuffer(8) },
    ];
    for (const data of payloads) await fire(handlers.push, { data });
    expect(shown.length).toBe(3);
    for (const s of shown) expect(s).toEqual(["Pact", { body: "Check-in time", tag: "pact-checkin" }]);
  });

  it("tapping opens Today in a new window when the app is not open", async () => {
    const { handlers, opened } = load([]);
    let closed = false;
    await fire(handlers.notificationclick, { notification: { close: () => void (closed = true) } });
    expect(closed).toBe(true);
    expect(opened).toEqual(["https://example.test/Pact/#/today"]);
  });

  it("tapping focuses an open window and sends it to Today", async () => {
    const calls: string[] = [];
    const win = { focus: async () => void calls.push("focus"), navigate: async (u: string) => void calls.push(`navigate ${u}`) };
    const { handlers, opened } = load([win]);
    await fire(handlers.notificationclick, { notification: { close: () => {} } });
    expect(calls).toEqual(["focus", "navigate https://example.test/Pact/#/today"]);
    expect(opened).toEqual([]);
  });

  it("falls back to opening a window when the open one cannot navigate", async () => {
    const win = { focus: async () => {}, navigate: async () => Promise.reject(new Error("no")) };
    const { handlers, opened } = load([win]);
    await fire(handlers.notificationclick, { notification: { close: () => {} } });
    expect(opened).toEqual(["https://example.test/Pact/#/today"]);
  });
});
