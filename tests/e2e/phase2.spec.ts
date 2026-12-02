import { expect, type Page } from "@playwright/test";
import { createAndLock, lockIn, nav, next, test } from "./helpers";
import { entry, phoneEntry } from "./library";

const GUARD =
  "If you drink heavily every day, stopping suddenly can cause dangerous withdrawal, including seizures. Talk to a doctor before you start.";

const DIM_LABEL: Record<string, string> = {
  body: "Body",
  brain: "Brain",
  mood: "Mood",
  sleep_energy: "Sleep and energy",
  social: "People",
  work: "Work",
  time: "Time",
  money: "Money",
  self: "Self-trust",
  joy: "Joy",
};

/** Name, mode and why, ending on the Returns step. */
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

async function toReview(page: Page) {
  await next(page); // returns
  await next(page); // length
  await next(page); // start
  await expect(page.getByTestId("contract-sentence")).toBeVisible();
}

interface OwnBenefit {
  text: string;
  dimension?: string;
  start?: string;
  end?: string;
  tag?: string;
  sourceTitle?: string;
  sourceUrl?: string;
}

async function addOwn(page: Page, b: OwnBenefit) {
  if (!(await page.getByLabel("What you expect").isVisible())) await page.getByRole("button", { name: "Add your own" }).click();
  await page.getByLabel("What you expect").fill(b.text);
  await page.getByLabel("Area of life").selectOption(b.dimension ?? "mood");
  await page.getByLabel("Starts on day").fill(b.start ?? "1");
  await page.getByLabel("Ends on day").fill(b.end ?? "3");
  await page.getByLabel("Claim tag").selectOption(b.tag ?? "P");
  await page.getByLabel("Source title").fill(b.sourceTitle ?? "");
  await page.getByLabel("Source link").fill(b.sourceUrl ?? "");
  await page.getByLabel("How it feels").fill("Quieter");
  await page.getByLabel("What to look for").fill("Less tension");
  await page.getByLabel("How to help it show up").fill("A walk");
  await page.getByLabel("What it adds").fill("Patience");
  await page.getByRole("button", { name: "Add this return" }).click();
}

const cards = (page: Page) => page.getByTestId("benefit-card");

