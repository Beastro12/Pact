import Dexie, { type EntityTable } from "dexie";
import "./style.css";
import {
  errorText,
  formatBytes,
  formatResults,
  parseIosVersion,
  parseSafariVersionToken,
  yesNo,
  type ResultRow,
} from "./lib";

interface KvRow {
  key: string;
  count: number;
  firstWrittenAt: string;
  lastWrittenAt: string;
}

const db = new Dexie("pact-spike") as Dexie & { kv: EntityTable<KvRow, "key"> };
db.version(1).stores({ kv: "key" });

const COUNTER_KEY = "counter";
const SW_CACHE = "pact-spike-v1"; // keep in sync with public/sw.js

const app = document.getElementById("app");
if (!app) throw new Error("#app not found");
app.replaceChildren();

// ---- tiny DOM helpers (text only, never innerHTML) ----
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: { class?: string; text?: string; id?: string } = {}) {
  const e = document.createElement(tag);
  if (props.class) e.className = props.class;
  if (props.text !== undefined) e.textContent = props.text;
  if (props.id) e.dataset.testid = props.id;
  return e;
}

function section(title: string, ...children: HTMLElement[]) {
  const s = el("section");
  s.append(el("h2", { text: title }), ...children);
  return s;
}

function button(label: string, id: string, onClick: () => void | Promise<void>) {
  const b = el("button", { text: label, id });
  b.type = "button";
  b.addEventListener("click", () => {
    void Promise.resolve(onClick()).catch((e: unknown) => {
      status.textContent = `Error: ${String(e)}`;
    });
  });
  return b;
}

const status = el("p", { class: "muted", id: "status" });

// ---- state shown on the page ----
const values: Record<string, string> = {};
function setValue(key: string, text: string) {
  values[key] = text;
  const node = document.querySelector(`[data-testid="${key}"]`);
  if (node) node.textContent = text;
  refreshResults();
}

const resultsPre = el("pre", { id: "results-text" });
function collectRows(): ResultRow[] {
  return [
    { label: "Build time", value: __BUILD_TIME__ },
    { label: "User agent", value: navigator.userAgent },
    { label: "iOS version, UA-reported (may be frozen on iOS 26+)", value: values["ios-version"] ?? "..." },
    { label: "Safari Version/ token", value: values["version-token"] ?? "..." },
    { label: "(a) Standalone: navigator.standalone", value: values["standalone-nav"] ?? "..." },
    { label: "(a) Standalone: display-mode media query", value: values["standalone-mq"] ?? "..." },
    { label: "(b) IndexedDB stored", value: values["idb-result"] ?? "..." },
    { label: "(c) storage.persisted()", value: values["persisted"] ?? "..." },
    { label: "(c) storage.persist() answer", value: values["persist-answer"] ?? "not asked" },
    { label: "(c) storage.estimate()", value: values["estimate"] ?? "..." },
    { label: "(d) PushManager in window", value: values["push-manager"] ?? "..." },
    { label: "(d) Notification in window", value: values["notification-api"] ?? "..." },
    { label: "(d) Notification.permission", value: values["notif-permission"] ?? "..." },
    { label: "(d) requestPermission() answer", value: values["notif-answer"] ?? "not asked" },
    { label: "Service worker", value: values["sw-state"] ?? "..." },
  ];
}
function refreshResults() {
  resultsPre.textContent = formatResults(collectRows());
}

function line(label: string, id: string) {
  const p = el("p", { class: "line" });
  p.append(el("b", { text: `${label}: ` }), el("span", { id, text: "..." }));
  return p;
}

// ---- (a) install ----
const standaloneBig = el("p", { class: "result", id: "standalone-result", text: "..." });
const secA = section(
  "(a) Installed to home screen?",
  standaloneBig,
  line("navigator.standalone", "standalone-nav"),
  line("display-mode: standalone", "standalone-mq"),
  el("p", { class: "muted", text: "Open this from the home-screen icon. In Safari it should say NO." }),
);

// ---- (b) storage survives ----
const idbBig = el("p", { class: "result", id: "idb-result", text: "..." });
async function loadCounter() {
  const row = await db.kv.get(COUNTER_KEY);
  if (!row) {
    setValue("idb-result", "Nothing stored yet");
    return;
  }
  setValue("idb-result", `Count ${row.count}. First written ${row.firstWrittenAt}. Last ${row.lastWrittenAt}.`);
}
async function writeCounter() {
  const now = new Date().toISOString();
  await db.transaction("rw", db.kv, async () => {
    const row = await db.kv.get(COUNTER_KEY);
    await db.kv.put({
      key: COUNTER_KEY,
      count: (row?.count ?? 0) + 1,
      firstWrittenAt: row?.firstWrittenAt ?? now,
      lastWrittenAt: now,
    });
  });
  await loadCounter();
}
const secB = section(
  "(b) Does storage survive?",
  idbBig,
  button("Write to IndexedDB", "idb-write", writeCounter),
  el("p", {
    class: "muted",
    text: "Tap once, then fully close the app (swipe it away) or restart the phone. Reopen: the count and first-written time must still be here.",
  }),
);

