import { constraintOf } from '@kiwiteach/db';
import { ReviewQueueQuery, routes, SubmitReviewBody } from '@kiwiteach/shared';
import { Hono } from 'hono';
import { sql } from 'kysely';
import * as z from 'zod';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { QUESTION_COLUMNS, toBankQuestion } from '../lib/bank-question';
import { toStoreDifficulty } from '../lib/bank-store';
import { decodeCursor, encodeCursor } from '../lib/cursor';
import { flagColumns, MARK_COLUMNS, toReviewMark } from '../lib/review-mark';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * The reviewer workspace: chapters with progress, the queue of questions
 * nobody has reviewed yet, and submitting a review. Reviewers and operators
 * only; reviewing is not part of any school.
 */

const STAFF = ['reviewer', 'operator'] as const;
const QueueCursor = z.tuple([z.number().int(), z.string().max(64)]);

export const reviewRoutes = new Hono<AppEnv>()
  .get(routes.reviewChapters.path, async (c) => {
    const userId = c.var.user.id;
    const result = await asPlatform(c, STAFF, async (db) => {
      const [collections, chapters, mine, paid] = await Promise.all([
        db.query
          .selectFrom('knowledge_bases as k')
          .select(['k.id', 'k.name'])
          .orderBy('k.name')
          .execute(),
        db.query
          .selectFrom('chapters as c')
          .innerJoin('questions as q', (j) =>
            j.onRef('q.chapter_id', '=', 'c.id').on('q.status', '!=', 'retired'),
          )
          .leftJoin('question_review_marks as m', 'm.question_id', 'q.id')
          .select((eb) => [
            'c.id',
            'c.kb_id as collectionId',
            'c.name',
            'c.class_name as className',
            'c.subject_name as subjectName',
            'c.chapter_number as chapterNumber',
            eb.fn.count<number>('q.id').as('questionCount'),
            eb.fn.count<number>('m.id').as('reviewedCount'),
            eb.fn
              .sum<number>(eb.case().when('m.reviewer_id', '=', userId).then(1).else(0).end())
              .as('myCount'),
          ])
          .groupBy('c.id')
          .orderBy('c.class_name')
          .orderBy('c.subject_name')
          .orderBy(sql`coalesce(c.chapter_number, 9999)`)
          .orderBy('c.name')
          .execute(),
        db.query
          .selectFrom('question_review_marks')
          .select((eb) => eb.fn.countAll<number>().as('n'))
          .where('reviewer_id', '=', userId)
          .executeTakeFirstOrThrow(),
        db.query
          .selectFrom('reviewer_payouts')
          .select((eb) => eb.fn.sum<number | null>('amount_rupees').as('rupees'))
          .where('reviewer_id', '=', userId)
          .executeTakeFirstOrThrow(),
      ]);
      return {
        collections,
        chapters: chapters.map((ch) => ({ ...ch, myCount: Number(ch.myCount ?? 0) })),
        myReviewCount: mine.n,
        myPaidRupees: Number(paid.rupees ?? 0),
      };
    });
    return c.json(routes.reviewChapters.response.parse(result));
  })

  .get(routes.reviewQueue.path, validate('query', ReviewQueueQuery), async (c) => {
    const { chapterId, limit, cursor } = c.req.valid('query');
    const after = cursor === undefined ? null : decodeCursor(cursor, QueueCursor);
    const { rows, remaining } = await asPlatform(c, STAFF, async (db) => {
      // Oldest first, as before; a question leaves the queue once anyone reviews it.
      const open = db.query
        .selectFrom('questions as q')
        .leftJoin('question_review_marks as m', 'm.question_id', 'q.id')
        .where('q.chapter_id', '=', chapterId)
        .where('q.status', '!=', 'retired')
        .where('m.id', 'is', null);
      let page = open
        .select(QUESTION_COLUMNS)
        .orderBy('q.created_at')
        .orderBy('q.id')
        .limit(limit + 1);
      if (after) {
        page = page.where(sql<boolean>`(q.created_at, q.id) > (${after[0]}, ${after[1]})`);
      }
      const [rows, counted] = await Promise.all([
        page.execute(),
        open.select((eb) => eb.fn.countAll<number>().as('n')).executeTakeFirstOrThrow(),
      ]);
      return { rows, remaining: counted.n };
    });
    const shown = rows.slice(0, limit);
    const last = shown.at(-1);
    const nextCursor =
      rows.length > limit && last ? encodeCursor([last.created_at, last.id]) : null;
    return c.json(
      routes.reviewQueue.response.parse({
        questions: shown.map(toBankQuestion),
        remaining,
        nextCursor,
      }),
    );
  })

  .post(routes.submitReview.path, validate('json', SubmitReviewBody), async (c) => {
    const body = c.req.valid('json');
    const userId = c.var.user.id;
    const id = crypto.randomUUID();
    const now = Math.floor(Date.now() / 1000);
    const mark = await asPlatform(c, STAFF, async (db) => {
      await db
        .batch([
          db.query.insertInto('question_review_marks').values({
            id,
            question_id: body.questionId,
            reviewer_id: userId,
            ...flagColumns(body.flags),
            notes: body.notes || null,
            quality_rating: body.qualityRating,
            difficulty: body.difficulty,
            review_started_at: Math.floor(body.startedAt / 1000),
            review_duration_ms: body.durationMs,
            created_at: now,
            updated_at: now,
          }),
          // The reviewer's difficulty becomes the question's (as before).
          db.query
            .updateTable('questions')
            .set({ difficulty: toStoreDifficulty(body.difficulty) })
            .where('id', '=', body.questionId),
        ])
        .catch(submitError);
      return db.query
        .selectFrom('question_review_marks as m')
        .select(MARK_COLUMNS)
        .where('m.id', '=', id)
        .executeTakeFirstOrThrow();
    });
    return c.json(routes.submitReview.response.parse({ mark: toReviewMark(mark) }), 201);
  });

function submitError(err: unknown): never {
  const broken = constraintOf(err);
  if (broken?.kind === 'unique') {
    throw new ApiError(409, 'already_reviewed', 'Someone has already reviewed this question.');
  }
  if (broken?.kind === 'foreign_key') {
    throw new ApiError(404, 'question_not_found', 'That question no longer exists.');
  }
  throw err;
}
