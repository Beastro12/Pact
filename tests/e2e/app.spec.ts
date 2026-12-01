import { expect, test as base, type Page } from "@playwright/test";
import { watchOutsideRequests } from "./no-network";

const NOT_MEDICAL =
  "Not medical advice. Talk to a doctor or occupational health (työterveys) about anything health-related.";

/** A page that is watched for outside requests / CSP violations; the test fails if any were seen (safety rule 1). */
const test = base.extend<{ watched: Page }>({
  watched: async ({ page, baseURL }, use) => {
    const outside = await watchOutsideRequests(page, baseURL ?? "http://127.0.0.1:4174");
    await use(page);
    expect(outside, "requests or CSP violations that left the app's origin").toEqual([]);
  },
});

async function nav(page: Page, name: "Today" | "Pacts" | "Settings") {
  await page.getByRole("navigation").getByRole("button", { name, exact: true }).click();
}

async function next(page: Page) {
  await page.getByRole("button", { name: "Next", exact: true }).click();
}

/** Walks the New pact wizard up to (and including) the review step. */
async function fillWizard(page: Page, opts: { name: string; limitRule?: string; why?: string }) {
  await nav(page, "Pacts");
  await page.getByRole("button", { name: "New pact" }).click();
  await page.getByLabel("Name").fill(opts.name);
  await next(page);
  if (opts.limitRule !== undefined) {
    await page.getByRole("radio", { name: /Limit/ }).click();
    await page.getByLabel("Rule").fill(opts.limitRule);
  } else {
    await page.getByRole("radio", { name: /Abstain/ }).click();
  }
  await next(page);
  await page.getByLabel("Why").fill(opts.why ?? "More energy in the evening");
  await next(page);
  await expect(page.getByLabel("Length in days")).toHaveValue("30");
  await next(page);
  await next(page); // start date: default today
}

async function createAndLock(page: Page, name: string) {
  await page.goto("/");
  await fillWizard(page, { name });
  await page.getByRole("button", { name: "Lock in" }).click();
}

async function countLogs(page: Page): Promise<{ count: number; cravings: number[] }> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open("pact");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction("logs").objectStore("logs").getAll();
          all.onsuccess = () => {
            const rows = all.result as { pacts: { craving: number }[] }[];
            resolve({ count: rows.length, cravings: rows.flatMap((r) => r.pacts.map((p) => p.craving)) });
          };
          all.onerror = () => reject(all.error);
        };
      }),
  );
}

async function logToday(page: Page, craving: string) {
  await page.getByRole("slider", { name: /Craving/ }).fill(craving);
}

