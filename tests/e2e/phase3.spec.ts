import { expect, type Locator, type Page } from "@playwright/test";
import { createAndLock, fillWizard, lockIn, nav, next, test } from "./helpers";
import { phoneEntry, type LBenefit } from "./library";

const D1 = new Date("2026-12-01T10:00:00Z"); // 12:00 in Helsinki, pact day 1
const at = (iso: string) => new Date(`${iso}T10:00:00Z`);
const XSS = "<img src=x onerror=alert(1)>";

async function wakeUp(page: Page) {
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
}

async function openTimeline(page: Page) {
  await nav(page, "Pacts");
  await page.getByRole("button", { name: "Timeline" }).first().click();
  await expect(page.getByTestId("contract-sentence")).toBeVisible();
}

async function readLogs(page: Page): Promise<{ date: string; craving: number | null; slip: boolean }[]> {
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
                .map((r) => ({ date: r.date, craving: r.pacts[0]?.craving ?? null, slip: r.pacts[0]?.slip ?? false }))
                .sort((a, b) => a.date.localeCompare(b.date)),
            );
          };
          all.onerror = () => reject(all.error);
        };
      }),
  );
}

// The tests read the library the app was built from (PACT_LIBRARY_DIR or the real files), so they pass on both.
const lib: LBenefit[] = phoneEntry().benefits;
/** A benefit whose window opens on day 1: tickable on Today on the first day. */
const first: LBenefit = lib.find((b) => b.windowStartDay === 1) ?? lib[0]!;
const sameArea = lib.filter((b) => b.dimension === first.dimension).length;
/** An area whose benefits all open after day 1. */
const closedArea = [...new Set(lib.map((b) => b.dimension))].find((d) => lib.filter((b) => b.dimension === d).every((b) => b.windowStartDay > 1));
/** Opens within 2 days of day 1 (listed on Today as due, but not yet tickable). */
const soon: LBenefit | undefined = lib.find((b) => b.windowStartDay >= 2 && b.windowStartDay <= 3);
/** Opens later than day 3 (not on Today on day 1; on the Timeline). */
const later: LBenefit = lib.find((b) => b.windowStartDay > 3 && b.windowStartDay <= 30) ?? lib[lib.length - 1]!;
const dayDate = (n: number) => new Date(D1.getTime() + (n - 1) * 86_400_000);

const dueItem = (page: Page, id: string) =>
  page.getByTestId("due-item").filter({ has: page.locator(`a[href$="/${encodeURIComponent(id)}"]`) });
const tlCard = (page: Page, id: string) => page.locator(`[id="b-${id}"]`);
const save = (page: Page) => page.getByRole("button", { name: "Save", exact: true });

/** Wizard with the library's returns plus one extra return in the same area as `first` (day 1 to 3), then lock. */
async function lockWithExtraBody(page: Page, name: string) {
  await page.goto("/");
  await nav(page, "Pacts");
  await page.getByRole("button", { name: "New pact" }).click();
  await page.getByLabel("Name").fill(name);
  await next(page);
  await page.getByRole("radio", { name: /Abstain/ }).click();
  await next(page);
  await page.getByLabel("Why").fill("Because");
  await next(page);
  await page.getByRole("button", { name: "Add your own" }).click();
  await page.getByLabel("What you expect").fill("My own extra return");
  await page.getByLabel("Area of life").selectOption(first.dimension);
  await page.getByLabel("Starts on day").fill("1");
  await page.getByLabel("Ends on day").fill("3");
  await page.getByLabel("How it feels").fill("Lighter");
  await page.getByLabel("What to look for").fill("Less tension");
  await page.getByLabel("How to help it show up").fill("A walk");
  await page.getByLabel("What it adds").fill("Patience");
  await page.getByRole("button", { name: "Add this return" }).click();
  await next(page);
  await next(page);
  await next(page);
  await lockIn(page);
}

test("P3-1. tick on Today, see it on the Timeline, untick there, gone on Today; persists across reload", async ({ watched: page }) => {
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  const item = dueItem(page, first.id);
  await item.getByRole("checkbox", { name: "Noticed" }).check();
  await expect(item.getByRole("status")).toContainText("Saved");
  await item.getByLabel("Note (optional)").fill("Short ones today");
  await item.getByRole("button", { name: "Save note" }).click();
  await expect(item.getByRole("status")).toContainText("Saved");

  await openTimeline(page);
  await expect(tlCard(page, first.id).getByRole("checkbox", { name: "Noticed" })).toBeChecked();
  await expect(tlCard(page, first.id).getByLabel("Note (optional)")).toHaveValue("Short ones today");

  await page.reload();
  await expect(tlCard(page, first.id).getByRole("checkbox", { name: "Noticed" })).toBeChecked();

  await tlCard(page, first.id).getByRole("checkbox", { name: "Noticed" }).uncheck();
  await expect(tlCard(page, first.id).getByRole("status")).toContainText("Saved");
  await page.reload();
  await expect(tlCard(page, first.id).getByRole("checkbox", { name: "Noticed" })).not.toBeChecked();

  await nav(page, "Today");
  await expect(dueItem(page, first.id).getByRole("checkbox", { name: "Noticed" })).not.toBeChecked();

  // The other way round: tick on the Timeline, see it on Today, and Save on Today does not undo it.
  await openTimeline(page);
  await tlCard(page, first.id).getByRole("checkbox", { name: "Noticed" }).check();
  await expect(tlCard(page, first.id).getByRole("status")).toContainText("Saved");
  await nav(page, "Today");
  await expect(dueItem(page, first.id).getByRole("checkbox", { name: "Noticed" })).toBeChecked();
  await save(page).click();
  await expect(page.getByRole("status").last()).toContainText("Saved");
  await page.reload();
  await expect(dueItem(page, first.id).getByRole("checkbox", { name: "Noticed" })).toBeChecked();
});

