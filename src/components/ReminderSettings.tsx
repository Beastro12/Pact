import { useEffect, useState } from "preact/hooks";
import {
  changeReminderTime,
  currentSubscription,
  DEFAULT_REMINDER_TIME,
  disableReminder,
  enableReminder,
  hasSetupCode,
  isValidTime,
  markOff,
  PushError,
  pushConfig,
  pushSupported,
  readReminder,
  saveSetupCode,
  sendTestNudge,
} from "../lib/push";

type View = "loading" | "unconfigured" | "unsupported" | "off" | "on";

const ERRORS: Record<PushError["code"], string> = {
  denied: "Notifications are not allowed for Pact. Allow them in the phone's Settings, then try again.",
  unsupported: "Reminders are not available here.",
  server: "Couldn't reach the reminder server. Nothing was changed.",
  invalid: "That time is not valid.",
  limited: "One test nudge per minute. Try again in a minute.",
  nocode: "Save the setup code first.",
  unauthorized: "The reminder server did not accept the setup code. Check it and save it again.",
};

/** Settings: the evening nudge (Phase 5). Makes no network call until the owner taps something. */
export function ReminderSettings() {
  const [view, setView] = useState<View>("loading");
  const [time, setTime] = useState(DEFAULT_REMINDER_TIME);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [codeSaved, setCodeSaved] = useState(false);
  const [codeInput, setCodeInput] = useState("");

  useEffect(() => {
    void (async () => {
      if (!pushConfig()) return setView("unconfigured");
      if (!pushSupported()) return setView("unsupported");
      setCodeSaved(await hasSetupCode());
      const saved = await readReminder();
      setTime(saved.time);
      if (!saved.on) return setView("off");
      if (await currentSubscription()) return setView("on");
      await markOff(saved.time); // the phone dropped the subscription: do not claim reminders are on
      setView("off");
    })();
  }, []);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setStatus("");
    setError("");
    try {
      await action();
    } catch (e) {
      setError(ERRORS[e instanceof PushError ? e.code : "server"]);
    } finally {
      setBusy(false);
    }
  }

  const storeCode = () =>
    run(async () => {
      await saveSetupCode(codeInput);
      const saved = await hasSetupCode();
      setCodeSaved(saved);
      setCodeInput("");
      setStatus(saved ? "Setup code saved on this phone." : "Setup code removed.");
    });

  const turnOn = () =>
    run(async () => {
      await enableReminder(time);
      setView("on");
    });

  const turnOff = () =>
    run(async () => {
      const { serverConfirmed } = await disableReminder();
      setView("off");
      setStatus(
        serverConfirmed
          ? "Turned off. The server forgot this phone."
          : "Turned off on this phone. The server could not be reached; it drops this phone at its next send.",
      );
    });

  const testNudge = () =>
    run(async () => {
      await sendTestNudge();
      setStatus("Test nudge sent.");
    });

  function pickTime(value: string) {
    if (!isValidTime(value)) return; // a cleared picker gives ""
    const previous = time;
    setTime(value);
    if (view !== "on") return;
    void run(async () => {
      try {
        await changeReminderTime(value);
      } catch (e) {
        setTime(previous);
        throw e;
      }
    });
  }

  return (
    <section aria-labelledby="reminders-h">
      <h2 id="reminders-h">Reminders</h2>
      {view === "loading" && <p>Checking</p>}
      {view === "unconfigured" && <p>Reminders aren't set up yet.</p>}
      {view === "unsupported" && (
        <p>Reminders need Pact opened from its Home Screen icon, in a browser that supports notifications.</p>
      )}
      {(view === "off" || view === "on") && (
        <>
          <p>
            A daily nudge in the evening. It sends this phone's push address (nothing else from the subscription), your reminder time and your time zone, with your setup code to the Pact reminder server. Nothing about your pacts. The
            notification always says "Check-in time".
          </p>
          <label>
            Setup code
            <input
              type="password"
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellcheck={false}
              value={codeInput}
              placeholder={codeSaved ? "Saved. Type a new code to replace it" : ""}
              disabled={busy}
              onInput={(e) => setCodeInput((e.currentTarget as HTMLInputElement).value)}
            />
          </label>
          <p>
            <button type="button" disabled={busy || (codeInput.trim() === "" && !codeSaved)} onClick={() => void storeCode()}>
              {codeInput.trim() === "" && codeSaved ? "Remove setup code" : "Save setup code"}
            </button>
          </p>
          {!codeSaved && <p data-testid="reminder-nocode">Paste the setup code to turn on reminders. It stays on this phone and is never exported.</p>}
          <label>
            Reminder time
            <input type="time" value={time} disabled={busy || !codeSaved} onChange={(e) => pickTime((e.currentTarget as HTMLInputElement).value)} />
          </label>
          {view === "off" && (
            <>
              <p data-testid="reminder-status">Reminders are off.</p>
              <p>
                <button type="button" disabled={busy || !codeSaved} onClick={() => void turnOn()}>
                  Turn on reminders
                </button>
              </p>
            </>
          )}
          {view === "on" && (
            <>
              <p data-testid="reminder-status">Reminders are on at {time}.</p>
              <p>
                <button type="button" disabled={busy || !codeSaved} onClick={() => void testNudge()}>
                  Send a test nudge now
                </button>{" "}
                <button type="button" disabled={busy} onClick={() => void turnOff()}>
                  Turn off reminders
                </button>
              </p>
            </>
          )}
        </>
      )}
      {status && <p role="status">{status}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
