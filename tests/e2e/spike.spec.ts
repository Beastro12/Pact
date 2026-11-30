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

test("no request leaves the app's own origin", async ({ page, baseURL }) => {
  const outside = await watchOutsideRequests(page, baseURL ?? "http://127.0.0.1:4173");
  await page.goto("/");
  await expect(page.getByTestId("sw-state")).not.toHaveText("...");
  await page.getByTestId("idb-write").tap();
  await expect(page.getByTestId("idb-result")).toContainText("Count 1.");
  await page.getByTestId("persist-ask").tap();
  await page.reload();
  await expect(page.getByTestId("idb-result")).toContainText("Count 1.");
  expect(outside, `Requests to other origins: ${outside.join(", ")}`).toEqual([]);
});
