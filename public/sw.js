// Lets the app open without signal. Google and Firestore requests are never cached here.
const CACHE = 'godglid-shell-v2';
const SHELL_URL = new URL('./', self.location).href;

async function cacheShell() {
  const cache = await caches.open(CACHE);
  const response = await fetch(SHELL_URL, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Shell request failed: ${response.status}`);
  const html = await response.clone().text();
  const assets = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map(
    (match) => new URL(match[1], SHELL_URL).href
  );
  // Parts of the app that load on demand must also work without signal
  const parts = await fetch(new URL('./app-files.json', SHELL_URL), { cache: 'no-cache' }).then((r) => r.json());
  await cache.addAll([...new Set([...assets, ...parts.map((file) => new URL(file, SHELL_URL).href)])]);
  await cache.put(SHELL_URL, response);
}

self.addEventListener('install', (event) => {
  event.waitUntil(cacheShell().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('godglid-shell-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/')) return;

  if (request.mode === 'navigate') {
    if (url.pathname !== new URL(SHELL_URL).pathname) return;
    event.respondWith(
      fetch(request)
        .then((response) => {
          // A new release has new asset names, so refresh the whole shell together
          if (response.ok) event.waitUntil(cacheShell().catch(() => undefined));
          return response;
        })
        .catch(async () => (await caches.match(SHELL_URL)) || Response.error())
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok && url.pathname.includes('/assets/')) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
          }
          return response;
        })
    )
  );
});