test("P3-2. ticking before the window opens is disabled with 'opens on day X'", async ({ watched: page }) => {
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  if (soon) {
    const item = dueItem(page, soon.id);
    await expect(item.getByRole("checkbox", { name: "Noticed" })).toBeDisabled();
    await expect(item).toContainText(new RegExp(`opens on day ${soon.windowStartDay}(?!\\d)`, "i"));
  }

  await openTimeline(page);
  await expect(tlCard(page, later.id).getByRole("checkbox", { name: "Noticed" })).toBeDisabled();
  await expect(tlCard(page, later.id)).toContainText(new RegExp(`opens on day ${later.windowStartDay}(?!\\d)`, "i"));

  await page.clock.setFixedTime(dayDate(later.windowStartDay));
  await wakeUp(page);
  await expect(page.getByText(`Day ${later.windowStartDay} of 30`).first()).toBeVisible();
  await expect(tlCard(page, later.id).getByRole("checkbox", { name: "Noticed" })).toBeEnabled();
});

test("P3-3. life wheel: ring labels after ticking 1 of 2 in one area", async ({ watched: page }) => {
  await page.clock.setFixedTime(D1);
  await lockWithExtraBody(page, "Phone");
  await openTimeline(page);
  await page.getByRole("button", { name: "Life wheel" }).click();
  const total = sameArea + 1; // the library's returns in this area plus the one added in the wizard
  await expect(page.getByTestId(`ring-${first.dimension}`)).toContainText(`0 of ${total}`);
  if (closedArea) await expect(page.getByTestId(`ring-${closedArea}`)).toContainText("not yet open");
  await page.getByRole("button", { name: "List" }).click();
  await tlCard(page, first.id).getByRole("checkbox", { name: "Noticed" }).check();
  await expect(tlCard(page, first.id).getByRole("status")).toContainText("Saved");
  await page.getByRole("button", { name: "Life wheel" }).click();
  const ring = page.getByTestId(`ring-${first.dimension}`);
  await expect(ring).toContainText(`1 of ${total}`);
  await expect(ring.getByRole("img")).toHaveAccessibleName(new RegExp(`1 of ${total}`));
  await expect(page.getByTestId("wheel-summary")).toContainText(/Paying off: [^.]*\./);
  await expect(page.getByTestId("wheel-summary")).not.toContainText("Paying off: nothing yet");
});

