import { expect, test } from "@playwright/test";
import { watchOutsideRequests } from "./no-network";

test("spike loads and shows all four checks", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Pact spike", level: 1 })).toBeVisible();
  await expect(page.getByTestId("standalone-result")).toContainText("NO, running in a browser tab");
  await expect(page.getByTestId("push-manager")).not.toHaveText("...");
  await expect(page.getByTestId("persisted")).not.toHaveText("...");
  await expect(page.getByTestId("results-text")).toContainText("User agent:");
});

test("shows the UA-reported iOS version label and the Version/ token", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("results-text")).toContainText("UA-reported (may be frozen on iOS 26+)");
  await expect(page.getByTestId("results-text")).toContainText("Safari Version/ token:");
  await expect(page.getByTestId("version-token")).toHaveText(/^\d+(\.\d+)*$/);
});

test("service worker registers and caches the shell, then the shell loads offline", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.getByTestId("sw-state")).toHaveText("registered, shell cached");

  // Offline reload must still show the page (served from the cache by the service worker).
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Pact spike", level: 1 })).toBeVisible();
  await expect(page.getByTestId("sw-state")).not.toHaveText("...");
  await context.setOffline(false);
});

test("IndexedDB value persists across reload", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("idb-result")).toHaveText("Nothing stored yet");

  await page.getByTestId("idb-write").tap();
  await expect(page.getByTestId("idb-result")).toContainText("Count 1.");
  const firstText = await page.getByTestId("idb-result").innerText();
  const first = /First written (\S+)\./.exec(firstText)?.[1];
  expect(first).toBeTruthy();

  await page.reload();
  await expect(page.getByTestId("idb-result")).toContainText("Count 1.");
  await expect(page.getByTestId("idb-result")).toContainText(`First written ${first}.`);

  await page.getByTestId("idb-write").tap();
  await expect(page.getByTestId("idb-result")).toContainText("Count 2.");
  await expect(page.getByTestId("idb-result")).toContainText(`First written ${first}.`);
});

test("startup errors from IndexedDB and storage APIs show on their lines", async ({ page }) => {
  await page.addInitScript(() => {
    const boom = () => Promise.reject(new Error("boom"));
    Object.defineProperty(navigator.storage, "persisted", { value: boom, configurable: true });
    Object.defineProperty(navigator.storage, "estimate", { value: boom, configurable: true });
    indexedDB.open = () => {
      throw new Error("idb-boom");
    };
  });
  await page.goto("/");
  await expect(page.getByTestId("persisted")).toHaveText(/^error: .*boom/);
  await expect(page.getByTestId("estimate")).toHaveText(/^error: .*boom/);
  await expect(page.getByTestId("idb-result")).toHaveText(/^error: /);
});

test("no request leaves the app's own origin", async ({ page, baseURL }) => {
  const outside = await watchOutsideRequests(page, baseURL ?? "http://127.0.0.1:4173");
  await page.goto("/");
  await expect(page.getByTestId("sw-state")).toHaveText("registered, shell cached");
  await page.getByTestId("idb-write").tap();
  await expect(page.getByTestId("idb-result")).toContainText("Count 1.");
  await page.getByTestId("persist-ask").tap();
  await page.reload();
  await expect(page.getByTestId("idb-result")).toContainText("Count 1.");

  // CSP violation events fire asynchronously, so let the page go quiet before reading the list.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
  expect(outside, `Requests to other origins: ${outside.join(", ")}`).toEqual([]);
});
