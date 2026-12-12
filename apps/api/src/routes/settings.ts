import { budgetMonth, constraintOf, type TenantDb } from '@kiwiteach/db';
import {
  MemberParams,
  MemberRoleBody,
  ProfileBody,
  type Role,
  routes,
  SchoolNameBody,
  SchoolParams,
} from '@kiwiteach/shared';
import { type Context, Hono } from 'hono';
import { endOtherSessions } from '../auth/session';
import { isStaffRole, requireStaffSeats } from '../billing/limits';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { newExamCode, now } from '../exams/exam-info';
import { inChunks } from '../lib/chunks';
import { asUser, inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Settings: each person's profile and schools, and for owners and admins
 * their school's name, members, staff code and AI use this month.
 */

const ok = { ok: true } as const;

export function audit(
  c: Context<AppEnv>,
  db: TenantDb,
  schoolId: string,
  action: string,
  target: string | null,
  meta?: object,
) {
  return db.query
    .insertInto('audit_log')
    .values({
      school_id: schoolId,
      actor_id: c.var.user.id,
      action,
      target,
      meta: meta ? JSON.stringify(meta) : null,
      request_id: c.var.requestId,
    })
    .execute();
}

/**
 * Who may change whom: nobody changes the owner, and only the owner makes,
 * changes or removes admins. Admins manage teachers and students.
 */
export async function targetMember(db: TenantDb, schoolId: string, userId: string, actor: Role) {
  const row = await db.query
    .selectFrom('memberships')
    .select('role')
    .where('school_id', '=', schoolId)
    .where('user_id', '=', userId)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'member_not_found', 'That person is not in this school.');
  if (row.role === 'owner') {
    throw new ApiError(403, 'owner_fixed', "The school owner's place cannot be changed.");
  }
  if (row.role === 'admin' && actor !== 'owner') {
    throw new ApiError(403, 'owner_only', 'Only the school owner can change admins.');
  }
  return row.role;
}

async function readStaffCode(db: TenantDb, schoolId: string) {
  const row = await db.query
    .selectFrom('schools')
    .select('staff_code')
    .where('id', '=', schoolId)
    .executeTakeFirstOrThrow();
  return row.staff_code;
}

