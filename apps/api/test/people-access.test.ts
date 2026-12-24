import { env } from 'cloudflare:workers';
import type {
  AdminAccountsResponse,
  CustomRolesResponse,
  UserStatsResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import type { Bindings } from '../src/env';
import { call, callAs, callWith, type ErrorJson, seed, sessionFor } from './support';

/** Admin > Users and Roles & permissions: custom roles enforced, suspension. */

const u = seed.users;
const school = seed.schoolA;
const operator = crypto.randomUUID();
const outsider = crypto.randomUUID();

type Accounts = z.infer<typeof AdminAccountsResponse>;
type Roles = z.infer<typeof CustomRolesResponse>;

beforeAll(async () => {
  await sessionFor(operator);
  await sessionFor(outsider);
  await env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'operator')")
    .bind(operator)
    .run();
});

const members = (userId: string, schoolId = school) =>
  callAs<ErrorJson>(userId, `/api/schools/${schoolId}/members`);

async function newRole(name: string, permissions: string[]) {
  const created = await callAs<{ id: string }>(operator, '/api/admin/custom-roles', {
    method: 'POST',
    body: { name, description: null },
  });
  expect(created.status).toBe(200);
  const id = created.body.id;
  const grants = await callAs(operator, `/api/admin/custom-roles/${id}/grants`, {
    method: 'PATCH',
    body: { permissions },
  });
  expect(grants.status).toBe(200);
  return id;
}

const assign = (userId: string, roleId: string | null, actor = operator) =>
  callAs<ErrorJson>(actor, `/api/admin/accounts/${userId}/custom-role`, {
    method: 'PATCH',
    body: { roleId },
  });

describe('operator only', () => {
  it('refuses the people routes to everyone else', async () => {
    const calls: [string, string, unknown?][] = [
      ['GET', '/api/admin/accounts'],
      ['GET', '/api/admin/user-stats'],
      ['GET', '/api/admin/onboarding'],
      ['GET', '/api/admin/exam-syllabuses'],
      ['GET', '/api/admin/custom-roles'],
      ['POST', '/api/admin/custom-roles', { name: 'X', description: null }],
      ['PATCH', `/api/admin/accounts/${u.aStudent}/suspension`, { suspended: true }],
      ['PATCH', `/api/admin/accounts/${u.aStudent}/custom-role`, { roleId: null }],
      ['GET', '/api/admin/businesses'],
      ['GET', `/api/admin/schools/${school}/detail`],
      ['GET', '/api/admin/plan-tiers'],
    ];
    for (const [method, path, body] of calls) {
      const res = await callAs<ErrorJson>(u.aOwner, path, { method, body });
      expect(res.status, `${method} ${path}`).toBe(403);
    }
  });
});

describe('users page', () => {
  it('counts signups per India day, without demo accounts, and filters by type', async () => {
    const stats = async () =>
      (await callAs<UserStatsResponse>(operator, '/api/admin/user-stats')).body;
    const before = await stats();
    const now = Math.floor(Date.now() / 1000);
    const add = (at: number, type: string, demo: number | null) => {
      const id = crypto.randomUUID();
      const host = demo ? 'demo.kiwiteach.invalid' : 'example.com';
      return env.DB.prepare(
        'insert into users (id, email, account_type, created_at, demo_expires_at) values (?, ?, ?, ?, ?)',
      ).bind(id, `${id}@${host}`, type, at, demo);
    };
    // 18:30 UTC is midnight in India: one second apart, two different days.
    const midnight = Math.floor((now + 19_800) / 86_400) * 86_400 - 19_800;
    await env.DB.batch([
      add(midnight, 'teacher', null),
      add(midnight - 1, 'student', null),
      add(midnight, 'teacher', now + 3600),
    ]);
    const after = await stats();
    expect(after.days).toHaveLength(90);
    const gained = after.days.map((d, i) => d.count - (before.days[i]?.count ?? 0));
    expect(gained.slice(-2)).toEqual([1, 1]);
    expect(gained.reduce((a, b) => a + b, 0)).toBe(2);
    expect(after.total - before.total).toBe(2);
    expect(after.teachers - before.teachers).toBe(1);
    expect(after.activeWeek).toBeGreaterThan(0);
    const { body } = await callAs<Accounts>(operator, '/api/admin/accounts?filter=student');
    expect(body.accounts.length).toBeGreaterThan(0);
    expect(body.accounts.every((a) => a.accountType === 'student')).toBe(true);
  });
});

