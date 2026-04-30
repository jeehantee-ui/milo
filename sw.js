const CACHE = 'milo-v3';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  e.respondWith(
    caches.match(req).then((cached) => {
      const fetched = fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || fetched;
    })
  );
});

// Scheduled meal notification timers
const mealTimers = {};

self.addEventListener('message', (e) => {
  if (!e.data) return;

  if (e.data.type === 'SCHEDULE_MEAL_REMINDERS') {
    // Clear existing timers then set new ones
    Object.keys(mealTimers).forEach(k => { clearTimeout(mealTimers[k]); delete mealTimers[k]; });
    (e.data.reminders || []).forEach(({ title, body, tag, atMs }) => {
      const delay = atMs - Date.now();
      if (delay <= 0 || delay > 24 * 60 * 60 * 1000) return;
      mealTimers[tag] = setTimeout(() => {
        self.registration.showNotification(title, {
          body, tag,
          icon: './icon.svg',
          badge: './icon.svg',
          vibrate: [120, 60, 120],
          renotify: true
        });
        delete mealTimers[tag];
      }, delay);
    });
    return;
  }

  if (e.data.type === 'SHOW_NOTIFICATION') {
    const { title, body, tag } = e.data;
    self.registration.showNotification(title, {
      body,
      tag: tag || 'milo',
      icon: './icon.svg',
      badge: './icon.svg',
      vibrate: [120, 60, 120],
      renotify: true
    });
  }
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((list) => {
      for (const c of list) {
        if ('focus' in c) return c.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('./');
    })
  );
});
