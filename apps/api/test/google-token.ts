import { importJWK, type JWK, type JWTPayload, SignJWT } from 'jose';
import { inject } from 'vitest';
import { TEST_GOOGLE_CLIENT_ID } from './constants';

export interface IdTokenOptions {
  audience?: string;
  issuer?: string;
  /** When it expires, as for jose's setExpirationTime (e.g. '5m', or seconds since the epoch). */
  expires?: string | number;
}

/** An ID token as Google would sign it, with the test key (global-setup.ts). */
export async function idToken(claims: JWTPayload, options: IdTokenOptions = {}) {
  const jwk = JSON.parse(inject('googlePrivateJwk')) as JWK;
  return new SignJWT(claims)
    .setProtectedHeader({ alg: 'RS256', kid: 'test-google-key' })
    .setIssuer(options.issuer ?? 'https://accounts.google.com')
    .setAudience(options.audience ?? TEST_GOOGLE_CLIENT_ID)
    .setIssuedAt()
    .setExpirationTime(options.expires ?? '5m')
    .sign(await importJWK(jwk, 'RS256'));
}
