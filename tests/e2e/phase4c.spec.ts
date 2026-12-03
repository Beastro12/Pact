import { expect, type Page } from "@playwright/test";
import { lockIn, nav, next, test } from "./helpers";

const XSS = "<img src=x onerror=alert(1)>";
const NOTE = "From your Claude Project: source not checked by Pact";

const item = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  dimension: "mood",
  text: `Return ${id}`,
  windowStartDay: 2,
  windowEndDay: 9,
  tag: "INF",
  howItFeels: "Calmer",
  lookFor: "Easier evenings",
  helpIt: "Early bedtime",
  whatItAdds: "Patience",
  ...over,
});

async function toReturns(page: Page, name: string) {
  await page.goto("/");
  await nav(page, "Pacts");
  await page.getByRole("button", { name: "New pact" }).click();
  await page.getByLabel("Name").fill(name);
  await next(page);
  await page.getByRole("radio", { name: /Abstain/ }).click();
  await next(page);
  await page.getByLabel("Why").fill("Because");
  await next(page);
  await expect(page.getByRole("heading", { name: "Returns", level: 2 })).toBeVisible();
}

async function paste(page: Page, text: string) {
  await page.getByLabel("Paste the reply (JSON)").fill(text);
  await page.getByRole("button", { name: "Check", exact: true }).click();
}

test("P4c-1. copy prompt writes the pact's prompt to the clipboard", async ({ watched: page }) => {
  // WebKit refuses clipboard reads, so record what the app writes.
  await page.addInitScript(() => {
    const w = window as unknown as { __copied?: string };
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (t: string) => void (w.__copied = t) },
      configurable: true,
    });
  });
  await toReturns(page, "Late reading");
  await expect(page.getByRole("heading", { name: "Ask my Claude Project" })).toBeVisible();
  await page.getByRole("button", { name: "Copy prompt" }).click();
  await expect(page.getByText("Prompt copied.")).toBeVisible();
  const text = await page.evaluate(() => (window as unknown as { __copied?: string }).__copied ?? "");
  expect(text).toContain("Late reading");
  expect(text).toContain("30 days");
  expect(text).toContain("ONLY the JSON array");
});

test("P4c-1b. when the clipboard refuses, a selectable fallback shows the prompt", async ({ watched: page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("no")) },
      configurable: true,
    });
  });
  await toReturns(page, "Late reading");
  await page.getByRole("button", { name: "Copy prompt" }).click();
  await expect(page.getByText("Copy failed, select and copy")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Prompt to copy" })).toHaveValue(/Late reading[\s\S]*ONLY the JSON array/);
});

test("P4c-2. paste a fenced payload, accept 2, delete 1, lock: Timeline shows the 2 with the not-checked line", async ({ watched: page }) => {
  await toReturns(page, "Late reading");
  const payload = "Here you go:\n```json\n" + JSON.stringify([item("a"), item("b", { tag: "UNV", dimension: "sleep_energy" }), item("c", { tag: "P" })]) + "\n```";
  await paste(page, payload);
  const rows = page.getByTestId("rt-item");
  await expect(rows).toHaveCount(3);
  await expect(rows.first().getByText("INF", { exact: true })).toBeVisible();
  await expect(rows.nth(1).getByText("UNV", { exact: true })).toBeVisible();
  await expect(page.getByText(NOTE)).toHaveCount(3);

  await page.getByRole("button", { name: "Accept: Return a", exact: true }).click();
  await page.getByRole("button", { name: "Accept: Return b", exact: true }).click();
  await page.getByRole("button", { name: "Delete: Return c", exact: true }).click();
  await expect(rows).toHaveCount(0);
  await expect(page.getByTestId("return-card")).toHaveCount(2);
  await expect(page.getByTestId("return-card").first().getByText(NOTE)).toBeVisible();

  await next(page); // returns
  await next(page); // length
  await next(page); // start
  await lockIn(page);
  await nav(page, "Pacts");
  await page.getByRole("button", { name: "Timeline" }).first().click();
  const cards = page.getByTestId("benefit-card");
  await expect(cards).toHaveCount(2);
  await expect(page.getByText(NOTE)).toHaveCount(2);
  await expect(page.getByText("Return c", { exact: true })).toHaveCount(0);
});