describe('custom roles', () => {
  it('grants a permission the school role lacks, and takes it back', async () => {
    expect((await members(u.aStudent)).status).toBe(403);
    const roleId = await newRole('Student lead', ['members.read']);
    expect((await assign(u.aStudent, roleId)).status).toBe(200);
    expect((await members(u.aStudent)).status).toBe(200);

    // Still a member-only check: a grant never opens a school the person is not in.
    expect((await assign(outsider, roleId)).status).toBe(200);
    expect((await members(outsider)).status).toBe(404);

    // Removing the grant from the role ends it at once in this isolate.
    await callAs(operator, `/api/admin/custom-roles/${roleId}/grants`, {
      method: 'PATCH',
      body: { permissions: [] },
    });
    expect((await members(u.aStudent)).status).toBe(403);
  });

  it('ends the grant when the role is unassigned or deleted', async () => {
    const roleId = await newRole('Auditor', ['members.read', 'audit.read']);
    await assign(u.bStudent, roleId);
    expect((await members(u.bStudent, seed.schoolB)).status).toBe(200);
    await assign(u.bStudent, null);
    expect((await members(u.bStudent, seed.schoolB)).status).toBe(403);

    await assign(u.bStudent, roleId);
    const listed = await callAs<Roles>(operator, '/api/admin/custom-roles');
    const role = listed.body.roles.find((r) => r.id === roleId);
    expect(role).toMatchObject({ name: 'Auditor', members: 1 });
    expect(role?.permissions.sort()).toEqual(['audit.read', 'members.read']);
    const del = await callAs(operator, `/api/admin/custom-roles/${roleId}`, { method: 'DELETE' });
    expect(del.status).toBe(200);
    expect((await members(u.bStudent, seed.schoolB)).status).toBe(403);
  });

  it('refuses unknown permissions and duplicate names', async () => {
    const roleId = await newRole('Unique name', []);
    const bad = await callAs<ErrorJson>(operator, `/api/admin/custom-roles/${roleId}/grants`, {
      method: 'PATCH',
      body: { permissions: ['school.delete_everything'] },
    });
    expect(bad.status).toBe(400);
    const dup = await callAs<ErrorJson>(operator, '/api/admin/custom-roles', {
      method: 'POST',
      body: { name: 'Unique name', description: null },
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('role_name_taken');
  });
});

describe('accounts', () => {
  it('lists every account with schools, roles and sign-in method, paged', async () => {
    const res = await callAs<Accounts>(operator, `/api/admin/accounts?q=${u.both.slice(0, 8)}`);
    expect(res.status).toBe(200);
    const both = res.body.accounts.find((a) => a.id === u.both);
    expect(both?.schools.map((s) => s.role).sort()).toEqual(['student', 'teacher']);
    expect(both?.signIn).toEqual(['email']);

    const all = await callAs<Accounts>(operator, '/api/admin/accounts');
    expect(all.body.total).toBeGreaterThanOrEqual(9);
    const staff = await callAs<Accounts>(operator, '/api/admin/accounts?filter=staff');
    expect(staff.body.accounts.map((a) => a.id)).toContain(operator);
    expect(staff.body.accounts.every((a) => a.platformRoles.length > 0)).toBe(true);
  });

  it('shows the exam a student chose and what a teacher teaches', async () => {
    const ask = (id: string, body: unknown) =>
      callAs(id, '/api/me/onboarding', { method: 'POST', body });
    const [student, teacher] = [crypto.randomUUID(), crypto.randomUUID()];
    for (const id of [student, teacher]) await sessionFor(id);
    await ask(student, { accountType: 'student', exams: ['iiser', 'neet'], targetYear: 2027 });
    await ask(teacher, { accountType: 'teacher', classes: ['11', '12'], subjects: ['physics'] });
    const { body } = await callAs<Accounts>(operator, '/api/admin/accounts');
    const of = (id: string) => body.accounts.find((a) => a.id === id);
    expect(of(student)?.accountType).toBe('student');
    expect(of(student)?.answers).toMatchObject({ exams: ['iiser', 'neet'], targetYear: 2027 });
    expect(of(teacher)?.accountType).toBe('teacher');
    expect(of(teacher)?.answers).toMatchObject({ classes: ['11', '12'], subjects: ['physics'] });
    expect(of(operator)?.answers ?? null).toBeNull();
  });

  it('suspends: sessions end, sign-in is refused, and it can be lifted', async () => {
    const target = crypto.randomUUID();
    const token = await sessionFor(target);
    expect((await call('/api/me', { session: token })).status).toBe(200);
    const res = await callAs(operator, `/api/admin/accounts/${target}/suspension`, {
      method: 'PATCH',
      body: { suspended: true, reason: 'Spam' },
    });
    expect(res.status).toBe(200);
    expect((await call('/api/me', { session: token })).status).toBe(401);
    const sessions = await env.DB.prepare('select count(*) as n from sessions where user_id = ?')
      .bind(target)
      .first<{ n: number }>();
    expect(sessions?.n).toBe(0);

    // A session created behind the API's back (or surviving a race) is refused too.
    const late = crypto.randomUUID();
    await sessionFor(late);
    await env.DB.prepare('insert into user_suspensions (user_id) values (?)').bind(late).run();
    const refused = await callAs<ErrorJson>(late, '/api/me');
    expect(refused.status).toBe(401);
    expect(refused.body.error.code).toBe('account_suspended');

    const listed = await callAs<Accounts>(operator, '/api/admin/accounts?filter=suspended');
    expect(listed.body.accounts.find((a) => a.id === target)?.suspendReason).toBe('Spam');

    await callAs(operator, `/api/admin/accounts/${target}/suspension`, {
      method: 'PATCH',
      body: { suspended: false },
    });
    const fresh = await sessionFor(target, 3599);
    expect((await call('/api/me', { session: fresh })).status).toBe(200);
  });

  it('will not suspend the operator themselves', async () => {
    const res = await callAs<ErrorJson>(operator, `/api/admin/accounts/${operator}/suspension`, {
      method: 'PATCH',
      body: { suspended: true },
    });
    expect(res.status).toBe(409);
  });
});

describe('suspended sign-in', () => {
  it('refuses an email code sign-in for a suspended account', async () => {
    const allow: RateLimit = { limit: async () => ({ success: true }) };
    const sent: { subject: string }[] = [];
    const overrides: Partial<Bindings> = {
      EMAIL: {
        send: async (m: unknown) => {
          sent.push(m as { subject: string });
          return { messageId: 'test' };
        },
      } as unknown as SendEmail,
      AUTH_LIMITER: allow,
      EMAIL_START_LIMITER: allow,
      EMAIL_VERIFY_LIMITER: allow,
    };
    const id = crypto.randomUUID();
    const email = `suspended-${id.slice(0, 8)}@example.test`;
    await env.DB.batch([
      env.DB.prepare('insert into users (id, email) values (?, ?)').bind(id, email),
      env.DB.prepare('insert into user_suspensions (user_id) values (?)').bind(id),
    ]);
    const post = (path: string, body: unknown) =>
      callWith(overrides, path, { method: 'POST', body });
    await post('/api/auth/email/start', { email });
    const code = /(\d{6})/.exec(sent[0]?.subject ?? '')?.[1] ?? '';
    const verify = await post('/api/auth/email/verify', { email, code });
    expect(verify.status).toBe(403);
    expect(((await verify.json()) as ErrorJson).error.code).toBe('account_suspended');
  });
});
