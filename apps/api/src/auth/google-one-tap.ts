import type { Context } from 'hono';
import { deleteCookie, getSignedCookie, setSignedCookie } from 'hono/cookie';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { log } from '../log';
import { randomToken, timingSafeEqual } from './crypto';
import { type GoogleClaims, signInWithGoogle, verifyGoogleIdToken } from './google-token';
import { afterSignIn } from './onboarding';

/**
 * Google One Tap: Google's script on our sign-in page hands the browser an
 * ID token, which the page posts here. The token must carry a nonce we gave
 * this browser in a signed, 5-minute `__Host-` cookie, so a token minted for
 * another page or replayed later is refused. Otherwise it is checked exactly
 * like the redirect flow's token and signs in the same way.
 */
const NONCE_COOKIE = 'kt_one_tap';
const NONCE_SECONDS = 5 * 60;

type Ctx = Context<AppEnv>;

function googleSettings(c: Ctx) {
  const google = c.var.config.google;
  if (!google) throw new ApiError(503, 'google_unavailable', 'Google sign-in is not available.');
  return google;
}

const invalid = () =>
  new ApiError(400, 'google_token_invalid', 'Google sign-in did not work. Please try again.');

/** A fresh nonce for One Tap, also kept in this browser's cookie. */
export async function oneTapNonce(c: Ctx): Promise<string> {
  googleSettings(c);
  const nonce = randomToken();
  await setSignedCookie(c, NONCE_COOKIE, nonce, c.var.config.authSecret, {
    prefix: 'host',
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: NONCE_SECONDS,
  });
  return nonce;
}

/** Checks the One Tap credential, signs in and says where to go next. */
export async function finishOneTap(
  c: Ctx,
  credential: string,
  returnTo: string | undefined,
): Promise<string> {
  const google = googleSettings(c);
  const nonce = await getSignedCookie(c, c.var.config.authSecret, NONCE_COOKIE, 'host');
  // One use only, whatever happens next.
  deleteCookie(c, NONCE_COOKIE, { prefix: 'host', path: '/', secure: true });
  const fail = (reason: string) => {
    log('warn', 'google_one_tap_failed', { requestId: c.var.requestId, reason });
    return invalid();
  };
  if (typeof nonce !== 'string' || !nonce) throw fail('no_nonce');

  let claims: GoogleClaims;
  try {
    claims = await verifyGoogleIdToken(c, credential, google.clientId);
  } catch {
    throw fail('token');
  }
  if (!timingSafeEqual(claims.nonce, nonce)) throw fail('nonce');

  const userId = await signInWithGoogle(c, claims);
  return afterSignIn(c, userId, returnTo);
}
