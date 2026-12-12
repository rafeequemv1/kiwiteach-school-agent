import { env } from 'cloudflare:workers';
import type { OwnedBusiness } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { callAs, type ErrorJson, seed, sessionFor } from './support';

/** Multi-campus management: business owners across their schools, and nothing else. */

const { schoolA, schoolB, users } = seed;
const operator = crypto.randomUUID();
const owner = crypto.randomUUID();
const outsideSchool = crypto.randomUUID();
let business = '';
let otherBusiness = '';

type Mine = { businesses: OwnedBusiness[] };
type People = { people: { userId: string; schools: { schoolId: string; role: string }[] }[] };

beforeAll(async () => {
  await sessionFor(operator);
  await sessionFor(owner);
  await env.DB.batch([
    env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'operator')").bind(
      operator,
    ),
    env.DB.prepare("update users set account_type = 'teacher' where id = ?").bind(owner),
    env.DB.prepare(
      "insert into schools (id, name, slug, created_by) values (?, 'Gamma School', ?, ?)",
    ).bind(outsideSchool, `gamma-${outsideSchool.slice(0, 8)}`, users.outsider),
  ]);
  const made = await callAs<{ id: string }>(operator, '/api/admin/businesses', {
    method: 'POST',
    body: { name: `Kiwi Group ${owner.slice(0, 6)}` },
  });
  business = made.body.id;
  const other = await callAs<{ id: string }>(operator, '/api/admin/businesses', {
    method: 'POST',
    body: { name: `Other Group ${owner.slice(0, 6)}` },
  });
  otherBusiness = other.body.id;
  for (const [school, b] of [
    [schoolA, business],
    [schoolB, business],
    [outsideSchool, otherBusiness],
  ] as const) {
    const res = await callAs(operator, `/api/admin/schools/${school}/business`, {
      method: 'PATCH',
      body: { businessId: b },
    });
    expect(res.status).toBe(200);
  }
});

const email = async (userId: string) =>
  (
    await env.DB.prepare('select email from users where id = ?')
      .bind(userId)
      .first<{ email: string }>()
  )?.email ?? '';

describe('operators name owners', () => {
  it('only operators manage owners', async () => {
    const path = `/api/admin/businesses/${business}/owners`;
    const denied = await callAs(users.aOwner, path, {
      method: 'POST',
      body: { email: await email(owner) },
    });
    expect(denied.status).toBe(403);
    const added = await callAs(operator, path, {
      method: 'POST',
      body: { email: await email(owner) },
    });
    expect(added.status).toBe(200);
    const list = await callAs<{ owners: { userId: string }[] }>(operator, path);
    expect(list.body.owners.map((o) => o.userId)).toEqual([owner]);
    const unknown = await callAs<ErrorJson>(operator, path, {
      method: 'POST',
      body: { email: 'nobody-here@example.test' },
    });
    expect(unknown.body.error.code).toBe('user_not_found');
  });
});

describe('a business owner', () => {
  it('sees only their business, its schools and combined numbers', async () => {
    const mine = await callAs<Mine>(owner, '/api/my/businesses');
    expect(mine.status).toBe(200);
    expect(mine.body.businesses.map((b) => b.id)).toEqual([business]);
    const schools = mine.body.businesses[0]?.schools ?? [];
    expect(schools.map((s) => s.id).sort()).toEqual([schoolA, schoolB].sort());
    const alpha = schools.find((s) => s.id === schoolA);
    expect(alpha?.myRole).toBeNull();
    expect(alpha?.staff).toBe(3); // owner, teacher, `both`
    // Someone who owns no business sees none.
    const none = await callAs<Mine>(users.aOwner, '/api/my/businesses');
    expect(none.body.businesses).toEqual([]);
  });

  it('sees staff across the schools, and is refused other businesses (404)', async () => {
    const people = await callAs<People>(owner, `/api/my/businesses/${business}/people`);
    expect(people.status).toBe(200);
    const both = people.body.people.find((p) => p.userId === users.both);
    expect(both?.schools).toEqual([{ schoolId: schoolA, role: 'teacher' }]);
    expect(people.body.people.some((p) => p.userId === users.aStudent)).toBe(false);
    const other = await callAs<ErrorJson>(owner, `/api/my/businesses/${otherBusiness}/people`);
    expect(other.status).toBe(404);
    const stranger = await callAs<ErrorJson>(users.aOwner, `/api/my/businesses/${business}/people`);
    expect(stranger.status).toBe(404);
  });

  it('invites staff to several schools, but never outside the business', async () => {
    const path = `/api/my/businesses/${business}/invites`;
    const outside = await callAs<ErrorJson>(owner, path, {
      method: 'POST',
      body: {
        email: 'new-teacher@example.test',
        role: 'teacher',
        schoolIds: [schoolA, outsideSchool],
      },
    });
    expect(outside.status).toBe(404);
    const none = await env.DB.prepare('select count(*) as n from school_invites where email = ?')
      .bind('new-teacher@example.test')
      .first<{ n: number }>();
    expect(none?.n).toBe(0);
    const res = await callAs<{ invited: string[]; alreadyMember: string[] }>(owner, path, {
      method: 'POST',
      body: { email: 'new-teacher@example.test', role: 'teacher', schoolIds: [schoolA, schoolB] },
    });
    expect(res.status).toBe(200);
    expect(res.body.invited.sort()).toEqual([schoolA, schoolB].sort());
    const member = await callAs<{ invited: string[]; alreadyMember: string[] }>(owner, path, {
      method: 'POST',
      body: { email: await email(users.aTeacher), role: 'teacher', schoolIds: [schoolA] },
    });
    expect(member.body.alreadyMember).toEqual([schoolA]);
  });

  it('joins a school of the business as an admin, and no other school', async () => {
    const outside = await callAs<ErrorJson>(
      owner,
      `/api/my/businesses/${business}/schools/${outsideSchool}/join`,
      { method: 'POST' },
    );
    expect(outside.status).toBe(404);
    const join = await callAs(owner, `/api/my/businesses/${business}/schools/${schoolA}/join`, {
      method: 'POST',
    });
    expect(join.status).toBe(200);
    const again = await callAs<ErrorJson>(
      owner,
      `/api/my/businesses/${business}/schools/${schoolA}/join`,
      { method: 'POST' },
    );
    expect(again.body.error.code).toBe('already_member');
    const mine = await callAs<Mine>(owner, '/api/my/businesses');
    expect(mine.body.businesses[0]?.schools.find((s) => s.id === schoolA)?.myRole).toBe('admin');
  });

  it('loses access when an operator removes them', async () => {
    const del = await callAs(operator, `/api/admin/businesses/${business}/owners/${owner}`, {
      method: 'DELETE',
    });
    expect(del.status).toBe(200);
    const mine = await callAs<Mine>(owner, '/api/my/businesses');
    expect(mine.body.businesses).toEqual([]);
    const people = await callAs(owner, `/api/my/businesses/${business}/people`);
    expect(people.status).toBe(404);
  });
});