test("P3-4. history: slip note shown plainly, backfill yesterday, 8 days ago is read-only", async ({ watched: page }) => {
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  await nav(page, "Today");
  await page.getByRole("slider", { name: /Craving/ }).fill("6");
  await page.getByRole("checkbox", { name: /slipped/i }).check();
  await page.getByLabel("Slip note").fill("after lunch");
  await page.getByLabel("Journal").fill("First line of the day\nsecond line");
  await save(page).click();
  await expect(page.getByRole("status").last()).toContainText("Saved");

  await page.clock.setFixedTime(at("2026-12-02"));
  await wakeUp(page);
  await expect(page.getByText("Day 2 of 30").first()).toBeVisible();
  await nav(page, "Pacts");
  await page.getByRole("button", { name: "History" }).click();
  const row = page.getByTestId("history-day").filter({ hasText: "Tue 1 Dec" });
  await expect(row).toContainText("Slipped: after lunch");
  await expect(row).toContainText("Craving 6");
  await expect(row).toContainText("First line of the day");
  await expect(row).not.toContainText("second line");
  await row.getByRole("button", { name: /Show journal/ }).click();
  await expect(row).toContainText("second line");
  await expect(page.getByTestId("average-7")).toContainText("6");

  // Backfill yesterday: only yesterday's record changes.
  await row.getByRole("button", { name: "Edit this day" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Editing Tue 1 Dec");
  await expect(page.getByRole("slider", { name: /Craving/ })).toHaveValue("6");
  await page.getByRole("slider", { name: /Craving/ }).fill("2");
  await save(page).click();
  await expect(page.getByRole("status").last()).toContainText("Saved");
  expect(await readLogs(page)).toEqual([{ date: "2026-12-01", craving: 2, slip: true }]);

  // Today (2 Dec) is separate: editing it never touches yesterday.
  await nav(page, "Today");
  await expect(page.getByRole("heading", { name: "Today", level: 1 })).toBeVisible();
  await expect(page.getByRole("slider", { name: /Craving/ })).toHaveValue("0");
  await page.getByRole("slider", { name: /Craving/ }).fill("9");
  await save(page).click();
  await expect(page.getByRole("status").last()).toContainText("Saved");
  expect(await readLogs(page)).toEqual([
    { date: "2026-12-01", craving: 2, slip: true },
    { date: "2026-12-02", craving: 9, slip: false },
  ]);

  // 8 days after 1 Dec: read-only.
  await page.clock.setFixedTime(at("2026-12-09"));
  await wakeUp(page);
  await nav(page, "Pacts");
  await page.getByRole("button", { name: "History" }).click();
  const old = page.getByTestId("history-day").filter({ hasText: "Tue 1 Dec" });
  await expect(old).toContainText("Read only");
  await expect(old.getByRole("button", { name: "Edit this day" })).toHaveCount(0);
  await page.goto("/#/day/2026-12-01");
  await expect(page.getByText(/read only/i).first()).toBeVisible();
  await expect(save(page)).toHaveCount(0);
  const recent = page.getByTestId("history-day").filter({ hasText: "Tue 8 Dec" });
  await page.goto("/#/history");
  await expect(recent.getByRole("button", { name: "Edit this day" })).toBeVisible();
});

test("P3-5. amend the rule (reason required), remove a noticed benefit; list, contract sentence and history update", async ({ watched: page }) => {
  await page.clock.setFixedTime(D1);
  await page.goto("/");
  await fillWizard(page, { name: "Phone", limitRule: "No mobile internet" });
  await lockIn(page);
  await openTimeline(page);
  await expect(page.getByTestId("contract-sentence")).toContainText("No mobile internet");
  await expect(page.getByTestId("lock-line")).toContainText(/Locked on .*; amended 0 times/);

  await tlCard(page, first.id).getByRole("checkbox", { name: "Noticed" }).check();
  await expect(tlCard(page, first.id).getByRole("status")).toContainText("Saved");

  await page.getByRole("button", { name: "Amend pact" }).click();
  await page.getByLabel("What do you want to change?").selectOption("rule");
  await page.getByLabel("New rule").fill("No mobile internet except Maps");
  await expect(page.getByTestId("amend-diff")).toContainText('ruleText: "No mobile internet" → "No mobile internet except Maps"');
  await page.getByRole("button", { name: "Save amendment" }).click();
  await expect(page.getByRole("alert")).toContainText("Write a reason for this change");
  await expect(page.getByTestId("contract-sentence")).not.toContainText("except Maps");
  await expect(page.getByTestId("lock-line")).toContainText("amended 0 times");
  await page.getByLabel("Reason for this change").fill("ab"); // too short
  await page.getByRole("button", { name: "Save amendment" }).click();
  await expect(page.getByRole("alert")).toContainText("Write a reason for this change");
  await expect(page.getByTestId("lock-line")).toContainText("amended 0 times");
  await page.getByLabel("Reason for this change").fill("I need Maps for work");
  await page.getByRole("button", { name: "Save amendment" }).click();
  await expect(page.getByTestId("contract-sentence")).toContainText("No mobile internet except Maps");
  await expect(page.getByTestId("lock-line")).toContainText("amended 1 time");

  await page.getByRole("button", { name: "Amend pact" }).click();
  await page.getByLabel("What do you want to change?").selectOption("remove");
  await page.getByLabel("Which benefit").selectOption(first.id);
  await expect(page.getByTestId("amend-diff")).toContainText(`returns: removed "${first.text}" (${first.id})`);
  await page.getByLabel("Reason for this change").fill("Not true for me");
  await page.getByRole("button", { name: "Save amendment" }).click();
  await expect(page.getByTestId("lock-line")).toContainText("amended 2 times");
  await expect(tlCard(page, first.id)).toHaveCount(0);
  await expect(page.getByTestId("contract-sentence")).not.toContainText(first.text);

  const list = page.getByTestId("amendment");
  await expect(list).toHaveCount(2);
  await expect(list.first()).toContainText("Not true for me");
  await expect(list.first()).toContainText("returns: removed");
  await expect(list.last()).toContainText("I need Maps for work");

  await nav(page, "Pacts");
  await page.getByRole("button", { name: "History" }).click();
  await expect(page.getByTestId("history-day").first()).toContainText(`${first.text} (removed from pact)`);

  // Length: never below today's day; a longer pact is fine.
  await openTimeline(page);
  await page.getByRole("button", { name: "Amend pact" }).click();
  await page.getByLabel("What do you want to change?").selectOption("length");
  await page.getByLabel("New length in days").fill("45");
  await page.getByLabel("Reason for this change").fill("Longer is better");
  await page.getByRole("button", { name: "Save amendment" }).click();
  await expect(page.getByTestId("lock-line")).toContainText("amended 3 times");
  await expect(page.getByText("Day 1 of 45").first()).toBeVisible();
});

test("P3-5b. editing and adding a benefit by amendment uses the same form and errors", async ({ watched: page }) => {
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  await openTimeline(page);
  await page.getByRole("button", { name: "Amend pact" }).click();
  await page.getByLabel("What do you want to change?").selectOption("add");
  await page.getByLabel("What you expect").fill("Calmer evenings");
  await page.getByLabel("Claim tag").selectOption("VER");
  await page.getByLabel("How it feels").fill("Quiet");
  await page.getByLabel("What to look for").fill("Less tension");
  await page.getByLabel("How to help it show up").fill("A walk");
  await page.getByLabel("What it adds").fill("Patience");
  await page.getByRole("button", { name: "Use this benefit" }).click();
  await expect(page.getByRole("alert")).toContainText(/VER needs a source|tagged VER needs a source/);
  await page.getByLabel("Claim tag").selectOption("P");
  await page.getByRole("button", { name: "Use this benefit" }).click();
  await expect(page.getByTestId("amend-diff")).toContainText('returns: added "Calmer evenings"');
  await page.getByLabel("Reason for this change").fill("One more thing I expect");
  await page.getByRole("button", { name: "Save amendment" }).click();
  await expect(page.getByText("Calmer evenings").first()).toBeVisible();

  await page.getByRole("button", { name: "Amend pact" }).click();
  await page.getByLabel("What do you want to change?").selectOption("edit");
  await page.getByLabel("Which benefit").selectOption(first.id);
  await page.getByLabel("What you expect").fill("Body feels lighter");
  await page.getByRole("button", { name: "Use these changes" }).click();
  await expect(page.getByTestId("amend-diff")).toContainText(`returns: edited "${first.text}" (${first.id}): text`);
  await page.getByLabel("Reason for this change").fill("Better words");
  await page.getByRole("button", { name: "Save amendment" }).click();
  await expect(tlCard(page, first.id)).toContainText("Body feels lighter");
});

test("P3-6. XSS: an amendment reason and a noticed note render as literal text", async ({ watched: page }) => {
  let dialogs = 0;
  page.on("dialog", (d) => {
    dialogs++;
    void d.dismiss();
  });
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  const item = dueItem(page, first.id);
  await item.getByRole("checkbox", { name: "Noticed" }).check();
  await item.getByLabel("Note (optional)").fill(XSS);
  await item.getByRole("button", { name: "Save note" }).click();
  // The tick already said "Saved"; wait for the NOTE's own save before leaving the screen.
  await expect(item).not.toContainText("Note not saved yet");
  await expect(item.getByRole("status")).toContainText("Saved");

  await openTimeline(page);
  await page.getByRole("button", { name: "Amend pact" }).click();
  await page.getByLabel("What do you want to change?").selectOption("length");
  await page.getByLabel("New length in days").fill("40");
  await page.getByLabel("Reason for this change").fill(XSS);
  await page.getByRole("button", { name: "Save amendment" }).click();
  await expect(page.getByTestId("amendment").first()).toContainText(XSS);
  await expect(tlCard(page, first.id).getByLabel("Note (optional)")).toHaveValue(XSS);

  await nav(page, "Pacts");
  await page.getByRole("button", { name: "History" }).click();
  await expect(page.getByTestId("history-day").first()).toContainText(XSS);
  expect(await page.locator("img[src='x']").count()).toBe(0);
  expect(dialogs).toBe(0);
});

test("P3-7a. a pact that is not active has no Amend button", async ({ watched: page }) => {
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  await openTimeline(page);
  await expect(page.getByRole("button", { name: "Amend pact" })).toBeVisible();
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("pact");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction("pacts", "readwrite");
          const store = tx.objectStore("pacts");
          const all = store.getAll();
          all.onsuccess = () => {
            for (const p of all.result as { status: string }[]) store.put({ ...p, status: "stopped" });
          };
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await page.reload();
  await expect(page.getByTestId("contract-sentence")).toBeVisible();
  await expect(page.getByRole("button", { name: "Amend pact" })).toHaveCount(0);
  // Ticking is disabled with the reason, not enabled and then an error.
  const box = page.getByTestId("benefit-card").first();
  await expect(box.getByRole("checkbox", { name: "Noticed" })).toBeDisabled();
  await expect(box).toContainText("This pact is stopped");
});

test("P3-7b. an abstain pact can amend its rule details from an empty rule", async ({ watched: page }) => {
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  await openTimeline(page);
  await page.getByRole("button", { name: "Amend pact" }).click();
  await page.getByLabel("What do you want to change?").selectOption("rule");
  await expect(page.getByRole("option", { name: "Rule details (optional)" })).toHaveCount(1);
  await page.getByLabel("New rule").fill("Only for work calls");
  await expect(page.getByTestId("amend-diff")).toContainText('ruleText: "" → "Only for work calls"');
  await page.getByLabel("Reason for this change").fill("Work needs it");
  await page.getByRole("button", { name: "Save amendment" }).click();
  await expect(page.getByTestId("amendment").first()).toContainText('ruleText: "" → "Only for work calls"');
  await expect(page.getByTestId("lock-line")).toContainText("amended 1 time");
});

test("P3-7c. #/day/<today> is today's form: after midnight, Save writes nothing to the old date", async ({ watched: page }) => {
  await page.clock.setFixedTime(new Date("2026-12-10T10:00:00Z"));
  await createAndLock(page, "Phone");
  await page.evaluate(() => {
    window.location.hash = "#/day/2026-12-10";
  });
  await expect(page.getByRole("heading", { name: "Today", level: 1 })).toBeVisible();
  await page.getByRole("slider", { name: /Craving/ }).fill("6");
  await page.clock.setFixedTime(new Date("2026-12-10T22:30:00Z")); // 00:30 on 11 Dec in Helsinki
  await save(page).click();
  await expect(page.getByRole("alert")).toContainText("The date changed while this screen was open");
  expect(await readLogs(page)).toEqual([]);
});

test("P3-8. a benefit that shows up after a short pact ends can still be noticed", async ({ watched: page }) => {
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  await openTimeline(page);

  // Shorten the pact to 7 days and add a benefit whose window opens on day 10 (both by amendment).
  await page.getByRole("button", { name: "Amend pact" }).click();
  await page.getByLabel("What do you want to change?").selectOption("length");
  await page.getByLabel("New length in days").fill("7");
  await page.getByLabel("Reason for this change").fill("A short pact");
  await page.getByRole("button", { name: "Save amendment" }).click();
  await expect(page.getByText("Day 1 of 7").first()).toBeVisible();
  await page.getByRole("button", { name: "Amend pact" }).click();
  await page.getByLabel("What do you want to change?").selectOption("add");
  await page.getByLabel("What you expect").fill("Late bloomer");
  await page.getByLabel("Starts on day").fill("10");
  await page.getByLabel("Ends on day").fill("14");
  await page.getByLabel("How it feels").fill("Calm");
  await page.getByLabel("What to look for").fill("Less tension");
  await page.getByLabel("How to help it show up").fill("A walk");
  await page.getByLabel("What it adds").fill("Patience");
  await page.getByRole("button", { name: "Use this benefit" }).click();
  await page.getByLabel("Reason for this change").fill("This one comes late");
  await page.getByRole("button", { name: "Save amendment" }).click();
  const card = page.locator("article").filter({ hasText: "Late bloomer" });
  await expect(card).toBeVisible();

  // Day 8: the pact is over but the window has not opened.
  await page.clock.setFixedTime(dayDate(8));
  await wakeUp(page);
  await expect(page.getByText(/Day 8 .*pact length was 7/).first()).toBeVisible();
  await expect(card.getByRole("checkbox", { name: "Noticed" })).toBeDisabled();
  await expect(card).toContainText(/opens on day 10(?!\d)/i);

  // Day 12: the pact ended on day 7, the window is open: ticking works and persists.
  await page.clock.setFixedTime(dayDate(12));
  await wakeUp(page);
  await expect(page.getByText(/Day 12 .*pact length was 7/).first()).toBeVisible();
  await card.getByRole("checkbox", { name: "Noticed" }).check();
  await expect(card.getByRole("status")).toContainText("Saved");
  await page.reload();
  await expect(card.getByRole("checkbox", { name: "Noticed" })).toBeChecked();
});

test("P3-9. a note typed right after ticking is not wiped when the stored tick arrives", async ({ watched: page }) => {
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  const item = dueItem(page, first.id);
  // Tick and type in the same JS task burst: the note is typed before the write and re-read have finished.
  await item.getByRole("checkbox", { name: "Noticed" }).evaluate(async (box: HTMLInputElement) => {
    box.click();
    await new Promise((r) => setTimeout(r, 0));
    const input = box.closest("li")!.querySelector<HTMLInputElement>('input[id^="note-"]')!;
    input.value = "typed early";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(item.getByRole("status")).toContainText("Saved");
  await expect(item.getByLabel("Note (optional)")).toHaveValue("typed early");
  await item.getByRole("button", { name: "Save note" }).click();
  await expect(item).not.toContainText("Note not saved yet");
  await expect(item.getByRole("status")).toContainText("Saved");
  await page.reload();
  await expect(dueItem(page, first.id).getByLabel("Note (optional)")).toHaveValue("typed early");
});

test("P3-10a. a typed note is saved when you leave the screen, without tapping Save note", async ({ watched: page }) => {
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  const item = dueItem(page, first.id);
  await item.getByRole("checkbox", { name: "Noticed" }).check();
  await expect(item.getByRole("status")).toContainText("Saved");
  await item.getByLabel("Note (optional)").fill("typed, never saved by button");
  await openTimeline(page); // leaves Today at once
  await expect(tlCard(page, first.id).getByLabel("Note (optional)")).toHaveValue("typed, never saved by button");
  // and back on Today
  await nav(page, "Today");
  await expect(dueItem(page, first.id).getByLabel("Note (optional)")).toHaveValue("typed, never saved by button");
});

test("P3-10b. the same on a backfill day", async ({ watched: page }) => {
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  await page.clock.setFixedTime(at("2026-12-02"));
  await wakeUp(page);
  await expect(page.getByText("Day 2 of 30").first()).toBeVisible();
  await page.evaluate(() => {
    window.location.hash = "#/day/2026-12-01";
  });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Editing Tue 1 Dec");
  const item = dueItem(page, first.id);
  await item.getByRole("checkbox", { name: "Noticed" }).check();
  await expect(item.getByRole("status")).toContainText("Saved");
  await item.getByLabel("Note (optional)").fill("yesterday's note");
  await page.getByRole("button", { name: "Back to History" }).first().click();
  await expect(page.getByRole("heading", { name: "History", level: 1 })).toBeVisible();
  await expect(page.getByTestId("history-day").filter({ hasText: "Tue 1 Dec" })).toContainText("yesterday's note");
});

test("P3-10c. typing and reloading at once keeps the note (whichever of pagehide or the draft gets there)", async ({ watched: page }) => {
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  const item = dueItem(page, first.id);
  await item.getByRole("checkbox", { name: "Noticed" }).check();
  await expect(item.getByRole("status")).toContainText("Saved");
  await item.getByLabel("Note (optional)").fill("typed then reloaded");
  await page.reload();
  await expect(dueItem(page, first.id).getByLabel("Note (optional)")).toHaveValue("typed then reloaded");
});

test("P3-10d. a note is saved by itself after a short pause, and the hint clears", async ({ watched: page }) => {
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  const item = dueItem(page, first.id);
  await item.getByRole("checkbox", { name: "Noticed" }).check();
  await expect(item.getByRole("status")).toContainText("Saved");
  await item.getByLabel("Note (optional)").fill("idle save");
  await expect(item).toContainText("Note not saved yet");
  await expect(item).not.toContainText("Note not saved yet"); // autosaved after the pause, with no button tap
  await page.reload();
  await expect(dueItem(page, first.id).getByLabel("Note (optional)")).toHaveValue("idle save");
});

// ---- notes: every save path, one test each (each fails when that path alone is disabled) ------------------------

/** Every note stored in the logs, read straight from IndexedDB. */
async function storedNotes(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const open = indexedDB.open("pact");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          (window as unknown as { __testRead?: boolean }).__testRead = true; // the test's own read is never slowed
          const all = open.result.transaction("logs").objectStore("logs").getAll();
          (window as unknown as { __testRead?: boolean }).__testRead = false;
          all.onsuccess = () => {
            const rows = all.result as { benefitsNoticed: { note?: string }[] }[];
            resolve(rows.flatMap((r) => r.benefitsNoticed.map((n) => n.note ?? "")).filter((n) => n !== ""));
          };
          all.onerror = () => reject(all.error);
        };
      }),
  );
}

