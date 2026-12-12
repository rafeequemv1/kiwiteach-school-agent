import { env } from 'cloudflare:workers';
import type { RoleMembersResponse } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, seed, sessionFor } from './support';

/** Admin > Roles & permissions > Manage members: who holds a role (operators only). */

const u = seed.users;
const operator = crypto.randomUUID();
const reviewer = crypto.randomUUID();
type Members = z.infer<typeof RoleMembersResponse>;

beforeAll(async () => {
  await sessionFor(operator);
  await sessionFor(reviewer);
  await env.DB.batch([
    env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'operator')").bind(
      operator,
    ),
    env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'reviewer')").bind(
      reviewer,
    ),
  ]);
});

const list = (role: string, q?: string, actor = operator) =>
  callAs<Members & ErrorJson>(
    actor,
    `/api/admin/role-members?role=${encodeURIComponent(role)}${q ? `&q=${encodeURIComponent(q)}` : ''}`,
  );

describe('role members', () => {
  it('is for operators only: school owners and reviewers get 403', async () => {
    for (const actor of [u.aOwner, u.bOwner, reviewer]) {
      const res = await list('teacher', undefined, actor);
      expect(res.status).toBe(403);
    }
  });

  it('lists everyone with a built-in role and the schools where they hold it', async () => {
    const res = await list('teacher', u.both.slice(0, 8));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    const [both] = res.body.members;
    expect(both?.userId).toBe(u.both);
    // "both" teaches in school A and is a student in school B: only A is listed.
    expect(both?.schools.map((s) => s.id)).toEqual([seed.schoolA]);
    expect(both?.schools[0]?.name).toBe('Alpha School');

    const students = await list('student', u.both.slice(0, 8));
    expect(students.body.members[0]?.schools.map((s) => s.id)).toEqual([seed.schoolB]);
  });

  it('searches by name or email and pages', async () => {
    const owners = await list('owner', 'aowner');
    expect(owners.status).toBe(200);
    expect(owners.body.members.some((m) => m.userId === u.aOwner)).toBe(true);
    expect(owners.body.members.some((m) => m.userId === u.bOwner)).toBe(false);
    const none = await list('owner', 'no-such-person-anywhere');
    expect(none.body).toMatchObject({ members: [], total: 0, nextOffset: null });
  });

  it('lists the accounts given a custom role, and follows assign and unassign', async () => {
    const created = await callAs<{ id: string }>(operator, '/api/admin/custom-roles', {
      method: 'POST',
      body: { name: 'Members test role', description: null },
    });
    const roleId = created.body.id;
    expect((await list(roleId)).body.total).toBe(0);
    const assign = (userId: string, id: string | null) =>
      callAs(operator, `/api/admin/accounts/${userId}/custom-role`, {
        method: 'PATCH',
        body: { roleId: id },
      });
    await assign(u.aTeacher, roleId);
    const listed = await list(roleId);
    expect(listed.body.total).toBe(1);
    expect(listed.body.members[0]).toMatchObject({ userId: u.aTeacher, displayName: 'aTeacher' });
    expect(listed.body.members[0]?.schools.map((s) => s.name)).toEqual(['Alpha School']);
    await assign(u.aTeacher, null);
    expect((await list(roleId)).body.total).toBe(0);
  });

  it('answers 404 for an unknown custom role and 400 for a bad role', async () => {
    const missing = await list(crypto.randomUUID());
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('role_not_found');
    expect((await list('not a role!')).status).toBe(400);
  });
});
