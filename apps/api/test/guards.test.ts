import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app';
import type { Bindings } from '../src/env';
import { type ErrorJson, seed, tokenFor } from './support';

/** Calls the app with some bindings swapped out. */
async function callWith(overrides: Partial<Bindings>, path: string, token?: string) {
  const ctx = createExecutionContext();
  const headers = token ? { authorization: `Bearer ${token}` } : undefined;
  const request = new Request(`https://kiwiteach.test${path}`, { headers });
  const res = await app.fetch(request, { ...env, ...overrides }, ctx);
  await waitOnExecutionContext(ctx);
  return { status: res.status, headers: res.headers, body: (await res.json()) as ErrorJson };
}

const limiter = (limit: RateLimit['limit']): RateLimit => ({ limit });

describe('rate limiting', () => {
  it('counts requests per user, not per IP', async () => {
    const keys: string[] = [];
    const RATE_LIMITER = limiter(async ({ key }) => {
      keys.push(key);
      return { success: true };
    });
    await callWith({ RATE_LIMITER }, '/api/me', await tokenFor(seed.users.aOwner));
    expect(keys).toEqual([`user:${seed.users.aOwner}`]);
  });

  it('answers 429 with Retry-After once the limit is reached', async () => {
    const RATE_LIMITER = limiter(async () => ({ success: false }));
    const res = await callWith({ RATE_LIMITER }, '/api/me', await tokenFor(seed.users.aOwner));
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe('60');
    expect(res.body.error.code).toBe('rate_limited');
  });

  it('fails closed when the limiter itself fails', async () => {
    const RATE_LIMITER = limiter(async () => {
      throw new Error('limiter down');
    });
    const res = await callWith({ RATE_LIMITER }, '/api/me', await tokenFor(seed.users.aOwner));
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('rate_limiter_unavailable');
  });
});

describe('settings', () => {
  it('refuses to run in production with a test key set', async () => {
    const res = await callWith({ APP_ENV: 'production' }, '/api/health');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('server_misconfigured');
  });

  it('requires https for Supabase in production', async () => {
    const overrides = {
      APP_ENV: 'production',
      AUTH_JWKS_JSON: undefined,
      SUPABASE_URL: 'http://x.co',
    };
    expect((await callWith(overrides, '/api/health')).status).toBe(500);
  });

  it('rejects an unknown environment name', async () => {
    expect((await callWith({ APP_ENV: 'staging' }, '/api/health')).status).toBe(500);
  });
});
