import type { DB } from '@kiwiteach/db';
import {
  EditResultBody,
  ResultParams,
  ResultSettingsBody,
  routes,
  SaveResultsBody,
  type SaveResultsResponse,
  TestParams,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { ExpressionBuilder } from 'kysely';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import {
  gradedValues,
  gradingContext,
  keyFor,
  regradeAll,
  resultsBody,
  resultsQuery,
  rosterMatcher,
  toPaperResult,
} from '../lib/paper-results';
import { checkClass, loadStudent } from '../lib/roster';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';
import { log } from '../log';

/**
 * Results of a printed class test (decision 0019): sheets read in the browser
 * from a spreadsheet or scans are graded here with their set's key, matched
 * to the roster by roll number, fixed and matched by hand, and deleted.
 */

const now = () => Math.floor(Date.now() / 1000);

export const paperResultRoutes = new Hono<AppEnv>()
  .get(routes.paperResults.path, validate('param', TestParams), async (c) => {
    const { schoolId, testId } = c.req.valid('param');
    const body = await inSchool(c, schoolId, 'tests.write', async (db) =>
      resultsBody(db, schoolId, await gradingContext(db, schoolId, testId)),
    );
    return c.json(routes.paperResults.response.parse(body));
  })

  /** Sets the class and marking, then grades and matches every sheet again. */
  .patch(
    routes.setResultSettings.path,
    validate('param', TestParams),
    validate('json', ResultSettingsBody),
    async (c) => {
      const { schoolId, testId } = c.req.valid('param');
      const { classId, marking } = c.req.valid('json');
      const body = await inSchool(c, schoolId, 'tests.write', async (db) => {
        await gradingContext(db, schoolId, testId);
        await checkClass(db, schoolId, classId);
        const values = {
          class_id: classId,
          marks_correct: marking.correct,
          marks_wrong: marking.wrong,
          marks_blank: marking.blank,
          updated_at: now(),
        };
        await db.query
          .insertInto('paper_result_settings')
          .values({ test_id: testId, school_id: schoolId, ...values })
          .onConflict((oc) => oc.column('test_id').doUpdateSet(values))
          .execute();
        const ctx = await gradingContext(db, schoolId, testId);
        await regradeAll(db, schoolId, ctx);
        return resultsBody(db, schoolId, ctx);
      });
      return c.json(routes.setResultSettings.response.parse(body));
    },
  )

  /**
   * Saves sheets. A sheet matched to a student replaces that student's
   * earlier sheet; an unmatched one replaces an unmatched sheet with the same
   * roll number.
   */
  .post(
    routes.saveResults.path,
    validate('param', TestParams),
    validate('json', SaveResultsBody),
    async (c) => {
      const { schoolId, testId } = c.req.valid('param');
      const { source, rows } = c.req.valid('json');
      const userId = c.var.user.id;
      const out = await inSchool(c, schoolId, 'tests.write', async (db) => {
        const ctx = await gradingContext(db, schoolId, testId);
        const match = await rosterMatcher(db, schoolId, ctx.classId);
        const result: SaveResultsResponse = { saved: 0, matched: 0, unmatched: 0, errors: [] };
        const writes = rows.flatMap((row, i) => {
          const key = keyFor(ctx, row.setCode);
          if (!key) {
            result.errors.push({ row: i + 1, code: 'set_unknown' });
            return [];
          }
          if (row.answers.length > key.length) {
            result.errors.push({ row: i + 1, code: 'answers_too_long' });
            return [];
          }
          const studentId = match(row.rollNumber);
          result.saved += 1;
          if (studentId) result.matched += 1;
          else result.unmatched += 1;
          const sameRoll = (eb: ExpressionBuilder<DB, 'paper_results'>) =>
            eb.and([eb('student_id', 'is', null), eb('roll_number', '=', row.rollNumber)]);
          return [
            db.query
              .deleteFrom('paper_results')
              .where('school_id', '=', schoolId)
              .where('test_id', '=', testId)
              .where((eb) =>
                studentId ? eb.or([eb('student_id', '=', studentId), sameRoll(eb)]) : sameRoll(eb),
              ),
            db.query.insertInto('paper_results').values({
              id: crypto.randomUUID(),
              test_id: testId,
              school_id: schoolId,
              student_id: studentId,
              roll_number: row.rollNumber,
              set_code: row.setCode,
              answers: row.answers,
              source,
              ...gradedValues(key, row.answers, ctx.marking),
              created_by: userId,
            }),
          ];
        });
        // Pairs stay in one batch, so a later row for the same student wins.
        for (let i = 0; i < writes.length; i += 100) await db.batch(writes.slice(i, i + 100));
        return result;
      });
      log('info', 'paper_results.saved', {
        saved: out.saved,
        matched: out.matched,
        errors: out.errors.length,
      });
      return c.json(routes.saveResults.response.parse(out), 201);
    },
  )

  /** Matches a sheet to a student by hand, or fixes its set or answers. */
  .patch(
    routes.editResult.path,
    validate('param', ResultParams),
    validate('json', EditResultBody),
    async (c) => {
      const { schoolId, testId, resultId } = c.req.valid('param');
      const body = c.req.valid('json');
      const result = await inSchool(c, schoolId, 'tests.write', async (db) => {
        const ctx = await gradingContext(db, schoolId, testId);
        const row = await resultsQuery(db, schoolId, testId)
          .where('r.id', '=', resultId)
          .executeTakeFirst();
        if (!row) throw new ApiError(404, 'result_not_found', 'Result not found.');
        const studentId = body.studentId === undefined ? row.student_id : body.studentId;
        if (studentId && studentId !== row.student_id) {
          await loadStudent(db, schoolId, studentId);
          const other = await db.query
            .selectFrom('paper_results')
            .select('id')
            .where('school_id', '=', schoolId)
            .where('test_id', '=', testId)
            .where('student_id', '=', studentId)
            .executeTakeFirst();
          if (other) {
            throw new ApiError(409, 'result_exists', 'That student already has a sheet.');
          }
        }
        const setCode = body.setCode === undefined ? row.set_code : body.setCode;
        const answers = body.answers ?? row.answers;
        const key = keyFor(ctx, setCode);
        if (!key) throw new ApiError(400, 'set_unknown', 'This test has no such set.');
        if (answers.length > key.length) {
          throw new ApiError(400, 'answers_too_long', 'More answers than questions.');
        }
        const changedMarks = body.answers !== undefined || body.setCode !== undefined;
        await db.query
          .updateTable('paper_results')
          .set({
            student_id: studentId,
            set_code: setCode,
            answers,
            ...(changedMarks ? { source: 'manual' as const } : {}),
            ...gradedValues(key, answers, ctx.marking),
            updated_at: now(),
          })
          .where('school_id', '=', schoolId)
          .where('id', '=', resultId)
          .execute();
        return resultsQuery(db, schoolId, testId)
          .where('r.id', '=', resultId)
          .executeTakeFirstOrThrow();
      });
      return c.json(routes.editResult.response.parse({ result: toPaperResult(result) }));
    },
  )

  .delete(routes.deleteResult.path, validate('param', ResultParams), async (c) => {
    const { schoolId, testId, resultId } = c.req.valid('param');
    await inSchool(c, schoolId, 'tests.write', async (db) => {
      const gone = await db.query
        .deleteFrom('paper_results')
        .where('school_id', '=', schoolId)
        .where('test_id', '=', testId)
        .where('id', '=', resultId)
        .executeTakeFirst();
      if (Number(gone.numDeletedRows) === 0) {
        throw new ApiError(404, 'result_not_found', 'Result not found.');
      }
    });
    return c.json(routes.deleteResult.response.parse({ ok: true }));
  });
