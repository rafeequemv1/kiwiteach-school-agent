import { constraintOf, type TenantDb } from '@kiwiteach/db';
import { CodeParams, routes } from '@kiwiteach/shared';
import { type Context, Hono } from 'hono';
import { requireStaffSeats, requireStudentSeats } from '../billing/limits';
import type { AppEnv, AuthUser } from '../env';
import { ApiError } from '../errors';
import { EXAM_COLUMNS, examInfo, now } from '../exams/exam-info';
import { asUser, joiningSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Codes people type: an online exam's code, a class's join code, or a
 * school's staff code (teachers joining the school). One box takes all three. Joining a class makes the student a member of its school and
 * puts their account on the class roster, so exams set for the class appear
 * for them and their results reach the school's reports.
 */

async function classByCode(db: TenantDb, code: string) {
  return db.query
    .selectFrom('school_classes')
    .select(['id', 'school_id', 'name'])
    .where('join_code', '=', code)
    .executeTakeFirst();
}

async function schoolByStaffCode(db: TenantDb, code: string) {
  const row = await db.query
    .selectFrom('schools')
    .select('id')
    .where('staff_code', '=', code)
    .executeTakeFirst();
  return row && { staffSchool: row.id };
}

async function memberRole(db: TenantDb, schoolId: string, userId: string) {
  const row = await db.query
    .selectFrom('memberships')
    .select('role')
    .where('school_id', '=', schoolId)
    .where('user_id', '=', userId)
    .executeTakeFirst();
  return row?.role;
}

const studentMember = () =>
  new ApiError(
    409,
    'student_member',
    'You are a student of this school, so you cannot join it as staff.',
  );

/** Makes a teacher account a teacher of the school; members keep their role. */
async function joinStaff(c: Context<AppEnv>, schoolId: string) {
  const user = c.var.user;
  if (user.accountType === 'student') {
    throw new ApiError(403, 'teachers_only', 'Only teacher accounts can join with a staff code.');
  }
  return joiningSchool(c, schoolId, async (db) => {
    const role = await memberRole(db, schoolId, user.id);
    // A student cannot make themselves staff of their own school.
    if (role === 'student') throw studentMember();
    if (!role) {
      await requireStaffSeats(db, schoolId);
      await db.query
        .insertInto('memberships')
        .values({ school_id: schoolId, user_id: user.id, role: 'teacher' })
        .onConflict((oc) => oc.doNothing())
        .execute();
      await db.query
        .insertInto('audit_log')
        .values({
          school_id: schoolId,
          actor_id: user.id,
          action: 'member.join_staff',
          target: user.id,
          request_id: c.var.requestId,
        })
        .execute();
    }
    return { className: null, schoolName: await schoolName(db, schoolId) };
  });
}

async function schoolName(db: TenantDb, schoolId: string) {
  const row = await db.query
    .selectFrom('schools')
    .select('name')
    .where('id', '=', schoolId)
    .executeTakeFirstOrThrow();
  return row.name;
}

/** Links the user to the roster: their own entry, a teacher's entry with their email, or a new one. */
async function joinRoster(db: TenantDb, schoolId: string, classId: string, user: AuthUser) {
  const mine = await db.query
    .selectFrom('school_students')
    .select('id')
    .where('school_id', '=', schoolId)
    .where('user_id', '=', user.id)
    .executeTakeFirst();
  const byEmail = mine
    ? undefined
    : await db.query
        .selectFrom('school_students')
        .select('id')
        .where('school_id', '=', schoolId)
        .where('email', '=', user.email.toLowerCase())
        .where('user_id', 'is', null)
        .orderBy('created_at')
        .executeTakeFirst();
  const existing = mine ?? byEmail;
  if (existing) {
    await db.query
      .updateTable('school_students')
      .set({ class_id: classId, user_id: user.id, updated_at: now() })
      .where('school_id', '=', schoolId)
      .where('id', '=', existing.id)
      .execute();
    return;
  }
  await requireStudentSeats(db, schoolId, 1);
  await db.query
    .insertInto('school_students')
    .values({
      id: crypto.randomUUID(),
      school_id: schoolId,
      class_id: classId,
      name: (user.displayName ?? user.email.split('@')[0] ?? user.email).slice(0, 200),
      email: user.email.toLowerCase(),
      user_id: user.id,
    })
    .execute();
}

export const codeRoutes = new Hono<AppEnv>()
  .get(routes.lookupCode.path, validate('param', CodeParams), async (c) => {
    const { code } = c.req.valid('param');
    const userId = c.var.user.id;
    const found = await asUser(c, async (db) => {
      const exam = await db.query
        .selectFrom('online_exams')
        .select('id')
        .where('code', '=', code)
        .executeTakeFirst();
      if (exam) return { kind: 'exam' as const };
      return (await classByCode(db, code)) ?? schoolByStaffCode(db, code);
    });
    if (!found) throw new ApiError(404, 'code_not_found', 'No test or class has that code.');
    if ('kind' in found) return c.json(routes.lookupCode.response.parse(found));
    if ('staffSchool' in found) {
      const schoolId = found.staffSchool;
      const staff = await joiningSchool(c, schoolId, async (db) => ({
        kind: 'staff' as const,
        schoolName: await schoolName(db, schoolId),
        // A student member is not staff: joining tells them why not.
        joined: ((await memberRole(db, schoolId, userId)) ?? 'student') !== 'student',
      }));
      return c.json(routes.lookupCode.response.parse(staff));
    }
    const body = await joiningSchool(c, found.school_id, async (db) => {
      const mine = await db.query
        .selectFrom('school_students')
        .select('class_id')
        .where('school_id', '=', found.school_id)
        .where('user_id', '=', userId)
        .executeTakeFirst();
      return {
        kind: 'class' as const,
        className: found.name,
        schoolName: await schoolName(db, found.school_id),
        joined: mine?.class_id === found.id,
      };
    });
    return c.json(routes.lookupCode.response.parse(body));
  })

  .post(routes.joinClass.path, validate('param', CodeParams), async (c) => {
    const { code } = c.req.valid('param');
    const user = c.var.user;
    const found = await asUser(
      c,
      async (db) => (await classByCode(db, code)) ?? schoolByStaffCode(db, code),
    );
    if (!found) throw new ApiError(404, 'code_not_found', 'No class has that code.');
    if ('staffSchool' in found) {
      return c.json(routes.joinClass.response.parse(await joinStaff(c, found.staffSchool)));
    }
    const body = await joiningSchool(c, found.school_id, async (db) => {
      // Staff who join their own class keep their role.
      if (!(await memberRole(db, found.school_id, user.id))) {
        await db.query
          .insertInto('memberships')
          .values({ school_id: found.school_id, user_id: user.id, role: 'student' })
          .onConflict((oc) => oc.doNothing())
          .execute();
      }
      try {
        await joinRoster(db, found.school_id, found.id, user);
      } catch (err) {
        // A second click at the same moment already joined.
        if (constraintOf(err)?.kind !== 'unique') throw err;
      }
      return { className: found.name, schoolName: await schoolName(db, found.school_id) };
    });
    return c.json(routes.joinClass.response.parse(body));
  })

  .get(routes.assignedExams.path, async (c) => {
    const userId = c.var.user.id;
    const t = now();
    const rows = await asUser(c, (db) =>
      db.query
        .selectFrom('school_students as r')
        .innerJoin('exam_classes as k', 'k.class_id', 'r.class_id')
        .innerJoin('online_exams as e', 'e.id', 'k.exam_id')
        .select(EXAM_COLUMNS)
        .where('r.user_id', '=', userId)
        .where('e.closes_at', '>', t)
        .where(({ not, exists, selectFrom }) =>
          not(
            exists(
              selectFrom('exam_attempts as a')
                .select('a.exam_id')
                .where('a.user_id', '=', userId)
                .whereRef('a.exam_id', '=', 'e.id'),
            ),
          ),
        )
        .orderBy('e.opens_at')
        .limit(50)
        .execute(),
    );
    return c.json(routes.assignedExams.response.parse({ exams: rows.map(examInfo), now: t }));
  });
