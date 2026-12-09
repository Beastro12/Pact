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
    if (sameTarget.some((a) => a.method === req.method() && sameShape(body, a.bodyShape) && (!a.bearer || hasBearer))) return;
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
