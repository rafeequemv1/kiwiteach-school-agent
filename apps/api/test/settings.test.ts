import { env } from 'cloudflare:workers';
import type {
  AdminCollectionsResponse,
  AdminSchoolsResponse,
  AdminUsersResponse,
  AiUsageResponse,
  CodeLookupResponse,
  StaffCodeResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { call, callAs, type ErrorJson, onPlan, seed, sessionFor } from './support';

// Seats and features beyond the default plan (billing/limits.ts).
beforeAll(async () => {
  await onPlan(seed.schoolA);
  await onPlan(seed.schoolB);
});

/** Settings (profile, a school's members and staff code, AI use) and the operator admin pages. */

const u = seed.users;
const school = seed.schoolA;
const id = () => crypto.randomUUID();

async function join(userId: string, role: string) {
  await sessionFor(userId);
  await env.DB.prepare('insert into memberships (school_id, user_id, role) values (?, ?, ?)')
    .bind(school, userId, role)
    .run();
}

const roleOf = async (userId: string) =>
  (
    await env.DB.prepare('select role from memberships where school_id = ? and user_id = ?')
      .bind(school, userId)
      .first<{ role: string }>()
  )?.role;

describe('profile', () => {
  it('changes the display name', async () => {
    const res = await callAs(u.aTeacher, '/api/me', {
      method: 'PATCH',
      body: { displayName: '  Asha Rao ' },
    });
    expect(res.status).toBe(200);
    const me = await callAs<{ user: { displayName: string } }>(u.aTeacher, '/api/me');
    expect(me.body.user.displayName).toBe('Asha Rao');
  });

  it('signs out other devices but keeps this one', async () => {
    const userId = id();
    const other = await sessionFor(userId, 3601);
    const mine = await sessionFor(userId, 3602);
    const res = await call('/api/me/sign-out-others', { method: 'POST', session: mine });
    expect(await res.json()).toEqual({ ended: 1 });
    expect((await call('/api/me', { session: other })).status).toBe(401);
    expect((await call('/api/me', { session: mine })).status).toBe(200);
  });
});

describe('school settings', () => {
  it('lets only the owner rename the school', async () => {
    const path = `/api/schools/${school}`;
    const body = { name: 'Alpha Senior School' };
    expect((await callAs(u.aTeacher, path, { method: 'PATCH', body })).status).toBe(403);
    expect((await callAs(u.aOwner, path, { method: 'PATCH', body })).status).toBe(200);
    const got = await callAs<{ school: { name: string } }>(u.aTeacher, path);
    expect(got.body.school.name).toBe('Alpha Senior School');
  });

  it('keeps admins to the owner and the owner out of reach', async () => {
    const admin = id();
    const teacher = id();
    await join(admin, 'admin');
    await join(teacher, 'teacher');
    const member = (userId: string) => `/api/schools/${school}/members/${userId}`;
    const patch = (actor: string, target: string, role: string) =>
      callAs<ErrorJson>(actor, member(target), { method: 'PATCH', body: { role } });

    expect((await patch(u.aTeacher, teacher, 'student')).status).toBe(403);
    expect((await patch(admin, teacher, 'admin')).body.error.code).toBe('owner_only');
    expect((await patch(admin, u.aOwner, 'teacher')).body.error.code).toBe('owner_fixed');
    expect((await patch(admin, teacher, 'student')).status).toBe(200);
    expect(await roleOf(teacher)).toBe('student');
    expect((await patch(u.aOwner, teacher, 'admin')).status).toBe(200);
    expect((await callAs(admin, member(teacher), { method: 'DELETE' })).status).toBe(403);
    expect((await callAs(u.aOwner, member(teacher), { method: 'DELETE' })).status).toBe(200);
    expect(await roleOf(teacher)).toBeUndefined();
    // Other schools' people are not found.
    expect((await patch(u.aOwner, u.bTeacher, 'student')).status).toBe(404);
  });

  it('lets members leave, but not the owner', async () => {
    const leaver = id();
    await join(leaver, 'teacher');
    const path = `/api/schools/${school}/leave`;
    expect((await callAs(leaver, path, { method: 'POST' })).status).toBe(200);
    expect(await roleOf(leaver)).toBeUndefined();
    const owner = await callAs<ErrorJson>(u.aOwner, path, { method: 'POST' });
    expect(owner.body.error.code).toBe('owner_cannot_leave');
  });

  it('shows AI use this month to owners and admins only', async () => {
    await env.DB.prepare(
      `insert into ai_usage (school_id, user_id, task, model, cost_micros) values (?, ?, 'chat', 'm', 1200), (?, ?, 'chat', 'm', 800)`,
    )
      .bind(school, u.aTeacher, school, u.aTeacher)
      .run();
    const path = `/api/schools/${school}/ai-usage`;
    expect((await callAs(u.aTeacher, path)).status).toBe(403);
    const res = await callAs<z.infer<typeof AiUsageResponse>>(u.aOwner, path);
    expect(res.status).toBe(200);
    expect(res.body.teachers).toContainEqual({
      userId: u.aTeacher,
      displayName: 'Asha Rao',
      questions: 2,
      costMicros: 2000,
    });
  });
});

describe('staff code', () => {
  const path = `/api/schools/${school}/staff-code`;
  let code = '';

  beforeAll(async () => {
    const res = await callAs<z.infer<typeof StaffCodeResponse>>(u.aOwner, path, {
      method: 'POST',
    });
    code = res.body.code ?? '';
  });

  it('is managed by owners and admins, not teachers', async () => {
    expect(code).toMatch(/^[A-Z2-9]{10}$/);
    expect((await callAs(u.aTeacher, path)).status).toBe(403);
    expect((await callAs<{ code: string }>(u.aOwner, path)).body.code).toBe(code);
  });

  it('lets a teacher account join the school as a teacher', async () => {
    const newcomer = id();
    await sessionFor(newcomer);
    await env.DB.prepare("update users set account_type = 'teacher' where id = ?")
      .bind(newcomer)
      .run();
    const look = await callAs<z.infer<typeof CodeLookupResponse>>(newcomer, `/api/codes/${code}`);
    expect(look.body).toEqual({ kind: 'staff', schoolName: 'Alpha Senior School', joined: false });
    const res = await callAs(newcomer, `/api/codes/${code}/join`, { method: 'POST' });
    expect(res.body).toEqual({ className: null, schoolName: 'Alpha Senior School' });
    expect(await roleOf(newcomer)).toBe('teacher');
  });

  it('turns away a student of the school, even with a teacher account', async () => {
    // As if they had switched their account to teacher before that was refused.
    await env.DB.prepare("update users set account_type = 'teacher' where id = ?")
      .bind(u.aStudent)
      .run();
    const look = await callAs<z.infer<typeof CodeLookupResponse>>(u.aStudent, `/api/codes/${code}`);
    expect(look.body).toMatchObject({ kind: 'staff', joined: false });
    const res = await callAs<ErrorJson>(u.aStudent, `/api/codes/${code}/join`, { method: 'POST' });
    expect([res.status, res.body.error.code]).toEqual([409, 'student_member']);
    expect(await roleOf(u.aStudent)).toBe('student');
  });

  it('turns students away and stops working once replaced', async () => {
    const student = id();
    await sessionFor(student);
    await env.DB.prepare("update users set account_type = 'student' where id = ?")
      .bind(student)
      .run();
    const res = await callAs<ErrorJson>(student, `/api/codes/${code}/join`, { method: 'POST' });
    expect(res.body.error.code).toBe('teachers_only');
    await callAs(u.aOwner, path, { method: 'DELETE' });
    expect((await callAs(u.aTeacher, `/api/codes/${code}`)).status).toBe(404);
  });
});

describe('platform admin', () => {
  const operator = id();
  const kb = id();

  beforeAll(async () => {
    await sessionFor(operator);
    await env.DB.batch([
      env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'operator')").bind(
        operator,
      ),
      env.DB.prepare(
        `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'NEET bank', '2026', 0)`,
      ).bind(kb),
    ]);
  });

  it('is closed to everyone but operators', async () => {
    for (const path of ['/api/admin/schools', '/api/admin/collections', '/api/admin/users?q=ab']) {
      expect((await callAs(u.aOwner, path)).status).toBe(403);
    }
  });

  it('sets a school budget and its granted banks', async () => {
    const budget = await callAs(operator, `/api/admin/schools/${school}/budget`, {
      method: 'PATCH',
      body: { limitMicros: 20_000_000 },
    });
    expect(budget.status).toBe(200);
    const grants = await callAs(operator, `/api/admin/schools/${school}/grants`, {
      method: 'PATCH',
      body: { kbIds: [kb] },
    });
    expect(grants.status).toBe(200);
    const list = await callAs<z.infer<typeof AdminSchoolsResponse>>(
      operator,
      '/api/admin/schools?q=senior',
    );
    expect(list.body.schools).toHaveLength(1);
    expect(list.body.schools[0]).toMatchObject({
      id: school,
      limitMicros: 20_000_000,
      grants: [kb],
    });
    const banks = await callAs<z.infer<typeof AdminCollectionsResponse>>(
      operator,
      '/api/admin/collections',
    );
    expect(banks.body.collections).toContainEqual({ id: kb, name: 'NEET bank', catalog: false });
    const missing = await callAs<ErrorJson>(operator, `/api/admin/schools/${school}/grants`, {
      method: 'PATCH',
      body: { kbIds: ['nope'] },
    });
    expect(missing.body.error.code).toBe('collection_not_found');
  });

  it('finds users and sets their staff roles, but never drops the last operator', async () => {
    const found = await callAs<z.infer<typeof AdminUsersResponse>>(
      operator,
      `/api/admin/users?q=bteacher-${u.bTeacher.slice(0, 8)}`,
    );
    expect(found.body.users.map((x) => x.id)).toEqual([u.bTeacher]);
    const roles = (userId: string, body: string[]) =>
      callAs<ErrorJson>(operator, `/api/admin/users/${userId}/roles`, {
        method: 'PATCH',
        body: { roles: body },
      });
    expect((await roles(u.bTeacher, ['reviewer'])).status).toBe(200);
    const me = await callAs<{ platformRoles: string[] }>(u.bTeacher, '/api/me');
    expect(me.body.platformRoles).toEqual(['reviewer']);
    expect((await roles(operator, [])).body.error.code).toBe('last_operator');
  });
});