test("1. new pact, review shows the contract and the not-medical-advice line, lock in, Today shows Day 1 of 30", async ({ watched: page }) => {
  await page.goto("/");
  await fillWizard(page, { name: "Phone" });
  await expect(page.getByTestId("contract-sentence")).toHaveText(
    "I put in 30 days of no Phone and lock this in. In return I expect the returns I write down as I go by day 30.",
  );
  await expect(page.getByText(NOT_MEDICAL, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Lock in" }).click();
  await nav(page, "Today");
  await expect(page.getByText("Day 1 of 30")).toBeVisible();
});

test("2. log every field, save, reload: every value is still there", async ({ watched: page }) => {
  await createAndLock(page, "Phone");
  await nav(page, "Today");
  await logToday(page, "6");
  await page.getByRole("checkbox", { name: /slipped/i }).check();
  await page.getByLabel("Slip note").fill("after lunch");
  await page.getByRole("radiogroup", { name: "Mood" }).getByRole("radio", { name: "3", exact: true }).click();
  await page.getByRole("radiogroup", { name: "Sleep" }).getByRole("radio", { name: "4", exact: true }).click();
  await page.getByRole("radiogroup", { name: "Energy" }).getByRole("radio", { name: "2", exact: true }).click();
  await page.getByLabel("Journal").fill("Hard afternoon, held on in the evening.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved");

  await page.reload();
  await expect(page.getByText("Day 1 of 30")).toBeVisible();
  await expect(page.getByRole("slider", { name: /Craving/ })).toHaveValue("6");
  await expect(page.getByRole("checkbox", { name: /slipped/i })).toBeChecked();
  await expect(page.getByLabel("Slip note")).toHaveValue("after lunch");
  await expect(page.getByRole("radiogroup", { name: "Mood" }).getByRole("radio", { name: "3", exact: true })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("radiogroup", { name: "Sleep" }).getByRole("radio", { name: "4", exact: true })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("radiogroup", { name: "Energy" }).getByRole("radio", { name: "2", exact: true })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByLabel("Journal")).toHaveValue("Hard afternoon, held on in the evening.");
  // A slip never changes the day number.
  await expect(page.getByText("Day 1 of 30")).toBeVisible();
});

test("3. saving again the same day updates the one record (craving 4)", async ({ watched: page }) => {
  await createAndLock(page, "Phone");
  await nav(page, "Today");
  await logToday(page, "6");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
  await logToday(page, "4");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
  expect(await countLogs(page)).toEqual({ count: 1, cravings: [4] });
  await page.reload();
  await expect(page.getByRole("slider", { name: /Craving/ })).toHaveValue("4");
});

test("4. a limit pact with an empty rule cannot be locked and says why in plain language", async ({ watched: page }) => {
  await page.goto("/");
  await nav(page, "Pacts");
  await page.getByRole("button", { name: "New pact" }).click();
  await page.getByLabel("Name").fill("Coffee");
  await next(page);
  await page.getByRole("radio", { name: /Limit/ }).click();
  await next(page);
  await expect(page.getByRole("alert")).toContainText("Write the rule you will keep");
  await expect(page.getByRole("button", { name: "Lock in" })).toHaveCount(0);
  // Whitespace only is still empty.
  await page.getByLabel("Rule").fill("   ");
  await next(page);
  await expect(page.getByRole("alert")).toContainText("Write the rule you will keep");
  await expect(page.getByRole("button", { name: "Lock in" })).toHaveCount(0);
});

test("5. one online load, then an offline reload still shows Today with the saved data", async ({ watched: page }) => {
  const context = page.context();
  await createAndLock(page, "Phone");
  await nav(page, "Today");
  await logToday(page, "7");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved");

  // Service worker registered, active and controlling the page.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText("Day 1 of 30")).toBeVisible();
  await expect(page.getByRole("slider", { name: /Craving/ })).toHaveValue("7");
  await context.setOffline(false);
});

test("6. the whole flow makes no outside request and trips no CSP violation", async ({ watched: page }) => {
  await createAndLock(page, "Phone");
  await nav(page, "Today");
  await logToday(page, "5");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
  await nav(page, "Settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
});

test("7. a pact named with HTML shows as literal text and runs nothing", async ({ watched: page }) => {
  const dialogs: string[] = [];
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  const evil = "<img src=x onerror=alert(1)>";
  await createAndLock(page, evil);
  await nav(page, "Pacts");
  await expect(page.getByText(evil, { exact: true })).toBeVisible();
  await nav(page, "Today");
  await expect(page.getByText(evil).first()).toBeVisible();
  await page.waitForTimeout(300);
  expect(dialogs).toEqual([]);
  await expect(page.locator("img[src='x']")).toHaveCount(0);
});

test("control: the watcher and the CSP do catch an outside fetch", async ({ page, baseURL }) => {
  const outside = await watchOutsideRequests(page, baseURL ?? "http://127.0.0.1:4174");
  await page.goto("/");
  const blocked = await page.evaluate(() => fetch("https://example.com/leak").then(() => false, () => true));
  expect(blocked).toBe(true);
  await expect.poll(() => outside.length).toBeGreaterThan(0);
  expect(outside.join("\n")).toContain("connect-src");
});

test("service worker registers and the manifest is installable", async ({ watched: page }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  const manifest = await page.evaluate(async () => {
    const href = document.querySelector<HTMLLinkElement>("link[rel=manifest]")?.href;
    return href ? ((await (await fetch(href)).json()) as Record<string, unknown>) : null;
  });
  expect(manifest).toMatchObject({ name: "Pact", display: "standalone", start_url: "./", scope: "./" });
  await expect(page.locator("link[rel=apple-touch-icon]")).toHaveCount(1);
});

// ---- review fixes -------------------------------------------------------------------------

const DAY1 = new Date("2026-12-10T10:00:00Z"); // 12:00 in Helsinki
const DAY2 = new Date("2026-12-10T22:30:00Z"); // 00:30 on 11 Dec in Helsinki

async function readLogs(page: Page): Promise<{ date: string; craving: number; slip: boolean }[]> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open("pact");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction("logs").objectStore("logs").getAll();
          all.onsuccess = () => {
            const rows = all.result as { date: string; pacts: { craving: number; slip: boolean }[] }[];
            resolve(
              rows
                .map((r) => ({ date: r.date, craving: r.pacts[0]?.craving ?? -1, slip: r.pacts[0]?.slip ?? false }))
                .sort((a, b) => a.date.localeCompare(b.date)),
            );
          };
          all.onerror = () => reject(all.error);
        };
      }),
  );
}

async function wakeUp(page: Page) {
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
}

test("8. crossing midnight in Helsinki: Day 2, empty form, new record, yesterday unchanged, a slip does not change day N", async ({ watched: page }) => {
  await page.clock.setFixedTime(DAY1);
  await createAndLock(page, "Phone");
  await nav(page, "Today");
  await expect(page.getByText("Day 1 of 30")).toBeVisible();
  await logToday(page, "6");
  await page.getByRole("checkbox", { name: /slipped/i }).check();
  await page.getByLabel("Slip note").fill("after lunch");
  await page.getByLabel("Journal").fill("day one");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved");

  await page.clock.setFixedTime(DAY2);
  await wakeUp(page);
  await expect(page.getByText("Day 2 of 30")).toBeVisible(); // the slip on day 1 did not change day N
  await expect(page.getByRole("slider", { name: /Craving/ })).toHaveValue("0");
  await expect(page.getByRole("checkbox", { name: /slipped/i })).not.toBeChecked();
  await expect(page.getByLabel("Journal")).toHaveValue("");
  await expect(page.getByText("2026-12-11")).toBeVisible();

  await logToday(page, "3");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
  expect(await readLogs(page)).toEqual([
    { date: "2026-12-10", craving: 6, slip: true },
    { date: "2026-12-11", craving: 3, slip: false },
  ]);
});

