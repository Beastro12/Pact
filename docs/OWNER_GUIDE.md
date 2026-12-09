# Pact: owner guide

For Pietro. Short steps. One action per step. Bold words are the exact labels on screen.

Claim tags: VER = checked in the app's source code, ASSUMED = how iOS normally behaves, I did not test it on your phone.

Pact is not medical advice. Talk to a doctor or occupational health (työterveys) about anything health-related.

## 1. Install to the home screen

Do this on your iPhone, in Safari. Not in Chrome.

1. Find the old Pact spike icon on your home screen. Touch and hold it.
2. Tap **Remove App**, then **Delete App**, then **Delete**. You should see the icon gone. (These are iOS labels. ASSUMED: they may differ slightly on your iOS version.)
3. Open Safari. Type `https://beastro12.github.io/Pact/` in the address bar. The P is a capital letter. Go.
4. You should see the **Today** screen with three tabs at the bottom: **Today**, **Pacts**, **Settings**.
5. Tap the Share button (square with an arrow up).
6. Tap **Add to Home Screen**.
7. Tap **Add**. You should see a new Pact icon on your home screen.
8. Open Pact from that new icon, not from Safari. It opens full screen with no address bar.

Your data lives on this phone only. Deleting the old spike icon also deletes the spike's data. That is intended.

## 2. Your first pact

1. Tap **Pacts** at the bottom.
2. Tap **New pact**. You should see "Step 1 of 7: Name".
3. Tap the **Name** field. Type one or two words, for example `Snus`. Tap **Next**.
4. Step 2 asks **How strict is it?** Tap **Abstain: none at all**, or **Limit: stay within a rule**. If you pick Limit, a **Rule** field appears. Write a rule you can check at the end of the day. Tap **Next**.
5. Step 3 is **Why**. Write the sentence you want to read on a bad day. It is optional. Tap **Next**.
6. Step 4 is **Returns**. These are the benefits you may notice, each with a tag (VER, INF, UNV, P). Read them.
   - To drop one, tap **Remove** under it. Tap **Add back** to undo.
   - To write your own, tap **Add your own**, fill the form, tap **Add this return**.
   - If the habit costs money, fill in the daily euro amount. It stays on the phone.
   - Tap **Next**.
7. Step 5 is **Length in days**. 30 is the default. Tap **Next**.
8. Step 6 is **Start date**. Today is the default. Tap **Next**.
9. Step 7 is the review. Read the contract sentence out loud.
10. If the pact is about alcohol, a warning box appears. Read it, then tick **I've read this**. **Lock in** stays grey until you do.
11. If the pact is about nicotine, a **Support** box shows the quit-smoking service. It is there if you want it.
12. Tap **Lock in**. You should land on **Today** and see "Day 1 of 30".

Locking is serious. After this the rule, length and returns change only by a dated amendment (section 5).

If you leave halfway, the pact waits as a draft. Go to **Pacts** and tap **Resume**.

## 3. Daily check-in

Do this once a day, in the evening.

1. Open Pact. You are on **Today**.
2. Move the **Craving** slider to how strong the craving was, 0 to 10. The label shows "of 10".
3. If you slipped, tick **I slipped today**. A **Slip note** box appears. Write what happened just before. A slip is data, not failure.
4. Tap a number, 1 to 5, under **Mood**, **Sleep** and **Energy**. Tap the same number again to clear it. All three are optional.
5. Tap the **Journal** box. Write a few lines.
6. To use dictation: tap the microphone key on the iPhone keyboard (bottom right, next to the space bar) and speak. Tap it again to stop. This is the iPhone keyboard's feature, not Pact's. ASSUMED: the key shows only if Dictation is on in iPhone Settings, General, Keyboard.
7. Tap **Save**. You should see **Saved** under the button.

If you change something and do not save, the text **Unsaved changes** shows.

## 4. Timeline, noticing benefits, life wheel

1. On **Today**, under a pact name, tap **Timeline**. You should see the pact name, "Day N of 30" and your contract sentence.
2. Scroll down the **Days** list. Each day shows the benefits that start then. A benefit that has not started says "Opens on day N".
3. When you notice a benefit in real life, tick **Noticed** on its card. A **Note (optional)** box appears. Write one line. It saves by itself, or tap **Save note**. You should see **Saved**.
4. To undo, untick **Noticed**.
5. Benefits due now also appear on **Today** under **Benefits due around now**. Tap **See on timeline** to jump to one.
6. To filter, tap an area chip (for example **Body**). Tap **All** to show everything.
7. Tap **Life wheel** (next to **List**). You should see one ring per area of life, for example "1/3". A dash means the area has not opened yet. The numbers say it. Colour is not the only signal.
8. Tap **List** to go back.
9. Under **Good to know** you may see notes with a source link. Tapping a link opens it in Safari.

## 5. Amendments

A locked pact changes only by a dated amendment with a reason. The name, start date and mode never change.

