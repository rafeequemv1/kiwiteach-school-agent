import { generateKeyPair, SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { call, type ErrorJson, ISSUER, seed, type TokenOptions, tokenFor } from './support';

async function outcome(token: string) {
  const res = await call('/api/me', { token });
  const body = (await res.json()) as Partial<ErrorJson>;
  return { status: res.status, code: body.error?.code };
}

const as = (options: TokenOptions) => tokenFor(seed.users.aTeacher, options);
const INVALID = { status: 401, code: 'invalid_token' };

describe('sign-in tokens', () => {
  it('accepts a valid Supabase access token', async () => {
    expect((await outcome(await as({}))).status).toBe(200);
  });

  it('rejects missing and malformed Authorization headers', async () => {
    const token = await as({});
    const headers = [
      '',
      `Basic ${token}`,
      'Bearer',
      `Bearer ${token} extra`,
      `Bearer ${'a'.repeat(9000)}`,
    ];
    for (const authorization of headers) {
      const res = await call('/api/me', { headers: { authorization } });
      expect(res.status, authorization.slice(0, 12)).toBe(401);
      expect(((await res.json()) as ErrorJson).error.code).toBe('unauthenticated');
    }
  });

  it('rejects tokens that are not JWTs', async () => {
    expect(await outcome('not-a-jwt')).toEqual(INVALID);
  });

  it('says when a token has expired, so the app can refresh it', async () => {
    const past = Math.floor(Date.now() / 1000) - 3600;
    expect(await outcome(await as({ iat: past - 60, exp: past }))).toEqual({
      status: 401,
      code: 'token_expired',
    });
  });

  it('rejects tokens from another project or for another audience', async () => {
    expect(await outcome(await as({ issuer: 'https://other.supabase.co/auth/v1' }))).toEqual(
      INVALID,
    );
    expect(await outcome(await as({ audience: 'anon' }))).toEqual(INVALID);
  });

  it('rejects unknown keys and shared-secret (HS256) tokens', async () => {
    const { privateKey } = await generateKeyPair('ES256');
    const claims = { role: 'authenticated', sub: seed.users.aTeacher };
    const now = Math.floor(Date.now() / 1000);
    const stranger = await new SignJWT(claims)
      .setProtectedHeader({ alg: 'ES256', kid: 'someone-else' })
      .setIssuer(ISSUER)
      .setAudience('authenticated')
      .setIssuedAt(now)
      .setExpirationTime(now + 300)
      .sign(privateKey);
    expect(await outcome(stranger)).toEqual(INVALID);

    const shared = await new SignJWT(claims)
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer(ISSUER)
      .setAudience('authenticated')
      .setIssuedAt(now)
      .setExpirationTime(now + 300)
      .sign(new TextEncoder().encode('a-legacy-shared-jwt-secret-of-enough-length'));
    expect(await outcome(shared)).toEqual(INVALID);
  });

  it('rejects anonymous sessions and non-user roles', async () => {
    expect(await outcome(await as({ claims: { is_anonymous: true } }))).toEqual(INVALID);
    expect(await outcome(await as({ claims: { role: 'service_role' } }))).toEqual(INVALID);
    expect(await outcome(await as({ claims: { role: 'anon' } }))).toEqual(INVALID);
  });

  it('rejects a subject that is not a user id', async () => {
    expect(await outcome(await tokenFor('not-a-uuid'))).toEqual(INVALID);
  });
});