test("9. Save after midnight without a wake-up event never writes to yesterday's record", async ({ watched: page }) => {
  await page.clock.setFixedTime(DAY1);
  await createAndLock(page, "Phone");
  await nav(page, "Today");
  await logToday(page, "6");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved");

  await page.clock.setFixedTime(DAY2);
  await logToday(page, "9");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/date changed/i)).toBeVisible();
  await expect(page.getByText("Day 2 of 30")).toBeVisible();
  expect(await readLogs(page)).toEqual([{ date: "2026-12-10", craving: 6, slip: false }]);
});

test("12. a Save in the frame after the date changes, before the form reloads, writes nothing", async ({ watched: page }) => {
  await page.clock.setFixedTime(DAY1);
  await createAndLock(page, "Phone");
  await nav(page, "Today");
  await logToday(page, "6");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved");

  // Same JS task: wake up, let Preact render the new date (microtasks only), and press Save before the
  // load effect has replaced yesterday's form values.
  await page.clock.setFixedTime(DAY2);
  const clicked = await page.evaluate(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
    for (let i = 0; i < 10; i++) await Promise.resolve();
    const save = [...document.querySelectorAll("button")].find((b) => b.textContent === "Save");
    save?.click();
    return save !== undefined;
  });
  expect(clicked, "the Save button was found and clicked").toBe(true);
  await expect(page.getByRole("alert")).toContainText("The date changed while this screen was open");
  await expect(page.getByText("Day 2 of 30")).toBeVisible();
  await expect(page.getByRole("slider", { name: /Craving/ })).toHaveValue("0");
  expect(await readLogs(page)).toEqual([{ date: "2026-12-10", craving: 6, slip: false }]);
});

test("10. leave a draft and resume it from Pacts", async ({ watched: page }) => {
  await page.goto("/");
  await nav(page, "Pacts");
  await page.getByRole("button", { name: "New pact" }).click();
  await page.getByLabel("Name").fill("Tea");
  await next(page);
  await page.getByRole("radio", { name: /Limit/ }).click();
  await page.getByLabel("Rule").fill("two cups a day");
  await next(page);
  await expect(page.getByLabel("Why")).toBeVisible();
  await nav(page, "Today"); // leave the wizard
  await nav(page, "Pacts");
  await expect(page.getByText("Tea", { exact: true })).toBeVisible();
  await expect(page.getByText("Draft, not locked")).toBeVisible();
  await page.getByRole("button", { name: "Resume" }).click();
  await expect(page.getByLabel("Why")).toBeVisible(); // back on the step it was left on
  await next(page);
  await next(page);
  await next(page);
  await expect(page.getByTestId("contract-sentence")).toContainText("I put in 30 days of two cups a day and lock this in.");
  await page.getByRole("button", { name: "Lock in" }).click();
  await nav(page, "Today");
  await expect(page.getByText("Day 1 of 30")).toBeVisible();
  // The wizard bookkeeping is gone once locked.
  const stale = await page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open("pact");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction("meta").objectStore("meta").getAllKeys();
          all.onsuccess = () => resolve(all.result.filter((k) => String(k).startsWith("wizardStep:")).length);
        };
      }),
  );
  expect(stale).toBe(0);
});

test("11. an unreadable entry for today shows a plain notice and saving replaces it", async ({ watched: page }) => {
  await createAndLock(page, "Phone");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Helsinki" }).format(new Date());
  await page.evaluate(
    (date) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("pact");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction("logs", "readwrite");
          tx.objectStore("logs").put({ date, junk: true });
          tx.oncomplete = () => resolve();
        };
      }),
    today,
  );
  await page.reload();
  await expect(page.getByText("Today's saved entry couldn't be read; saving will replace it.")).toBeVisible();
  await logToday(page, "2");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
  await expect(page.getByText("Today's saved entry couldn't be read")).toHaveCount(0);
  expect(await readLogs(page)).toEqual([{ date: today, craving: 2, slip: false }]);
});

test("13. Today shows a plain error, not endless Loading, when the first load fails", async ({ watched: page }) => {
  // Opening the database fails (as when the browser blocks storage): the first read rejects.
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException("blocked for the test", "SecurityError");
    };
  });
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("Could not load your pacts");
  await expect(page.getByText("Loading", { exact: true })).toHaveCount(0);
});
