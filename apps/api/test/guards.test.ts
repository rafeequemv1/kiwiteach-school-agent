import {
  createExecutionContext,
  createScheduledController,
  waitOnExecutionContext,
} from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { sha256Hex } from '../src/auth/crypto';
import type { Bindings } from '../src/env';
import worker from '../src/index';
import { callWith, type ErrorJson, seed, sessionFor } from './support';

const limiter = (limit: RateLimit['limit']): RateLimit => ({ limit });

async function errorOf(res: Response) {
  return { status: res.status, headers: res.headers, body: (await res.json()) as ErrorJson };
}

describe('rate limiting', () => {
  it('counts requests per user, not per IP', async () => {
    const keys: string[] = [];
    const RATE_LIMITER = limiter(async ({ key }) => {
      keys.push(key);
      return { success: true };
    });
    await callWith({ RATE_LIMITER }, '/api/me', { session: await sessionFor(seed.users.aOwner) });
    expect(keys).toEqual([`user:${seed.users.aOwner}`]);
  });

  it('answers 429 with Retry-After once the limit is reached', async () => {
    const RATE_LIMITER = limiter(async () => ({ success: false }));
    const session = await sessionFor(seed.users.aOwner);
    const res = await errorOf(await callWith({ RATE_LIMITER }, '/api/me', { session }));
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe('60');
    expect(res.body.error.code).toBe('rate_limited');
  });

  it('fails closed when the limiter itself fails', async () => {
    const RATE_LIMITER = limiter(async () => {
      throw new Error('limiter down');
    });
    const session = await sessionFor(seed.users.aOwner);
    const res = await errorOf(await callWith({ RATE_LIMITER }, '/api/me', { session }));
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('rate_limiter_unavailable');
  });
});

describe('settings', () => {
  const production: Partial<Bindings> = {
    APP_ENV: 'production',
    APP_URL: 'https://kiwiteach.com',
    GOOGLE_JWKS_JSON: undefined,
  };
  const status = async (overrides: Partial<Bindings>) =>
    (await callWith(overrides, '/api/health')).status;

  it('runs with valid production settings', async () => {
    expect(await status(production)).toBe(200);
  });

  it('turns Google sign-in off, not the app, with half of the Google settings', async () => {
    expect(await status({ GOOGLE_CLIENT_SECRET: undefined })).toBe(200);
    const methods = await callWith({ GOOGLE_CLIENT_SECRET: undefined }, '/api/auth/methods');
    expect(await methods.json()).toMatchObject({ google: false });
  });

  it('refuses unsafe or incomplete settings', async () => {
    const bad: [string, Partial<Bindings>][] = [
      ['test keys in production', { ...production, GOOGLE_JWKS_JSON: env.GOOGLE_JWKS_JSON }],
      ['http in production', { ...production, APP_URL: 'http://kiwiteach.com' }],
      ['a short secret', { AUTH_SECRET: 'too-short' }],
      ['an unknown environment', { APP_ENV: 'staging' }],
      ['a bad sender', { EMAIL_FROM: 'not-an-email' }],
    ];
    for (const [name, overrides] of bad) {
      const res = await errorOf(await callWith(overrides, '/api/health'));
      expect(res.status, name).toBe(500);
      expect(res.body.error.code).toBe('server_misconfigured');
    }
  });
});

describe('daily cleanup', () => {
  it('deletes ended sessions and old sign-in codes, and keeps the rest', async () => {
    const live = await sessionFor(seed.users.bStudent, 3600);
    const ended = await sessionFor(seed.users.bStudent, -10);
    const today = new Date().toISOString().slice(0, 10);
    await env.DB.batch([
      env.DB.prepare(
        `insert into email_codes (email, code_hash, expires_at, send_day) values
         ('old@x.test', ?, 0, '2020-01-01'), ('today@x.test', ?, 0, ?)`,
      ).bind('a'.repeat(64), 'b'.repeat(64), today),
    ]);
    const ctx = createExecutionContext();
    await worker.scheduled(createScheduledController(), env, ctx);
    await waitOnExecutionContext(ctx);
    const has = async (token: string) =>
      (await env.DB.prepare('select 1 from sessions where token_hash = ?')
        .bind(await sha256Hex(token))
        .first()) !== null;
    expect(await has(live)).toBe(true);
    expect(await has(ended)).toBe(false);
    const { results } = await env.DB.prepare(
      `select email from email_codes where email like '%@x.test' order by email`,
    ).all<{ email: string }>();
    expect(results.map((r) => r.email)).toEqual(['today@x.test']);
  });
});
