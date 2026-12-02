import { readFile } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";
import { createAndLock, logToday, nav, NOT_MEDICAL, test } from "./helpers";

const D1 = new Date("2026-12-01T10:00:00Z");
const D2 = new Date("2026-12-02T10:00:00Z");

async function exportNow(page: Page, questions?: string): Promise<string> {
  await nav(page, "Settings");
  if (questions !== undefined) await page.getByLabel("Questions I want to talk about").fill(questions);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export session" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^pact-session-\d{4}-\d{2}-\d{2}\.md$/);
  const path = await download.path();
  await expect(page.getByRole("status").filter({ hasText: "Exported" })).toBeVisible();
  return readFile(path, "utf8");
}

test("P4a-1. Export session downloads Markdown with every section; the second export only has newer journal entries", async ({ watched: page }) => {
  // Force the download fallback whatever the engine's share support.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: () => false, configurable: true });
  });
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  await logToday(page, "6");
  await page.getByLabel("I slipped today").check();
  await page.getByLabel("Slip note").fill("# Bored | at night");
  await page.getByRole("radio", { name: "4", exact: true }).first().check();
  await page.getByLabel("Journal").fill("first-day-entry\n- sneaky list");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").last()).toContainText("Saved");

  const first = await exportNow(page, "Why do I reach for it at night?");
  expect(first.split("\n")).toContain(NOT_MEDICAL);
  for (const h of ["## Active pacts", "## Expected vs noticed", "## Craving and slips", "## Mood, sleep, energy", "## Journal", "## Questions I want to talk about"]) {
    expect(first).toContain(h);
  }
  expect(first).toContain("Day 1 of 30");
  expect(first).toContain("Craving by day: 2026-12-01 6");
  expect(first).toContain("\\# Bored \\| at night");
  expect(first).toContain("first-day-entry");
  expect(first).toContain("\\- sneaky list");
  expect(first).toContain("Why do I reach for it at night?");

  // Draft cleared after a successful export.
  await expect(page.getByLabel("Questions I want to talk about")).toHaveValue("");

  await page.clock.setFixedTime(D2);
  await nav(page, "Today");
  await page.getByLabel("Journal").fill("second-day-entry");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").last()).toContainText("Saved");

  const second = await exportNow(page);
  expect(second.split("\n")).toContain(NOT_MEDICAL);
  expect(second).toContain("second-day-entry");
  expect(second).not.toContain("first-day-entry");
  expect(second).not.toContain("Questions I want to talk about\n");
});

test("P4a-2. a questions draft survives a reload until exported", async ({ watched: page }) => {
  await page.goto("/");
  await nav(page, "Settings");
  await page.getByLabel("Questions I want to talk about").fill("Draft question");
  await page.waitForTimeout(200); // meta write is fire-and-forget
  await page.reload();
  await expect(page.getByLabel("Questions I want to talk about")).toHaveValue("Draft question");
});

test("P4a-3. a journal written on export day after the export is in the next export, once", async ({ watched: page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: () => false, configurable: true });
  });
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  await page.getByLabel("Journal").fill("morning-text");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").last()).toContainText("Saved");
  const first = await exportNow(page);
  expect(first).toContain("morning-text");

  await nav(page, "Today");
  await page.getByLabel("Journal").fill("morning-text\nevening-addition");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").last()).toContainText("Saved");
  const second = await exportNow(page);
  expect(second).toContain("(updated since last export)");
  expect(second).toContain("evening-addition");

  const third = await exportNow(page);
  expect(third).not.toContain("evening-addition");
  expect(third).toContain("No new entries.");
});

test("P4a-4. a journal edit backfilled to 3 days before the export day shows in the next export as updated", async ({ watched: page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: () => false, configurable: true });
  });
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  await page.getByLabel("Journal").fill("day-one-text");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").last()).toContainText("Saved");

  await page.clock.setFixedTime(new Date("2026-12-04T10:00:00Z"));
  await nav(page, "Today");
  const first = await exportNow(page);
  expect(first).toContain("day-one-text");

  await page.goto("/#/day/2026-12-01");
  await page.getByLabel("Journal").fill("day-one-text\nbackfilled-addition");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").last()).toContainText("Saved");
  const second = await exportNow(page);
  expect(second).toContain("### 2026-12-01 (updated since last export)");
  expect(second).toContain("backfilled-addition");
  expect(await exportNow(page)).toContain("No new entries.");
});

test("P4a-5. a cancelled share sheet (AbortError) writes no lastExport and keeps the questions draft", async ({ watched: page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __shareCalls: number };
    w.__shareCalls = 0;
    Object.defineProperty(navigator, "canShare", { value: () => true, configurable: true });
    Object.defineProperty(navigator, "share", {
      value: () => {
        w.__shareCalls += 1;
        return Promise.reject(new DOMException("cancelled", "AbortError"));
      },
      configurable: true,
    });
  });
  await page.goto("/");
  await nav(page, "Settings");
  await page.getByLabel("Questions I want to talk about").fill("Keep this draft");
  await page.waitForTimeout(200); // meta write is fire-and-forget
  await page.getByRole("button", { name: "Export session" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Export cancelled" })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __shareCalls: number }).__shareCalls)).toBe(1);
  await expect(page.getByLabel("Questions I want to talk about")).toHaveValue("Keep this draft");

  const readMeta = (key: string) =>
    page.evaluate(
      (k) =>
        new Promise<unknown>((resolve, reject) => {
          const open = indexedDB.databases().then((dbs) => {
            const name = dbs[0]?.name;
            if (!name) return reject(new Error("no database"));
            const req = indexedDB.open(name);
            req.onerror = () => reject(req.error);
            req.onsuccess = () => {
              const get = req.result.transaction("meta").objectStore("meta").get(k);
              get.onerror = () => reject(get.error);
              get.onsuccess = () => {
                req.result.close();
                resolve(get.result);
              };
            };
          });
          void open;
        }),
      key,
    );
  expect(await readMeta("lastExport")).toBeUndefined();
  expect(await readMeta("exportQuestionsDraft")).toMatchObject({ value: "Keep this draft" });

  await page.reload();
  await nav(page, "Settings");
  await expect(page.getByLabel("Questions I want to talk about")).toHaveValue("Keep this draft");
  expect(await readMeta("lastExport")).toBeUndefined();
});
