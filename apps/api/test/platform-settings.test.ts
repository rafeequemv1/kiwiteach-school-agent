import { env } from 'cloudflare:workers';
import type { AiModelsResponse, PlatformAuditResponse } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { DEFAULT_AGENT_MODEL, DEFAULT_MODEL } from '../src/ai/model';
import { call, callAs, type ErrorJson, seed, sessionFor } from './support';

/** KiwiTeach's AI models and staff roles (decision 0021); branding routes are gone (0026). */

const u = seed.users;
const school = seed.schoolA;
const operator = crypto.randomUUID();
const roles = (actor: string, userId: string, body: string[]) =>
  callAs<ErrorJson>(actor, `/api/admin/users/${userId}/roles`, {
    method: 'PATCH',
    body: { roles: body },
  });

beforeAll(async () => {
  await sessionFor(operator);
  await env.DB.batch([
    env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'operator')").bind(
      operator,
    ),
    env.DB.prepare(
      'update ai_budgets set monthly_limit_micros = 50000000 where school_id = ?',
    ).bind(school),
  ]);
});

describe('operator only', () => {
  it('refuses every platform settings route to non-operators', async () => {
    const reviewer = crypto.randomUUID();
    await sessionFor(reviewer);
    await env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'reviewer')")
      .bind(reviewer)
      .run();
    const calls: [string, string, unknown?][] = [
      ['GET', '/api/admin/platform/ai-models'],
      ['PATCH', '/api/admin/platform/ai-models', { slot: 'chat', model: DEFAULT_MODEL }],
      ['GET', '/api/admin/platform/audit'],
      ['PATCH', `/api/admin/users/${u.aTeacher}/roles`, { roles: ['reviewer'] }],
    ];
    for (const who of [u.aOwner, reviewer]) {
      for (const [method, path, body] of calls) {
        const res = await callAs(who, path, { method, body });
        expect(res.status, `${method} ${path}`).toBe(403);
      }
    }
  });
});

describe('platform branding (removed)', () => {
  it('no longer serves or saves branding', async () => {
    expect((await call('/api/public/platform-branding')).status).toBe(404);
    const save = await callAs(operator, '/api/admin/platform/branding', {
      method: 'PATCH',
      body: { name: 'X' },
    });
    expect(save.status).toBe(404);
  });
});

describe('AI models', () => {
  it('lists priced models and picks one from the allowlist only', async () => {
    const list = await callAs<z.infer<typeof AiModelsResponse>>(
      operator,
      '/api/admin/platform/ai-models',
    );
    expect(list.body.options.map((o) => o.id)).toContain(DEFAULT_MODEL);
    expect(list.body.options.map((o) => o.id)).not.toContain('demo');
    expect(list.body.slots.find((s) => s.slot === 'chat')).toMatchObject({
      chosen: null,
      effective: DEFAULT_MODEL,
    });

    const pick = (slot: string, model: string | null) =>
      callAs<ErrorJson>(operator, '/api/admin/platform/ai-models', {
        method: 'PATCH',
        body: { slot, model },
      });
    expect((await pick('chat', '@cf/some/unpriced-model')).body.error.code).toBe(
      'model_not_allowed',
    );
    expect((await pick('assist', 'demo')).body.error.code).toBe('model_not_allowed');
    const qwen = '@cf/qwen/qwen3-30b-a3b-fp8';
    expect((await pick('chat', qwen)).status).toBe(200);
    const after = await callAs<z.infer<typeof AiModelsResponse>>(
      operator,
      '/api/admin/platform/ai-models',
    );
    expect(after.body.slots.find((s) => s.slot === 'chat')).toMatchObject({
      chosen: qwen,
      effective: qwen,
    });
    expect((await pick('chat', null)).status).toBe(200);
  });

  it('keeps a separate agent slot: tool callers only, its own fallback', async () => {
    const pick = (slot: string, model: string | null) =>
      callAs<ErrorJson>(operator, '/api/admin/platform/ai-models', {
        method: 'PATCH',
        body: { slot, model },
      });
    const list = await callAs<z.infer<typeof AiModelsResponse>>(
      operator,
      '/api/admin/platform/ai-models',
    );
    expect(list.body.slots.map((s) => s.slot)).toEqual(['chat', 'agent', 'assist']);
    expect(list.body.slots.find((s) => s.slot === 'agent')).toMatchObject({
      chosen: null,
      effective: DEFAULT_AGENT_MODEL,
      fallback: DEFAULT_AGENT_MODEL,
    });
    const oss = '@cf/openai/gpt-oss-120b';
    // gpt-oss calls tools but does not stream here: the agent may use it, the chat may not.
    expect((await pick('chat', oss)).body.error.code).toBe('model_not_allowed');
    expect((await pick('agent', oss)).status).toBe(200);
    const after = await callAs<z.infer<typeof AiModelsResponse>>(
      operator,
      '/api/admin/platform/ai-models',
    );
    expect(after.body.slots.find((s) => s.slot === 'agent')).toMatchObject({
      chosen: oss,
      effective: oss,
    });
    expect(after.body.slots.find((s) => s.slot === 'chat')?.effective).toBe(DEFAULT_MODEL);
    expect((await pick('agent', null)).status).toBe(200);
  });
});

describe('platform roles', () => {
  it('keeps the last operator and audits every change', async () => {
    expect((await roles(operator, operator, ['reviewer'])).body.error.code).toBe('last_operator');
    const second = u.bTeacher;
    expect((await roles(operator, second, ['operator'])).status).toBe(200);
    // With another operator, an operator may step down.
    expect((await roles(operator, operator, [])).status).toBe(200);
    expect((await roles(second, second, [])).body.error.code).toBe('last_operator');
    const me = await callAs<{ platformRoles: string[] }>(second, '/api/me');
    expect(me.body.platformRoles).toEqual(['operator']);
    const audit = await callAs<z.infer<typeof PlatformAuditResponse>>(
      second,
      '/api/admin/platform/audit',
    );
    const actions = audit.body.entries.map((e) => e.action);
    expect(actions).toContain('platform.roles');
    expect(actions).toContain('platform.ai_model');
  });
});
