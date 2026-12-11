import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import type { Bindings } from '../src/env';
import { ipBucket } from '../src/middleware/rate-limit';
import { type CallOptions, callWith, type ErrorJson, setCookie } from './support';

interface Sent {
  to: string;
  subject: string;
  text?: string;
  from: { email: string };
}

const allow: RateLimit = { limit: async () => ({ success: true }) };

function fakeEnv(options: { failSend?: boolean } = {}) {
  const sent: Sent[] = [];
  const EMAIL = {
    send: async (message: unknown) => {
      if (options.failSend) throw new Error('email service down');
      sent.push(message as Sent);
      return { messageId: 'test' };
    },
  } as unknown as SendEmail;
  const overrides: Partial<Bindings> = {
    EMAIL,
    AUTH_LIMITER: allow,
    EMAIL_START_LIMITER: allow,
    EMAIL_VERIFY_LIMITER: allow,
  };
  return { sent, overrides };
}

const codeIn = (mail: Sent | undefined) => /(\d{6})/.exec(mail?.subject ?? '')?.[1] ?? '';

const post = (overrides: Partial<Bindings>, path: string, body: unknown, extra: CallOptions = {}) =>
  callWith(overrides, path, { method: 'POST', body, ...extra });

const uniqueEmail = () => `Teacher.${crypto.randomUUID().slice(0, 8)}@Example.TEST `;

describe('email sign-in codes', () => {
  it('emails a 6-digit code and signs in with it', async () => {
    const { sent, overrides } = fakeEnv();
    const typed = uniqueEmail();
    const email = typed.trim().toLowerCase();
    const start = await post(overrides, '/api/auth/email/start', { email: typed });
    expect(start.status).toBe(202);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.to).toBe(email);
    expect(sent[0]?.from.email).toBe('login@kiwiteach.com');
    expect(sent[0]?.text).toContain(codeIn(sent[0]));

    const verify = await post(overrides, '/api/auth/email/verify', {
      email,
      code: codeIn(sent[0]),
    });
    expect(verify.status).toBe(200);
    const body = (await verify.json()) as { user: { id: string; email: string } };
    expect(body.user.email).toBe(email);
    const token = setCookie(verify, '__Host-kt_session');
    expect(token).toBeTruthy();

    const me = await callWith({}, '/api/me', { headers: { cookie: `__Host-kt_session=${token}` } });
    expect(me.status).toBe(200);
    expect(((await me.json()) as { user: { id: string } }).user.id).toBe(body.user.id);
  });

  it('never stores the code itself', async () => {
    const { sent, overrides } = fakeEnv();
    const email = uniqueEmail().trim().toLowerCase();
    await post(overrides, '/api/auth/email/start', { email });
    const row = await env.DB.prepare('select code_hash from email_codes where email = ?')
      .bind(email)
      .first<{ code_hash: string }>();
    expect(row?.code_hash).toHaveLength(64);
    expect(row?.code_hash).not.toContain(codeIn(sent[0]));
  });

  it('allows 5 wrong guesses, then refuses even the right code', async () => {
    const { sent, overrides } = fakeEnv();
    const email = uniqueEmail().trim().toLowerCase();
    await post(overrides, '/api/auth/email/start', { email });
    const right = codeIn(sent[0]);
    const wrong = right === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) {
      const res = await post(overrides, '/api/auth/email/verify', { email, code: wrong });
      expect(res.status).toBe(400);
      expect(((await res.json()) as ErrorJson).error.code).toBe('code_invalid');
    }
    const res = await post(overrides, '/api/auth/email/verify', { email, code: right });
    expect(res.status).toBe(400);
  });

  it('accepts a code only once, and only for its own email', async () => {
    const { sent, overrides } = fakeEnv();
    const email = uniqueEmail().trim().toLowerCase();
    await post(overrides, '/api/auth/email/start', { email });
    const code = codeIn(sent[0]);
    const other = uniqueEmail().trim().toLowerCase();
    expect((await post(overrides, '/api/auth/email/verify', { email: other, code })).status).toBe(
      400,
    );
    expect((await post(overrides, '/api/auth/email/verify', { email, code })).status).toBe(200);
    expect((await post(overrides, '/api/auth/email/verify', { email, code })).status).toBe(400);
  });

  it('waits 30 seconds between codes and allows 10 a day', async () => {
    const { sent, overrides } = fakeEnv();
    const email = uniqueEmail().trim().toLowerCase();
    expect((await post(overrides, '/api/auth/email/start', { email })).status).toBe(202);
    const again = await post(overrides, '/api/auth/email/start', { email });
    expect(again.status).toBe(429);
    expect(((await again.json()) as ErrorJson).error.code).toBe('code_rate_limited');
    expect(sent).toHaveLength(1);

    const backdate = () =>
      env.DB.prepare('update email_codes set created_at = created_at - 60 where email = ?')
        .bind(email)
        .run();
    for (let i = 2; i <= 10; i++) {
      await backdate();
      expect((await post(overrides, '/api/auth/email/start', { email })).status, `send ${i}`).toBe(
        202,
      );
    }
    await backdate();
    expect((await post(overrides, '/api/auth/email/start', { email })).status).toBe(429);
    expect(sent).toHaveLength(10);
    // Only the latest code works.
    const first = codeIn(sent[0]);
    const last = codeIn(sent[9]);
    if (first !== last) {
      expect((await post(overrides, '/api/auth/email/verify', { email, code: first })).status).toBe(
        400,
      );
    }
    expect((await post(overrides, '/api/auth/email/verify', { email, code: last })).status).toBe(
      200,
    );
  });

  it('answers 503 when the email cannot be sent, and the unsent code never works', async () => {
    const failing = fakeEnv({ failSend: true });
    const email = uniqueEmail().trim().toLowerCase();
    const res = await post(failing.overrides, '/api/auth/email/start', { email });
    expect(res.status).toBe(503);
    expect(((await res.json()) as ErrorJson).error.code).toBe('email_unavailable');
    const row = await env.DB.prepare('select expires_at from email_codes where email = ?')
      .bind(email)
      .first<{ expires_at: number }>();
    expect(row?.expires_at).toBe(0);
    // And the person can try again straight away.
    const working = fakeEnv();
    expect((await post(working.overrides, '/api/auth/email/start', { email })).status).toBe(202);
  });

  it('validates input', async () => {
    const { overrides } = fakeEnv();
    for (const body of [{ email: 'not-an-email' }, { email: `${'a'.repeat(250)}@x.co` }, {}]) {
      expect((await post(overrides, '/api/auth/email/start', body)).status).toBe(400);
    }
    for (const code of ['12345', '1234567', 'abcdef', '']) {
      const res = await post(overrides, '/api/auth/email/verify', { email: 'a@b.co', code });
      expect(res.status, code).toBe(400);
    }
  });

  it('puts a loose ceiling on sign-in requests per IP address', async () => {
    const keys: string[] = [];
    const AUTH_LIMITER: RateLimit = {
      limit: async ({ key }) => {
        keys.push(key);
        return { success: false };
      },
    };
    const { sent, overrides } = fakeEnv();
    const res = await post(
      { ...overrides, AUTH_LIMITER },
      '/api/auth/email/start',
      { email: 'a@b.co' },
      {
        headers: { 'cf-connecting-ip': '203.0.113.7' },
      },
    );
    expect(res.status).toBe(429);
    expect(keys).toEqual(['ip:203.0.113.7']);
    expect(sent).toHaveLength(0);
  });

  it('limits each email address, keyed by a hash of it', async () => {
    const keys: string[] = [];
    const EMAIL_START_LIMITER: RateLimit = {
      limit: async ({ key }) => {
        keys.push(key);
        return { success: false };
      },
    };
    const { sent, overrides } = fakeEnv();
    const email = uniqueEmail();
    const res = await post({ ...overrides, EMAIL_START_LIMITER }, '/api/auth/email/start', {
      email,
    });
    expect(res.status).toBe(429);
    expect(((await res.json()) as ErrorJson).error.code).toBe('rate_limited');
    expect(sent).toHaveLength(0);
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(/^email:[0-9a-f]{64}$/);
    expect(keys[0]).not.toContain(email.trim().toLowerCase());
  });
});

