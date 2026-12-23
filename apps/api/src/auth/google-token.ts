import type { Context } from 'hono';
import { createLocalJWKSet, createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from 'jose';
import * as z from 'zod';
import type { AppEnv } from '../env';
import { piqoVisitorId } from './piqo';
import { startSession } from './session';
import { userForGoogle } from './users';

/**
 * What both ways of signing in with Google share: checking Google's ID token
 * and turning its claims into a signed-in user. The redirect flow
 * (`google.ts`) gets the token from Google's token endpoint; One Tap
 * (`google-one-tap.ts`) gets it from the browser.
 */
const JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

type Ctx = Context<AppEnv>;

const IdClaims = z.object({
  sub: z.string().min(1).max(255),
  email: z.string().max(254),
  email_verified: z.literal(true),
  nonce: z.string(),
  name: z.string().optional(),
});
export type GoogleClaims = z.output<typeof IdClaims>;

let googleKeys: JWTVerifyGetKey | undefined;
function keysFor(c: Ctx): JWTVerifyGetKey {
  const local = c.var.config.googleJwks;
  if (local) return createLocalJWKSet(local);
  googleKeys ??= createRemoteJWKSet(new URL(JWKS_URL));
  return googleKeys;
}

/**
 * Verifies the ID token's signature against Google's keys, its issuer,
 * audience (our client id) and expiry, and that the email is verified.
 * Throws on any problem; the caller compares the nonce.
 */
export async function verifyGoogleIdToken(
  c: Ctx,
  idToken: string,
  clientId: string,
): Promise<GoogleClaims> {
  const { payload } = await jwtVerify(idToken, keysFor(c), {
    issuer: ISSUERS,
    audience: clientId,
    algorithms: ['RS256'],
  });
  return IdClaims.parse(payload);
}

/** Finds or creates (and links) the user for verified claims and starts a session. */
export async function signInWithGoogle(
  c: Ctx,
  claims: GoogleClaims,
  piqo: string | null = piqoVisitorId(c),
): Promise<string> {
  const name =
    claims.name
      ?.replace(/\p{Cc}/gu, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120) || null;
  const email = claims.email.toLowerCase();
  const userId = await userForGoogle(c.env.DB, claims.sub, email, name, piqo);
  await startSession(c, userId);
  return userId;
}
