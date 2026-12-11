import { constraintOf } from '@kiwiteach/db';
import {
  AdminReportParams,
  ReportParams,
  ReportQuestionBody,
  routes,
  SchoolParams,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { QUESTION_COLUMNS, toBankQuestion } from '../lib/bank-question';
import { inChunks } from '../lib/chunks';
import { bank } from '../lib/class-test';
import { asPlatform, inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Teachers report bank questions (out of syllabus, wrong figure); their
 * school's tests then skip them. KiwiTeach operators see every report, fix the
 * question, and dismiss the reports.
 */

const OPERATOR = ['operator'] as const;

export const questionReportRoutes = new Hono<AppEnv>()
  .post(
    routes.reportQuestion.path,
    validate('param', SchoolParams),
    validate('json', ReportQuestionBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { questionId, reason } = c.req.valid('json');
      const userId = c.var.user.id;
      await inSchool(c, schoolId, 'questions.read', async (db) => {
        const reachable = await bank(db, schoolId)
          .innerJoin('question_bank_neet as q', 'q.chapter_id', 'c.id')
          .select('q.id')
          .where('q.id', '=', questionId)
          .executeTakeFirst();
        if (!reachable) throw new ApiError(404, 'question_not_found', 'Question not found.');
        try {
          await db.query
            .insertInto('question_flags')
            .values({ school_id: schoolId, question_id: questionId, reason, flagged_by: userId })
            .execute();
        } catch (err) {
          // Reported already by someone in this school: nothing more to do.
          if (constraintOf(err)?.kind !== 'unique') throw err;
        }
      });
      return c.json({ ok: true as const });
    },
  )

  .delete(routes.unreportQuestion.path, validate('param', ReportParams), async (c) => {
    const { schoolId, questionId, reason } = c.req.valid('param');
    await inSchool(c, schoolId, 'questions.read', (db) =>
      db.query
        .deleteFrom('question_flags')
        .where('school_id', '=', schoolId)
        .where('question_id', '=', questionId)
        .where('reason', '=', reason)
        .execute(),
    );
    return c.json({ ok: true as const });
  })

  .get(routes.questionReports.path, async (c) => {
    const reports = await asPlatform(c, OPERATOR, async (db) => {
      const flags = await db.query
        .selectFrom('question_flags as f')
        .innerJoin('schools as s', 's.id', 'f.school_id')
        .select(['f.question_id', 'f.reason', 'f.created_at', 's.name as school'])
        .orderBy('f.created_at')
        .limit(1000)
        .execute();
      const ids = [...new Set(flags.map((f) => f.question_id))];
      const questions = await inChunks(ids, (part) =>
        db.query
          .selectFrom('question_bank_neet as q')
          .leftJoin('chapters as ch', 'ch.id', 'q.chapter_id')
          .select([...QUESTION_COLUMNS, 'ch.name as chapter_name'])
          .where('q.id', 'in', part)
          .execute(),
      );
      const byId = new Map(questions.map((q) => [q.id, q]));
      return ids.flatMap((id) => {
        const q = byId.get(id);
        if (!q) return [];
        const mine = flags.filter((f) => f.question_id === id);
        return [
          {
            question: toBankQuestion(q),
            chapterName: q.chapter_name,
            reasons: [...new Set(mine.map((f) => f.reason))],
            schools: [...new Set(mine.map((f) => f.school))],
            firstReportedAt: Math.min(...mine.map((f) => f.created_at)),
          },
        ];
      });
    });
    return c.json(routes.questionReports.response.parse({ reports }));
  })

  .delete(routes.dismissReports.path, validate('param', AdminReportParams), async (c) => {
    const { questionId } = c.req.valid('param');
    await asPlatform(c, OPERATOR, (db) =>
      db.query.deleteFrom('question_flags').where('question_id', '=', questionId).execute(),
    );
    return c.json({ ok: true as const });
  });