async function firstPactId(page: Page): Promise<string> {
  return page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open("pact");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction("pacts").objectStore("pacts").getAll();
          all.onsuccess = () => resolve((all.result as { id: string }[])[0]!.id);
          all.onerror = () => reject(all.error);
        };
      }),
  );
}

/** Puts text into the note field without focusing it (so no blur can ever fire) and fires the input event. */
async function typeSilently(item: Locator, text: string) {
  await item.getByLabel("Note (optional)").evaluate((el: HTMLInputElement, t: string) => {
    el.value = t;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, text);
}

const draftKeys = (page: Page) => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("pact:note-draft")));

async function tickToday(page: Page) {
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  const item = dueItem(page, first.id);
  await item.getByRole("checkbox", { name: "Noticed" }).check();
  await expect(item.getByRole("status")).toContainText("Saved");
  return item;
}

const blockLocalStorage = (page: Page) =>
  page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error("blocked");
    };
  });

test("P3-12a. idle debounce: a typed note is stored by itself while you stay on the screen", async ({ watched: page }) => {
  const item = await tickToday(page);
  await typeSilently(item, "idle path");
  await expect.poll(() => storedNotes(page), { timeout: 4000 }).toContain("idle path");
});

test("P3-12b. blur: the note is stored the moment the field loses focus, before the idle pause", async ({ watched: page }) => {
  const item = await tickToday(page);
  const field = item.getByLabel("Note (optional)");
  await field.fill("blur path");
  await field.blur();
  await expect.poll(() => storedNotes(page), { timeout: 500, intervals: [50] }).toContain("blur path");
});

