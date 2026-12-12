import { constraintOf, type TenantDb } from '@kiwiteach/db';
import {
  CustomRoleBody,
  CustomRoleGrantsBody,
  CustomRoleParams,
  isPermission,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { now } from '../exams/exam-info';
import { asPlatform, forgetCustomGrants } from '../lib/tenant';
import { validate } from '../lib/validate';
import { platformAudit } from '../platform/audit';

/**
 * Admin > Roles & permissions: custom roles and the permissions each grants.
 * Built-in school roles stay in code (roles.ts). A person given a custom role
 * (Admin > Users) holds its grants in every school they are an active member
 * of; inSchool() checks them when their school role says no.
 */

const OPERATOR = ['operator'] as const;
const ok = { ok: true } as const;

function nameTaken(err: unknown): never {
  if (constraintOf(err)?.detail.includes('custom_roles.name')) {
    throw new ApiError(409, 'role_name_taken', 'A role with this name already exists.');
  }
  throw err;
}

async function requireRole(db: TenantDb, roleId: string) {
  const row = await db.query
    .selectFrom('custom_roles')
    .select('id')
    .where('id', '=', roleId)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'role_not_found', 'That role no longer exists.');
}

export const adminRoleRoutes = new Hono<AppEnv>()
  .get(routes.customRoles.path, async (c) => {
    const roles = await asPlatform(c, OPERATOR, async (db) => {
      const [rows, grants, members] = await Promise.all([
        db.query
          .selectFrom('custom_roles')
          .select(['id', 'name', 'description'])
          .orderBy('name')
          .limit(200)
          .execute(),
        db.query.selectFrom('custom_role_grants').select(['role_id', 'permission']).execute(),
        db.query
          .selectFrom('user_custom_roles')
          .select(({ fn }) => ['role_id', fn.countAll<number>().as('n')])
          .groupBy('role_id')
          .execute(),
      ]);
      const count = new Map(members.map((m) => [m.role_id, Number(m.n)]));
      return rows.map((r) => ({
        ...r,
        permissions: grants
          .filter((g) => g.role_id === r.id)
          .map((g) => g.permission)
          .filter(isPermission),
        members: count.get(r.id) ?? 0,
      }));
    });
    return c.json(routes.customRoles.response.parse({ roles }));
  })

  .post(routes.createCustomRole.path, validate('json', CustomRoleBody), async (c) => {
    const { name, description } = c.req.valid('json');
    const id = crypto.randomUUID();
    await asPlatform(c, OPERATOR, async (db) => {
      await db.query
        .insertInto('custom_roles')
        .values({ id, name, description: description || null, created_by: c.var.user.id })
        .execute()
        .catch(nameTaken);
      await platformAudit(c, db, 'platform.role_create', id, { name });
    });
    return c.json(routes.createCustomRole.response.parse({ id }));
  })

  .patch(
    routes.updateCustomRole.path,
    validate('param', CustomRoleParams),
    validate('json', CustomRoleBody),
    async (c) => {
      const { roleId } = c.req.valid('param');
      const { name, description } = c.req.valid('json');
      await asPlatform(c, OPERATOR, async (db) => {
        await requireRole(db, roleId);
        await db.query
          .updateTable('custom_roles')
          .set({ name, description: description || null, updated_at: now() })
          .where('id', '=', roleId)
          .execute()
          .catch(nameTaken);
        await platformAudit(c, db, 'platform.role_update', roleId, { name });
      });
      return c.json(routes.updateCustomRole.response.parse(ok));
    },
  )

  /** Deleting a role takes it away from everyone who had it. */
  .delete(routes.deleteCustomRole.path, validate('param', CustomRoleParams), async (c) => {
    const { roleId } = c.req.valid('param');
    await asPlatform(c, OPERATOR, async (db) => {
      await requireRole(db, roleId);
      const q = db.query;
      await db.batch([
        q.deleteFrom('user_custom_roles').where('role_id', '=', roleId),
        q.deleteFrom('custom_role_grants').where('role_id', '=', roleId),
        q.deleteFrom('custom_roles').where('id', '=', roleId),
      ]);
      await platformAudit(c, db, 'platform.role_delete', roleId);
    });
    forgetCustomGrants();
    return c.json(routes.deleteCustomRole.response.parse(ok));
  })

  /** Replaces the role's whole set of grants. */
  .patch(
    routes.setCustomRoleGrants.path,
    validate('param', CustomRoleParams),
    validate('json', CustomRoleGrantsBody),
    async (c) => {
      const { roleId } = c.req.valid('param');
      const permissions = [...new Set(c.req.valid('json').permissions)];
      await asPlatform(c, OPERATOR, async (db) => {
        await requireRole(db, roleId);
        const q = db.query;
        await db.batch([
          q.deleteFrom('custom_role_grants').where('role_id', '=', roleId),
          ...permissions.map((permission) =>
            q.insertInto('custom_role_grants').values({ role_id: roleId, permission }),
          ),
          q.updateTable('custom_roles').set({ updated_at: now() }).where('id', '=', roleId),
        ]);
        await platformAudit(c, db, 'platform.role_grants', roleId, { permissions });
      });
      forgetCustomGrants();
      return c.json(routes.setCustomRoleGrants.response.parse(ok));
    },
  );