1. Open the pact's **Timeline** (section 4).
2. Tap **Amend pact**.
3. Under **What do you want to change?** choose one: the rule, **Add a benefit**, **Remove a benefit**, **Edit a benefit**, **The length**, or **Daily spend**.
4. Fill in what the choice asks for.
5. Write **Reason for this change**. It is required.
6. Check the grey box that shows what will change.
7. Tap **Save amendment**. You should see **Amendment saved**.
8. To back out, tap **Cancel**.

The amendment is listed under **Amendments** on the timeline, newest first, and goes into every export.

## 6. History and backfilling a missed day

1. Tap **Pacts**, then **History**. (Also under **Settings**, **History**.)
2. At the top you see a craving sparkline and **7-day average craving** for each pact.
3. Below, each day is a card: craving, slips, mood, sleep, energy, benefits noticed.
4. Tap **Show journal** to read a full entry. Tap **Hide journal** to fold it.
5. To fill in a day you missed, find its card and tap **Edit this day**. You should see "Editing" and the date at the top, and a note that you are filling in a past day.
6. Fill the form like a normal day. Tap **Save**. Tap **Back to History** to return.
7. You can edit today and the 7 days before. Older cards say "Read only (more than 7 days ago)". That is on purpose.
8. On today's card, **Open today's form** takes you to **Today**.

## 7. Sponsor export to the Claude app

One-time setup, in the Claude app:

1. Create a Claude Project for this. Name it anything.
2. On your iPhone, open https://raw.githubusercontent.com/Beastro12/Pact/main/sponsor/PROJECT_INSTRUCTIONS.md in Safari. Tap and hold the text, tap **Select All**, then **Copy**. Paste it into the Project's instructions. You should see the text start with "You are my sponsor-style companion".

Each session:

1. In Pact, tap **Settings**.
2. Under **Export session**, optionally write in **Questions I want to talk about**. It is kept as a draft until you export.
3. Tap **Export session**.
4. The iPhone share sheet opens with a file called `pact-session-<date>.md`.
5. Choose the Claude app in the share sheet. ASSUMED: it appears only if the Claude app is installed. If it is not listed, tap **Save to Files** instead and attach the file in the Claude app yourself.
6. In the Claude app, pick your Project and send. Talk it through.
7. Back in Pact you should see "Exported pact-session-<date>.md." under the button.
8. If you cancel the share sheet you see "Export cancelled. Nothing was marked as exported." The next export will again include those journal entries.

The export has only new journal entries since the last successful export. Pacts, cravings, slips and mood are always included.

The file goes only where you send it. Pact itself sends nothing anywhere.

## 8. Round trip: ask your Claude Project for benefits

Use this when Pact's built-in list has no good match for a habit.

1. In **New pact**, go to the **Returns** step (section 2, step 6).
2. Find the card **Ask my Claude Project**. Tap **Copy prompt**. You should see "Prompt copied."
3. If copying fails, a box with the prompt appears. Press and hold in it, **Select All**, **Copy**.
4. Open the Claude app and your Project. Paste. Send.
5. Copy the reply (it is JSON).
6. Back in Pact, tap **Paste the reply (JSON)** and paste.
7. Tap **Check**. You should see "N items ready to review". Items that cannot be used are listed with the reason.
8. For each item tap **Accept**, **Edit** or **Delete**. Accepted items join the list of returns, marked as not checked by Pact.
9. Tap **Next** when done.

Nothing is sent from the app. You copy and paste yourself.

## 9. Backup and restore

Back up before you change phones or before a restore.

Backup:

1. Tap **Settings**.
2. Under **Backup and restore**, tap **Back up everything**.
3. The share sheet opens. Choose **Save to Files**, or send it to yourself.
4. You should see "Backed up to pact-backup-<date>.json."

Restore (this replaces everything on the phone):

1. Tap **Settings**.
2. Tap **Restore from a backup file**. Pick the file.
3. You should see "This replaces everything on this phone: N pacts, N days."
4. Tap **Replace** to go ahead, or **Cancel** to stop.
5. You should see "Restored N pacts and N days."
6. If the file is bad you see "This file was not restored. Nothing on this phone changed." and the reasons.

## 10. Reminders (after setup)

Reminders come in Phase 5 and need a one-time setup on the server side. Until that is done, the app has no reminder settings. When it is done, this section will say where to tap. Nothing here to do yet.

## 11. If something looks wrong

1. **A day shows the wrong date.** Pact uses Helsinki time. Close the app (swipe it away) and open it again.
2. **"Could not load your pacts."** Close the app and open it again. If it keeps happening, the phone may be blocking storage. Check **Settings** under **Storage kept**.
3. **"Storage kept" says No.** Locking a pact asks the browser to keep your data. If the phone runs very low on space it may clear it. Make a backup (section 9).
4. **A restore failed.** Nothing was changed. Read the reasons. Try a fresh backup file.
5. **The app looks old after an update.** Close it fully and open it again. **Settings** shows **App version** and **Build time**.
6. **Text is cut off or too big.** Pact follows your iPhone text size. Tell me which screen. Include a screenshot.
7. **Anything about your health.** Talk to a doctor or occupational health (työterveys). If you drink heavily every day, do not stop suddenly without a doctor. Call 112 in an emergency.

When you report a problem, tell me: which screen, what you tapped, what you expected, what you saw.
