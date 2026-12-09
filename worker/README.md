# Pact push sender (evening nudge)

A small Cloudflare Worker. Once a day, at the time you chose, it sends your phone an empty push message. The app's own service worker turns that into a notification that always says "Pact / Check-in time". Tapping it opens Today.

This is the only part of Pact that is not on your phone. Nothing here is deployed by CI. You deploy it by hand, once, with the steps below.

## What it stores (UNV until you check your Cloudflare dashboard after deploy)

One record per phone, in Workers KV, under the key `sub:<SHA-256 of the push address>`:

| Field | What it is |
|---|---|
| `endpoint` | the push address your phone gave. Nothing else from the subscription: the push is empty, so the two keys (`p256dh`, `auth`) are not needed and are neither sent nor stored |
| `time` | your reminder time, like `21:00` |
| `tz` | always `Europe/Helsinki` |
| `lastSentDate` | the date of the last nudge, so it sends once a day (the only bookkeeping field) |

Exactly these four fields, nothing more. Plus one index key, `idx`: a JSON array of those record hashes (the part after `sub:`, at most 50), kept up to date on every save and delete. It holds only hashes, no addresses or times. It lets the every-minute job read the list of records without a KV `list` call. When 50 phones are stored, a new one is refused (HTTP 507).

Plus a short-lived marker `rl:<hash>` (60 seconds) so "Send a test nudge" works once a minute. No pact names, logs, journal text, benefits or any other app data ever reach this server. The app builds each request field by field and a test fails if anything else is added.

## Steps (one at a time)

Type each command in the Terminal, in the `worker` folder of your Pact checkout (the folder that holds this README), unless the step says otherwise.

1. Create a free Cloudflare account in your browser: https://dash.cloudflare.com/sign-up . You should end up on the Cloudflare dashboard.

2. Log in from the Terminal. A browser tab opens; click Allow. You should see "Successfully logged in".

```
npx wrangler@4.165.0 login
```

3. Create the storage. You should see a block with `id = "..."`. Copy that id.

```
npx wrangler@4.165.0 kv namespace create SUBS
```

4. Open `wrangler.toml` in a text editor and replace `REPLACE_WITH_THE_KV_NAMESPACE_ID` with that id. Leave `ALLOWED_ORIGIN` as `https://beastro12.github.io` (the app's address without the `/Pact/` part). Save.

5. Make your push keys. You should see three lines of letters: first the public key, then the private key, then the owner token. Keep this window open for the next steps. Do not save the private key anywhere else and never commit it.

```
node scripts/gen-vapid.mjs
```

6. Store the public key as a Worker secret. When it asks for the value, paste the public key and press Enter. You should see "Success".

```
npx wrangler@4.165.0 secret put VAPID_PUBLIC_KEY
```

7. Store the private key the same way (paste the private key).

```
npx wrangler@4.165.0 secret put VAPID_PRIVATE_KEY
```

8. Store a contact address, which push services use to reach you about problems. Paste `mailto:` followed by your own email, for example `mailto:you@example.com`.

```
npx wrangler@4.165.0 secret put VAPID_SUBJECT
```

9. Store the owner token (the third line from step 5) as a Worker secret. When it asks for the value, paste the token and press Enter. You should see "Success".

```
npx wrangler@4.165.0 secret put OWNER_TOKEN
```

10. Keep the token for the app: you paste the same code into Pact → Settings → Reminders → Setup code (step 13). The Worker refuses every request that does not carry it (HTTP 401).

11. Deploy. You should see a line like `https://pact-push.<your-name>.workers.dev`. Copy that address.

```
npx wrangler@4.165.0 deploy
```

12. In your browser, open the GitHub repository Beastro12/Pact, then Settings, Secrets and variables, Actions, tab Variables, and add two repository variables (these are variables, not secrets; both are public by design):
    - `VITE_PUSH_ORIGIN` = the address from step 11, with no `/` at the end and nothing after `.dev`
    - `VITE_VAPID_PUBLIC_KEY` = the public key from step 5

13. Still on GitHub, open Actions, choose "Pact (Pages)", and press Run workflow. When it is green, open Pact from the Home Screen icon on your phone, go to Settings, Reminders, paste the owner token into "Setup code" and press "Save setup code" (the other reminder controls stay greyed out until you do), then press "Turn on reminders", then "Send a test nudge now". A notification "Pact / Check-in time" should arrive within a few seconds.

Until step 12 is done the app shows "Reminders aren't set up yet" and makes no network calls at all.

## Turn it off or remove it

- In the app: Settings, Reminders, "Turn off reminders". The server deletes your record.
- Remove everything: `npx wrangler@4.165.0 delete` deletes the Worker; delete the KV namespace in the Cloudflare dashboard (Storage and databases, KV).

## Checks you can run (no Cloudflare needed)

```
npm ci && npm test && npm run typecheck
```

## Notes

- Delivery to an iPhone is UNV until you have run step 13: the sender uses an empty push body and VAPID only, which is allowed by the Web Push standard; Apple's behaviour on a real phone has to be seen once.
- Time: every minute the Worker compares each record's time with the current Helsinki clock (daylight saving handled). It sends if the time has passed today, is at most 3 hours past, and nothing was sent today. So a late cron run still sends, a time inside the skipped hour on the spring day (03:00 to 03:59) fires at 04:00, and on the autumn day the repeated hour still sends once. A reminder more than 3 hours overdue is skipped that day. Setting a time that has just passed (within 3 hours, none sent yet today) sends at the next run.
- Cost, UNV: the Cloudflare free-tier KV operation counts (reads, writes, lists per day) are not confirmed here; check "Workers KV limits" on the Cloudflare developers site before relying on them. The design makes no `list` calls at all. Each cron run does one `get` of `idx` plus one `get` per stored record, so about 2 reads per minute for one phone (the index and its record; about 1 per minute if you count the index alone), plus one per extra phone. Writes happen only when you change a setting or a nudge is sent. If Cloudflare reports the limit, the cheapest fix is the paid Workers plan (a few dollars a month), or tell the orchestrator and the schedule can be narrowed.
- Every request needs two things: the app's origin (CORS, not a login) and `Authorization: Bearer <OWNER_TOKEN>` (the real lock, compared in constant time; a missing or wrong token gets 401 and the Worker touches no storage). The token lives in the Worker secret and in this phone's app storage only; it is not in backups or exports. To change it: `secret put OWNER_TOKEN` again and save the new code in the app.
- Choosing a time that has already passed today does not fire at once: the first nudge is tomorrow.
