import type { TenantDb } from '@kiwiteach/db';
import { ACCOUNTS_PAGE, ROLES, RoleMembersQuery, routes } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { inChunks } from '../lib/chunks';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Admin > Roles & permissions > Manage members: the people who hold a role.
 * A built-in school role lists everyone with that role in any school (and
 * where); a custom role lists the accounts it is given to. Operators only.
 * Giving and taking a custom role uses setAccountCustomRole (admin-people.ts).
 */

const OPERATOR = ['operator'] as const;
type Role = (typeof ROLES)[number];

const isBuiltIn = (role: string): role is Role => (ROLES as readonly string[]).includes(role);

function likeTerm(q: string | undefined) {
  return q ? q.toLowerCase().replace(/[\\%_]/g, '') : '';
}

async function builtInMembers(db: TenantDb, role: Role, term: string, offset: number) {
  const base = () => {
    let query = db.query
      .selectFrom('memberships as m')
      .innerJoin('users as u', 'u.id', 'm.user_id')
      .where('m.role', '=', role);
    if (term) {
      query = query.where((eb) =>
        eb.or([
          eb('u.email', 'like', `%${term}%`),
          eb(eb.fn('lower', ['u.display_name']), 'like', `%${term}%`),
        ]),
      );
    }
    return query;
  };
  const [count, rows] = await Promise.all([
    base()
      .select(({ fn }) => fn.count<number>('m.user_id').distinct().as('n'))
      .executeTakeFirst(),
    base()
      .select(['u.id', 'u.email', 'u.display_name', 'u.created_at'])
      .distinct()
      .orderBy('u.created_at', 'desc')
      .orderBy('u.id')
      .limit(ACCOUNTS_PAGE)
      .offset(offset)
      .execute(),
  ]);
  const page = rows.map((r) => r.id);
  const memberships = await inChunks(page, (part) =>
    db.query
      .selectFrom('memberships')
      .select(['user_id', 'school_id', 'status'])
      .where('user_id', 'in', part)
      .where('role', '=', role)
      .execute(),
  );
  return { rows, memberships, total: Number(count?.n ?? 0) };
}

async function customMembers(db: TenantDb, roleId: string, term: string, offset: number) {
  const exists = await db.query
    .selectFrom('custom_roles')
    .select('id')
    .where('id', '=', roleId)
    .executeTakeFirst();
  if (!exists) throw new ApiError(404, 'role_not_found', 'That role no longer exists.');
  const base = () => {
    let query = db.query
      .selectFrom('user_custom_roles as r')
      .innerJoin('users as u', 'u.id', 'r.user_id')
      .where('r.role_id', '=', roleId);
    if (term) {
      query = query.where((eb) =>
        eb.or([
          eb('u.email', 'like', `%${term}%`),
          eb(eb.fn('lower', ['u.display_name']), 'like', `%${term}%`),
        ]),
      );
    }
    return query;
  };
  const [count, rows] = await Promise.all([
    base()
      .select(({ fn }) => fn.countAll<number>().as('n'))
      .executeTakeFirst(),
    base()
      .select(['u.id', 'u.email', 'u.display_name', 'u.created_at'])
      .orderBy('r.created_at', 'desc')
      .orderBy('u.id')
      .limit(ACCOUNTS_PAGE)
      .offset(offset)
      .execute(),
  ]);
  const page = rows.map((r) => r.id);
  const memberships = await inChunks(page, (part) =>
    db.query
      .selectFrom('memberships')
      .select(['user_id', 'school_id', 'status'])
      .where('user_id', 'in', part)
      .execute(),
  );
  return { rows, memberships, total: Number(count?.n ?? 0) };
}

export const adminRoleMemberRoutes = new Hono<AppEnv>().get(
  routes.roleMembers.path,
  validate('query', RoleMembersQuery),
  async (c) => {
    const { role, q, offset } = c.req.valid('query');
    const term = likeTerm(q);
    const body = await asPlatform(c, OPERATOR, async (db) => {
      const { rows, memberships, total } = isBuiltIn(role)
        ? await builtInMembers(db, role, term, offset)
        : await customMembers(db, role, term, offset);
      const schoolIds = [...new Set(memberships.map((m) => m.school_id))];
      const schools = await inChunks(schoolIds, (part) =>
        db.query.selectFrom('schools').select(['id', 'name']).where('id', 'in', part).execute(),
      );
      const name = new Map(schools.map((s) => [s.id, s.name]));
      const members = rows.map((r) => ({
        userId: r.id,
        email: r.email,
        displayName: r.display_name,
        createdAt: r.created_at,
        schools: memberships
          .filter((m) => m.user_id === r.id)
          .map((m) => ({ id: m.school_id, name: name.get(m.school_id) ?? '', status: m.status })),
      }));
      const next = offset + rows.length;
      return { members, total, nextOffset: next < total ? next : null };
    });
    return c.json(routes.roleMembers.response.parse(body));
  },
);
