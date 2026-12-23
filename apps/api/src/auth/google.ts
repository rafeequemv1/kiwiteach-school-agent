import { GOOGLE_CALLBACK_PATH, SIGN_IN_PATH, safeReturnPath } from '@kiwiteach/shared';
import type { Context } from 'hono';
import { deleteCookie, getSignedCookie, setSignedCookie } from 'hono/cookie';
import * as z from 'zod';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { log } from '../log';
import { randomToken, sha256Base64url, timingSafeEqual } from './crypto';
import { type GoogleClaims, signInWithGoogle, verifyGoogleIdToken } from './google-token';
import { afterSignIn } from './onboarding';
import { cleanPiqoVisitorId, piqoVisitorId } from './piqo';

/**
 * Sign in with Google (OpenID Connect, authorization code flow with PKCE).
 * State, nonce and the PKCE verifier travel in a short-lived signed
 * `__Host-` cookie, so nothing is stored server-side until sign-in succeeds.
 */
const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const FLOW_COOKIE = 'kt_google';
const FLOW_SECONDS = 10 * 60;

type Ctx = Context<AppEnv>;

const Flow = z.object({
  state: z.string().min(32),
  nonce: z.string().min(32),
  verifier: z.string().min(43),
  returnTo: z.string(),
  /** The Piqo visitor id at the start (auth/piqo.ts), in case the return trip lacks the cookie. */
  piqo: z.string().nullable().optional(),
});

function googleSettings(c: Ctx) {
  const google = c.var.config.google;
  if (!google) throw new ApiError(404, 'google_not_configured', 'Google sign-in is not set up.');
  return google;
}

const redirectUri = (c: Ctx) => `${c.var.config.appUrl}${GOOGLE_CALLBACK_PATH}`;

export async function startGoogle(c: Ctx): Promise<Response> {
  const google = googleSettings(c);
  const flow = {
    state: randomToken(),
    nonce: randomToken(),
    verifier: randomToken(48),
    returnTo: safeReturnPath(c.req.query('return')),
    piqo: piqoVisitorId(c),
  };
  await setSignedCookie(c, FLOW_COOKIE, JSON.stringify(flow), c.var.config.authSecret, {
    prefix: 'host',
    httpOnly: true,
    secure: true,
    sameSite: 'Lax', // Google returns with a top-level GET, which Lax allows.
    path: '/',
    maxAge: FLOW_SECONDS,
  });
  const url = new URL(AUTHORIZE_URL);
  url.search = new URLSearchParams({
    client_id: google.clientId,
    redirect_uri: redirectUri(c),
    response_type: 'code',
    scope: 'openid email profile',
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: await sha256Base64url(flow.verifier),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString();
  return c.redirect(url.toString(), 302);
}

/** Back from Google: finish sign-in and redirect, or redirect with an error code. */
export async function finishGoogle(c: Ctx): Promise<Response> {
  const google = googleSettings(c);
  const fail = (code: string, detail?: unknown) => {
    if (detail) log('warn', 'google_sign_in_failed', { requestId: c.var.requestId, code });
    return c.redirect(`${SIGN_IN_PATH}?sign_in_error=${code}`, 302);
  };
  const raw = await getSignedCookie(c, c.var.config.authSecret, FLOW_COOKIE, 'host');
  deleteCookie(c, FLOW_COOKIE, { prefix: 'host', path: '/', secure: true });
  const flow = typeof raw === 'string' ? Flow.safeParse(safeJson(raw)) : null;
  if (!flow?.success) return fail('google_expired');
  const state = c.req.query('state') ?? '';
  if (!timingSafeEqual(state, flow.data.state)) return fail('google_expired');
  const code = c.req.query('code');
  if (c.req.query('error') || !code) return fail('google_cancelled');

  const tokenResponse = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: google.clientId,
      client_secret: google.clientSecret,
      redirect_uri: redirectUri(c),
      grant_type: 'authorization_code',
      code_verifier: flow.data.verifier,
    }),
  }).catch((err: unknown) => err);
  if (!(tokenResponse instanceof Response) || !tokenResponse.ok) {
    return fail(
      'google_failed',
      tokenResponse instanceof Response ? tokenResponse.status : 'fetch',
    );
  }
  const tokens = z
    .object({ id_token: z.string() })
    .safeParse(await tokenResponse.json().catch(() => null));
  if (!tokens.success) return fail('google_failed', 'no id_token');

  let claims: GoogleClaims;
  try {
    claims = await verifyGoogleIdToken(c, tokens.data.id_token, google.clientId);
  } catch (err) {
    return fail('google_failed', err);
  }
  if (!timingSafeEqual(claims.nonce, flow.data.nonce)) return fail('google_failed', 'nonce');

  const userId = await signInWithGoogle(
    c,
    claims,
    piqoVisitorId(c) ?? cleanPiqoVisitorId(flow.data.piqo),
  );
  // Checked again here, not only at start: the cookie outlives a change to the rule.
  return c.redirect(await afterSignIn(c, userId, flow.data.returnTo), 302);
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
