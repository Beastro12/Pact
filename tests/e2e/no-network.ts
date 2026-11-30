import type { Page } from "@playwright/test";

/**
 * Safety rule 1: no data leaves the device. Two layers:
 *  1. Records every request the page makes and flags any whose origin differs from the
 *     app's own. data:, blob: and about: URLs stay in-page and are ignored.
 *     LIMIT: Playwright does not report service-worker network traffic in WebKit, so this does
 *     NOT cover requests made from inside sw.js. That gap is closed by the static URL check in
 *     scripts/check-no-urls.mjs (run by the gate), which scans sw.js and the bundled JS.
 *  2. Records CSP violations. The CSP (`connect-src 'self'`) can stop an outside request
 *     before the browser reports it as a request, so an attempt would otherwise go unseen.
 *     Any attempt to reach another origin is a bug even when CSP stops it.
 * Returns the live list of offending entries; a passing test expects it to be empty.
 */
export async function watchOutsideRequests(page: Page, appBaseUrl: string): Promise<string[]> {
  const appOrigin = new URL(appBaseUrl).origin;
  const outside: string[] = [];

  page.context().on("request", (req) => {
    const url = req.url();
    if (url.startsWith("data:") || url.startsWith("blob:") || url.startsWith("about:")) return;
    if (new URL(url).origin !== appOrigin) outside.push(`REQUEST ${req.method()} ${url}`);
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
