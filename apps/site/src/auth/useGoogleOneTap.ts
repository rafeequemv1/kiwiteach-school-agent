import { useEffect, useRef } from 'react';
import { kiwiApi } from '../lib/kiwiApi';

/**
 * Google One Tap on the sign-in page, in addition to the "Continue with
 * Google" button. Google's script shows its own prompt and hands us an ID
 * token, which the API checks (including a nonce it gave this browser) and
 * turns into the same session the redirect flow makes. If the script is
 * blocked or anything fails before the prompt, nothing is shown.
 */
const GSI_SRC = 'https://accounts.google.com/gsi/client';

interface GoogleId {
  initialize(config: Record<string, unknown>): void;
  prompt(): void;
  cancel(): void;
}
type GsiWindow = Window & { google?: { accounts?: { id?: GoogleId } } };

let scriptLoad: Promise<GoogleId> | null = null;

/** Loads Google's script once per page; rejects if it is blocked. */
function loadGsi(): Promise<GoogleId> {
  const ready = () => (window as GsiWindow).google?.accounts?.id;
  scriptLoad ??= new Promise<GoogleId>((resolve, reject) => {
    const existing = ready();
    if (existing) return resolve(existing);
    const script = document.createElement('script');
    script.src = GSI_SRC;
    script.async = true;
    script.onload = () => {
      const id = ready();
      if (id) resolve(id);
      else reject(new Error('gsi missing'));
    };
    script.onerror = () => reject(new Error('gsi blocked'));
    document.head.appendChild(script);
  }).catch((err: unknown) => {
    scriptLoad = null;
    throw err;
  });
  return scriptLoad;
}

/**
 * Shows One Tap when `clientId` is set. `returnTo` is where to go after
 * sign-in (checked again by the server); `onError` gets a message to show.
 */
export function useGoogleOneTap(
  clientId: string | null,
  returnTo: string,
  onError: (message: string) => void,
): void {
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    if (!clientId) return;
    let active = true;
    let shown: GoogleId | null = null;
    Promise.all([
      loadGsi(),
      kiwiApi<{ nonce: string }>('/api/auth/google/one-tap/nonce', { cache: 'no-store' }),
    ])
      .then(([id, { nonce }]) => {
        if (!active) return;
        id.initialize({
          client_id: clientId,
          nonce,
          use_fedcm_for_prompt: true,
          auto_select: false,
          cancel_on_tap_outside: true,
          context: 'signin',
          itp_support: true,
          callback: ({ credential }: { credential?: string }) => {
            if (!credential) return;
            kiwiApi<{ redirect: string }>('/api/auth/google/one-tap', {
              method: 'POST',
              body: JSON.stringify({ credential, return: returnTo }),
            })
              .then(({ redirect }) => window.location.assign(redirect))
              .catch((err: unknown) =>
                onErrorRef.current(
                  err instanceof Error
                    ? err.message
                    : 'Google sign-in did not work. Please try again.',
                ),
              );
          },
        });
        id.prompt();
        shown = id;
      })
      .catch(() => undefined); // Blocked script or no nonce: just no One Tap.
    return () => {
      active = false;
      shown?.cancel();
    };
  }, [clientId, returnTo]);
}
