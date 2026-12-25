import type { TenantDb } from '@kiwiteach/db';
import {
  AdminEditQuestionBody,
  AdminQuestionParams,
  isWideKind,
  questionKind,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { QUESTION_COLUMNS, toBankQuestion } from '../lib/bank-question';
import { chapterPlaces, storeChanges, storeType } from '../lib/bank-store';
import { reembed } from '../lib/embed-refresh';
import { questionUpdate } from '../lib/question-fix';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/** KiwiTeach operators correct any question. */

const OPERATOR = ['operator'] as const;

/** The columns that put a question in a chapter (re-attaching an orphaned one too). */
async function chapterColumns(db: TenantDb, chapterId: string) {
  const place = (await chapterPlaces(db, [chapterId])).get(chapterId);
  if (!place) throw new ApiError(404, 'chapter_not_found', 'Chapter not found.');
  return { chapter_id: chapterId, subject: place.subject, class_level: place.classLevel };
}

export const questionEditRoutes = new Hono<AppEnv>().patch(
  routes.adminEditQuestion.path,
  validate('param', AdminQuestionParams),
  validate('json', AdminEditQuestionBody),
  async (c) => {
    const { questionId } = c.req.valid('param');
    const { difficulty, topicTag, questionType, chapterId, timeToSolve, removeFigure, ...fix } =
      c.req.valid('json');
    const question = await asPlatform(c, OPERATOR, async (db) => {
      const current = await db.query
        .selectFrom('questions as q')
        .select(['q.id', 'q.question_type', 'q.options', 'q.answer', 'q.images', 'q.source'])
        .where('q.id', '=', questionId)
        .executeTakeFirst();
      if (!current) throw new ApiError(404, 'question_not_found', 'Question not found.');
      if (questionType !== undefined && isWideKind(questionKind(current.question_type))) {
        throw new ApiError(
          409,
          'answer_not_editable',
          'The type of this question cannot be changed here.',
        );
      }
      const update = {
        ...questionUpdate(fix, difficulty, current),
        ...(topicTag !== undefined ? { topic: topicTag || null } : {}),
        ...(questionType !== undefined ? { question_type: storeType(questionType) } : {}),
        ...(chapterId !== undefined ? await chapterColumns(db, chapterId) : {}),
        ...(timeToSolve !== undefined ? { time_to_solve: timeToSolve } : {}),
        ...(removeFigure ? storeChanges({ figureUrl: null }, current) : {}),
      };
      if (Object.keys(update).length > 0) {
        await db.query
          .updateTable('questions')
          .set({ ...update, updated_at: Math.floor(Date.now() / 1000) })
          .where('id', '=', questionId)
          .execute();
        await reembed(c, db, current.source === 'pyq' ? 'pyq' : 'bank', [questionId]);
      }
      return db.query
        .selectFrom('questions as q')
        .select(QUESTION_COLUMNS)
        .where('q.id', '=', questionId)
        .executeTakeFirstOrThrow();
    });
    return c.json(routes.adminEditQuestion.response.parse({ question: toBankQuestion(question) }));
  },
);
