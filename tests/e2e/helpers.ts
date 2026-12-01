import { expect, test as base, type Page } from "@playwright/test";
import { watchOutsideRequests } from "./no-network";

export const NOT_MEDICAL =
  "Not medical advice. Talk to a doctor or occupational health (työterveys) about anything health-related.";

/** A page that is watched for outside requests / CSP violations; the test fails if any were seen (safety rule 1). */
export const test = base.extend<{ watched: Page }>({
  watched: async ({ page, baseURL }, use) => {
    const outside = await watchOutsideRequests(page, baseURL ?? "http://127.0.0.1:4174");
    await use(page);
    expect(outside, "requests or CSP violations that left the app's origin").toEqual([]);
  },
});

export async function nav(page: Page, name: "Today" | "Pacts" | "Settings") {
  await page.getByRole("navigation").getByRole("button", { name, exact: true }).click();
}

export async function next(page: Page) {
  await page.getByRole("button", { name: "Next", exact: true }).click();
}

/** Walks the New pact wizard up to (and including) the review step. Returns step: left as the app prefilled it. */
export async function fillWizard(page: Page, opts: { name: string; limitRule?: string; why?: string }) {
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
  await expect(page.getByRole("heading", { name: "Returns", level: 2 })).toBeVisible();
  await next(page); // returns: as prefilled
  await expect(page.getByLabel("Length in days")).toHaveValue("30");
  await next(page);
  await next(page); // start date: default today
}

/**
 * Presses Lock in and waits until the app has really locked and landed on Today showing the pact. Locking is async
 * (a transaction, then navigation). A test that moves the clock or taps a tab before this finishes races it: it
 * can leave Today loaded for the old date or empty. Wait for the UI state, never a timer.
 */
export async function lockIn(page: Page, dayText = "Day 1 of 30") {
  await page.getByRole("button", { name: "Lock in" }).click();
  await expect(page.getByRole("heading", { name: "Today", level: 1 })).toBeVisible();
  await expect(page.getByText(dayText).first()).toBeVisible();
}

export async function createAndLock(page: Page, name: string) {
  await page.goto("/");
  await fillWizard(page, { name });
  await lockIn(page);
}

export async function logToday(page: Page, craving: string) {
  await page.getByRole("slider", { name: /Craving/ }).fill(craving);
}