test("P3-12c. leaving the screen stores the note even with localStorage blocked (unmount path)", async ({ watched: page }) => {
  await blockLocalStorage(page);
  const item = await tickToday(page);
  await typeSilently(item, "unmount path"); // no focus, so no blur; the idle pause has not run yet
  await page.evaluate(() => {
    window.location.hash = "#/pacts";
  });
  await expect(page.getByRole("heading", { name: "Pacts", level: 1 })).toBeVisible();
  await expect.poll(() => storedNotes(page), { timeout: 500, intervals: [50] }).toContain("unmount path");
});

test("P3-12d. pagehide stores the note (localStorage blocked)", async ({ watched: page }) => {
  await blockLocalStorage(page);
  const item = await tickToday(page);
  await typeSilently(item, "pagehide path");
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await expect.poll(() => storedNotes(page), { timeout: 500, intervals: [50] }).toContain("pagehide path");
});

test("P3-12e. the app going to the background (visibilitychange to hidden) stores the note (localStorage blocked)", async ({ watched: page }) => {
  await blockLocalStorage(page);
  const item = await tickToday(page);
  await typeSilently(item, "hidden path");
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(() => storedNotes(page), { timeout: 500, intervals: [50] }).toContain("hidden path");
});

test("P3-12f. draft restore: a draft left by a closed app is put back and stored on the next load", async ({ watched: page }) => {
  const item = await tickToday(page);
  const pactId = await firstPactId(page);
  await page.evaluate(([k, d]) => localStorage.setItem(k!, d!), [`pact:note-draft:${pactId}:${first.id}`, JSON.stringify({ text: "from draft", base: "" })]);
  await page.reload();
  await expect(dueItem(page, first.id).getByLabel("Note (optional)")).toHaveValue("from draft");
  await expect.poll(() => storedNotes(page), { timeout: 4000 }).toContain("from draft");
  await expect.poll(() => draftKeys(page)).toEqual([]);
  void item;
});

