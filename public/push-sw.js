// Phase 5: the evening nudge. Imported into the Workbox service worker (vite.config.ts, workbox.importScripts).
//
// The push carries no payload and this file never reads one: whatever arrives, the notification is the fixed text
// below. Nothing else can ever appear in a notification. Tapping it opens Today.
self.addEventListener("push", (event) => {
  event.waitUntil(self.registration.showNotification("Pact", { body: "Check-in time", tag: "pact-checkin" }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const today = new URL("./#/today", self.registration.scope).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows[0];
      if (open) {
        try {
          await open.focus();
          await open.navigate(today);
          return;
        } catch {
          // fall through: open a fresh window
        }
      }
      await self.clients.openWindow(today);
    })(),
  );
});