/** With the real limiters from wrangler.jsonc (simulated locally by Miniflare). */
describe('sign-in from a school lab', () => {
  const EMAIL = { send: async () => ({ messageId: 'test' }) } as unknown as SendEmail;
  const lab = { headers: { 'cf-connecting-ip': '198.51.100.23' } };

  it('lets a whole class behind one address start sign-in within a minute', async () => {
    const statuses = await Promise.all(
      Array.from({ length: 40 }, async () => {
        const res = await post({ EMAIL }, '/api/auth/email/start', { email: uniqueEmail() }, lab);
        return res.status;
      }),
    );
    expect(statuses).toEqual(Array(40).fill(202));
  });

  it('refuses one address hammered with requests', async () => {
    const email = uniqueEmail();
    const codes: string[] = [];
    for (let i = 0; i < 8; i++) {
      const res = await post({ EMAIL }, '/api/auth/email/start', { email }, lab);
      codes.push(res.status === 202 ? 'sent' : ((await res.json()) as ErrorJson).error.code);
    }
    // One code is sent; the 30-second wait refuses the next ones, then the per-address limit.
    expect(codes[0]).toBe('sent');
    expect(codes.slice(1, 5)).toEqual(Array(4).fill('code_rate_limited'));
    expect(codes.slice(5)).toEqual(Array(3).fill('rate_limited'));
  });

  it('limits code guesses per address too', async () => {
    const email = uniqueEmail();
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      const res = await post({ EMAIL }, '/api/auth/email/verify', { email, code: '000000' }, lab);
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 10)).toEqual(Array(10).fill(400));
    expect(statuses.slice(10)).toEqual([429, 429]);
  });
});

describe('rate limit keys', () => {
  it('buckets IPv6 by /64 and keeps IPv4 whole', () => {
    expect(ipBucket('203.0.113.7')).toBe('203.0.113.7');
    expect(ipBucket('::ffff:203.0.113.7')).toBe('203.0.113.7');
    expect(ipBucket('2001:db8:0:1:aaaa::1')).toBe('2001:db8:0:1::/64');
    expect(ipBucket('2001:0DB8:0000:0001:bbbb:cccc:dddd:eeee')).toBe('2001:db8:0:1::/64');
    expect(ipBucket('2001:db8::1')).toBe('2001:db8:0:0::/64');
  });
});