test("P3-12g. a draft whose base is no longer the stored note is dropped; the stored note wins", async ({ watched: page }) => {
  const item = await tickToday(page);
  await item.getByLabel("Note (optional)").fill("stored note");
  await item.getByRole("button", { name: "Save note" }).click();
  await expect(item).not.toContainText("Note not saved yet");
  await expect.poll(() => storedNotes(page)).toEqual(["stored note"]);
  const pactId = await firstPactId(page);
  await page.evaluate(([k, d]) => localStorage.setItem(k!, d!), [`pact:note-draft:${pactId}:${first.id}`, JSON.stringify({ text: "stale draft", base: "" })]);
  await page.reload();
  await expect(dueItem(page, first.id).getByLabel("Note (optional)")).toHaveValue("stored note");
  await page.waitForTimeout(1200); // longer than the idle pause: nothing may overwrite it
  await expect(dueItem(page, first.id).getByLabel("Note (optional)")).toHaveValue("stored note");
  expect(await storedNotes(page)).toEqual(["stored note"]);
  await expect.poll(() => draftKeys(page)).toEqual([]);
});

test("P3-12h. broken or oversize drafts are ignored", async ({ watched: page }) => {
  const item = await tickToday(page);
  const pactId = await firstPactId(page);
  const key = `pact:note-draft:${pactId}:${first.id}`;
  for (const raw of ["not json", JSON.stringify({ text: 5, base: "" }), JSON.stringify({ text: "x".repeat(2001), base: "" })]) {
    await page.evaluate(([k, d]) => localStorage.setItem(k!, d!), [key, raw]);
    await page.reload();
    await expect(dueItem(page, first.id).getByLabel("Note (optional)")).toHaveValue("");
    await page.waitForTimeout(1200);
    expect(await storedNotes(page)).toEqual([]);
  }
  void item;
});

