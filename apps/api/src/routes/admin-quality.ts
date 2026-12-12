import {
  FindingParams,
  QualityChapterQuery,
  QualityQuestionParams,
  QualityRunBody,
  ResolveFindingBody,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { QUESTION_COLUMNS, toBankQuestion } from '../lib/bank-question';
import { chapterState, loadQualityChapter, runQualityBatch } from '../lib/quality-run';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * The AI quality check for operators: reviews a chapter's questions a few at
 * a time (the admin page runs it as a background job, admin-bg-jobs.ts), keeps the
 * issues found, and lets the operator mark each fixed or dismissed. A question
 * is checked again after it changes. Spend is booked against the platform's
 * monthly AI ceiling.
 */

const OPERATOR = ['operator'] as const;

export const adminQualityRoutes = new Hono<AppEnv>()
  .get(routes.qualityChapter.path, validate('query', QualityChapterQuery), async (c) => {
    const { chapterId, status, since } = c.req.valid('query');
    const result = await asPlatform(c, OPERATOR, async (db) => {
      await loadQualityChapter(db, chapterId);
      const [{ questions, unchecked }, findings] = await Promise.all([
        chapterState(db, chapterId, since),
        db.query
          .selectFrom('question_quality_findings as f')
          .innerJoin('question_bank_neet as q', 'q.id', 'f.question_id')
          .select([
            'f.id',
            'f.question_id',
            'q.question_text',
            'f.category',
            'f.severity',
            'f.note',
            'f.status',
            'f.created_at',
          ])
          .where('f.chapter_id', '=', chapterId)
          .where('f.status', '=', status)
          .orderBy('f.created_at', 'desc')
          .limit(500)
          .execute(),
      ]);
      return {
        total: questions.length,
        checked: questions.length - unchecked.length,
        findings: findings.map((f) => ({
          id: f.id,
          questionId: f.question_id,
          questionText: f.question_text.slice(0, 400),
          category: f.category,
          severity: f.severity,
          note: f.note,
          status: f.status,
          createdAt: f.created_at,
        })),
      };
    });
    return c.json(routes.qualityChapter.response.parse(result));
  })

  .post(routes.qualityRun.path, validate('json', QualityRunBody), async (c) => {
    const { chapterId, batch, since } = c.req.valid('json');
    const result = await asPlatform(c, OPERATOR, (db) =>
      runQualityBatch(c, db, { chapterId, batch, since }),
    ).catch((err: unknown) => {
      if (err instanceof ApiError && err.code === 'ai_platform_limit')
        c.header('Retry-After', '3600');
      throw err;
    });
    return c.json(routes.qualityRun.response.parse(result));
  })

  .get(routes.qualityQuestion.path, validate('param', QualityQuestionParams), async (c) => {
    const { questionId } = c.req.valid('param');
    const row = await asPlatform(c, OPERATOR, (db) =>
      db.query
        .selectFrom('question_bank_neet as q')
        .select(QUESTION_COLUMNS)
        .where('q.id', '=', questionId)
        .executeTakeFirst(),
    );
    if (!row) throw new ApiError(404, 'question_not_found', 'Question not found.');
    return c.json(routes.qualityQuestion.response.parse({ question: toBankQuestion(row) }));
  })

  .patch(
    routes.qualityResolve.path,
    validate('param', FindingParams),
    validate('json', ResolveFindingBody),
    async (c) => {
      const { findingId } = c.req.valid('param');
      const { status } = c.req.valid('json');
      await asPlatform(c, OPERATOR, async (db) => {
        const done = await db.query
          .updateTable('question_quality_findings')
          .set({
            status,
            resolved_by: status === 'open' ? null : c.var.user.id,
            resolved_at: status === 'open' ? null : Math.floor(Date.now() / 1000),
          })
          .where('id', '=', findingId)
          .executeTakeFirst();
        if (Number(done.numUpdatedRows) === 0) {
          throw new ApiError(404, 'finding_not_found', 'Finding not found.');
        }
      });
      return c.json({ ok: true as const });
    },
  );
