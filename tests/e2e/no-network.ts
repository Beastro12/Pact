import type { Page } from "@playwright/test";

/** A body shape: the exact set of keys at every level. `null` marks a leaf value. */
export type Shape = null | { [key: string]: Shape };
/** One outside request the page may make (Phase 5 reminder server only). */
export interface AllowedCall {
  origin: string;
  method: string;
  path: string;
  bodyShape: Shape;
  /** Require `Authorization: Bearer <something>` on the call (the value is checked for the form only and never logged). */
  bearer?: boolean;
}

/** Hosts a Web Push subscription endpoint may live on (the browsers' push services). The E2E stub endpoint uses Apple's. */
export const PUSH_HOSTS: readonly string[] = ["web.push.apple.com", "fcm.googleapis.com", "updates.push.services.mozilla.com"];
const PUSH_HOST_SUFFIXES = [".notify.windows.com"];
export const MAX_BODY_BYTES = 2048;

/** Value checks for the body of an allowed call. Returns the names of the fields that fail (never their values). */
export function badValues(body: unknown, rawBytes: number): string[] {
  const bad: string[] = [];
  if (rawBytes > MAX_BODY_BYTES) bad.push("size");
  if (body === null || typeof body !== "object") return bad;
  const b = body as Record<string, unknown>;
  if ("time" in b && !(typeof b.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.time))) bad.push("time");
  if ("tz" in b && b.tz !== "Europe/Helsinki") bad.push("tz");
  if ("endpoint" in b) {
    let ok: boolean;
    try {
      const u = typeof b.endpoint === "string" ? new URL(b.endpoint) : undefined;
      ok = !!u && u.protocol === "https:" && (PUSH_HOSTS.includes(u.hostname) || PUSH_HOST_SUFFIXES.some((x) => u.hostname.endsWith(x)));
    } catch {
      ok = false;
    }
    if (!ok) bad.push("endpoint");
  }
  return bad;
}

function parseJson(text: string | null): unknown {
  try {
    return text === null ? undefined : JSON.parse(text);
  } catch {
    return undefined;
  }
}

function shapeOf(v: unknown): string {
  const walk = (x: unknown): Shape =>
    x !== null && typeof x === "object" && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x).map(([k, val]) => [k, walk(val)]))
      : null;
  return JSON.stringify(walk(v));
}

function sameShape(body: unknown, expected: Shape): boolean {
  return shapeOf(body) === JSON.stringify(expected);
}

/**
 * Safety rule 1: no data leaves the device. Two layers:
 *  1. Records every request the page makes and flags any whose origin differs from the
 *     app's own. data:, blob: and about: URLs stay in-page and are ignored.
 *     LIMIT (verified: not reported, 2 Dec 2026, Playwright 1.65.1 WebKit): requests made from inside sw.js reach
 *     the network but neither context.on("request"), requestfailed nor context.route see them (experiment: a scratch
 *     sw.js fetched a local outside server; the server received it, Playwright reported nothing). So this does NOT
 *     cover sw.js. That gap is closed by the static URL check in scripts/check-no-urls.mjs (run by the gate), which
 *     scans sw.js and the bundled JS.
 *  2. Records CSP violations. The CSP (`connect-src 'self'`) can stop an outside request
 *     before the browser reports it as a request, so an attempt would otherwise go unseen.
 *     Any attempt to reach another origin is a bug even when CSP stops it.
 * Phase 5 passes `allowed`: the reminder server's calls, each with the exact key shape of its JSON body (nested keys
 *    included). A different method, path, origin or an extra or missing key is reported like any outside request.
 * Allowed calls also get value checks (field names only are reported): time matches HH:MM 24h, tz is Europe/Helsinki,
 *    endpoint is https on a push-service host (PUSH_HOSTS), body is at most 2 KB.
 * Returns the live list of offending entries; a passing test expects it to be empty.
 */
export async function watchOutsideRequests(page: Page, appBaseUrl: string, allowed: AllowedCall[] = []): Promise<string[]> {
  const appOrigin = new URL(appBaseUrl).origin;
  const outside: string[] = [];

  page.context().on("request", (req) => {
    const url = req.url();
    if (url.startsWith("data:") || url.startsWith("blob:") || url.startsWith("about:")) return;
    const u = new URL(url);
    if (u.origin === appOrigin) return;
    // Phase 5 is the one exception to safety rule 1: the reminder server. Only the listed calls, with exactly the listed body keys.
    const sameTarget = allowed.filter((a) => a.origin === u.origin && a.path === u.pathname);
    if (sameTarget.length > 0 && req.method() === "OPTIONS") return; // the CORS preflight of an allowed call carries no body
    const body = parseJson(req.postData());
    const hasBearer = /^Bearer \S{8,}$/.test(req.headers()["authorization"] ?? "");
    const rawBytes = Buffer.byteLength(req.postData() ?? "", "utf8");
    const shapeOk = sameTarget.some((a) => a.method === req.method() && sameShape(body, a.bodyShape) && (!a.bearer || hasBearer));
    const bad = shapeOk ? badValues(body, rawBytes) : [];
    if (shapeOk && bad.length === 0) return;
    if (shapeOk) {
      outside.push(`REQUEST ${req.method()} ${url} (disallowed value in: ${bad.join(", ")})`); // field names only, never the values
      return;
    }
    const why = sameTarget.length ? ` (not the allowed shape: ${shapeOf(body)}${sameTarget.some((a) => a.bearer) && !hasBearer ? "; no Bearer Authorization header" : ""})` : "";
    outside.push(`REQUEST ${req.method()} ${url}${why}`);
  });

  await page.exposeFunction("__pactReportCsp", (directive: string, blocked: string) => {
    // "inline"/"eval" are not network attempts; everything else is a URL the page tried to reach.
    if (blocked === "inline" || blocked === "eval" || blocked === "") return;
    outside.push(`CSP-BLOCKED ${directive} -> ${blocked}`);
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      const report = (window as unknown as { __pactReportCsp?: (d: string, b: string) => void }).__pactReportCsp;
      report?.(e.violatedDirective, e.blockedURI);
    });
  });

  return outside;
}
