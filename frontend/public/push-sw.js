/* Part of the service worker (vite.config.ts, workbox importScripts). The signal is empty on purpose (ADR 075). */
self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("Trener zmienił Twój plan", {
      body: "Otwórz GymGate i zobacz, co się zmieniło.",
      lang: "pl",
      icon: "/pwa-192x192.png",
      tag: "coach-plan",
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) => (windows[0] ? windows[0].focus() : self.clients.openWindow("/"))),
  );
});
