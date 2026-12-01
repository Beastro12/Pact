import { expect, test } from "@playwright/test";
import { watchOutsideRequests } from "./no-network";

// The assembled site/ served under /Pact/ like GitHub Pages. The app's service worker takes control of /Pact/
// and must still let /Pact/spike/ (and /Pact/spike without the slash) through to the spike.

test("app service worker does not swallow the spike under /Pact/spike", async ({ page, baseURL }) => {
  const outside = await watchOutsideRequests(page, baseURL ?? "http://127.0.0.1:4175");
  await page.goto("/Pact/");
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

  await page.goto("/Pact/spike/");
  await expect(page.getByRole("heading", { name: "Pact spike", level: 1 })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);

  // GitHub Pages redirects /Pact/spike to /Pact/spike/, but the app worker sees the navigation first.
  await page.goto("/Pact/spike");
  await expect(page.getByRole("heading", { name: "Pact spike", level: 1 })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);

  // And the app is still the app.
  await page.goto("/Pact/");
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  expect(outside).toEqual([]);
});
