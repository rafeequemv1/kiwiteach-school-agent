import { env } from 'cloudflare:workers';
import { safeReturnPath } from '@kiwiteach/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TEST_GOOGLE_CLIENT_ID, TEST_ORIGIN } from './constants';
import { idToken } from './google-token';
import { callWith, setCookie } from './support';

const allow: RateLimit = { limit: async () => ({ success: true }) };
const FLOW = '__Host-kt_google';
const SESSION = '__Host-kt_session';

/** Starts the flow and returns what Google would get, plus the browser's flow cookie. */
async function start(returnTo = '/schools', headers: Record<string, string> = {}) {
  const res = await callWith(
    { GOOGLE_LIMITER: allow },
    `/api/auth/google/start?return=${encodeURIComponent(returnTo)}`,
    { headers },
  );
  const location = new URL(res.headers.get('location') ?? '');
  return { res, location, params: location.searchParams, cookie: setCookie(res, FLOW) ?? '' };
}

/** Fakes Google's token endpoint, answering with `token` (or a status). */
function fakeTokenEndpoint(answer: () => Promise<Response>) {
  const calls: URLSearchParams[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url !== 'https://oauth2.googleapis.com/token') throw new Error(`unexpected fetch ${url}`);
    calls.push(new URLSearchParams(String(init?.body)));
    return answer();
  });
  return calls;
}

async function callback(flowCookie: string, query: Record<string, string>) {
  const res = await callWith(
    { GOOGLE_LIMITER: allow },
    `/api/auth/google/callback?${new URLSearchParams(query)}`,
    {
      headers: { cookie: `${FLOW}=${flowCookie}` },
    },
  );
  return { res, location: res.headers.get('location') ?? '' };
}

afterEach(() => vi.restoreAllMocks());

