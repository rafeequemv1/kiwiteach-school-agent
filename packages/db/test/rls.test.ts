import { randomUUID } from 'node:crypto';
import { sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb, type Db } from '../src/client';
import { withTenant } from '../src/tenant';
import { asAdmin, type Seed, seedSchools } from './helpers';

const adminUrl = inject('adminUrl');
let s: Seed;
let db: Db;

beforeAll(async () => {
  s = await seedSchools(adminUrl);
  db = createDb(inject('workerUrl'), { maxConnections: 4 });
});

afterAll(async () => {
  await db?.destroy();
});

const memberships = (userId: string, schoolId?: string) =>
  withTenant(db, { userId, schoolId: schoolId ?? null }, (tx) =>
    tx.selectFrom('app.memberships').select(['school_id', 'user_id', 'role']).execute(),
  );

describe('school isolation', () => {
  it('shows staff only their own school', async () => {
    const rows = await memberships(s.users.aTeacher, s.schoolA);
    expect(rows.every((r) => r.school_id === s.schoolA)).toBe(true);
    expect(rows.map((r) => r.user_id).sort()).toEqual([...s.members.a].sort());
  });

  it('does not open a school the user is not a member of', async () => {
    const rows = await memberships(s.users.aTeacher, s.schoolB);
    expect(rows.some((r) => r.school_id === s.schoolB)).toBe(false);
    expect(rows.every((r) => r.user_id === s.users.aTeacher)).toBe(true);
  });

  it('shows a student only their own membership', async () => {
    const rows = await memberships(s.users.aStudent, s.schoolA);
    expect(rows).toEqual([{ school_id: s.schoolA, user_id: s.users.aStudent, role: 'student' }]);
  });

  it('returns nothing for a user with no memberships', async () => {
    expect(await memberships(s.users.outsider, s.schoolA)).toEqual([]);
    const schools = await withTenant(db, { userId: s.users.outsider }, (tx) =>
      tx.selectFrom('app.schools').select('id').execute(),
    );
    expect(schools).toEqual([]);
  });

  it('lists only the schools a user belongs to', async () => {
    const ids = (userId: string) =>
      withTenant(db, { userId }, (tx) => tx.selectFrom('app.schools').select('id').execute()).then(
        (rows) => rows.map((r) => r.id).sort(),
      );
    expect(await ids(s.users.both)).toEqual([s.schoolA, s.schoolB].sort());
    expect(await ids(s.users.aTeacher)).toEqual([s.schoolA]);
  });

  it('limits profile reads to the current school, and students to themselves', async () => {
    const profileIds = (userId: string, schoolId: string) =>
      withTenant(db, { userId, schoolId }, (tx) =>
        tx.selectFrom('app.profiles').select('id').execute(),
      ).then((rows) => rows.map((r) => r.id).sort());
    expect(await profileIds(s.users.aTeacher, s.schoolA)).toEqual([...s.members.a].sort());
    expect(await profileIds(s.users.aStudent, s.schoolA)).toEqual([s.users.aStudent]);
  });
});

describe('write protection', () => {
  it('refuses direct writes to memberships and schools', async () => {
    const ctx = { userId: s.users.aOwner, schoolId: s.schoolA };
    await expect(
      withTenant(db, ctx, (tx) =>
        tx
          .insertInto('app.memberships')
          .values({ school_id: s.schoolA, user_id: s.users.outsider, role: 'owner' })
          .execute(),
      ),
    ).rejects.toMatchObject({ code: '42501' });
    await expect(
      withTenant(db, ctx, (tx) =>
        tx
          .updateTable('app.schools')
          .set({ name: 'Renamed' })
          .where('id', '=', s.schoolA)
          .execute(),
      ),
    ).rejects.toMatchObject({ code: '42501' });
    await expect(
      withTenant(db, ctx, (tx) => tx.selectFrom('app.ai_spend').selectAll().execute()),
    ).rejects.toMatchObject({ code: '42501' });
  });

  it('writes audit entries only for the current school, stamped from the context', async () => {
    const requestId = `req-${randomUUID()}`;
    const ctx = { userId: s.users.aTeacher, schoolId: s.schoolA, requestId };
    const insert = (schoolId: string) =>
      withTenant(db, ctx, (tx) =>
        tx
          .insertInto('app.audit_log')
          .values({ school_id: schoolId, action: 'test.write' })
          .execute(),
      );
    await insert(s.schoolA);
    const written = await asAdmin(adminUrl, (c) =>
      c.query('select school_id, actor_id from app.audit_log where request_id = $1', [requestId]),
    );
    expect(written.rows).toEqual([{ school_id: s.schoolA, actor_id: s.users.aTeacher }]);
    await expect(insert(s.schoolB)).rejects.toMatchObject({ code: '42501' });
    // The actor comes from the context; naming someone else is refused.
    await expect(
      withTenant(db, ctx, (tx) =>
        tx
          .insertInto('app.audit_log')
          .values({ school_id: s.schoolA, actor_id: s.users.aOwner, action: 'test.write' })
          .execute(),
      ),
    ).rejects.toMatchObject({ code: '42501' });
  });
});

