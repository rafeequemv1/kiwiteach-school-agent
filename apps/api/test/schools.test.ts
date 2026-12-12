import type { MembersResponse, SchoolResponse } from '@kiwiteach/shared';
import { describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, seed } from './support';

type School = z.infer<typeof SchoolResponse>;
type Members = z.infer<typeof MembersResponse>;

const createSchool = (userId: string, body: unknown) =>
  callAs<School & ErrorJson>(userId, '/api/schools', { method: 'POST', body });

describe('POST /api/schools', () => {
  it('creates a school owned by the caller', async () => {
    const owner = crypto.randomUUID();
    const slug = `green-${owner.slice(0, 8)}`;
    const created = await createSchool(owner, {
      name: '  Green Valley School ',
      slug: slug.toUpperCase(),
    });
    expect(created.status).toBe(201);
    expect(created.body.school).toMatchObject({ name: 'Green Valley School', slug, role: 'owner' });

    const fetched = await callAs<School>(owner, `/api/schools/${created.body.school.id}`);
    expect(fetched.body).toEqual({ school: created.body.school });
    const me = await callAs<{ schools: unknown[] }>(owner, '/api/me');
    // /me adds what the member may do there (their role's permissions).
    expect(me.body.schools).toEqual([
      { ...created.body.school, permissions: expect.arrayContaining(['school.manage']) },
    ]);
  });

  it('answers 409 when the web address is taken', async () => {
    const slug = `taken-${crypto.randomUUID().slice(0, 8)}`;
    await createSchool(crypto.randomUUID(), { name: 'First', slug });
    const second = await createSchool(crypto.randomUUID(), { name: 'Second', slug });
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('slug_taken');
  });

  it('explains which fields are wrong', async () => {
    const { status, body } = await createSchool(seed.users.aOwner, { name: 'A', slug: '-x' });
    expect(status).toBe(400);
    expect(body.error.code).toBe('invalid_input');
    expect(Object.keys(body.error.details ?? {}).sort()).toEqual(['name', 'slug']);
  });

  it('stops at 10 schools per person', async () => {
    const owner = crypto.randomUUID();
    for (let i = 0; i < 10; i++) {
      const { status } = await createSchool(owner, {
        name: `School ${i}`,
        slug: `cap${i}-${owner.slice(0, 8)}`,
      });
      expect(status).toBe(201);
    }
    const over = await createSchool(owner, { name: 'One more', slug: `capx-${owner.slice(0, 8)}` });
    expect(over.status).toBe(409);
    expect(over.body.error.code).toBe('school_limit');
  });
});

describe('GET /api/schools/:schoolId', () => {
  it('shows a school to any member, with their role', async () => {
    const { status, body } = await callAs<School>(
      seed.users.aStudent,
      `/api/schools/${seed.schoolA}`,
    );
    expect(status).toBe(200);
    expect(body.school).toMatchObject({ id: seed.schoolA, name: 'Alpha School', role: 'student' });
  });

  it('answers 404 to non-members, whether or not the school exists', async () => {
    for (const id of [seed.schoolB, crypto.randomUUID()]) {
      const { status, body } = await callAs<ErrorJson>(seed.users.aTeacher, `/api/schools/${id}`);
      expect(status).toBe(404);
      expect(body.error.code).toBe('school_not_found');
    }
  });

  it('rejects ids that are not UUIDs', async () => {
    const { status } = await callAs(seed.users.aTeacher, '/api/schools/not-a-uuid');
    expect(status).toBe(400);
  });
});

describe('GET /api/schools/:schoolId/members', () => {
  const members = (userId: string, schoolId: string, query = '') =>
    callAs<Members & ErrorJson>(userId, `/api/schools/${schoolId}/members${query}`);

  it('lists the school’s members for staff, and nobody else’s', async () => {
    const { status, body } = await members(seed.users.aTeacher, seed.schoolA);
    expect(status).toBe(200);
    expect(body.members.map((m) => m.userId).sort()).toEqual([...seed.members.a].sort());
    expect(body.nextCursor).toBeNull();
  });

  it('keeps the list from students (403) and outsiders (404)', async () => {
    expect((await members(seed.users.aStudent, seed.schoolA)).status).toBe(403);
    expect((await members(seed.users.both, seed.schoolB)).status).toBe(403);
    expect((await members(seed.users.outsider, seed.schoolA)).status).toBe(404);
    expect((await members(seed.users.bTeacher, seed.schoolA)).status).toBe(404);
  });

  it('pages through members in name order without gaps or repeats', async () => {
    const all = (await members(seed.users.aOwner, seed.schoolA, '?limit=200')).body.members;
    const paged: Members['members'] = [];
    let cursor: string | null = null;
    for (let page = 0; page < 10; page++) {
      const query: string = `?limit=1${cursor ? `&cursor=${cursor}` : ''}`;
      const { body } = await members(seed.users.aOwner, seed.schoolA, query);
      paged.push(...body.members);
      cursor = body.nextCursor;
      if (!cursor) break;
    }
    expect(paged).toEqual(all);
    expect(all).toHaveLength(seed.members.a.length);
  });

  it('filters by role', async () => {
    const { body } = await members(seed.users.aOwner, seed.schoolA, '?role=student');
    expect(body.members.map((m) => m.userId)).toEqual([seed.users.aStudent]);
  });

  it('rejects bad cursors and page sizes', async () => {
    const bad = ['?cursor=@@@', `?cursor=${btoa('["x","not-a-uuid"]')}`, '?limit=0', '?limit=500'];
    for (const query of bad) {
      const { status } = await members(seed.users.aOwner, seed.schoolA, query);
      expect(status, query).toBe(400);
    }
  });
});
