import { constraintOf, type TenantDb } from '@kiwiteach/db';
import {
  ACCOUNTS_PAGE,
  AccountCustomRoleBody,
  type AccountFilter,
  AccountParams,
  AdminAccountsQuery,
  routes,
  SuspendBody,
} from '@kiwiteach/shared';
import { type Context, Hono } from 'hono';
import { activeSince, endUserSessions, googleLinked, lastSeen } from '../auth/session';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { now } from '../exams/exam-info';
import { inChunks } from '../lib/chunks';
import { asPlatform, forgetCustomGrants } from '../lib/tenant';
import { userStats } from '../lib/user-stats';
import { validate } from '../lib/validate';
import { platformAudit } from '../platform/audit';

/**
 * Admin > Users: every account with its schools and roles, paged and
 * searchable; operators give a custom role and suspend or restore an account.
 * Custom roles themselves are in admin-roles.ts.
 */

const OPERATOR = ['operator'] as const;
const ok = { ok: true } as const;
const WEEK = 7 * 86_400;
/** Staff and suspended accounts are few; a filter by them reads at most this many ids. */
const MAX_FILTER_IDS = 1000;

function likeEscaped(text: string) {
  return text.replace(/[\\%_]/g, '');
}

async function requireUser(db: TenantDb, userId: string) {
  const user = await db.query
    .selectFrom('users')
    .select('id')
    .where('id', '=', userId)
    .executeTakeFirst();
  if (!user) throw new ApiError(404, 'user_not_found', 'No such user.');
}

async function filterIds(db: TenantDb, filter: AccountFilter) {
  if (filter !== 'staff' && filter !== 'suspended') return null;
  const rows =
    filter === 'staff'
      ? await db.query
          .selectFrom('platform_roles')
          .select('user_id')
          .distinct()
          .limit(MAX_FILTER_IDS)
          .execute()
      : await db.query
          .selectFrom('user_suspensions')
          .select('user_id')
          .limit(MAX_FILTER_IDS)
          .execute();
  return rows.map((r) => r.user_id);
}

async function accountsPage(
  c: Context<AppEnv>,
  db: TenantDb,
  q: string | undefined,
  filter: AccountFilter,
  offset: number,
) {
  const ids = await filterIds(db, filter);
  if (ids?.length === 0) return { accounts: [], total: 0, nextOffset: null };
  const term = q ? likeEscaped(q.toLowerCase()) : '';
  const base = () => {
    let query = db.query.selectFrom('users');
    if (term) {
      query = query.where((eb) =>
        eb.or([
          eb('email', 'like', `%${term}%`),
          eb(eb.fn('lower', ['display_name']), 'like', `%${term}%`),
        ]),
      );
    }
    if (filter === 'teacher' || filter === 'student') {
      query = query.where('account_type', '=', filter);
    }
    if (ids) query = query.where('id', 'in', ids);
    return query;
  };
  const [count, rows] = await Promise.all([
    base()
      .select(({ fn }) => fn.countAll<number>().as('n'))
      .executeTakeFirst(),
    base()
      .select(['id', 'email', 'display_name', 'account_type', 'created_at'])
      .orderBy('created_at', 'desc')
      .orderBy('id')
      .limit(ACCOUNTS_PAGE)
      .offset(offset)
      .execute(),
  ]);
  const total = Number(count?.n ?? 0);
  const page = rows.map((r) => r.id);
  const [roles, custom, suspended, members, answers, google, seen] = await Promise.all([
    inChunks(page, (part) =>
      db.query
        .selectFrom('platform_roles')
        .select(['user_id', 'role'])
        .where('user_id', 'in', part)
        .execute(),
    ),
    inChunks(page, (part) =>
      db.query
        .selectFrom('user_custom_roles')
        .select(['user_id', 'role_id'])
        .where('user_id', 'in', part)
        .execute(),
    ),
    inChunks(page, (part) =>
      db.query
        .selectFrom('user_suspensions')
        .select(['user_id', 'reason', 'created_at'])
        .where('user_id', 'in', part)
        .execute(),
    ),
    inChunks(page, (part) =>
      db.query
        .selectFrom('memberships')
        .select(['user_id', 'school_id', 'role', 'status'])
        .where('user_id', 'in', part)
        .execute(),
    ),
    inChunks(page, (part) =>
      db.query
        .selectFrom('user_onboarding')
        .select(['user_id', 'exams', 'target_year', 'classes', 'subjects'])
        .where('user_id', 'in', part)
        .where('skipped', '=', 0)
        .execute(),
    ),
    googleLinked(c, page),
    lastSeen(c, page),
  ]);
  const schoolIds = [...new Set(members.map((m) => m.school_id))];
  const schools = await inChunks(schoolIds, (part) =>
    db.query.selectFrom('schools').select(['id', 'name']).where('id', 'in', part).execute(),
  );
  const schoolName = new Map(schools.map((s) => [s.id, s.name]));
  const customOf = new Map(custom.map((r) => [r.user_id, r.role_id]));
  const answersOf = new Map(answers.map((a) => [a.user_id, a]));
  const suspendedOf = new Map(suspended.map((s) => [s.user_id, s]));
  const accounts = rows.map((r) => {
    const s = suspendedOf.get(r.id);
    const a = answersOf.get(r.id);
    return {
      id: r.id,
      email: r.email,
      displayName: r.display_name,
      accountType: r.account_type,
      createdAt: r.created_at,
      lastSeenAt: seen.get(r.id) ?? null,
      signIn: google.has(r.id) ? (['email', 'google'] as const) : (['email'] as const),
      platformRoles: roles.filter((x) => x.user_id === r.id).map((x) => x.role),
      customRoleId: customOf.get(r.id) ?? null,
      suspendedAt: s?.created_at ?? null,
      suspendReason: s?.reason ?? null,
      answers: a
        ? {
            exams: JSON.parse(a.exams),
            targetYear: a.target_year,
            classes: JSON.parse(a.classes),
            subjects: JSON.parse(a.subjects),
          }
        : null,
      schools: members
        .filter((m) => m.user_id === r.id)
        .map((m) => ({
          id: m.school_id,
          name: schoolName.get(m.school_id) ?? '',
          role: m.role,
          status: m.status,
        })),
    };
  });
  const next = offset + rows.length;
  return { accounts, total, nextOffset: next < total ? next : null };
}

