import type { TenantDb } from '@kiwiteach/db';
import { BankQuestionsQuery, QUESTION_KINDS, routes, SchoolParams } from '@kiwiteach/shared';
import { Hono } from 'hono';
import { sql } from 'kysely';
import * as z from 'zod';
import type { AppEnv } from '../env';
import { QUESTION_COLUMNS, toBankQuestion } from '../lib/bank-question';
import { decodeCursor, encodeCursor } from '../lib/cursor';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * The question bank, read-only, for a school's teachers. Every query starts
 * from school_question_banks pinned to the school, so a question is reachable
 * only through a collection the school may use (the tenant guard checks it).
 */

/** The last row of a page: (created_at, id). */
const QuestionCursor = z.tuple([z.string().max(40), z.string().max(64)]);

/** The school's collections, joined so the guard sees the pin. */
function bank(db: TenantDb, schoolId: string) {
  return db.query
    .selectFrom('school_question_banks as a')
    .innerJoin('chapters as c', 'c.kb_id', 'a.kb_id')
    .where('a.school_id', '=', schoolId);
}

export const questionBankRoutes = new Hono<AppEnv>()
  .get(routes.bankChapters.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const result = await inSchool(c, schoolId, 'questions.read', async (db) => {
      const collections = await db.query
        .selectFrom('school_question_banks as a')
        .innerJoin('knowledge_bases as k', 'k.id', 'a.kb_id')
        .select(['k.id', 'k.name'])
        .where('a.school_id', '=', schoolId)
        .orderBy('k.name')
        .execute();
      const chapters = await bank(db, schoolId)
        // Retired questions are hidden (decision 0016).
        .leftJoin('question_bank_neet as q', (j) =>
          j.onRef('q.chapter_id', '=', 'c.id').on('q.retired_at', 'is', null),
        )
        .select((eb) => [
          'c.id',
          'c.kb_id as collectionId',
          'c.name',
          'c.class_name as className',
          'c.subject_name as subjectName',
          'c.chapter_number as chapterNumber',
          eb.fn.count<number>('q.id').as('questionCount'),
        ])
        .groupBy('c.id')
        .orderBy('c.class_name')
        .orderBy('c.subject_name')
        .orderBy(sql`coalesce(c.chapter_number, 9999)`)
        .orderBy('c.name')
        .execute();
      return { collections, chapters };
    });
    c.header('cache-control', 'private, max-age=60');
    return c.json(routes.bankChapters.response.parse(result));
  })

  .get(
    routes.bankQuestions.path,
    validate('param', SchoolParams),
    validate('query', BankQuestionsQuery),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { chapterId, difficulty, kind, figure, q, topic, limit, cursor } = c.req.valid('query');
      const after = cursor === undefined ? null : decodeCursor(cursor, QuestionCursor);
      const { rows, total, flags, used } = await inSchool(
        c,
        schoolId,
        'questions.read',
        async (db) => {
          let filtered = bank(db, schoolId)
            .innerJoin('question_bank_neet as q', 'q.chapter_id', 'c.id')
            .where('c.id', '=', chapterId)
            .where('q.retired_at', 'is', null);
          if (difficulty) filtered = filtered.where('q.difficulty', '=', difficulty);
          if (topic) filtered = filtered.where('q.topic_tag', '=', topic);
          // A % or _ in the words matches any text, which is harmless here.
          if (q) filtered = filtered.where('q.question_text', 'like', `%${q}%`);
          if (kind) filtered = filtered.where('q.question_type', 'in', [...QUESTION_KINDS[kind]]);
          if (figure) {
            filtered = filtered.where((eb) =>
              eb.or([
                eb('q.figure_url', 'is not', null),
                eb('q.stem_image_urls', 'not in', ['{}', '[]']),
                eb('q.option_image_urls', 'not in', ['{}', '[]']),
              ]),
            );
          }
          let page = filtered
            .select(QUESTION_COLUMNS)
            .orderBy('q.created_at')
            .orderBy('q.id')
            .limit(limit + 1);
          if (after) {
            page = page.where(sql<boolean>`(q.created_at, q.id) > (${after[0]}, ${after[1]})`);
          }
          const count = filtered
            .select((eb) => eb.fn.countAll<number>().as('n'))
            .executeTakeFirstOrThrow();
          const [rows, counted] = await Promise.all([page.execute(), count]);
          const ids = rows.map((r) => r.id);
          const [flags, used] =
            ids.length === 0
              ? [[], []]
              : await Promise.all([
                  db.query
                    .selectFrom('question_flags')
                    .select(['question_id', 'reason'])
                    .where('school_id', '=', schoolId)
                    .where('question_id', 'in', ids)
                    .execute(),
                  db.query
                    .selectFrom('class_test_questions')
                    .select('question_id')
                    .distinct()
                    .where('school_id', '=', schoolId)
                    .where('question_id', 'in', ids)
                    .execute(),
                ]);
          return { rows, total: counted.n, flags, used: used.map((u) => u.question_id) };
        },
      );
      const shown = rows.slice(0, limit);
      const last = shown.at(-1);
      const nextCursor =
        rows.length > limit && last ? encodeCursor([last.created_at, last.id]) : null;
      const questions = shown.map(toBankQuestion);
      const reports: Record<string, string[]> = {};
      for (const f of flags) reports[f.question_id] = [...(reports[f.question_id] ?? []), f.reason];
      return c.json(
        routes.bankQuestions.response.parse({ questions, total, nextCursor, reports, used }),
      );
    },
  );
