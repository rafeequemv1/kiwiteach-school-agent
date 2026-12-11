/**
 * Installing the app, as in the old app (src/platform/pwa/pwaInstall.ts):
 * Chrome's install prompt is caught before React mounts and kept until the
 * person taps Install. Safari on iOS has no prompt, so it gets a hint.
 */

export type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export const DISMISS_KEY = 'kt-pwa-install-dismissed';
const listeners = new Set<() => void>();
let deferred: InstallPromptEvent | null = null;

function setDeferred(event: InstallPromptEvent | null) {
  deferred = event;
  for (const fn of listeners) fn();
}

export const installPrompt = () => deferred;

export function subscribeInstallPrompt(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Call before React mounts, so the browser's install event is not missed. */
export function captureInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    setDeferred(e as InstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => {
    setDeferred(null);
    remember(DISMISS_KEY);
  });
}

export function remember(key: string) {
  try {
    localStorage.setItem(key, '1');
  } catch {
    // Private mode: the banner may show again; fine.
  }
}

export function remembered(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export const isMobileViewport = () =>
  window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;

export const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** WhatsApp, Instagram and other in-app browsers cannot install apps. */
export const isInAppBrowser = () =>
  /FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|WhatsApp|Snapchat|LinkedInApp|Pinterest|TikTok|MicroMessenger/i.test(
    navigator.userAgent,
  ) ||
  (/Android/i.test(navigator.userAgent) && /; wv\)/.test(navigator.userAgent));

/** ?install=1 (a link shared to install the app) shows the banner on any screen. */
export const wantsInstall = () =>
  new URLSearchParams(window.location.search).get('install') === '1';

export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const event = deferred;
  if (!event) return 'unavailable';
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    setDeferred(null);
    return outcome;
  } catch {
    return 'unavailable';
  }
}