describe('Google sign-in', () => {
  it('sends the browser to Google with state, nonce and PKCE', async () => {
    const { res, location, params, cookie } = await start();
    expect(res.status).toBe(302);
    expect(location.origin + location.pathname).toBe(
      'https://accounts.google.com/o/oauth2/v2/auth',
    );
    expect(params.get('client_id')).toBe(TEST_GOOGLE_CLIENT_ID);
    expect(params.get('redirect_uri')).toBe(`${TEST_ORIGIN}/api/auth/google/callback`);
    expect(params.get('code_challenge_method')).toBe('S256');
    expect(params.get('state')?.length).toBeGreaterThanOrEqual(43);
    expect(params.get('nonce')?.length).toBeGreaterThanOrEqual(43);
    expect(params.get('scope')).toBe('openid email profile');
    expect(cookie).toBeTruthy();
    expect(res.headers.getSetCookie().join('\n')).toMatch(/HttpOnly.*Secure|Secure.*HttpOnly/);
  });

  it('signs in, creates the user with their name, and returns to the page they came from', async () => {
    const { params, cookie } = await start('/schools/abc');
    const sub = `google-${crypto.randomUUID()}`;
    const email = `${sub.slice(7, 15)}@gmail.com`;
    const token = await idToken({
      sub,
      email,
      email_verified: true,
      name: ' Asha\u0007  Rao ',
      nonce: params.get('nonce'),
    });
    const calls = fakeTokenEndpoint(async () => Response.json({ id_token: token }));
    const { res, location } = await callback(cookie, {
      state: params.get('state') ?? '',
      code: 'auth-code',
    });
    expect(res.status).toBe(302);
    // A new account answers the welcome questions on the way.
    expect(location).toBe('/app/welcome?return=%2Fschools%2Fabc');
    expect(calls[0]?.get('code_verifier')?.length).toBeGreaterThanOrEqual(43);
    expect(calls[0]?.get('client_secret')).toBe('test-google-secret');
    const session = setCookie(res, SESSION);
    expect(session).toBeTruthy();
    expect(setCookie(res, FLOW)).toBe('');

    const me = await callWith({}, '/api/me', { headers: { cookie: `${SESSION}=${session}` } });
    const body = (await me.json()) as { user: { email: string; displayName: string } };
    expect(body.user).toMatchObject({ email, displayName: 'Asha Rao' });

    // The same Google account later finds the same user.
    const again = await start();
    const token2 = await idToken({
      sub,
      email,
      email_verified: true,
      nonce: again.params.get('nonce'),
    });
    fakeTokenEndpoint(async () => Response.json({ id_token: token2 }));
    await callback(again.cookie, { state: again.params.get('state') ?? '', code: 'x' });
    const { results } = await env.DB.prepare('select count(*) as n from users where email = ?')
      .bind(email)
      .all<{ n: number }>();
    expect(results[0]?.n).toBe(1);
  });

  it('keeps the Piqo visitor id from the start, even if the return trip lacks the cookie', async () => {
    const { params, cookie } = await start('/app', { cookie: 'piqo_visitor=pv-google-1' });
    const sub = `google-${crypto.randomUUID()}`;
    const email = `${sub.slice(7, 15)}@gmail.com`;
    const token = await idToken({ sub, email, email_verified: true, nonce: params.get('nonce') });
    fakeTokenEndpoint(async () => Response.json({ id_token: token }));
    await callback(cookie, { state: params.get('state') ?? '', code: 'x' });
    const row = await env.DB.prepare('select piqo_visitor_id from users where email = ?')
      .bind(email)
      .first<{ piqo_visitor_id: string | null }>();
    expect(row?.piqo_visitor_id).toBe('pv-google-1');
  });

  it('links to an existing account with the same verified email', async () => {
    const email = `linked-${crypto.randomUUID().slice(0, 8)}@school.test`;
    const userId = crypto.randomUUID();
    await env.DB.prepare('insert into users (id, email, display_name) values (?, ?, ?)')
      .bind(userId, email, 'Kept Name')
      .run();
    const { params, cookie } = await start();
    const sub = `google-${crypto.randomUUID()}`;
    const token = await idToken({
      sub,
      email,
      email_verified: true,
      name: 'Other',
      nonce: params.get('nonce'),
    });
    fakeTokenEndpoint(async () => Response.json({ id_token: token }));
    await callback(cookie, { state: params.get('state') ?? '', code: 'x' });
    const link = await env.DB.prepare('select user_id from user_identities where subject = ?')
      .bind(sub)
      .first<{ user_id: string }>();
    expect(link?.user_id).toBe(userId);
    const user = await env.DB.prepare('select display_name from users where id = ?')
      .bind(userId)
      .first();
    expect(user).toEqual({ display_name: 'Kept Name' });
  });

  const refusals: [string, (nonce: string) => Promise<string>, string][] = [
    [
      'an unverified email',
      (nonce) => idToken({ sub: 's1', email: 'a@b.co', email_verified: false, nonce }),
      'google_failed',
    ],
    [
      'a different nonce',
      () => idToken({ sub: 's2', email: 'a@b.co', email_verified: true, nonce: 'x'.repeat(43) }),
      'google_failed',
    ],
    [
      'a token for another app',
      (nonce) =>
        idToken(
          { sub: 's3', email: 'a@b.co', email_verified: true, nonce },
          { audience: 'other-app' },
        ),
      'google_failed',
    ],
    [
      'a token from another issuer',
      (nonce) =>
        idToken(
          { sub: 's4', email: 'a@b.co', email_verified: true, nonce },
          { issuer: 'https://evil.example' },
        ),
      'google_failed',
    ],
  ];
  for (const [name, makeToken, code] of refusals) {
    it(`refuses ${name}`, async () => {
      const { params, cookie } = await start();
      const token = await makeToken(params.get('nonce') ?? '');
      fakeTokenEndpoint(async () => Response.json({ id_token: token }));
      const { res, location } = await callback(cookie, {
        state: params.get('state') ?? '',
        code: 'x',
      });
      expect(location).toBe(`/login?sign_in_error=${code}`);
      expect(setCookie(res, SESSION)).toBeUndefined();
    });
  }

  it('refuses a callback without the matching flow cookie or state', async () => {
    const calls = fakeTokenEndpoint(async () => Response.json({}));
    const { params, cookie } = await start();
    const state = params.get('state') ?? '';
    expect((await callback('', { state, code: 'x' })).location).toBe(
      '/login?sign_in_error=google_expired',
    );
    expect((await callback(`${cookie}x`, { state, code: 'x' })).location).toBe(
      '/login?sign_in_error=google_expired',
    );
    expect((await callback(cookie, { state: `${state}x`, code: 'x' })).location).toBe(
      '/login?sign_in_error=google_expired',
    );
    expect((await callback(cookie, { state, error: 'access_denied' })).location).toBe(
      '/login?sign_in_error=google_cancelled',
    );
    expect(calls).toHaveLength(0);
  });

  it('reports a failed code exchange without signing in', async () => {
    const { params, cookie } = await start();
    fakeTokenEndpoint(async () => new Response('nope', { status: 400 }));
    const { res, location } = await callback(cookie, {
      state: params.get('state') ?? '',
      code: 'x',
    });
    expect(location).toBe('/login?sign_in_error=google_failed');
    expect(setCookie(res, SESSION)).toBeUndefined();
  });

  it('tells the app whether Google is set up, and answers 404 when it is not', async () => {
    const off = {
      GOOGLE_LIMITER: allow,
      GOOGLE_CLIENT_ID: undefined,
      GOOGLE_CLIENT_SECRET: undefined,
    };
    expect(await (await callWith({}, '/api/auth/methods')).json()).toEqual({
      google: true,
      googleClientId: TEST_GOOGLE_CLIENT_ID,
    });
    expect(await (await callWith(off, '/api/auth/methods')).json()).toEqual({
      google: false,
      googleClientId: null,
    });
    expect((await callWith(off, '/api/auth/google/start')).status).toBe(404);
  });

  it('only returns to paths on this site', () => {
    expect(safeReturnPath('/schools/1?tab=a')).toBe('/schools/1?tab=a');
    for (const bad of [
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      'schools',
      undefined,
    ]) {
      expect(safeReturnPath(bad)).toBe('/app');
    }
  });
});
