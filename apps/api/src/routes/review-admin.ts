import type { TenantDb } from '@kiwiteach/db';
import {
  AdminEditQuestionBody,
  AdminQuestionParams,
  AdminReviewsQuery,
  QUESTION_KINDS,
  ResolveReviewBody,
  ReviewIdParams,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { sql } from 'kysely';
import * as z from 'zod';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { QUESTION_COLUMNS, toBankQuestion } from '../lib/bank-question';
import { decodeCursor, encodeCursor } from '../lib/cursor';
import { reembed } from '../lib/embed-refresh';
import { questionUpdate } from '../lib/question-fix';
import { MARK_COLUMNS, toReviewMark } from '../lib/review-mark';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/** KiwiTeach operators: every review, approving or dismissing it, and correcting any question. */

const OPERATOR = ['operator'] as const;

/** The columns that put a question in a chapter (re-attaching an orphaned one too). */
async function chapterColumns(db: TenantDb, chapterId: string) {
  const chapter = await db.query
    .selectFrom('chapters')
    .select(['id', 'name', 'subject_name', 'class_name'])
    .where('id', '=', chapterId)
    .executeTakeFirst();
  if (!chapter) throw new ApiError(404, 'chapter_not_found', 'Chapter not found.');
  return {
    chapter_id: chapter.id,
    chapter_name: chapter.name,
    subject_name: chapter.subject_name,
    class_name: chapter.class_name,
  };
}
const Cursor = z.tuple([z.number().int(), z.string().max(64)]);

export const reviewAdminRoutes = new Hono<AppEnv>()
  .get(routes.adminReviews.path, validate('query', AdminReviewsQuery), async (c) => {
    const { status, reviewerId, chapterId, flagged, limit, cursor } = c.req.valid('query');
    const after = cursor === undefined ? null : decodeCursor(cursor, Cursor);
    const { rows, total, questions } = await asPlatform(c, OPERATOR, async (db) => {
      let base = db.query
        .selectFrom('question_review_marks as m')
        .innerJoin('question_bank_neet as q', 'q.id', 'm.question_id');
      if (status !== 'all') base = base.where('m.admin_status', '=', status);
      if (reviewerId) base = base.where('m.reviewer_id', '=', reviewerId);
      if (chapterId) base = base.where('q.chapter_id', '=', chapterId);
      if (flagged !== undefined) base = base.where('m.mark_looks_good', '=', flagged ? 0 : 1);

      let page = base
        .innerJoin('users as u', 'u.id', 'm.reviewer_id')
        .select([...MARK_COLUMNS, 'm.reviewer_id', 'u.email', 'u.display_name'])
        .orderBy('m.created_at', 'desc')
        .orderBy('m.id', 'desc')
        .limit(limit + 1);
      if (after) page = page.where(sql<boolean>`(m.created_at, m.id) < (${after[0]}, ${after[1]})`);
      const [rows, count] = await Promise.all([
        page.execute(),
        base.select((eb) => eb.fn.countAll<number>().as('n')).executeTakeFirstOrThrow(),
      ]);
      const ids = rows.slice(0, limit).map((r) => r.question_id);
      const questions =
        ids.length === 0
          ? []
          : await db.query
              .selectFrom('question_bank_neet as q')
              .leftJoin('chapters as ch', 'ch.id', 'q.chapter_id')
              .select([...QUESTION_COLUMNS, 'ch.name as chapter_name'])
              .where('q.id', 'in', ids)
              .execute();
      return { rows, total: count.n, questions };
    });
    const byId = new Map(questions.map((q) => [q.id, q]));
    const shown = rows.slice(0, limit);
    const last = shown.at(-1);
    const reviews = shown.flatMap((r) => {
      const q = byId.get(r.question_id);
      if (!q) return [];
      return [
        {
          mark: toReviewMark(r),
          question: toBankQuestion(q),
          chapterName: q.chapter_name,
          reviewer: { id: r.reviewer_id, name: r.display_name, email: r.email },
        },
      ];
    });
    const nextCursor =
      rows.length > limit && last ? encodeCursor([last.created_at, last.id]) : null;
    return c.json(routes.adminReviews.response.parse({ reviews, total, nextCursor }));
  })

  .post(
    routes.resolveReview.path,
    validate('param', ReviewIdParams),
    validate('json', ResolveReviewBody),
    async (c) => {
      const { markId } = c.req.valid('param');
      const { status } = c.req.valid('json');
      const userId = c.var.user.id;
      const mark = await asPlatform(c, OPERATOR, async (db) => {
        const now = Math.floor(Date.now() / 1000);
        const done = await db.query
          .updateTable('question_review_marks')
          .set({
            admin_status: status,
            admin_reviewed_at: status === 'open' ? null : now,
            admin_reviewed_by: status === 'open' ? null : userId,
            updated_at: now,
          })
          .where('id', '=', markId)
          .executeTakeFirst();
        if (Number(done.numUpdatedRows) === 0) {
          throw new ApiError(404, 'review_not_found', 'Review not found.');
        }
        return db.query
          .selectFrom('question_review_marks as m')
          .select(MARK_COLUMNS)
          .where('m.id', '=', markId)
          .executeTakeFirstOrThrow();
      });
      return c.json(routes.resolveReview.response.parse({ mark: toReviewMark(mark) }));
    },
  )

  .patch(
    routes.adminEditQuestion.path,
    validate('param', AdminQuestionParams),
    validate('json', AdminEditQuestionBody),
    async (c) => {
      const { questionId } = c.req.valid('param');
      const { difficulty, topicTag, questionType, chapterId, timeToSolve, removeFigure, ...fix } =
        c.req.valid('json');
      const question = await asPlatform(c, OPERATOR, async (db) => {
        const current = await db.query
          .selectFrom('question_bank_neet as q')
          .select(['q.id', 'q.options'])
          .where('q.id', '=', questionId)
          .executeTakeFirst();
        if (!current) throw new ApiError(404, 'question_not_found', 'Question not found.');
        const update = {
          ...questionUpdate(fix, difficulty, current.options),
          ...(topicTag !== undefined ? { topic_tag: topicTag || null } : {}),
          ...(questionType !== undefined ? { question_type: QUESTION_KINDS[questionType][0] } : {}),
          ...(chapterId !== undefined ? await chapterColumns(db, chapterId) : {}),
          ...(timeToSolve !== undefined ? { time_to_solve: timeToSolve } : {}),
          ...(removeFigure ? { figure_url: null } : {}),
        };
        if (Object.keys(update).length > 0) {
          await db.query
            .updateTable('question_bank_neet')
            .set(update)
            .where('id', '=', questionId)
            .execute();
          await reembed(c, db, 'bank', [questionId]);
        }
        return db.query
          .selectFrom('question_bank_neet as q')
          .select(QUESTION_COLUMNS)
          .where('q.id', '=', questionId)
          .executeTakeFirstOrThrow();
      });
      return c.json(
        routes.adminEditQuestion.response.parse({ question: toBankQuestion(question) }),
      );
    },
  );
