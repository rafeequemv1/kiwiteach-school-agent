import type { SubjectTally } from '@kiwiteach/shared';
import { ClassParams, ReportNoteBody, routes, StudentParams } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { practiceReport, readNote } from '../lib/report-card';
import { loadClass, loadStudent, toRosterStudent } from '../lib/roster';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Reports on online tests: a class's students across its tests, and one
 * student's history with a subject breakdown. Results reach a roster entry
 * through the account that joined with the class code.
 */

const EXAMS_SHOWN = 60;

export const reportRoutes = new Hono<AppEnv>()
  .get(routes.classReport.path, validate('param', ClassParams), async (c) => {
    const { schoolId, classId } = c.req.valid('param');
    const body = await inSchool(c, schoolId, 'students.manage', async (db) => {
      const klass = await loadClass(db, schoolId, classId);
      const [students, assigned, results] = await Promise.all([
        db.query
          .selectFrom('school_students')
          .select(['id', 'name', 'roll_number', 'user_id'])
          .where('school_id', '=', schoolId)
          .where('class_id', '=', classId)
          .orderBy('roll_number')
          .orderBy('name')
          .limit(2000)
          .execute(),
        // Exams set for the class, taken or not.
        db.query
          .selectFrom('exam_classes as k')
          .innerJoin('online_exams as e', 'e.id', 'k.exam_id')
          .select(['e.id', 'e.name', 'e.opens_at', 'e.question_count', 'e.marks_correct'])
          .where('k.school_id', '=', schoolId)
          .where('k.class_id', '=', classId)
          .where('e.school_id', '=', schoolId)
          .execute(),
        // Every graded attempt by a student of this class at this school's exams.
        db.query
          .selectFrom('online_exams as e')
          .innerJoin('exam_attempts as a', 'a.exam_id', 'e.id')
          .innerJoin('school_students as s', 's.user_id', 'a.user_id')
          .select([
            's.id as student_id',
            'a.score',
            'e.id',
            'e.name',
            'e.opens_at',
            'e.question_count',
            'e.marks_correct',
          ])
          .where('s.school_id', '=', schoolId)
          .where('s.class_id', '=', classId)
          .where('e.school_id', '=', schoolId)
          .where('a.status', '=', 'submitted')
          .execute(),
      ]);
      const exams = new Map<
        string,
        { id: string; name: string; opensAt: number; maxScore: number }
      >();
      for (const e of [...assigned, ...results]) {
        exams.set(e.id, {
          id: e.id,
          name: e.name,
          opensAt: e.opens_at,
          maxScore: e.question_count * e.marks_correct,
        });
      }
      const shown = [...exams.values()]
        .sort((a, b) => b.opensAt - a.opensAt)
        .slice(0, EXAMS_SHOWN)
        .reverse();
      const scores = new Map<string, Record<string, number>>();
      for (const r of results) {
        if (r.score === null) continue;
        const row = scores.get(r.student_id) ?? {};
        // With retakes, a student's best attempt counts.
        row[r.id] = Math.max(row[r.id] ?? Number.NEGATIVE_INFINITY, r.score);
        scores.set(r.student_id, row);
      }
      return {
        class: klass,
        exams: shown,
        students: students.map((s) => ({
          id: s.id,
          name: s.name,
          rollNumber: s.roll_number,
          joined: s.user_id !== null,
          scores: scores.get(s.id) ?? {},
        })),
      };
    });
    return c.json(routes.classReport.response.parse(body));
  })

  .get(routes.studentReport.path, validate('param', StudentParams), async (c) => {
    const { schoolId, studentId } = c.req.valid('param');
    const body = await inSchool(c, schoolId, 'students.manage', async (db) => {
      const student = await loadStudent(db, schoolId, studentId);
      const klass = student.class_id
        ? await db.query
            .selectFrom('school_classes')
            .select('name')
            .where('school_id', '=', schoolId)
            .where('id', '=', student.class_id)
            .executeTakeFirst()
        : undefined;
      const attempts = student.user_id
        ? await db.query
            .selectFrom('online_exams as e')
            .innerJoin('exam_attempts as a', 'a.exam_id', 'e.id')
            .select([
              'e.id',
              'e.name',
              'e.question_count',
              'e.marks_correct',
              'a.attempt_no',
              'a.submitted_at',
              'a.score',
              'a.correct_count',
              'a.wrong_count',
              'a.unattempted_count',
              'a.breakdown',
            ])
            .where('e.school_id', '=', schoolId)
            .where('a.user_id', '=', student.user_id)
            .where('a.status', '=', 'submitted')
            .orderBy('a.submitted_at')
            .limit(500)
            .execute()
        : [];
      // With retakes, the best attempt at each exam counts toward totals.
      const bestOf = new Map<string, (typeof attempts)[number]>();
      for (const a of attempts) {
        const seen = bestOf.get(a.id);
        if (!seen || (a.score ?? 0) > (seen.score ?? 0)) bestOf.set(a.id, a);
      }
      const [practice, note] = await Promise.all([
        student.user_id ? practiceReport(db, schoolId, student.user_id) : null,
        readNote(db, schoolId, studentId),
      ]);
      return {
        student: toRosterStudent(student),
        className: klass?.name ?? null,
        practice,
        note,
        attempts: attempts.map((a) => ({
          attemptNo: a.attempt_no,
          counted: bestOf.get(a.id) === a,
          examId: a.id,
          examName: a.name,
          submittedAt: a.submitted_at ?? 0,
          score: a.score ?? 0,
          maxScore: a.question_count * a.marks_correct,
          correct: a.correct_count ?? 0,
          wrong: a.wrong_count ?? 0,
          unattempted: a.unattempted_count ?? 0,
          subjects: (a.breakdown ? JSON.parse(a.breakdown) : {}) as Record<string, SubjectTally>,
        })),
      };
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