describe('request context', () => {
  const role = (userId: string, schoolId?: string) =>
    withTenant(db, { userId, schoolId: schoolId ?? null }, async (_tx, scope) => scope.role);

  it('returns the caller’s role in the school, or null', async () => {
    expect(await role(s.users.aOwner, s.schoolA)).toBe('owner');
    expect(await role(s.users.both, s.schoolA)).toBe('teacher');
    expect(await role(s.users.both, s.schoolB)).toBe('student');
    expect(await role(s.users.aTeacher, s.schoolB)).toBeNull();
    expect(await role(s.users.outsider, s.schoolA)).toBeNull();
    expect(await role(s.users.aOwner)).toBeNull();
  });

  it('treats a suspended membership as no membership', async () => {
    const user = randomUUID();
    await asAdmin(adminUrl, async (c) => {
      await c.query('insert into app.profiles (id) values ($1)', [user]);
      await c.query(
        `insert into app.memberships (school_id, user_id, role, status)
         values ($1, $2, 'teacher', 'suspended')`,
        [s.schoolA, user],
      );
    });
    const seen = await withTenant(db, { userId: user, schoolId: s.schoolA }, async (tx, scope) => ({
      role: scope.role,
      schools: await tx.selectFrom('app.schools').select('id').execute(),
    }));
    expect(seen).toEqual({ role: null, schools: [] });
  });
});

describe('create_school', () => {
  const create = (userId: string, slug: string) =>
    withTenant(db, { userId }, (tx) =>
      sql<{ id: string }>`select app.create_school(${'New School'}, ${slug}) as id`.execute(tx),
    ).then((r) => r.rows[0]?.id);

  it('makes the caller the owner and records it in the audit log', async () => {
    const id = await create(s.users.outsider, `new-${randomUUID().slice(0, 8)}`);
    const rows = await memberships(s.users.outsider, id);
    expect(rows).toEqual([{ school_id: id, user_id: s.users.outsider, role: 'owner' }]);
    const audit = await asAdmin(adminUrl, (c) =>
      c.query('select actor_id, action from app.audit_log where school_id = $1', [id]),
    );
    expect(audit.rows).toEqual([{ actor_id: s.users.outsider, action: 'school.create' }]);
  });

  it('holds the cap when calls race', async () => {
    const user = randomUUID();
    await asAdmin(adminUrl, (c) => c.query('insert into app.profiles (id) values ($1)', [user]));
    const wide = createDb(inject('workerUrl'), { maxConnections: 14 });
    try {
      const results = await Promise.allSettled(
        Array.from({ length: 14 }, (_, i) =>
          withTenant(wide, { userId: user }, (tx) =>
            sql`select app.create_school(${'Race School'}, ${`race-${i}-${user.slice(0, 8)}`})`.execute(
              tx,
            ),
          ),
        ),
      );
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(10);
    } finally {
      await wide.destroy();
    }
  });

  it('rejects a taken slug and caps schools per user', async () => {
    const slug = `dup-${randomUUID().slice(0, 8)}`;
    await create(s.users.bTeacher, slug);
    await expect(create(s.users.bTeacher, slug)).rejects.toMatchObject({ code: '23505' });
    const capped = randomUUID();
    await asAdmin(adminUrl, (c) => c.query('insert into app.profiles (id) values ($1)', [capped]));
    for (let i = 0; i < 10; i++) await create(capped, `cap-${i}-${capped.slice(0, 8)}`);
    await expect(create(capped, `cap-x-${capped.slice(0, 8)}`)).rejects.toMatchObject({
      code: 'P0001',
    });
  });
});

