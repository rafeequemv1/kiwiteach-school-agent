import { ClassParams, ReportNoteBody, routes, StudentParams } from '@kiwiteach/shared';
import { Hono } from 'hono';
import { requireFeature } from '../billing/limits';
import type { AppEnv } from '../env';
import { readNote } from '../lib/report-card';
import { classReport, studentReport } from '../lib/reports';
import { loadStudent } from '../lib/roster';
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
    const body = await inSchool(c, schoolId, 'students.manage', async (db) => {
      await requireFeature(db, schoolId, 'reports');
      return classReport(db, schoolId, classId);
    });
    return c.json(routes.classReport.response.parse(body));
  })

  .get(routes.studentReport.path, validate('param', StudentParams), async (c) => {
    const { schoolId, studentId } = c.req.valid('param');
    const body = await inSchool(c, schoolId, 'students.manage', async (db) => {
      await requireFeature(db, schoolId, 'studentProfiles');
      return studentReport(db, schoolId, studentId);
    });
    return c.json(routes.studentReport.response.parse(body));
  })
  .patch(
    routes.saveReportNote.path,
    validate('param', StudentParams),
    validate('json', ReportNoteBody),
    async (c) => {
      const { schoolId, studentId } = c.req.valid('param');
      const { body } = c.req.valid('json');
      const note = await inSchool(c, schoolId, 'students.manage', async (db) => {
        await loadStudent(db, schoolId, studentId);
        if (!body) {
          await db.query
            .deleteFrom('report_notes')
            .where('school_id', '=', schoolId)
            .where('student_id', '=', studentId)
            .execute();
          return null;
        }
        const values = {
          body,
          updated_by: c.var.user.id,
          updated_at: Math.floor(Date.now() / 1000),
        };
        await db.query
          .insertInto('report_notes')
          .values({ school_id: schoolId, student_id: studentId, ...values })
          .onConflict((oc) => oc.columns(['school_id', 'student_id']).doUpdateSet(values))
          .execute();
        return readNote(db, schoolId, studentId);
      });
      return c.json(routes.saveReportNote.response.parse({ note }));
    },
  );
