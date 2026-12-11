import { ClassParams, routes, StudentParams } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { classReport, studentReport } from '../lib/reports';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Reports on online tests: a class's students across its tests, and one
 * student's history with a subject breakdown. Results reach a roster entry
 * through the account that joined with the class code.
 */

export const reportRoutes = new Hono<AppEnv>()
  .get(routes.classReport.path, validate('param', ClassParams), async (c) => {
    const { schoolId, classId } = c.req.valid('param');
    const body = await inSchool(c, schoolId, 'students.manage', (db) =>
      classReport(db, schoolId, classId),
    );
    return c.json(routes.classReport.response.parse(body));
  })

  .get(routes.studentReport.path, validate('param', StudentParams), async (c) => {
    const { schoolId, studentId } = c.req.valid('param');
    const body = await inSchool(c, schoolId, 'students.manage', (db) =>
      studentReport(db, schoolId, studentId),
    );
    return c.json(routes.studentReport.response.parse(body));
  });