test("P3-12i. a note stored by leaving the screen also clears its draft", async ({ watched: page }) => {
  const item = await tickToday(page);
  await typeSilently(item, "clear my draft");
  expect(await draftKeys(page)).toHaveLength(1);
  await page.evaluate(() => {
    window.location.hash = "#/pacts";
  });
  await expect.poll(() => storedNotes(page), { timeout: 2000 }).toContain("clear my draft");
  await expect.poll(() => draftKeys(page), { timeout: 2000 }).toEqual([]);
});

// ---- the reviewer's probes, as regression tests ------------------------------------------------------------------

async function backfillTypeAndLeave(page: Page, text: string) {
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  await page.clock.setFixedTime(at("2026-12-02"));
  await wakeUp(page);
  await expect(page.getByText("Day 2 of 30").first()).toBeVisible();
  await page.evaluate(() => {
    window.location.hash = "#/day/2026-12-01";
  });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Editing Tue 1 Dec");
  const item = dueItem(page, first.id);
  await item.getByRole("checkbox", { name: "Noticed" }).check();
  await expect(item.getByRole("status")).toContainText("Saved");
  await item.getByLabel("Note (optional)").fill(text);
  await page.getByRole("button", { name: "Back to History" }).first().click();
  await expect(page.getByRole("heading", { name: "History", level: 1 })).toBeVisible();
}
async function openBackfill(page: Page) {
  await page.evaluate(() => {
    window.location.hash = "#/day/2026-12-01";
  });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Editing Tue 1 Dec");
}

test("P3-11a. a draft from a backfill page never overwrites a newer note", async ({ watched: page }) => {
  await backfillTypeAndLeave(page, "old");
  await openTimeline(page);
  const c = tlCard(page, first.id);
  await c.getByLabel("Note (optional)").fill("new");
  await c.getByRole("button", { name: "Save note" }).click();
  await expect(c).not.toContainText("Note not saved yet");
  await openBackfill(page);
  await page.waitForTimeout(1500);
  await expect(dueItem(page, first.id).getByLabel("Note (optional)")).toHaveValue("new");
});

test("P3-11b. unticking then re-ticking does not bring a draft back", async ({ watched: page }) => {
  await backfillTypeAndLeave(page, "old");
  await openTimeline(page);
  const c = tlCard(page, first.id);
  await c.getByRole("checkbox", { name: "Noticed" }).uncheck();
  await expect(c.getByRole("checkbox", { name: "Noticed" })).not.toBeChecked();
  await openBackfill(page);
  const item = dueItem(page, first.id);
  await item.getByRole("checkbox", { name: "Noticed" }).check();
  await expect(item.getByRole("status")).toContainText("Saved");
  await page.waitForTimeout(1500);
  await expect(item.getByLabel("Note (optional)")).toHaveValue("");
});

test("P3-11c. one tap unticks right after typing (autosave never blocks the checkbox)", async ({ watched: page }) => {
  const item = await tickToday(page);
  await item.getByLabel("Note (optional)").fill("x");
  await item.getByRole("checkbox", { name: "Noticed" }).click();
  await page.waitForTimeout(1500);
  await expect(item.getByRole("checkbox", { name: "Noticed" })).not.toBeChecked();
  await page.reload();
  await expect(dueItem(page, first.id).getByRole("checkbox", { name: "Noticed" })).not.toBeChecked();
});

test("P3-11d. a note typed the evening before and never saved cannot overwrite a newer note the next day", async ({ watched: page }) => {
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  const item = dueItem(page, first.id);
  await item.getByRole("checkbox", { name: "Noticed" }).check();
  await expect(item.getByRole("status")).toContainText("Saved");
  await item.getByLabel("Note (optional)").fill("old");
  await page.goto("about:blank");
  await page.clock.setFixedTime(at("2026-12-02"));
  await page.goto("/");
  await expect(page.getByText("Day 2 of 30").first()).toBeVisible();
  await openTimeline(page);
  const c = tlCard(page, first.id);
  await c.getByLabel("Note (optional)").fill("new");
  await c.getByRole("button", { name: "Save note" }).click();
  await expect(c).not.toContainText("Note not saved yet");
  await openBackfill(page);
  await page.waitForTimeout(1500);
  await expect(dueItem(page, first.id).getByLabel("Note (optional)")).toHaveValue("new");
  await openTimeline(page);
  await expect(tlCard(page, first.id).getByLabel("Note (optional)")).toHaveValue("new");
});

test("P3-11e. unticking after a closed-app draft, then re-ticking, does not bring the draft back", async ({ watched: page }) => {
  await page.clock.setFixedTime(D1);
  await createAndLock(page, "Phone");
  const item = dueItem(page, first.id);
  await item.getByRole("checkbox", { name: "Noticed" }).check();
  await expect(item.getByRole("status")).toContainText("Saved");
  await item.getByLabel("Note (optional)").fill("old");
  await page.goto("about:blank");
  await page.clock.setFixedTime(at("2026-12-02"));
  await page.goto("/");
  await expect(page.getByText("Day 2 of 30").first()).toBeVisible();
  await openTimeline(page);
  const c = tlCard(page, first.id);
  await c.getByRole("checkbox", { name: "Noticed" }).uncheck();
  await expect(c.getByRole("checkbox", { name: "Noticed" })).not.toBeChecked();
  await openBackfill(page);
  const it2 = dueItem(page, first.id);
  await it2.getByRole("checkbox", { name: "Noticed" }).check();
  await expect(it2.getByRole("status")).toContainText("Saved");
  await page.waitForTimeout(1500);
  await expect(it2.getByLabel("Note (optional)")).toHaveValue("");
});

