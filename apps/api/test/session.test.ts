import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { sha256Hex } from '../src/auth/crypto';
import { call, type ErrorJson, seed, sessionFor, setCookie } from './support';

const COOKIE = '__Host-kt_session';

describe('sessions', () => {
  it('rejects unknown, oversized and expired session tokens', async () => {
    const expired = await sessionFor(seed.users.aTeacher, -1);
    for (const session of ['not-a-real-token', 'x'.repeat(500), expired]) {
      const res = await call('/api/me', { session });
      expect(res.status).toBe(401);
      expect(['session_expired', 'unauthenticated']).toContain(
        ((await res.json()) as ErrorJson).error.code,
      );
    }
  });

  it('ignores a session cookie without the __Host- prefix', async () => {
    const token = await sessionFor(seed.users.aOwner);
    const res = await call('/api/me', { headers: { cookie: `kt_session=${token}` } });
    expect(res.status).toBe(401);
  });

  it('extends a session at most once a day while it is used', async () => {
    const fresh = await call('/api/me', { session: await sessionFor(seed.users.aOwner) });
    expect(fresh.status).toBe(200);
    expect(setCookie(fresh, COOKIE)).toBeUndefined();

    const token = await sessionFor(seed.users.aStudent, 3600, 2 * 24 * 3600);
    const res = await call('/api/me', { session: token });
    expect(res.status).toBe(200);
    expect(setCookie(res, COOKIE)).toBe(token);
    const cookieLine = res.headers.getSetCookie().join('\n');
    for (const attribute of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) {
      expect(cookieLine).toContain(attribute);
    }
    expect(cookieLine).not.toMatch(/Domain=/i);
    const row = await env.DB.prepare('select expires_at from sessions where token_hash = ?')
      .bind(await sha256Hex(token))
      .first<{ expires_at: number }>();
    expect(row?.expires_at).toBeGreaterThan(Date.now() / 1000 + 29 * 24 * 3600);
  });

  it('signs out: the session stops working and the cookie is cleared', async () => {
    const token = await sessionFor(seed.users.bTeacher, 7200);
    const res = await call('/api/auth/sign-out', { method: 'POST', session: token });
    expect(res.status).toBe(200);
    expect(setCookie(res, COOKIE)).toBe('');
    expect((await call('/api/me', { session: token })).status).toBe(401);
  });

  it('stores only a hash of the token', async () => {
    const token = await sessionFor(seed.users.bOwner);
    const { results } = await env.DB.prepare('select token_hash from sessions').all<{
      token_hash: string;
    }>();
    expect(results.some((r) => r.token_hash === token)).toBe(false);
    expect(results.some((r) => r.token_hash.length === 64)).toBe(true);
  });
});
