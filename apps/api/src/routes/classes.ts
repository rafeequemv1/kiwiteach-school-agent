import { constraintOf } from '@kiwiteach/db';
import { ClassBody, ClassParams, routes, SchoolParams } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { newExamCode } from '../exams/exam-info';
import { classesQuery, loadClass, toClass } from '../lib/roster';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * A school's classes. Each has a join code: students who enter it join the
 * school as students and are put on the class's roster with their account.
 */

const nameTaken = () =>
  new ApiError(409, 'class_name_taken', 'A class with that name already exists.', {
    details: { name: ['A class with that name already exists.'] },
  });

/** Runs a write that sets a class name or code; a clash on the name answers 409. */
async function writeClass(run: () => Promise<unknown>) {
  try {
    await run();
  } catch (err) {
    const c = constraintOf(err);
    if (c?.kind === 'unique' && c.detail.includes('name')) throw nameTaken();
    throw err;
  }
}

export const classRoutes = new Hono<AppEnv>()
  .get(routes.classes.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const classes = await inSchool(c, schoolId, 'students.manage', async (db) =>
      (await classesQuery(db, schoolId).limit(500).execute()).map(toClass),
    );
    return c.json(routes.classes.response.parse({ classes }));
  })

  .post(
    routes.createClass.path,
    validate('param', SchoolParams),
    validate('json', ClassBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { name } = c.req.valid('json');
      const body = await inSchool(c, schoolId, 'students.manage', async (db) => {
        const id = crypto.randomUUID();
        await writeClass(() =>
          db.query
            .insertInto('school_classes')
            .values({ id, school_id: schoolId, name, join_code: newExamCode() })
            .execute(),
        );
        return { class: await loadClass(db, schoolId, id) };
      });
      return c.json(routes.createClass.response.parse(body), 201);
    },
  )

  .patch(
    routes.renameClass.path,
    validate('param', ClassParams),
    validate('json', ClassBody),
    async (c) => {
      const { schoolId, classId } = c.req.valid('param');
      const { name } = c.req.valid('json');
      const body = await inSchool(c, schoolId, 'students.manage', async (db) => {
        await loadClass(db, schoolId, classId);
        await writeClass(() =>
          db.query
            .updateTable('school_classes')
            .set({ name })
            .where('school_id', '=', schoolId)
            .where('id', '=', classId)
            .execute(),
        );
        return { class: await loadClass(db, schoolId, classId) };
      });
      return c.json(routes.renameClass.response.parse(body));
    },
  )

  .post(routes.newClassCode.path, validate('param', ClassParams), async (c) => {
    const { schoolId, classId } = c.req.valid('param');
    // A new code stops the old one working (say it was shared too widely).
    const body = await inSchool(c, schoolId, 'students.manage', async (db) => {
      await loadClass(db, schoolId, classId);
      await db.query
        .updateTable('school_classes')
        .set({ join_code: newExamCode() })
        .where('school_id', '=', schoolId)
        .where('id', '=', classId)
        .execute();
      return { class: await loadClass(db, schoolId, classId) };
    });
    return c.json(routes.newClassCode.response.parse(body));
  })

  .delete(routes.deleteClass.path, validate('param', ClassParams), async (c) => {
    const { schoolId, classId } = c.req.valid('param');
    // Its students stay on the roster, without a class.
    await inSchool(c, schoolId, 'students.manage', async (db) => {
      const res = await db.query
        .deleteFrom('school_classes')
        .where('school_id', '=', schoolId)
        .where('id', '=', classId)
        .executeTakeFirst();
      if (Number(res.numDeletedRows) === 0) {
        throw new ApiError(404, 'class_not_found', 'Class not found.');
      }
    });
    return c.json({ ok: true as const });
  });
