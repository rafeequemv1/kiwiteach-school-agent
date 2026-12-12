import { env } from 'cloudflare:workers';
import { type ChatEvent, effectivePermissions, type MeResponse } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { toolSpecsFor } from '../src/ai/tools';
import { forgetCustomGrants } from '../src/lib/tenant';
import { call, callAs, seed, sessionFor } from './support';

/** Custom role grants reach the AI chat's tools and the app's /me, as they reach every route. */

const school = seed.schoolA;
const helper = crypto.randomUUID();
const role = crypto.randomUUID();

beforeAll(async () => {
  await sessionFor(helper);
  await env.DB.batch([
    env.DB.prepare(
      'update ai_budgets set monthly_limit_micros = 50000000 where school_id = ?',
    ).bind(school),
    env.DB.prepare(
      "insert into memberships (school_id, user_id, role, status) values (?, ?, 'student', 'active')",
    ).bind(school, helper),
    env.DB.prepare("insert into custom_roles (id, name) values (?, 'Chat helper')").bind(role),
    env.DB.prepare(
      "insert into custom_role_grants (role_id, permission) values (?, 'ai.use'), (?, 'tests.write')",
    ).bind(role, role),
    env.DB.prepare('insert into user_custom_roles (user_id, role_id) values (?, ?)').bind(
      helper,
      role,
    ),
  ]);
  forgetCustomGrants();
});

const names = (perms: Parameters<typeof effectivePermissions>[1], r = 'student') =>
  toolSpecsFor(new Set(effectivePermissions(r, perms))).map((s) => s.name);

describe('tools offered by permission', () => {
  it('offers no bank tools to a custom role without questions.read', () => {
    const offered = names(['ai.use', 'tests.write']);
    expect(offered).not.toContain('search_questions');
    expect(offered).not.toContain('list_chapters');
    expect(offered).toContain('list_class_tests');
  });

  it('offers a teacher every tool but the admin-only ones, and nothing without grants', () => {
    const teacher = names([], 'teacher');
    expect(teacher).toContain('search_questions');
    expect(teacher).not.toContain('cancel_online_exam');
    expect(names([], 'owner')).toContain('cancel_online_exam');
    expect(names([])).toEqual([]);
  });

  it('applies to the file tools as to every other', () => {
    const chatOnly = names(['ai.use']);
    expect(chatOnly).toContain('draft_questions_from_file');
    expect(chatOnly).not.toContain('save_questions_as_test');
    expect(names(['ai.use', 'tests.write'])).toContain('save_questions_as_test');
  });

  it('adds a tool a grant allows', () => {
    expect(names(['members.manage'], 'teacher')).toContain('cancel_online_exam');
  });
});

describe('a student with a custom chat role', () => {
  it('may chat and use the tools its grants allow, but is never offered bank tools', async () => {
    const res = await call(`/api/schools/${school}/chats/${crypto.randomUUID()}/ask`, {
      method: 'POST',
      body: { question: 'Tests and chapters [[tool:list_class_tests]] [[tool:list_chapters]]' },
      session: await sessionFor(helper),
    });
    expect(res.status).toBe(200);
    const events = (await res.text())
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l) as ChatEvent);
    const steps = events.flatMap((e) => (e.type === 'step_done' ? [e.step] : []));
    // The fake model only calls tools it is offered: list_chapters never is.
    expect(steps.map((s) => s.name)).toEqual(['list_class_tests']);
    expect(steps[0]?.ok).toBe(true);
  });

  it('sees its effective permissions in /me', async () => {
    const me = await callAs<z.infer<typeof MeResponse>>(helper, '/api/me');
    const here = me.body.schools.find((s) => s.id === school);
    expect(here?.role).toBe('student');
    expect(here?.permissions).toContain('tests.write');
    expect(here?.permissions).toContain('ai.use');
    expect(here?.permissions).not.toContain('questions.read');
  });
});