async function openTimeline(page: Page) {
  await nav(page, "Pacts");
  await page.getByRole("button", { name: "Timeline" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

test("P2-1. Phone: returns prefilled from the library, remove one, lock, timeline shows the rest and the filter works", async ({ watched: page }) => {
  const lib = phoneEntry().benefits;
  await toReturns(page, "Phone");
  await expect(page.getByTestId("return-card")).toHaveCount(lib.length);
  await expect(page.getByTestId("return-card").first().getByText(lib[0]!.tag, { exact: true })).toBeVisible();
  const removed = lib[0]!;
  await page.getByRole("button", { name: `Remove: ${removed.text}`, exact: true }).click();
  await expect(page.getByRole("button", { name: `Add back: ${removed.text}`, exact: true })).toBeVisible();
  await toReview(page);
  await lockIn(page);

  await openTimeline(page);
  const rest = lib.slice(1);
  await expect(cards(page)).toHaveCount(rest.length);
  await expect(page.getByText(removed.text, { exact: true })).toHaveCount(0);
  // The four answers sit under their headings.
  const first = cards(page).filter({ hasText: rest[0]!.text }).first();
  for (const h of ["How it feels", "What to look for", "How to help it show up", "What it adds"]) {
    await expect(first.getByText(h, { exact: true })).toBeVisible();
  }
  await expect(first.getByText(`day ${rest[0]!.windowStartDay}–${rest[0]!.windowEndDay}`)).toBeVisible();
  // Filter by one dimension.
  const dim = rest[rest.length - 1]!.dimension;
  const inDim = rest.filter((b) => b.dimension === dim);
  await page.getByRole("button", { name: DIM_LABEL[dim]!, exact: true }).click();
  await expect(cards(page)).toHaveCount(inDim.length);
  for (const b of inDim) await expect(cards(page).filter({ hasText: b.text })).toHaveCount(1);
  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(cards(page)).toHaveCount(rest.length);
});

test("P2-2. a hand-typed VER benefit without a source gets a plain error and is not added; a source fixes it", async ({ watched: page }) => {
  await toReturns(page, "Chess");
  await addOwn(page, { text: "Sharper focus", dimension: "brain", tag: "VER" });
  await expect(page.getByRole("alert")).toContainText("needs a source title and an https link");
  await expect(page.getByTestId("return-card")).toHaveCount(0);
  // An http link is refused too.
  await page.getByLabel("Source title").fill("A study");
  await page.getByLabel("Source link").fill("http://example.org/study");
  await page.getByRole("button", { name: "Add this return" }).click();
  await expect(page.getByRole("alert")).toContainText("https://");
  await expect(page.getByTestId("return-card")).toHaveCount(0);
  await page.getByLabel("Source link").fill("https://example.org/study");
  await page.getByRole("button", { name: "Add this return" }).click();
  await expect(page.getByTestId("return-card")).toHaveCount(1);
  await expect(page.getByTestId("return-card")).toContainText("Sharper focus");
  await expect(page.getByTestId("return-card").getByText("VER", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "A study" })).toHaveAttribute("href", "https://example.org/study");
});

test("P2-3. returns that cover fewer than 5 areas show a warning, which does not block locking", async ({ watched: page }) => {
  await toReturns(page, "Chess");
  await addOwn(page, { text: "Calmer evenings", dimension: "mood" });
  await expect(page.getByTestId("coverage-warning")).toContainText("1 of 10");
  await expect(page.getByTestId("coverage-warning")).toContainText("Body");
  await expect(page.getByTestId("coverage-warning")).not.toContainText("Mood");
  await toReview(page);
  await lockIn(page);
  await nav(page, "Today");
  await expect(page.getByText("Day 1 of 30")).toBeVisible();
});

test("P2-4. alcohol guard: exact text, Lock disabled until the box is ticked, the ack is stored", async ({ watched: page }) => {
  await toReturns(page, "Wine");
  await toReview(page);
  await expect(page.getByText(GUARD, { exact: true })).toBeVisible();
  const lock = page.getByRole("button", { name: "Lock in" });
  await expect(lock).toBeDisabled();
  await page.getByRole("checkbox", { name: "I've read this" }).check();
  await expect(lock).toBeEnabled();
  await page.getByRole("checkbox", { name: "I've read this" }).uncheck();
  await expect(lock).toBeDisabled();
  await page.getByRole("checkbox", { name: "I've read this" }).check();
  await lock.click();
  await expect(page.getByText("Day 1 of 30").first()).toBeVisible();
  await nav(page, "Today");
  await expect(page.getByText("Day 1 of 30")).toBeVisible();
  const ack = await page.evaluate(
    () =>
      new Promise<string | null>((resolve, reject) => {
        const open = indexedDB.open("pact");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction("pacts").objectStore("pacts").getAll();
          all.onsuccess = () => resolve((all.result[0] as { safetyAcks?: { alcoholGuardAt?: string } }).safetyAcks?.alcoholGuardAt ?? null);
        };
      }),
  );
  expect(ack).toMatch(/^\d{4}-\d\d-\d\dT/);
});

test("P2-4b. a pact that is not about alcohol shows no guard", async ({ watched: page }) => {
  await toReturns(page, "Chess");
  await toReview(page);
  await expect(page.getByText(GUARD)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Lock in" })).toBeEnabled();
});

test("P2-5. Today shows 'Benefits due around now' for day 8", async ({ watched: page }) => {
  const lib = phoneEntry().benefits;
  await page.clock.setFixedTime(new Date("2026-12-01T10:00:00Z"));
  await createAndLock(page, "Phone");
  await page.clock.setFixedTime(new Date("2026-12-08T10:00:00Z"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await nav(page, "Today");
  await expect(page.getByText("Day 8 of 30")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Benefits due around now" })).toBeVisible();
  const due = lib.filter((b) => b.windowStartDay <= 10 && b.windowEndDay >= 8);
  const notDue = lib.filter((b) => !(b.windowStartDay <= 10 && b.windowEndDay >= 8));
  expect(due.length).toBeGreaterThan(0);
  // The library must hold one that is due ONLY through the 2-day look-ahead, or this test cannot tell the look-ahead from none.
  expect(due.some((b) => b.windowStartDay > 8), "a benefit that starts within the next 2 days").toBe(true);
  const list = page.getByTestId("due-list");
  await expect(list.getByTestId("due-item")).toHaveCount(due.length);
  for (const b of due) await expect(list.getByTestId("due-item").filter({ hasText: b.text })).toHaveCount(1);
  for (const b of notDue) await expect(list.getByTestId("due-item").filter({ hasText: b.text })).toHaveCount(0);
  // Each item shows its tag and links to its card on the timeline.
  const item = list.getByTestId("due-item").filter({ hasText: due[0]!.text });
  await expect(item.getByText(due[0]!.tag, { exact: true })).toBeVisible();
  await item.getByRole("link", { name: /timeline/i }).click();
  await expect(cards(page).filter({ hasText: due[0]!.text })).toBeVisible();
});

test("P2-6. HTML in a hand-typed benefit shows as literal text on review, timeline and Today", async ({ watched: page }) => {
  const dialogs: string[] = [];
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  const evil = "<img src=x onerror=alert(1)>";
  await toReturns(page, "Chess");
  await addOwn(page, { text: evil, dimension: "mood", start: "1", end: "5" });
  await expect(page.getByTestId("return-card")).toContainText(evil);
  await toReview(page);
  await expect(page.getByTestId("contract-sentence")).toContainText(evil);
  await lockIn(page);
  await nav(page, "Today");
  await expect(page.getByTestId("due-list")).toContainText(evil);
  await openTimeline(page);
  await expect(cards(page)).toContainText(evil);
  await page.waitForTimeout(300);
  // The dialog check alone proves little: the CSP (script-src 'self', no inline handlers) would also stop
  // onerror from running. The real check is that the text is literal and no <img> element was created.
  expect(dialogs).toEqual([]);
  await expect(page.locator("img[src='x']")).toHaveCount(0);
});

test("P2-7. a name that fits two habits asks which one; choosing prefills only after the choice", async ({ watched: page }) => {
  const cannabis = entry("cannabis").benefits;
  await toReturns(page, "smoking weed");
  await expect(page.getByText("Which of these fits?")).toBeVisible();
  await expect(page.getByTestId("return-card")).toHaveCount(0);
  await expect(page.getByRole("radio", { name: /None, I'll add my own/ })).toBeVisible();
  await page.getByRole("radio", { name: entry("cannabis").name, exact: true }).click();
  await expect(page.getByTestId("return-card")).toHaveCount(cannabis.length);
  await expect(page.getByTestId("return-card").first()).toContainText(cannabis[0]!.text);
});

test("P2-7b. choosing 'None' on the chooser leaves the list empty for your own", async ({ watched: page }) => {
  await toReturns(page, "smoking weed");
  await page.getByRole("radio", { name: /None, I'll add my own/ }).click();
  await expect(page.getByTestId("return-card")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add your own" })).toBeVisible();
});

test("P2-8. nicotine shows the Stumppi link on review and on the timeline, and nothing is fetched", async ({ watched: page }) => {
  const nic = entry("nicotine");
  const line = nic.support[0] ?? { name: "Stumppi", url: "https://www.hengitysliitto.fi/elamanlaatu-ja-hyvinvointi/savuttomuus/" };
  await toReturns(page, "Snus");
  await toReview(page);
  const link = page.getByTestId("support-line").getByRole("link").first();
  await expect(link).toHaveAttribute("href", line.url);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  // The hours carry a claim tag, shown as a badge element with the tag as its exact text.
  await expect(page.getByTestId("support-line").locator(".badge").first()).toHaveText(/^(VER|INF|UNV|P)$/);
  await lockIn(page);
  await openTimeline(page);
  await expect(page.getByTestId("support-line").getByRole("link").first()).toHaveAttribute("href", line.url);
});

test("P2-9. the timeline shows library notes and the not-medical-advice line; ticking is a disabled placeholder", async ({ watched: page }) => {
  await createAndLock(page, "Phone");
  await openTimeline(page);
  // The note paragraph holds the text AND the claim badge (and a source link below), so target the note element
  // and check the text and the tag separately: both must render.
  for (const n of phoneEntry().notes.slice(0, 1)) {
    const note = page.locator(`[data-testid="library-note"][data-note-id="${n.id}"]`);
    await expect(note.getByTestId("note-text")).toHaveText(n.text);
    await expect(note.locator(".badge")).toHaveText(n.tag);
  }
  await expect(page.getByText("Day 1 of 30").first()).toBeVisible();
  await expect(page.getByTestId("today-marker")).toBeVisible();
  // Phase 3: ticking is real. Day 1 of the first card's window has opened, so the box is enabled.
  await expect(cards(page).first().getByRole("checkbox", { name: "Noticed" })).toBeEnabled();
});

test("P2-10. money benefits show the owner's own daily spend times days, or ask for it", async ({ watched: page }) => {
  const money = phoneEntry().benefits.find((b) => b.amountFormula);
  test.skip(!money, "the phone entry has no amountFormula benefit");
  // With a daily spend of 10 euros, read on day 3 (day 1 cannot tell min(day, ...) from a constant 1).
  await page.clock.setFixedTime(new Date("2026-12-01T10:00:00Z"));
  await toReturns(page, "Phone");
  await expect(page.getByLabel("Roughly what does this habit cost you per day, in euros? Include things it leads you to buy.")).toBeVisible();
  await page.getByLabel("Roughly what does this habit cost you per day, in euros? Include things it leads you to buy.").fill("10");
  await toReview(page);
  await lockIn(page);
  await page.clock.setFixedTime(new Date("2026-12-03T10:00:00Z"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await openTimeline(page);
  // Day 3 of the pact: 10 euros x min(day 3, window end, pact length 30).
  const days = Math.min(3, money!.windowEndDay, 30);
  expect(days).toBeGreaterThan(1);
  await expect(cards(page).filter({ hasText: money!.text })).toContainText(`≈ €${10 * days}`);
});

test("P2-11. a money benefit without a daily spend asks for it", async ({ watched: page }) => {
  const money = phoneEntry().benefits.find((b) => b.amountFormula);
  test.skip(!money, "the phone entry has no amountFormula benefit");
  await createAndLock(page, "Phone");
  await openTimeline(page);
  await expect(cards(page).filter({ hasText: money!.text })).toContainText("add your daily spend to see this");
});

test("P2-12. a pact that starts in 2 days shows its first items on Today as 'starts in 2 days'", async ({ watched: page }) => {
  const early = entry("cannabis").benefits.filter((b) => b.windowStartDay <= 2);
  expect(early.some((b) => b.windowStartDay === 2), "an item that starts on day 2 (the edge of the 'starts in' list)").toBe(true);
  await page.clock.setFixedTime(new Date("2026-12-01T10:00:00Z"));
  await createAndLock(page, "Cannabis");
  await page.clock.setFixedTime(new Date("2026-11-29T10:00:00Z"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await nav(page, "Today");
  await expect(page.getByText("Starts in 2 days").first()).toBeVisible();
  const list = page.getByTestId("due-list");
  await expect(list.getByTestId("due-item")).toHaveCount(early.length);
  await expect(list.getByTestId("due-item").first()).toContainText("starts in 2 days");
});

test("P2-13. a pact that starts in 3 days shows no due items yet", async ({ watched: page }) => {
  await page.clock.setFixedTime(new Date("2026-12-01T10:00:00Z"));
  await createAndLock(page, "Phone");
  await page.clock.setFixedTime(new Date("2026-11-28T10:00:00Z"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await nav(page, "Today");
  await expect(page.getByText("Starts in 3 days").first()).toBeVisible();
  await expect(page.getByTestId("due-list")).toHaveCount(0);
});

test("P2-14. past day 365 the timeline says where today is instead of dropping the marker silently", async ({ watched: page }) => {
  await page.clock.setFixedTime(new Date("2026-12-01T10:00:00Z"));
  await createAndLock(page, "Phone");
  await page.clock.setFixedTime(new Date("2028-01-15T10:00:00Z")); // day 411
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await openTimeline(page);
  await expect(page.getByTestId("past-end")).toContainText("Today is day 411");
});

test("P2-15. resuming a draft when storage fails shows a plain error, not endless Loading", async ({ watched: page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException("blocked for the test", "SecurityError");
    };
  });
  await page.goto("/#/new/some-draft");
  await expect(page.getByRole("alert")).toContainText("Could not load");
  await expect(page.getByText("Loading", { exact: true })).toHaveCount(0);
});

test("P2-16. a name caught only by a safety fallback word asks instead of prefilling, and the guard still shows", async ({ watched: page }) => {
  await toReturns(page, "Soft drinks");
  await expect(page.getByText("Which of these fits?")).toBeVisible();
  await expect(page.getByTestId("return-card")).toHaveCount(0);
  await expect(page.getByRole("radio", { name: entry("alcohol").name, exact: true })).toBeVisible();
  await page.getByRole("radio", { name: /None, I'll add my own/ }).click();
  await expect(page.getByTestId("return-card")).toHaveCount(0);
  await toReview(page);
  await expect(page.getByText(GUARD, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Lock in" })).toBeDisabled();
});
