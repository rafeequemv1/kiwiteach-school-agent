import { constraintOf, type TenantDb } from '@kiwiteach/db';
import {
  AdminSchoolParams,
  BusinessBody,
  BusinessParams,
  routes,
  SchoolBusinessBody,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { inChunks } from '../lib/chunks';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';
import { platformAudit } from '../platform/audit';

/**
 * Admin > Business, as in the old app: businesses that group schools
 * (centres), and each school's classes (batches) and members.
 */

const OPERATOR = ['operator'] as const;
const ok = { ok: true } as const;
const MEMBERS = 500;

function nameTaken(err: unknown): never {
  if (constraintOf(err)?.detail.includes('businesses.name')) {
    throw new ApiError(409, 'business_name_taken', 'A business with this name already exists.');
  }
  throw err;
}

async function requireBusiness(db: TenantDb, businessId: string) {
  const row = await db.query
    .selectFrom('businesses')
    .select('id')
    .where('id', '=', businessId)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'business_not_found', 'That business no longer exists.');
}

async function requireSchool(db: TenantDb, schoolId: string) {
  const row = await db.query
    .selectFrom('schools')
    .select('id')
    .where('id', '=', schoolId)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'school_not_found', 'School not found.');
}

export const adminBusinessRoutes = new Hono<AppEnv>()
  .get(routes.businesses.path, async (c) => {
    const businesses = await asPlatform(c, OPERATOR, async (db) => {
      const [rows, links] = await Promise.all([
        db.query
          .selectFrom('businesses')
          .select(['id', 'name'])
          .orderBy('name')
          .limit(500)
          .execute(),
        db.query.selectFrom('school_businesses').select(['school_id', 'business_id']).execute(),
      ]);
      return rows.map((b) => ({
        ...b,
        schoolIds: links.filter((l) => l.business_id === b.id).map((l) => l.school_id),
      }));
    });
    return c.json(routes.businesses.response.parse({ businesses }));
  })

  .post(routes.createBusiness.path, validate('json', BusinessBody), async (c) => {
    const { name } = c.req.valid('json');
    const id = crypto.randomUUID();
    await asPlatform(c, OPERATOR, async (db) => {
      await db.query
        .insertInto('businesses')
        .values({ id, name, created_by: c.var.user.id })
        .execute()
        .catch(nameTaken);
      await platformAudit(c, db, 'platform.business_create', id, { name });
    });
    return c.json(routes.createBusiness.response.parse({ id }));
  })

  .patch(
    routes.renameBusiness.path,
    validate('param', BusinessParams),
    validate('json', BusinessBody),
    async (c) => {
      const { businessId } = c.req.valid('param');
      const { name } = c.req.valid('json');
      await asPlatform(c, OPERATOR, async (db) => {
        await requireBusiness(db, businessId);
        await db.query
          .updateTable('businesses')
          .set({ name })
          .where('id', '=', businessId)
          .execute()
          .catch(nameTaken);
        await platformAudit(c, db, 'platform.business_rename', businessId, { name });
      });
      return c.json(routes.renameBusiness.response.parse(ok));
    },
  )

  /** Deleting a business leaves its schools as they are, just ungrouped. */
  .delete(routes.deleteBusiness.path, validate('param', BusinessParams), async (c) => {
    const { businessId } = c.req.valid('param');
    await asPlatform(c, OPERATOR, async (db) => {
      await requireBusiness(db, businessId);
      const q = db.query;
      await db.batch([
        q.deleteFrom('school_businesses').where('business_id', '=', businessId),
        q.deleteFrom('businesses').where('id', '=', businessId),
      ]);
      await platformAudit(c, db, 'platform.business_delete', businessId);
    });
    return c.json(routes.deleteBusiness.response.parse(ok));
  })

  .get(routes.adminSchoolDetail.path, validate('param', AdminSchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const body = await asPlatform(c, OPERATOR, async (db) => {
      await requireSchool(db, schoolId);
      const [link, classes, roster, members] = await Promise.all([
        db.query
          .selectFrom('school_businesses')
          .select('business_id')
          .where('school_id', '=', schoolId)
          .executeTakeFirst(),
        db.query
          .selectFrom('school_classes')
          .select(['id', 'name'])
          .where('school_id', '=', schoolId)
          .orderBy('name')
          .execute(),
        db.query
          .selectFrom('school_students')
          .select(({ fn }) => ['class_id', fn.countAll<number>().as('n')])
          .where('school_id', '=', schoolId)
          .groupBy('class_id')
          .execute(),
        db.query
          .selectFrom('memberships')
          .select(['user_id', 'role', 'status'])
          .where('school_id', '=', schoolId)
          .orderBy('created_at')
          .limit(MEMBERS)
          .execute(),
      ]);
      const users = await inChunks(
        members.map((m) => m.user_id),
        (part) =>
          db.query
            .selectFrom('users')
            .select(['id', 'email', 'display_name'])
            .where('id', 'in', part)
            .execute(),
      );
      const user = new Map(users.map((u) => [u.id, u]));
      const count = new Map(roster.map((r) => [r.class_id, Number(r.n)]));
      return {
        businessId: link?.business_id ?? null,
        classes: classes.map((k) => ({ id: k.id, name: k.name, students: count.get(k.id) ?? 0 })),
        unassignedStudents: count.get(null) ?? 0,
        members: members.map((m) => ({
          userId: m.user_id,
          email: user.get(m.user_id)?.email ?? '',
          displayName: user.get(m.user_id)?.display_name ?? null,
          role: m.role,
          status: m.status,
        })),
      };
    });
    return c.json(routes.adminSchoolDetail.response.parse(body));
  })

  .patch(
    routes.setSchoolBusiness.path,
    validate('param', AdminSchoolParams),
    validate('json', SchoolBusinessBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { businessId } = c.req.valid('json');
      await asPlatform(c, OPERATOR, async (db) => {
        await requireSchool(db, schoolId);
        const q = db.query;
        if (businessId === null) {
          await q.deleteFrom('school_businesses').where('school_id', '=', schoolId).execute();
        } else {
          await requireBusiness(db, businessId);
          await q
            .insertInto('school_businesses')
            .values({ school_id: schoolId, business_id: businessId })
            .onConflict((oc) => oc.column('school_id').doUpdateSet({ business_id: businessId }))
            .execute();
        }
        await platformAudit(c, db, 'platform.school_business', schoolId, { businessId });
      });
      return c.json(routes.setSchoolBusiness.response.parse(ok));
    },
  );
