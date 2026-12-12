import {
  ImportStudentsBody,
  routes,
  SchoolParams,
  StudentFields,
  StudentParams,
  StudentsQuery,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { requireStudentSeats } from '../billing/limits';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { checkClass, loadStudent, STUDENT_COLUMNS, toRosterStudent } from '../lib/roster';
import { importStudents, writeStudent } from '../lib/roster-write';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * The roster: everyone a school teaches, added one by one or pasted from a
 * spreadsheet. Roll numbers are unique within a school.
 */

const SHOWN = 1000;
const now = () => Math.floor(Date.now() / 1000);

export const studentRoutes = new Hono<AppEnv>()
  .get(
    routes.students.path,
    validate('param', SchoolParams),
    validate('query', StudentsQuery),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { classId, q } = c.req.valid('query');
      const rows = await inSchool(c, schoolId, 'students.manage', (db) => {
        let query = db.query
          .selectFrom('school_students as s')
          .select(STUDENT_COLUMNS)
          .where('s.school_id', '=', schoolId);
        if (classId) query = query.where('s.class_id', '=', classId);
        if (q) {
          // % and _ in the search only widen it.
          const like = `%${q}%`;
          query = query.where((eb) =>
            eb.or([
              eb('s.name', 'like', like),
              eb('s.roll_number', 'like', like),
              eb('s.email', 'like', like),
            ]),
          );
        }
        return query
          .orderBy('s.roll_number')
          .orderBy('s.name')
          .limit(SHOWN + 1)
          .execute();
      });
      return c.json(
        routes.students.response.parse({
          students: rows.slice(0, SHOWN).map(toRosterStudent),
          truncated: rows.length > SHOWN,
        }),
      );
    },
  )

  .post(
    routes.addStudent.path,
    validate('param', SchoolParams),
    validate('json', StudentFields),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const body = c.req.valid('json');
      const student = await inSchool(c, schoolId, 'students.manage', async (db) => {
        await checkClass(db, schoolId, body.classId);
        await requireStudentSeats(db, schoolId, 1);
        const id = crypto.randomUUID();
        await writeStudent(() =>
          db.query
            .insertInto('school_students')
            .values({
              id,
              school_id: schoolId,
              class_id: body.classId ?? null,
              name: body.name,
              roll_number: body.rollNumber ?? null,
              email: body.email ?? null,
              phone: body.phone ?? null,
            })
            .execute(),
        );
        return toRosterStudent(await loadStudent(db, schoolId, id));
      });
      return c.json(routes.addStudent.response.parse({ student }), 201);
    },
  )

  .post(
    routes.importStudents.path,
    validate('param', SchoolParams),
    validate('json', ImportStudentsBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { classId, students } = c.req.valid('json');
      const result = await inSchool(c, schoolId, 'students.manage', async (db) => {
        return importStudents(db, schoolId, classId, students);
      });
      return c.json(routes.importStudents.response.parse(result), 201);
    },
  )

  .patch(
    routes.updateStudent.path,
    validate('param', StudentParams),
    validate('json', StudentFields),
    async (c) => {
      const { schoolId, studentId } = c.req.valid('param');
      const body = c.req.valid('json');
      const student = await inSchool(c, schoolId, 'students.manage', async (db) => {
        await loadStudent(db, schoolId, studentId);
        await checkClass(db, schoolId, body.classId);
        await writeStudent(() =>
          db.query
            .updateTable('school_students')
            .set({
              name: body.name,
              roll_number: body.rollNumber ?? null,
              email: body.email ?? null,
              phone: body.phone ?? null,
              class_id: body.classId ?? null,
              updated_at: now(),
            })
            .where('school_id', '=', schoolId)
            .where('id', '=', studentId)
            .execute(),
        );
        return toRosterStudent(await loadStudent(db, schoolId, studentId));
      });
      return c.json(routes.updateStudent.response.parse({ student }));
    },
  )

  .delete(routes.deleteStudent.path, validate('param', StudentParams), async (c) => {
    const { schoolId, studentId } = c.req.valid('param');
    // Their online test results stay with the exams.
    await inSchool(c, schoolId, 'students.manage', async (db) => {
      const res = await db.query
        .deleteFrom('school_students')
        .where('school_id', '=', schoolId)
        .where('id', '=', studentId)
        .executeTakeFirst();
      if (Number(res.numDeletedRows) === 0) {
        throw new ApiError(404, 'student_not_found', 'Student not found.');
      }
    });
    return c.json({ ok: true as const });
  });