export const adminPeopleRoutes = new Hono<AppEnv>()
  .get(routes.adminAccounts.path, validate('query', AdminAccountsQuery), async (c) => {
    const { q, filter, offset } = c.req.valid('query');
    const body = await asPlatform(c, OPERATOR, (db) => accountsPage(c, db, q, filter, offset));
    return c.json(routes.adminAccounts.response.parse(body));
  })

  .get(routes.userStats.path, async (c) => {
    const at = now();
    const stats = await asPlatform(c, OPERATOR, (db) => userStats(db, at));
    const activeWeek = await activeSince(c, at - WEEK);
    return c.json(routes.userStats.response.parse({ ...stats, activeWeek }));
  })

  .patch(
    routes.setAccountCustomRole.path,
    validate('param', AccountParams),
    validate('json', AccountCustomRoleBody),
    async (c) => {
      const { userId } = c.req.valid('param');
      const { roleId } = c.req.valid('json');
      await asPlatform(c, OPERATOR, async (db) => {
        await requireUser(db, userId);
        const q = db.query;
        if (roleId === null) {
          await q.deleteFrom('user_custom_roles').where('user_id', '=', userId).execute();
        } else {
          const role = await q
            .selectFrom('custom_roles')
            .select('id')
            .where('id', '=', roleId)
            .executeTakeFirst();
          if (!role) throw new ApiError(404, 'role_not_found', 'That role no longer exists.');
          const fields = { role_id: roleId, assigned_by: c.var.user.id, created_at: now() };
          await q
            .insertInto('user_custom_roles')
            .values({ user_id: userId, ...fields })
            .onConflict((oc) => oc.column('user_id').doUpdateSet(fields))
            .execute();
        }
        await platformAudit(c, db, 'platform.custom_role', userId, { roleId });
      });
      forgetCustomGrants(userId);
      return c.json(routes.setAccountCustomRole.response.parse(ok));
    },
  )

  /** Suspending ends every session at once; sign-in is refused until it is lifted. */
  .patch(
    routes.suspendAccount.path,
    validate('param', AccountParams),
    validate('json', SuspendBody),
    async (c) => {
      const { userId } = c.req.valid('param');
      const { suspended, reason } = c.req.valid('json');
      if (suspended && userId === c.var.user.id) {
        throw new ApiError(409, 'suspend_self', 'You cannot suspend your own account.');
      }
      await asPlatform(c, OPERATOR, async (db) => {
        await requireUser(db, userId);
        const q = db.query;
        if (suspended) {
          try {
            await q
              .insertInto('user_suspensions')
              .values({ user_id: userId, reason: reason ?? null, suspended_by: c.var.user.id })
              .onConflict((oc) => oc.column('user_id').doUpdateSet({ reason: reason ?? null }))
              .execute();
          } catch (err) {
            if (constraintOf(err)) throw new ApiError(404, 'user_not_found', 'No such user.');
            throw err;
          }
          await endUserSessions(c, userId);
        } else {
          await q.deleteFrom('user_suspensions').where('user_id', '=', userId).execute();
        }
        await platformAudit(c, db, suspended ? 'platform.suspend' : 'platform.unsuspend', userId);
      });
      return c.json(routes.suspendAccount.response.parse(ok));
    },
  );