describe('pooled connections', () => {
  it('never carry one request’s user or school into another', async () => {
    const actors = [
      { userId: s.users.aTeacher, schoolId: s.schoolA, staff: true },
      { userId: s.users.bTeacher, schoolId: s.schoolB, staff: true },
      { userId: s.users.aStudent, schoolId: s.schoolA, staff: false },
      { userId: s.users.bStudent, schoolId: s.schoolB, staff: false },
    ];
    // Ground truth from an admin connection, which bypasses row-level security:
    // a user sees their own memberships, and staff also see their school's.
    const all = await asAdmin(adminUrl, (c) =>
      c.query<{ school_id: string; user_id: string }>(
        'select school_id, user_id from app.memberships',
      ),
    );
    const keyOf = (r: { school_id: string; user_id: string }) => `${r.school_id}/${r.user_id}`;
    const expected = actors.map((a) =>
      all.rows
        .filter((r) => r.user_id === a.userId || (a.staff && r.school_id === a.schoolId))
        .map(keyOf)
        .sort()
        .join(),
    );
    let leaks = 0;
    let checked = 0;
    for (let batch = 0; batch < 50; batch++) {
      await Promise.all(
        Array.from({ length: 40 }, async (_, i) => {
          const n = (batch + i) % actors.length;
          const actor = actors[n];
          if (!actor) return;
          const rows = await memberships(actor.userId, actor.schoolId);
          if (rows.map(keyOf).sort().join() !== expected[n]) leaks++;
          checked++;
        }),
      );
    }
    expect(checked).toBe(2000);
    expect(leaks).toBe(0);

    // Outside a transaction, a pooled connection must have no user or school set.
    for (let i = 0; i < 8; i++) {
      const r = await sql<{
        u: string | null;
        s: string | null;
      }>`select current_setting('app.user_id', true) as u, current_setting('app.school_id', true) as s`.execute(
        db,
      );
      expect([null, '']).toContain(r.rows[0]?.u);
      expect([null, '']).toContain(r.rows[0]?.s);
    }
  });
});

describe('schema guards for future migrations', () => {
  it('has row-level security on every table in app', async () => {
    const rows = await asAdmin(adminUrl, (c) =>
      c.query(`select relname from pg_class
               where relnamespace = 'app'::regnamespace and relkind = 'r' and not relrowsecurity`),
    );
    expect(rows.rows).toEqual([]);
  });

  it('lets no function in app run for PUBLIC, and pins search_path on definer functions', async () => {
    const publicExec = await asAdmin(adminUrl, (c) =>
      c.query(`select p.proname from pg_proc p
               where p.pronamespace = 'app'::regnamespace
                 and (p.proacl is null or exists (
                   select 1 from aclexplode(p.proacl) a
                   where a.grantee = 0 and a.privilege_type = 'EXECUTE'))`),
    );
    expect(publicExec.rows).toEqual([]);
    const unpinned = await asAdmin(adminUrl, (c) =>
      c.query(`select proname from pg_proc
               where pronamespace = 'app'::regnamespace and prosecdef
                 and not exists (select 1 from unnest(proconfig) cfg where cfg like 'search_path=%')`),
    );
    expect(unpinned.rows).toEqual([]);
  });

  it('gives kt_worker no special powers', async () => {
    const r = await asAdmin(adminUrl, (c) =>
      c.query(`select rolsuper, rolbypassrls, rolcreaterole, rolcreatedb
               from pg_roles where rolname = 'kt_worker'`),
    );
    expect(r.rows[0]).toEqual({
      rolsuper: false,
      rolbypassrls: false,
      rolcreaterole: false,
      rolcreatedb: false,
    });
  });
});
