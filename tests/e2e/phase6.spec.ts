import { expect, type Page } from "@playwright/test";
import { createAndLock, nav, next, test } from "./helpers";

/** Simulates iOS larger text on a small phone: html font-size 200%, 320 px wide. */
async function largeText(page: Page) {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.evaluate(() => document.documentElement.style.setProperty("font-size", "200%", "important"));
}

/** No horizontal page scroll, and no button whose content is wider than the button itself. */
async function expectNoOverflow(page: Page, where: string) {
  const r = await page.evaluate(() => {
    const el = document.documentElement;
    const clipped = [...document.querySelectorAll("button")]
      .filter((b) => b.scrollWidth > b.clientWidth)
      .map((b) => `${(b.textContent ?? "").trim()} (${b.scrollWidth}>${b.clientWidth})`);
    const wide = [...document.body.querySelectorAll("*")]
      .filter((e) => e.getBoundingClientRect().right > el.clientWidth + 0.5 || e.scrollWidth > el.clientWidth + 0.5)
      .slice(0, 6)
      .map((e) => `${e.tagName.toLowerCase()}.${String(e.className)} ${Math.round(e.getBoundingClientRect().right)}`);
    return { scroll: el.scrollWidth, client: el.clientWidth, clipped, wide };
  });
  expect(r.scroll, `${where}: page scrolls horizontally; too wide: ${r.wide.join(" | ")}`).toBeLessThanOrEqual(r.client);
  expect(r.clipped, `${where}: clipped buttons`).toEqual([]);
}

test("large text at 320 px: no horizontal scroll or clipped buttons on the main screens", async ({ watched: page }) => {
  await createAndLock(page, "Phone before bed");
  await largeText(page);

  await expectNoOverflow(page, "Today");

  await nav(page, "Pacts");
  await expect(page.getByRole("heading", { name: "Pacts", level: 1 })).toBeVisible();
  await expectNoOverflow(page, "Pacts");

  await page.getByRole("button", { name: "Timeline" }).first().click();
  await expect(page.getByRole("heading", { name: "Phone before bed", level: 1 })).toBeVisible();
  await expectNoOverflow(page, "Timeline");

  await nav(page, "Settings");
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
  await expectNoOverflow(page, "Settings");
});

test("large text at 320 px: every New pact step fits", async ({ watched: page }) => {
  await page.goto("/");
  await largeText(page);
  await nav(page, "Pacts");
  await page.getByRole("button", { name: "New pact" }).click();
  await expectNoOverflow(page, "New pact: name");
  await page.getByLabel("Name").fill("A rather long pact name to test wrapping of text");
  await next(page);
  await expectNoOverflow(page, "New pact: mode");
  await page.getByRole("radio", { name: /Abstain/ }).click();
  await next(page);
  await expectNoOverflow(page, "New pact: why");
  await page.getByLabel("Why").fill("Because the evenings matter to me a great deal");
  await next(page);
  await expect(page.getByRole("heading", { name: "Returns", level: 2 })).toBeVisible();
  await expectNoOverflow(page, "New pact: returns");
  await next(page);
  await expectNoOverflow(page, "New pact: length");
  await next(page);
  await expectNoOverflow(page, "New pact: start");
  await next(page);
  await expect(page.getByTestId("contract-sentence")).toBeVisible();
  await expectNoOverflow(page, "New pact: review");
});

test.describe("dark mode", () => {
  test.use({ colorScheme: "dark" });
  test("renders the dark tokens", async ({ watched: page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Today", level: 1 })).toBeVisible();
    const c = await page.evaluate(() => {
      const css = getComputedStyle(document.body);
      return { bg: css.backgroundColor, text: css.color };
    });
    expect(c.bg).toBe("rgb(16, 21, 18)"); // --bg #101512
    expect(c.text).toBe("rgb(232, 238, 234)"); // --text #e8eeea
  });
});

test.describe("light mode", () => {
  test.use({ colorScheme: "light" });
  test("renders the light tokens", async ({ watched: page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Today", level: 1 })).toBeVisible();
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe("rgb(246, 247, 245)"); // --bg #f6f7f5
  });
});
