/*
 * The app's service worker, at /app/sw.js with scope /app/ (decision 0018).
 * The build (pwa/plugin.ts) fills in VERSION and SHELL: the app page and the
 * hashed files it needs to start.
 *
 * - The app shell is precached, so the app opens on a bad connection.
 * - Pages (navigations): network first, the cached shell when offline.
 * - /app/assets/*: cache first; Vite hashes their names, so they never change.
 * - /api and anything outside /app/ is never touched or cached: answers there
 *   hold school data and must always come from the server.
 * - A new version waits until the page asks it to take over ("New version —
 *   reload"), so a running test is never swapped out from under a teacher.
 */
const VERSION = '__VERSION__';
const SHELL = __SHELL__;
const CACHE = `kt-app-${VERSION}`;
const SCOPE = new URL(self.registration.scope).pathname;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith('kt-app-') && k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'skip-waiting') self.skipWaiting();
});

async function networkFirstPage(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok && response.headers.get('content-type')?.startsWith('text/html')) {
      // Every /app page is the same shell; it holds no one's data.
      await cache.put(SCOPE, response.clone());
    }
    return response;
  } catch (err) {
    const cached = await cache.match(SCOPE);
    if (cached) return cached;
    throw err;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || !url.pathname.startsWith(SCOPE)) return;
  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request));
  } else if (url.pathname.startsWith(`${SCOPE}assets/`)) {
    event.respondWith(cacheFirst(request));
  }
});