export const settingsRoutes = new Hono<AppEnv>()
  .patch(routes.updateProfile.path, validate('json', ProfileBody), async (c) => {
    const { displayName } = c.req.valid('json');
    const userId = c.var.user.id;
    await asUser(c, (db) =>
      db.query
        .updateTable('users')
        .set({ display_name: displayName, updated_at: now() })
        .where('id', '=', userId)
        .execute(),
    );
    return c.json(routes.updateProfile.response.parse(ok));
  })

  .post(routes.signOutOthers.path, async (c) => {
    const ended = await endOtherSessions(c);
    return c.json(routes.signOutOthers.response.parse({ ended }));
  })

  .patch(
    routes.renameSchool.path,
    validate('param', SchoolParams),
    validate('json', SchoolNameBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { name } = c.req.valid('json');
      await inSchool(c, schoolId, 'school.manage', async (db) => {
        await db.query.updateTable('schools').set({ name }).where('id', '=', schoolId).execute();
        await audit(c, db, schoolId, 'school.rename', null, { name });
      });
      return c.json(routes.renameSchool.response.parse(ok));
    },
  )

  .patch(
    routes.updateMember.path,
    validate('param', MemberParams),
    validate('json', MemberRoleBody),
    async (c) => {
      const { schoolId, userId } = c.req.valid('param');
      const { role } = c.req.valid('json');
      await inSchool(c, schoolId, 'members.manage', async (db, actor) => {
        const was = await targetMember(db, schoolId, userId, actor);
        if (role === 'admin' && actor !== 'owner') {
          throw new ApiError(403, 'owner_only', 'Only the school owner can make admins.');
        }
        if (was === role) return;
        if (isStaffRole(role) && !isStaffRole(was)) await requireStaffSeats(db, schoolId);
        await db.query
          .updateTable('memberships')
          .set({ role })
          .where('school_id', '=', schoolId)
          .where('user_id', '=', userId)
          .execute();
        await audit(c, db, schoolId, 'member.role', userId, { from: was, to: role });
      });
      return c.json(routes.updateMember.response.parse(ok));
    },
  )

  .delete(routes.removeMember.path, validate('param', MemberParams), async (c) => {
    const { schoolId, userId } = c.req.valid('param');
    if (userId === c.var.user.id) {
      throw new ApiError(400, 'use_leave', 'To leave a school, use Leave school.');
    }
    await inSchool(c, schoolId, 'members.manage', async (db, actor) => {
      const was = await targetMember(db, schoolId, userId, actor);
      await db.query
        .deleteFrom('memberships')
        .where('school_id', '=', schoolId)
        .where('user_id', '=', userId)
        .execute();
      await audit(c, db, schoolId, 'member.remove', userId, { role: was });
    });
    return c.json(routes.removeMember.response.parse(ok));
  })

  .post(routes.leaveSchool.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const userId = c.var.user.id;
    await inSchool(c, schoolId, 'school.read', async (db, role) => {
      if (role === 'owner') {
        throw new ApiError(409, 'owner_cannot_leave', 'The owner cannot leave their own school.');
      }
      await audit(c, db, schoolId, 'member.leave', userId);
      await db.query
        .deleteFrom('memberships')
        .where('school_id', '=', schoolId)
        .where('user_id', '=', userId)
        .execute();
    });
    return c.json(routes.leaveSchool.response.parse(ok));
  })

  .get(routes.staffCode.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const code = await inSchool(c, schoolId, 'members.manage', (db) => readStaffCode(db, schoolId));
    return c.json(routes.staffCode.response.parse({ code }));
  })

  /** A new code replaces the old one, which stops working. */
  .post(routes.newStaffCode.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const code = await inSchool(c, schoolId, 'members.manage', async (db) => {
      for (let attempt = 0; ; attempt++) {
        const code = newExamCode();
        try {
          await db.query
            .updateTable('schools')
            .set({ staff_code: code })
            .where('id', '=', schoolId)
            .execute();
          await audit(c, db, schoolId, 'school.staff_code', null);
          return code;
        } catch (err) {
          if (constraintOf(err)?.kind !== 'unique' || attempt >= 3) throw err;
        }
      }
    });
    return c.json(routes.newStaffCode.response.parse({ code }));
  })

  .delete(routes.clearStaffCode.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    await inSchool(c, schoolId, 'members.manage', async (db) => {
      await db.query
        .updateTable('schools')
        .set({ staff_code: null })
        .where('id', '=', schoolId)
        .execute();
      await audit(c, db, schoolId, 'school.staff_code_off', null);
    });
    return c.json(routes.clearStaffCode.response.parse({ code: null }));
  })

  .get(routes.aiUsage.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const month = budgetMonth();
    const monthStart = Math.floor(Date.parse(`${month}-01T00:00:00Z`) / 1000);
    const body = await inSchool(c, schoolId, 'audit.read', async (db) => {
      const [budget, spend, usage] = await Promise.all([
        db.query
          .selectFrom('ai_budgets')
          .select('monthly_limit_micros')
          .where('school_id', '=', schoolId)
          .executeTakeFirst(),
        db.query
          .selectFrom('ai_spend')
          .select(['spent_micros', 'reserved_micros'])
          .where('school_id', '=', schoolId)
          .where('month', '=', month)
          .executeTakeFirst(),
        db.query
          .selectFrom('ai_usage')
          .select(({ fn }) => [
            'user_id',
            fn.countAll<number>().as('questions'),
            fn.sum<number>('cost_micros').as('cost'),
          ])
          .where('school_id', '=', schoolId)
          .where('created_at', '>=', monthStart)
          .groupBy('user_id')
          .orderBy('cost', 'desc')
          .limit(200)
          .execute(),
      ]);
      const ids = usage.flatMap((u) => (u.user_id ? [u.user_id] : []));
      const names = await inChunks(ids, (part) =>
        db.query
          .selectFrom('memberships as m')
          .innerJoin('users as p', 'p.id', 'm.user_id')
          .select(['m.user_id', 'p.display_name'])
          .where('m.school_id', '=', schoolId)
          .where('m.user_id', 'in', part)
          .execute(),
      );
      const nameOf = new Map(names.map((n) => [n.user_id, n.display_name]));
      return {
        month,
        limitMicros: budget?.monthly_limit_micros ?? 0,
        spentMicros: spend?.spent_micros ?? 0,
        reservedMicros: spend?.reserved_micros ?? 0,
        teachers: usage.map((u) => ({
          userId: u.user_id,
          displayName: (u.user_id && nameOf.get(u.user_id)) ?? null,
          questions: Number(u.questions),
          costMicros: Number(u.cost ?? 0),
        })),
      };
    });
    return c.json(routes.aiUsage.response.parse(body));
  });