// ---- (c) persist ----
async function showPersisted() {
  if (!navigator.storage?.persisted) {
    setValue("persisted", "API missing");
    return;
  }
  setValue("persisted", yesNo(await navigator.storage.persisted()));
}
async function showEstimate() {
  if (!navigator.storage?.estimate) {
    setValue("estimate", "API missing");
    return;
  }
  const e = await navigator.storage.estimate();
  setValue("estimate", `usage ${formatBytes(e.usage ?? NaN)} of quota ${formatBytes(e.quota ?? NaN)}`);
}
async function askPersist() {
  if (!navigator.storage?.persist) {
    setValue("persist-answer", "API missing");
    return;
  }
  setValue("persist-answer", yesNo(await navigator.storage.persist()));
  await showPersisted();
  await showEstimate();
}
const secC = section(
  "(c) Persistent storage",
  line("persisted()", "persisted"),
  line("persist() answer", "persist-answer"),
  line("estimate()", "estimate"),
  button("Ask for persistent storage", "persist-ask", askPersist),
);

// ---- (d) push permission ----
function showPush() {
  setValue("push-manager", yesNo("PushManager" in window));
  setValue("notification-api", yesNo("Notification" in window));
  setValue("notif-permission", "Notification" in window ? Notification.permission : "n/a");
}
async function askNotification() {
  if (!("Notification" in window)) {
    setValue("notif-answer", "API missing");
    return;
  }
  setValue("notif-answer", await Notification.requestPermission());
  showPush();
}
const secD = section(
  "(d) Push permission",
  line("PushManager in window", "push-manager"),
  line("Notification in window", "notification-api"),
  line("Notification.permission", "notif-permission"),
  line("requestPermission() answer", "notif-answer"),
  button("Ask for notification permission", "notif-ask", askNotification),
  el("p", { class: "muted", text: "This only asks the question. No subscription is made and nothing is sent anywhere." }),
);

// ---- device info + copy ----
const ua = navigator.userAgent;
const secInfo = section(
  "This device",
  line("iOS version, UA-reported (may be frozen on iOS 26+)", "ios-version"),
  line("Safari Version/ token", "version-token"),
  el("p", { class: "line", text: `User agent: ${ua}` }),
  el("p", { class: "line", text: `Build time: ${__BUILD_TIME__}` }),
  line("Service worker", "sw-state"),
);

async function copyResults() {
  const text = formatResults(collectRows());
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = "Copied. Paste it into the chat.";
  } catch {
    // Fallback: select the text so the owner can long-press and copy.
    const range = document.createRange();
    range.selectNodeContents(resultsPre);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    status.textContent = "Copy was blocked. The text below is selected: long-press it and tap Copy.";
  }
}
const secCopy = section("Results", button("Copy results", "copy-results", copyResults), status, resultsPre);

app.append(
  el("h1", { text: "Pact spike" }),
  el("p", { class: "muted", text: "Throwaway test page. Nothing leaves your phone." }),
  secA,
  secB,
  secC,
  secD,
  secInfo,
  secCopy,
);

// ---- offline shell ----
async function cacheShell() {
  // Page-side precache so the first visit is already available offline.
  const urls = new Set<string>([location.href]);
  for (const entry of performance.getEntriesByType("resource")) {
    if (entry.name.startsWith(location.origin)) urls.add(entry.name);
  }
  const cache = await caches.open(SW_CACHE);
  await Promise.all([...urls].map((u) => cache.add(u).catch(() => undefined)));
}
async function registerSw() {
  if (!("serviceWorker" in navigator)) {
    setValue("sw-state", "not supported");
    return;
  }
  try {
    await navigator.serviceWorker.register("./sw.js", { scope: "./" });
    await navigator.serviceWorker.ready;
    await cacheShell();
    setValue("sw-state", "registered, shell cached");
  } catch (e) {
    setValue("sw-state", `failed: ${String(e)}`);
  }
}

// ---- boot ----
function boot() {
  const navStandalone = (navigator as Navigator & { standalone?: boolean }).standalone;
  const mq = window.matchMedia("(display-mode: standalone)").matches;
  setValue("standalone-nav", yesNo(navStandalone));
  setValue("standalone-mq", yesNo(mq));
  setValue("standalone-result", navStandalone === true || mq ? "YES, running installed" : "NO, running in a browser tab");
  setValue("ios-version", parseIosVersion(ua) ?? "not iOS / not found");
  setValue("version-token", parseSafariVersionToken(ua) ?? "not found");
  showPush();
  refreshResults();
  void loadCounter().catch((e: unknown) => setValue("idb-result", errorText(e)));
  void showPersisted().catch((e: unknown) => setValue("persisted", errorText(e)));
  void showEstimate().catch((e: unknown) => setValue("estimate", errorText(e)));
  void registerSw();
}
boot();
