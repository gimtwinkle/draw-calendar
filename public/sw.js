// Notifications only (lib/push.ts): pages are never kept or served from here.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let m = {};
  try {
    m = e.data.json();
  } catch {}
  // (something always has to be shown, or the browser takes the permission back)
  e.waitUntil(
    self.registration.showNotification(m.title || "whatev", {
      body: m.body || "",
      icon: "/icon-192.png",
      data: { url: m.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "/", self.location.origin);
  if (url.origin !== self.location.origin) return;
  e.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const page = open.find((c) => c.visibilityState === "visible") || open[0];
      if (!page) return self.clients.openWindow(url.href);
      await page.focus().catch(() => {});
      page.postMessage({ open: url.pathname + url.search }); // the page goes there itself
    })(),
  );
});
