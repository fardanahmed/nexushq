// Shows a tutor's notifications. It keeps no pages: the app always loads fresh.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let said = {};
  try {
    said = e.data.json();
  } catch {
    // A phone expects something to be shown for every push.
  }
  e.waitUntil(
    self.registration.showNotification(said.title || 'Till Paid', {
      body: said.body || 'Something changed on your calendar.',
      tag: said.tag,
      renotify: Boolean(said.tag),
      icon: '/icon-192.png',
      badge: '/badge-96.png',
      data: { url: said.url },
    })
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  // Only ever a page of our own.
  const at = new URL(e.notification.data?.url || '/app/', self.location.origin);
  const url =
    at.origin === self.location.origin ? at.href : self.location.origin;
  e.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(async (open) => {
      const app = open.find((c) => new URL(c.url).pathname.startsWith('/app'));
      if (!app) return self.clients.openWindow(url);
      await app.focus();
      app.postMessage(new URL(url).hash);
    })
  );
});
