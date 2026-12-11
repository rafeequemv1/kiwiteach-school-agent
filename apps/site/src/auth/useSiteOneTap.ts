import { useEffect, useState } from 'react';
import { kiwiApi } from '../lib/kiwiApi';
import { useGoogleOneTap } from './useGoogleOneTap';

/**
 * One Tap on every public page for signed-out visitors. The sign-in page
 * runs its own prompt instead, so the site shell uses this only elsewhere.
 * Nothing starts until the browser is idle after the page has painted, so
 * Google's script never competes with the page itself.
 */
const APP_PATH = '/app';

function whenIdle(run: () => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout: 4000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 2000);
  return () => window.clearTimeout(id);
}

/** After sign-in: back to an /app page they were on, otherwise the app. */
function returnPath(): string {
  const here = window.location.pathname + window.location.search;
  return here === APP_PATH || here.startsWith(`${APP_PATH}/`) || here.startsWith(`${APP_PATH}?`)
    ? here
    : APP_PATH;
}

/** `signedIn` is null until known; One Tap starts only once it is false. */
export function useSiteOneTap(signedIn: boolean | null): void {
  const [clientId, setClientId] = useState<string | null>(null);
  useEffect(() => {
    if (signedIn !== false) return;
    let live = true;
    const cancel = whenIdle(() => {
      kiwiApi<{ googleClientId?: string | null }>('/api/auth/methods')
        .then((m) => live && setClientId(m.googleClientId ?? null))
        .catch(() => undefined);
    });
    return () => {
      live = false;
      cancel();
    };
  }, [signedIn]);
  // Errors stay quiet here: the visitor did not ask to sign in on this page.
  useGoogleOneTap(signedIn === false ? clientId : null, returnPath(), ignore);
}

const ignore = () => undefined;
