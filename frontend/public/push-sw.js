/* Part of the service worker (vite.config.ts, workbox importScripts). The signal is empty on purpose (ADR 075). */
(() => {
  /** Open windows with the app (not the terms or the privacy policy), told to look for the coach's change now. */
  const appWindows = async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const app = all.filter((w) => !/regulamin|polityka/.test(w.url));
    app.forEach((w) => w.postMessage("coach-plan"));
    return app;
  };

  self.addEventListener("push", (event) => {
    event.waitUntil(
      Promise.all([
        self.registration.showNotification("Trener zmienił Twój plan", {
          body: "Otwórz GymGate i zobacz, co się zmieniło.",
          lang: "pl",
          icon: "/pwa-192x192.png",
          tag: "coach-plan",
          renotify: true,
        }),
        appWindows(),
      ]),
    );
  });

  self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    event.waitUntil(appWindows().then(([open]) => (open ? open.focus() : self.clients.openWindow("/"))));
  });
})();
