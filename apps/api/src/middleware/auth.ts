import { createMiddleware } from 'hono/factory';
import {
  createLocalJWKSet,
  createRemoteJWKSet,
  errors,
  type JSONWebKeySet,
  type JWTPayload,
  type JWTVerifyGetKey,
  jwtVerify,
} from 'jose';
import type { AppConfig } from '../config';
import type { AppEnv, AuthUser } from '../env';
import { ApiError } from '../errors';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_TOKEN_LENGTH = 8192;

// Key sets live as long as the isolate, so Supabase's JWKS is fetched once and
// again only when a token names a key we have not seen (key rotation).
const keySets = new Map<string, JWTVerifyGetKey>();

function keySetFor(config: AppConfig): JWTVerifyGetKey {
  const id = config.localJwks ? `local:${JSON.stringify(config.localJwks)}` : config.supabaseUrl;
  let keys = keySets.get(id);
  if (!keys) {
    keys = config.localJwks
      ? createLocalJWKSet(config.localJwks as JSONWebKeySet)
      : createRemoteJWKSet(new URL(`${config.supabaseUrl}/auth/v1/.well-known/jwks.json`), {
          timeoutDuration: 3_000,
          cooldownDuration: 30_000,
          cacheMaxAge: 10 * 60_000,
        });
    keySets.set(id, keys);
  }
  return keys;
}

// Problems with the token itself. Anything else (a JWKS timeout, a non-200
// from the JWKS endpoint, a network error) means we could not check it.
const TOKEN_PROBLEMS = [
  errors.JWTClaimValidationFailed,
  errors.JWTInvalid,
  errors.JWSInvalid,
  errors.JWSSignatureVerificationFailed,
  errors.JOSEAlgNotAllowed,
  errors.JOSENotSupported,
  errors.JWKSNoMatchingKey,
  errors.JWKSMultipleMatchingKeys,
];

const invalidToken = () => new ApiError(401, 'invalid_token', 'Please sign in again.');

/** Verifies a Supabase access token. Only asymmetric keys: the legacy shared secret is never accepted. */
export async function verifyAccessToken(token: string, config: AppConfig): Promise<AuthUser> {
  let payload: JWTPayload;
  try {
    ({ payload } = await jwtVerify(token, keySetFor(config), {
      issuer: `${config.supabaseUrl}/auth/v1`,
      audience: 'authenticated',
      algorithms: ['ES256', 'RS256'],
      requiredClaims: ['sub', 'exp', 'iat'],
      clockTolerance: 5,
    }));
  } catch (err) {
    if (err instanceof errors.JWTExpired) {
      throw new ApiError(401, 'token_expired', 'Your session has expired. Please sign in again.');
    }
    if (TOKEN_PROBLEMS.some((Problem) => err instanceof Problem)) throw invalidToken();
    throw new ApiError(503, 'auth_unavailable', 'We could not check your sign-in. Try again.', {
      cause: err,
    });
  }
  if (typeof payload.sub !== 'string' || !UUID.test(payload.sub)) throw invalidToken();
  // Signed-in Supabase users carry role "authenticated"; anonymous sessions are refused.
  if (payload.role !== 'authenticated' || payload.is_anonymous === true) throw invalidToken();
  return { id: payload.sub.toLowerCase(), email: emailOf(payload), displayName: nameOf(payload) };
}

function emailOf(payload: JWTPayload): string | null {
  const { email } = payload;
  return typeof email === 'string' && email.length > 0 && email.length <= 320
    ? email.toLowerCase()
    : null;
}

function nameOf(payload: JWTPayload): string | null {
  const meta = payload.user_metadata;
  if (typeof meta !== 'object' || meta === null) return null;
  const { full_name: fullName, name } = meta as Record<string, unknown>;
  const raw = typeof fullName === 'string' ? fullName : typeof name === 'string' ? name : '';
  // Drop control characters, keep joiners (Indic scripts need them), cap at 120 characters.
  const clean = raw
    .replace(/\p{Cc}+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return clean ? Array.from(clean).slice(0, 120).join('') : null;
}

/** Requires `Authorization: Bearer <Supabase access token>` and sets c.var.user. */
export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const [scheme, token, extra] = (c.req.header('authorization') ?? '').split(' ');
  if (
    scheme?.toLowerCase() !== 'bearer' ||
    !token ||
    extra !== undefined ||
    token.length > MAX_TOKEN_LENGTH
  ) {
    throw new ApiError(401, 'unauthenticated', 'Please sign in.');
  }
  c.set('user', await verifyAccessToken(token, c.var.config));
  await next();
});
