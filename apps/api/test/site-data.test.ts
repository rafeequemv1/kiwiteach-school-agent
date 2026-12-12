import { env } from 'cloudflare:workers';
import type { PublicPlansResponse, SignupAttributionResponse } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { cleanPiqoVisitorId } from '../src/auth/piqo';
import type { Bindings } from '../src/env';
import { call, callAs, callWith, sessionFor } from './support';

/** The pricing page's live plans, and Piqo signup attribution (migration 0076). */

const operator = crypto.randomUUID();
const stranger = crypto.randomUUID();
const allow: RateLimit = { limit: async () => ({ success: true }) };

beforeAll(async () => {
  await sessionFor(operator);
  await sessionFor(stranger);
  await env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'operator')")
    .bind(operator)
    .run();
});

describe('public plans', () => {
  it('serves the active tiers to anyone, cacheable, without retired ones', async () => {
    await env.DB.prepare("update plan_tiers set active = 0 where key = 'enterprise'").run();
    const res = await call('/api/public/plans');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('max-age=300');
    const body = (await res.json()) as z.infer<typeof PublicPlansResponse>;
    const keys = body.plans.map((p) => p.key);
    expect(keys).toContain('starter');
    expect(keys).not.toContain('enterprise');
    // Nothing admin-only (product ids, bank ids) leaves the server.
    expect(JSON.stringify(body)).not.toContain('product');
    await env.DB.prepare("update plan_tiers set active = 1 where key = 'enterprise'").run();
  });
});

describe('piqo signup attribution', () => {
  it('keeps only id-shaped visitor ids', () => {
    expect(cleanPiqoVisitorId('v_abc-123')).toBe('v_abc-123');
    expect(cleanPiqoVisitorId(' v%2Eabc ')).toBe('v.abc');
    expect(cleanPiqoVisitorId('<script>')).toBeNull();
    expect(cleanPiqoVisitorId('x'.repeat(200))).toBeNull();
    expect(cleanPiqoVisitorId(undefined)).toBeNull();
  });

  it('stores the piqo_visitor cookie on a new account only', async () => {
    let code = '';
    const EMAIL = {
      send: async (m: { subject: string }) => {
        code = /(\d{6})/.exec(m.subject)?.[1] ?? '';
        return { messageId: 't' };
      },
    } as unknown as SendEmail;
    const overrides: Partial<Bindings> = {
      EMAIL,
      AUTH_LIMITER: allow,
      EMAIL_START_LIMITER: allow,
      EMAIL_VERIFY_LIMITER: allow,
    };
    const email = `piqo-${crypto.randomUUID().slice(0, 8)}@example.test`;
    const signIn = async (visitor: string) => {
      // Allow a second code right away (the resend wait is not under test here).
      await env.DB.prepare('update email_codes set created_at = 0 where email = ?')
        .bind(email)
        .run();
      await callWith(overrides, '/api/auth/email/start', { method: 'POST', body: { email } });
      const res = await callWith(overrides, '/api/auth/email/verify', {
        method: 'POST',
        body: { email, code },
        headers: { cookie: `piqo_visitor=${visitor}` },
      });
      expect(res.status).toBe(200);
    };
    await signIn('visitor-first');
    await signIn('visitor-later');
    const row = await env.DB.prepare('select piqo_visitor_id from users where email = ?')
      .bind(email)
      .first<{ piqo_visitor_id: string | null }>();
    expect(row?.piqo_visitor_id).toBe('visitor-first');

    const list = await callAs<z.infer<typeof SignupAttributionResponse>>(
      operator,
      '/api/admin/signup-attribution',
    );
    expect(list.status).toBe(200);
    expect(list.body.signups.find((s) => s.email === email)?.piqoVisitorId).toBe('visitor-first');
  });

  it('is for operators only', async () => {
    expect((await callAs(stranger, '/api/admin/signup-attribution')).status).toBe(403);
    expect((await call('/api/admin/signup-attribution')).status).toBe(401);
  });
});
