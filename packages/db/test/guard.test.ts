import { env } from 'cloudflare:workers';
import { sql } from 'kysely';
import { beforeAll, describe, expect, it } from 'vitest';
import { createAuthDb, createDb, TenantGuardError } from '../src';
import { type Seed, seedSchools } from './helpers';

let s: Seed;
beforeAll(async () => {
  s = await seedSchools();
});

const user = (userId: string) => createDb(env.DB, { userId });
const school = (userId: string, schoolId: string) => createDb(env.DB, { userId, schoolId });

describe('tenant guard: allowed', () => {
  it('reads a school pinned to the scope, and its members through the pinned membership', async () => {
    const db = school(s.users.aOwner, s.schoolA).query;
    const rows = await db
      .selectFrom('memberships as m')
      .innerJoin('users as p', 'p.id', 'm.user_id')
      .select(['m.user_id', 'p.display_name'])
      .where('m.school_id', '=', s.schoolA)
      .execute();
    expect(rows.map((r) => r.user_id).sort()).toEqual([...s.members.a].sort());
  });

  it("reads the user's own memberships and schools across schools", async () => {
    const db = user(s.users.both).query;
    const rows = await db
      .selectFrom('memberships as m')
      .innerJoin('schools as sc', 'sc.id', 'm.school_id')
      .select(['sc.id', 'm.role'])
      .where('m.user_id', '=', s.users.both)
      .execute();
    expect(rows.map((r) => r.id).sort()).toEqual([s.schoolA, s.schoolB].sort());
  });

  it('allows subqueries that are pinned themselves', async () => {
    const db = school(s.users.aOwner, s.schoolA).query;
    const q = db
      .selectFrom('schools')
      .select((eb) => [
        'id',
        eb
          .selectFrom('memberships')
          .select((e) => e.fn.countAll<number>().as('n'))
          .where('school_id', '=', s.schoolA)
          .as('members'),
      ])
      .where('id', '=', s.schoolA);
    expect((await q.executeTakeFirstOrThrow()).members).toBe(s.members.a.length);
  });

  it('allows writes pinned to the school', async () => {
    const db = school(s.users.aOwner, s.schoolA).query;
    await db
      .insertInto('audit_log')
      .values({ school_id: s.schoolA, actor_id: s.users.aOwner, action: 'test.write' })
      .execute();
    await db
      .updateTable('memberships')
      .set({ status: 'active' })
      .where('school_id', '=', s.schoolA)
      .where('user_id', '=', s.users.aStudent)
      .execute();
  });
});

describe('tenant guard: refused', () => {
  const cases: [string, () => { compile(): unknown }][] = [
    [
      'a read with no filter',
      () => school(s.users.aOwner, s.schoolA).query.selectFrom('memberships').selectAll(),
    ],
    [
      'a read of another school',
      () =>
        school(s.users.aOwner, s.schoolA)
          .query.selectFrom('memberships')
          .selectAll()
          .where('school_id', '=', s.schoolB),
    ],
    [
      'a filter joined by OR',
      () =>
        school(s.users.aOwner, s.schoolA)
          .query.selectFrom('memberships')
          .selectAll()
          .where((eb) => eb.or([eb('school_id', '=', s.schoolA), eb('role', '=', 'owner')])),
    ],
    [
      'a filter with a different operator',
      () =>
        school(s.users.aOwner, s.schoolA)
          .query.selectFrom('memberships')
          .selectAll()
          .where('school_id', '!=', s.schoolA),
    ],
    [
      'a pinned table joined to an unpinned one',
      () =>
        school(s.users.aOwner, s.schoolA)
          .query.selectFrom('memberships as m')
          .innerJoin('audit_log as a', 'a.actor_id', 'm.user_id')
          .selectAll()
          .where('m.school_id', '=', s.schoolA),
    ],
    [
      'users without a pinned membership',
      () => user(s.users.aOwner).query.selectFrom('users').select('email'),
    ],
    [
      'an unpinned subquery',
      () =>
        school(s.users.aOwner, s.schoolA)
          .query.selectFrom('schools')
          .select((eb) => ['id', eb.selectFrom('users').select('email').limit(1).as('leak')])
          .where('id', '=', s.schoolA),
    ],
    [
      'a write pinned only to the user',
      () =>
        school(s.users.both, s.schoolA)
          .query.updateTable('memberships')
          .set({ role: 'owner' })
          .where('user_id', '=', s.users.both),
    ],
    [
      'changing a key column',
      () =>
        school(s.users.aOwner, s.schoolA)
          .query.updateTable('memberships')
          .set({ school_id: s.schoolB })
          .where('school_id', '=', s.schoolA),
    ],
    [
      'an insert into another school',
      () =>
        school(s.users.aOwner, s.schoolA)
          .query.insertInto('audit_log')
          .values({ school_id: s.schoolB, action: 'x' }),
    ],
    [
      'a multi-row insert with one foreign row',
      () =>
        school(s.users.aOwner, s.schoolA)
          .query.insertInto('audit_log')
          .values([
            { school_id: s.schoolA, action: 'x' },
            { school_id: s.schoolB, action: 'x' },
          ]),
    ],
    [
      'a delete without a filter',
      () => school(s.users.aOwner, s.schoolA).query.deleteFrom('audit_log'),
    ],
    [
      'a sign-in table',
      () =>
        user(s.users.aOwner)
          // biome-ignore lint/suspicious/noExplicitAny: proving the runtime check, not the types
          .query.selectFrom('sessions' as any)
          .selectAll(),
    ],
    [
      'raw SQL statements',
      () => ({ compile: () => sql`select * from users`.compile(user(s.users.aOwner).query) }),
    ],
  ];

  for (const [name, build] of cases) {
    it(`refuses ${name}`, () => {
      expect(() => build().compile()).toThrow(TenantGuardError);
    });
  }

  it('refuses before anything reaches the database', async () => {
    const db = school(s.users.aOwner, s.schoolA).query;
    await expect(db.deleteFrom('memberships').execute()).rejects.toThrow(TenantGuardError);
    const { results } = await env.DB.prepare('select count(*) as n from memberships').all<{
      n: number;
    }>();
    expect(results[0]?.n).toBe(s.members.a.length + s.members.b.length);
  });
});

describe('auth database', () => {
  it('reaches only the sign-in tables, without the guard', async () => {
    const auth = createAuthDb(env.DB).query;
    const rows = await auth
      .selectFrom('users')
      .select('id')
      .where('id', '=', s.users.outsider)
      .execute();
    expect(rows).toHaveLength(1);
  });
});