test("P4c-3. an XSS payload stays literal text and opens no dialog", async ({ watched: page }) => {
  const dialogs: string[] = [];
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  await toReturns(page, "Late reading");
  await paste(page, JSON.stringify([item("x", { text: XSS, howItFeels: XSS })]));
  await expect(page.getByTestId("rt-item")).toHaveCount(1);
  await expect(page.getByText(XSS, { exact: true })).toBeVisible();
  await expect(page.locator("img[src='x']")).toHaveCount(0);
  await page.getByRole("button", { name: `Accept: ${XSS}`, exact: true }).click();
  await expect(page.getByTestId("return-card").getByText(XSS, { exact: true })).toBeVisible();
  expect(dialogs).toEqual([]);
});

test("P4c-4. a VER item with no source shows the plain error and is not offered", async ({ watched: page }) => {
  await toReturns(page, "Late reading");
  await paste(page, JSON.stringify([item("v", { tag: "VER" }), item("ok")]));
  await expect(page.getByText("VER needs a source: change the tag or add an https link.")).toBeVisible();
  await expect(page.getByTestId("rt-item")).toHaveCount(1);
  await paste(page, "not json at all");
  await expect(page.getByTestId("rt-error")).toBeVisible();
  await expect(page.getByTestId("rt-item")).toHaveCount(0);
});

test("P4c-5. Edit changes an item before it is accepted; the line stays", async ({ watched: page }) => {
  await toReturns(page, "Late reading");
  await paste(page, JSON.stringify([item("e")]));
  await page.getByRole("button", { name: "Edit: Return e", exact: true }).click();
  await page.getByLabel("What you expect").fill("Edited return");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByTestId("rt-item").getByText("Edited return", { exact: true })).toBeVisible();
  await expect(page.getByTestId("rt-item").getByText(NOTE)).toBeVisible();
  await page.getByRole("button", { name: "Accept: Edited return", exact: true }).click();
  await expect(page.getByTestId("return-card").getByText(NOTE)).toBeVisible();
});

test("P4c-6. amending a roundtrip benefit keeps the not-checked line on the Timeline", async ({ watched: page }) => {
  await toReturns(page, "Late reading");
  await paste(page, JSON.stringify([item("r1")]));
  await page.getByRole("button", { name: "Accept: Return r1", exact: true }).click();
  await next(page);
  await next(page);
  await next(page);
  await lockIn(page);
  await nav(page, "Pacts");
  await page.getByRole("button", { name: "Timeline" }).first().click();
  await expect(page.getByText(NOTE)).toHaveCount(1);
  await page.getByRole("button", { name: "Amend pact" }).click();
  await page.getByLabel("What do you want to change?").selectOption("edit");
  await page.getByLabel("Which benefit").selectOption("r1");
  await page.getByLabel("What you expect").fill("Reworded return");
  await page.getByRole("button", { name: "Use these changes" }).click();
  await page.getByLabel("Reason for this change").fill("Better words");
  await page.getByRole("button", { name: "Save amendment" }).click();
  await expect(page.getByText("Reworded return").first()).toBeVisible();
  await expect(page.getByText(NOTE)).toHaveCount(1);
});

test("P4c-7. the Add form and the Edit form can be open together; each label reaches its own form", async ({ watched: page }) => {
  await toReturns(page, "Late reading");
  await paste(page, JSON.stringify([item("e")]));
  await page.getByRole("button", { name: "Edit: Return e", exact: true }).click();
  await page.getByRole("button", { name: "Add your own" }).click();
  const edit = page.locator(".card", { has: page.getByRole("heading", { name: "Edit this return" }) });
  const add = page.locator(".card", { has: page.getByRole("heading", { name: "Add your own return" }) });
  await add.getByLabel("What you expect").fill("Typed in add");
  await edit.getByLabel("What you expect").fill("Typed in edit");
  await expect(add.getByLabel("What you expect")).toHaveValue("Typed in add");
  await expect(edit.getByLabel("What you expect")).toHaveValue("Typed in edit");
});
