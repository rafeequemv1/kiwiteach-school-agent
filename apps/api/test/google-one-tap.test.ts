import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { idToken } from './google-token';
import { callWith, type ErrorJson, setCookie } from './support';

const allow: RateLimit = { limit: async () => ({ success: true }) };
const NONCE = '__Host-kt_one_tap';
const SESSION = '__Host-kt_session';

/** Asks for a nonce as the sign-in page does; returns it and the browser's cookie. */
async function getNonce(overrides = {}) {
  const res = await callWith(
    { PUBLIC_LIMITER: allow, ...overrides },
    '/api/auth/google/one-tap/nonce',
  );
  const body = (await res.json()) as { nonce?: string };
  return { res, nonce: body.nonce ?? '', cookie: setCookie(res, NONCE) ?? '' };
}

async function oneTap(body: unknown, cookie?: string, overrides = {}) {
  const res = await callWith({ GOOGLE_LIMITER: allow, ...overrides }, '/api/auth/google/one-tap', {
    method: 'POST',
    body,
    headers: cookie === undefined ? {} : { cookie: `${NONCE}=${cookie}` },
  });
  return { res, json: (await res.json()) as { redirect?: string } & Partial<ErrorJson> };
}

const newAccount = () => {
  const sub = `google-${crypto.randomUUID()}`;
  return { sub, email: `${sub.slice(7, 15)}@gmail.com` };
};

describe('Google One Tap', () => {
  it('gives a nonce in a short-lived, HttpOnly __Host- cookie', async () => {
    const { res, nonce, cookie } = await getNonce();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(nonce.length).toBeGreaterThanOrEqual(43);
    expect(cookie).toContain(nonce);
    const line = res.headers.getSetCookie().find((l) => l.startsWith(`${NONCE}=`)) ?? '';
    expect(line).toMatch(/HttpOnly/);
    expect(line).toMatch(/Secure/);
    expect(line).toMatch(/SameSite=Lax/);
    expect(line).toMatch(/Max-Age=300/);
  });

  it('signs in with a valid token, sets the session and returns a safe redirect', async () => {
    const { nonce, cookie } = await getNonce();
    const { sub, email } = newAccount();
    const credential = await idToken({ sub, email, email_verified: true, name: 'Asha', nonce });
    const { res, json } = await oneTap({ credential, return: '/schools/abc' }, cookie);
    expect(res.status).toBe(200);
    expect(json).toEqual({ redirect: '/app/welcome?return=%2Fschools%2Fabc' });
    expect(setCookie(res, NONCE)).toBe('');
    const session = setCookie(res, SESSION);
    expect(session).toBeTruthy();

    const me = await callWith({}, '/api/me', { headers: { cookie: `${SESSION}=${session}` } });
    const body = (await me.json()) as { user: { email: string; displayName: string } };
    expect(body.user).toMatchObject({ email, displayName: 'Asha' });

    // The same Google account through the redirect flow's tables: one user, one link.
    const link = await env.DB.prepare('select count(*) as n from user_identities where subject = ?')
      .bind(sub)
      .first<{ n: number }>();
    expect(link?.n).toBe(1);
  });

  it('sends people to the app when the return path is missing or off-site', async () => {
    for (const returnTo of [undefined, 'https://evil.example', '//evil.example']) {
      const { nonce, cookie } = await getNonce();
      const credential = await idToken({ ...newAccount(), email_verified: true, nonce });
      const { json } = await oneTap({ credential, return: returnTo }, cookie);
      expect(json.redirect).toBe('/app');
    }
  });

  const refusals: [string, (nonce: string) => Promise<string>][] = [
    [
      'a token for another app',
      (nonce) =>
        idToken({ ...newAccount(), email_verified: true, nonce }, { audience: 'other-app' }),
    ],
    [
      'an expired token',
      (nonce) =>
        idToken(
          { ...newAccount(), email_verified: true, nonce },
          { expires: Math.floor(Date.now() / 1000) - 600 },
        ),
    ],
    [
      'a token from another issuer',
      (nonce) =>
        idToken(
          { ...newAccount(), email_verified: true, nonce },
          { issuer: 'https://evil.example' },
        ),
    ],
    ['a different nonce', () => idToken({ ...newAccount(), email_verified: true, nonce: 'x' })],
    ['a token without a nonce', () => idToken({ ...newAccount(), email_verified: true })],
    ['an unverified email', (nonce) => idToken({ ...newAccount(), email_verified: false, nonce })],
    ['a token that is not a JWT', async () => 'not-a-token'],
  ];
  for (const [name, makeToken] of refusals) {
    it(`refuses ${name}`, async () => {
      const { nonce, cookie } = await getNonce();
      const { res, json } = await oneTap({ credential: await makeToken(nonce) }, cookie);
      expect(res.status).toBe(400);
      expect(json.error?.code).toBe('google_token_invalid');
      expect(setCookie(res, SESSION)).toBeUndefined();
      expect(setCookie(res, NONCE)).toBe('');
    });
  }

  it('refuses without the nonce cookie, or with a forged one', async () => {
    const { nonce, cookie } = await getNonce();
    const credential = await idToken({ ...newAccount(), email_verified: true, nonce });
    for (const sent of [undefined, `${cookie}x`, nonce]) {
      const { res, json } = await oneTap({ credential }, sent);
      expect(res.status).toBe(400);
      expect(json.error?.code).toBe('google_token_invalid');
      expect(setCookie(res, SESSION)).toBeUndefined();
    }
  });

  it('refuses a post from another site', async () => {
    const res = await callWith({ GOOGLE_LIMITER: allow }, '/api/auth/google/one-tap', {
      method: 'POST',
      body: { credential: 'x' },
      origin: 'https://evil.example',
    });
    expect(res.status).toBe(403);
  });

  it('answers 503 when Google is off', async () => {
    const off = { GOOGLE_CLIENT_ID: undefined, GOOGLE_CLIENT_SECRET: undefined };
    const { res } = await getNonce(off);
    expect(res.status).toBe(503);
    expect(setCookie(res, NONCE)).toBeUndefined();
    const post = await oneTap({ credential: 'x' }, 'y', off);
    expect(post.res.status).toBe(503);
    expect(post.json.error?.code).toBe('google_unavailable');
  });

  it('is rate-limited per IP: sign-in by the sign-in limit, the nonce by the public one', async () => {
    const deny: RateLimit = { limit: async () => ({ success: false }) };
    const { res } = await oneTap({ credential: 'x' }, 'y', { GOOGLE_LIMITER: deny });
    expect(res.status).toBe(429);
    expect((await getNonce({ PUBLIC_LIMITER: deny })).res.status).toBe(429);
    expect((await getNonce({ GOOGLE_LIMITER: deny })).res.status).toBe(200);
  });
});
