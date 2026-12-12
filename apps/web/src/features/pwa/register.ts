/**
 * Registers the app's service worker (pwa/sw.js, scope /app/) and notices
 * when a new version is waiting, so the page can offer "New version — reload".
 * Only in a production build: in development Vite serves the files itself.
 */

let waiting: ServiceWorker | null = null;
let accepted = false;
const listeners = new Set<() => void>();

function setWaiting(worker: ServiceWorker) {
  waiting = worker;
  for (const fn of listeners) fn();
}

export const waitingUpdate = () => waiting;

export function subscribeUpdate(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Lets the waiting version take over; the page reloads once it has. */
export function applyUpdate() {
  accepted = true;
  waiting?.postMessage({ type: 'skip-waiting' });
}

const HOUR = 60 * 60 * 1000;

export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const base = import.meta.env.BASE_URL;
  const sw = navigator.serviceWorker;
  sw.addEventListener('controllerchange', () => {
    if (accepted) window.location.reload();
  });
  sw.register(`${base}sw.js`, { scope: base })
    .then((reg) => {
      // A page already controlled by a worker is getting an update, not a first install.
      if (reg.waiting && sw.controller) setWaiting(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const next = reg.installing;
        next?.addEventListener('statechange', () => {
          if (next.state === 'installed' && sw.controller) setWaiting(next);
        });
      });
      // Long-open tabs (a staff room screen) still hear about new versions.
      setInterval(() => reg.update().catch(() => undefined), HOUR);
    })
    .catch(() => undefined);
}
