import { readFile } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";
import { createAndLock, logToday, nav, test } from "./helpers";

const D1 = new Date("2026-12-01T10:00:00Z");
const XSS = "<img src=x onerror=alert(1)>";

const forceDownload = (page: Page) =>
  page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: () => false, configurable: true });
  });

async function saveToday(page: Page, journal: string) {
  await page.getByLabel("Journal").fill(journal);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").last()).toContainText("Saved");
}

async function backupNow(page: Page): Promise<{ text: string; name: string }> {
  await nav(page, "Settings");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Back up everything" }).click()]);
  const name = download.suggestedFilename();
  expect(name).toMatch(/^pact-backup-\d{4}-\d{2}-\d{2}T\d{4}\.json$/);
  return { text: await readFile(await download.path(), "utf8"), name };
}

const pickFile = (page: Page, name: string, buffer: Buffer) =>
  page.getByLabel("Restore from a backup file").setInputFiles({ name, mimeType: "application/json", buffer });

async function wipeDb(page: Page) {
  await page.evaluate(async () => {
    for (const d of await indexedDB.databases()) {
      if (d.name) await new Promise<void>((res) => Object.assign(indexedDB.deleteDatabase(d.name as string), { onsuccess: () => res(), onerror: () => res(), onblocked: () => res() }));
    }
  });
}

test("P4b-1. back up, wipe the database, restore: Today shows the same day and log", async ({ watched: page }) => {
  await forceDownload(page);
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  await logToday(page, "6");
  await saveToday(page, "journal-before-wipe");
  const { text } = await backupNow(page);

  await wipeDb(page);
  await page.reload();
  await nav(page, "Today");
  await expect(page.getByText("Day 1 of 30")).toHaveCount(0);

  await nav(page, "Settings");
  await pickFile(page, "b.json", Buffer.from(text));
  await expect(page.getByText("This replaces everything on this phone: 1 pacts, 1 days.")).toBeVisible();
  await page.getByRole("button", { name: "Replace", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Restored" })).toBeVisible();

  await nav(page, "Today");
  await expect(page.getByText("Day 1 of 30").first()).toBeVisible();
  await expect(page.getByLabel("Journal")).toHaveValue("journal-before-wipe");
  await expect(page.getByRole("slider", { name: /Craving/ })).toHaveValue("6");
});

test("P4b-2. an XSS payload file restores as literal text and opens no dialog", async ({ watched: page }) => {
  const dialogs: string[] = [];
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  await page.goto("/");
  const env = {
    app: "pact",
    schemaVersion: 2,
    exportedAt: "2026-12-01T10:00:00.000Z",
    pacts: [
      { id: "p1", name: XSS, mode: "abstain", ruleText: "", why: XSS, lengthDays: 30, startDate: "2026-12-01", lockedAt: "2026-12-01T08:00:00.000Z", returns: [], amendments: [], status: "active" },
    ],
    logs: [{ date: "2026-12-01", pacts: [{ pactId: "p1", craving: 3, slip: false }], journal: XSS, benefitsNoticed: [] }],
  };
  await page.clock.setFixedTime(D1);
  await nav(page, "Settings");
  await pickFile(page, "x.json", Buffer.from(JSON.stringify(env)));
  await page.getByRole("button", { name: "Replace", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Restored" })).toBeVisible();
  await nav(page, "Today");
  await expect(page.getByText(XSS).first()).toBeVisible();
  await expect(page.getByLabel("Journal")).toHaveValue(XSS);
  await nav(page, "Pacts");
  await expect(page.getByText(XSS).first()).toBeVisible();
  expect(await page.locator("img[src='x']").count()).toBe(0);
  expect(dialogs).toEqual([]);
});

test("P4b-3. an oversize file is refused with an error and nothing changes", async ({ watched: page }) => {
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  await nav(page, "Settings");
  await pickFile(page, "big.json", Buffer.alloc(201 * 1024, 32));
  await expect(page.getByRole("alert")).toContainText("too big");
  await expect(page.getByRole("button", { name: "Replace", exact: true })).toHaveCount(0);
  await nav(page, "Today");
  await expect(page.getByText("Day 1 of 30").first()).toBeVisible();
});

test("P4b-4. Cancel on the confirmation changes nothing", async ({ watched: page }) => {
  await forceDownload(page);
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  await saveToday(page, "keep-me");
  const { text } = await backupNow(page);
  const other = JSON.parse(text) as { pacts: { name: string }[] };
  other.pacts[0]!.name = "Different";
  await pickFile(page, "o.json", Buffer.from(JSON.stringify(other)));
  await expect(page.getByText("This replaces everything on this phone")).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText("This replaces everything on this phone")).toHaveCount(0);
  await nav(page, "Pacts");
  await expect(page.getByText("Different")).toHaveCount(0);
  await expect(page.getByText("Phone").first()).toBeVisible();
});