test("P3-11f. unticking drops an unsaved draft: it is not restored when the box is ticked again after a reload of the screen", async ({ watched: page }) => {
  const item = await tickToday(page);
  await typeSilently(item, "never saved");
  expect(await draftKeys(page)).toHaveLength(1);
  await item.getByRole("checkbox", { name: "Noticed" }).uncheck(); // within the idle pause
  await expect(item.getByRole("checkbox", { name: "Noticed" })).not.toBeChecked();
  expect(await draftKeys(page)).toEqual([]);
  await nav(page, "Pacts");
  await nav(page, "Today"); // a fresh box
  const again = dueItem(page, first.id);
  await again.getByRole("checkbox", { name: "Noticed" }).check();
  await expect(again.getByRole("status")).toContainText("Saved");
  await page.waitForTimeout(1500);
  await expect(again.getByLabel("Note (optional)")).toHaveValue("");
  expect(await storedNotes(page)).toEqual([]);
});

test("P3-13. after an autosave, a quick follow-up edit keeps a draft that restores on reload", async ({ watched: page }) => {
  // Slow the app's re-reads (getAll) so the screen still holds the OLD stored note right after the autosave lands.
  await page.addInitScript(() => {
    const original = IDBObjectStore.prototype.getAll;
    IDBObjectStore.prototype.getAll = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore["getAll"]>) {
      const req = original.apply(this, args);
      // Only plain reads: a read inside a write transaction must not outlive it.
      if (!(window as unknown as { __slowReads?: boolean }).__slowReads || this.transaction.mode !== "readonly" || (window as unknown as { __testRead?: boolean }).__testRead) return req;
      let handler: ((ev: Event) => void) | null = null;
      Object.defineProperty(req, "onsuccess", {
        configurable: true,
        get: () => handler,
        set: (h: ((ev: Event) => void) | null) => {
          handler = h;
          req.addEventListener("success", (ev) => setTimeout(() => h?.call(req, ev), 1500));
        },
      });
      return req;
    } as typeof IDBObjectStore.prototype.getAll;
  });
  const item = await tickToday(page);
  await page.evaluate(() => {
    (window as unknown as { __slowReads: boolean }).__slowReads = true;
  });
  await typeSilently(item, "a");
  await expect.poll(() => storedNotes(page), { timeout: 4000 }).toContain("a"); // the autosave has landed
  await typeSilently(item, "ab"); // the screen has not re-read yet, so it still believes nothing is stored
  await page.reload(); // before the next autosave
  await expect(dueItem(page, first.id).getByLabel("Note (optional)")).toHaveValue("ab");
  await expect.poll(() => storedNotes(page), { timeout: 4000 }).toContain("ab");
});

/** Lets a test make every IndexedDB write fail from now on (until the next load), so only the draft can survive. */
const blockWritesLater = (page: Page) =>
  page.addInitScript(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore["put"]>) {
      if ((window as unknown as { __noWrites?: boolean }).__noWrites) throw new Error("writes blocked by the test");
      return original.apply(this, args);
    };
  });

test("P3-14. editing an existing note and reloading before the write lands restores the edit from the draft", async ({ watched: page }) => {
  await blockWritesLater(page);
  const item = await tickToday(page);
  await item.getByLabel("Note (optional)").fill("X");
  await item.getByRole("button", { name: "Save note" }).click();
  await expect.poll(() => storedNotes(page)).toEqual(["X"]);
  await page.reload();
  // The stored tick arrives after the box is on screen; wait until the field shows it.
  const field = dueItem(page, first.id).getByLabel("Note (optional)");
  await expect(field).toHaveValue("X");
  await page.evaluate(() => {
    (window as unknown as { __noWrites: boolean }).__noWrites = true; // nothing can be written from here on
  });
  await typeSilently(dueItem(page, first.id), "Xy");
  await page.reload();
  await expect(dueItem(page, first.id).getByLabel("Note (optional)")).toHaveValue("Xy");
  await expect.poll(() => storedNotes(page), { timeout: 4000 }).toEqual(["Xy"]);
});

test("P3-15. typing while the save of the earlier text is in flight keeps a draft that restores the full text", async ({ watched: page }) => {
  await blockWritesLater(page);
  const item = await tickToday(page);
  // In one task: type "a", blur (starts the save of "a"), then type "ab" before that save has finished.
  await item.getByLabel("Note (optional)").evaluate((el: HTMLInputElement) => {
    el.value = "a";
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("blur"));
    el.value = "ab";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect.poll(() => storedNotes(page), { timeout: 4000 }).toContain("a"); // the save of "a" landed
  await page.evaluate(() => {
    (window as unknown as { __noWrites: boolean }).__noWrites = true; // "ab" can only survive as a draft
  });
  await page.reload();
  await expect(dueItem(page, first.id).getByLabel("Note (optional)")).toHaveValue("ab");
  await expect.poll(() => storedNotes(page), { timeout: 4000 }).toEqual(["ab"]);
});
