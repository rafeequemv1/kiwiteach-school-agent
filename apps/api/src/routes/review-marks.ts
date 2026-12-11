import { EditReviewBody, MyReviewsQuery, ReviewIdParams, routes } from '@kiwiteach/shared';
import { Hono } from 'hono';
import { sql } from 'kysely';
import * as z from 'zod';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { QUESTION_COLUMNS, toBankQuestion } from '../lib/bank-question';
import { decodeCursor, encodeCursor } from '../lib/cursor';
import { flagColumns, MARK_COLUMNS, toReviewMark } from '../lib/review-mark';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/** A reviewer's own reviews: the history list, and changing a review or the question it was about. */

const STAFF = ['reviewer', 'operator'] as const;
const MineCursor = z.tuple([z.number().int(), z.string().max(64)]);

export const reviewMarkRoutes = new Hono<AppEnv>()
  .get(routes.myReviews.path, validate('query', MyReviewsQuery), async (c) => {
    const { chapterId, limit, cursor } = c.req.valid('query');
    const after = cursor === undefined ? null : decodeCursor(cursor, MineCursor);
    const userId = c.var.user.id;
    const { rows, questions } = await asPlatform(c, STAFF, async (db) => {
      let query = db.query
        .selectFrom('question_review_marks as m')
        .innerJoin('question_bank_neet as q', 'q.id', 'm.question_id')
        .select(MARK_COLUMNS)
        .where('m.reviewer_id', '=', userId)
        .orderBy('m.created_at', 'desc')
        .orderBy('m.id', 'desc')
        .limit(limit + 1);
      if (chapterId) query = query.where('q.chapter_id', '=', chapterId);
      if (after)
        query = query.where(sql<boolean>`(m.created_at, m.id) < (${after[0]}, ${after[1]})`);
      const rows = await query.execute();
      const ids = rows.slice(0, limit).map((r) => r.question_id);
      const questions =
        ids.length === 0
          ? []
          : await db.query
              .selectFrom('question_bank_neet as q')
              .leftJoin('chapters as c', 'c.id', 'q.chapter_id')
              .select([...QUESTION_COLUMNS, 'c.name as chapter_name'])
              .where('q.id', 'in', ids)
              .execute();
      return { rows, questions };
    });
    const byId = new Map(questions.map((q) => [q.id, q]));
    const shown = rows.slice(0, limit);
    const last = shown.at(-1);
    const nextCursor =
      rows.length > limit && last ? encodeCursor([last.created_at, last.id]) : null;
    const reviews = shown.flatMap((r) => {
      const q = byId.get(r.question_id);
      return q
        ? [{ mark: toReviewMark(r), question: toBankQuestion(q), chapterName: q.chapter_name }]
        : [];
    });
    return c.json(routes.myReviews.response.parse({ reviews, nextCursor }));
  })

  .patch(
    routes.editReview.path,
    validate('param', ReviewIdParams),
    validate('json', EditReviewBody),
    async (c) => {
      const { markId } = c.req.valid('param');
      const body = c.req.valid('json');
      const userId = c.var.user.id;
      const mark = await asPlatform(c, STAFF, async (db) => {
        const own = await db.query
          .selectFrom('question_review_marks as m')
          .innerJoin('question_bank_neet as q', 'q.id', 'm.question_id')
          .select(['m.question_id', 'q.options'])
          .where('m.id', '=', markId)
          .where('m.reviewer_id', '=', userId)
          .executeTakeFirst();
        if (!own) throw new ApiError(404, 'review_not_found', 'Review not found.');

        const now = Math.floor(Date.now() / 1000);
        const markUpdate = {
          ...(body.flags ? flagColumns(body.flags) : {}),
          ...(body.notes !== undefined ? { notes: body.notes || null } : {}),
          ...(body.qualityRating !== undefined ? { quality_rating: body.qualityRating } : {}),
          ...(body.difficulty !== undefined ? { difficulty: body.difficulty } : {}),
          updated_at: now,
        };
        const fix = body.question ?? {};
        const optionCount =
          fix.options?.length ?? (JSON.parse(own.options ?? '[]') as unknown[]).length;
        if (fix.correctIndex !== undefined && fix.correctIndex >= optionCount) {
          throw new ApiError(400, 'invalid_input', 'The answer must be one of the options.', {
            details: { correctIndex: ['Pick one of the options.'] },
          });
        }
        const questionUpdate = {
          ...(fix.questionText !== undefined ? { question_text: fix.questionText } : {}),
          ...(fix.options !== undefined ? { options: JSON.stringify(fix.options) } : {}),
          ...(fix.correctIndex !== undefined ? { correct_index: fix.correctIndex } : {}),
          ...(fix.explanation !== undefined ? { explanation: fix.explanation || null } : {}),
          ...(body.difficulty !== undefined ? { difficulty: body.difficulty } : {}),
        };
        await db.batch([
          db.query
            .updateTable('question_review_marks')
            .set(markUpdate)
            .where('id', '=', markId)
            .where('reviewer_id', '=', userId),
          ...(Object.keys(questionUpdate).length > 0
            ? [
                db.query
                  .updateTable('question_bank_neet')
                  .set(questionUpdate)
                  .where('id', '=', own.question_id),
              ]
            : []),
        ]);
        return db.query
          .selectFrom('question_review_marks as m')
          .select(MARK_COLUMNS)
          .where('m.id', '=', markId)
          .executeTakeFirstOrThrow();
      });
      return c.json(routes.editReview.response.parse({ mark: toReviewMark(mark) }));
    },
  );
