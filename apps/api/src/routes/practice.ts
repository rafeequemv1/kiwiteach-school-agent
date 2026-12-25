import type { TenantDb } from '@kiwiteach/db';
import {
  type ChosenOptions,
  PRACTICE_DAILY_LIMIT,
  PracticeParams,
  routes,
  SchoolParams,
  StartPracticeBody,
  SubmitPracticeBody,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { sql } from 'kysely';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { bank } from '../lib/class-test';
import {
  type PracticeRow,
  pickPractice,
  practiceQuestions,
  practiceSet,
  studentClass,
  toPracticeSummary,
} from '../lib/practice';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Self-practice for a school's members (students mostly): instant sets from
 * the banks the school may use. Each set is one row, written at the start and
 * once more at submit; answers in between stay in the browser.
 */

const DAY = 24 * 3600;
const now = () => Math.floor(Date.now() / 1000);

async function startedToday(db: TenantDb, schoolId: string, userId: string) {
  const row = await db.query
    .selectFrom('practice_sessions')
    .select((eb) => eb.fn.countAll<number>().as('n'))
    .where('school_id', '=', schoolId)
    .where('user_id', '=', userId)
    .where('created_at', '>', now() - DAY)
    .executeTakeFirstOrThrow();
  return Number(row.n);
}

async function mySet(db: TenantDb, schoolId: string, id: string, userId: string) {
  const row = await db.query
    .selectFrom('practice_sessions')
    .selectAll()
    .where('school_id', '=', schoolId)
    .where('user_id', '=', userId)
    .where('id', '=', id)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'practice_not_found', 'Practice set not found.');
  return row;
}

export const practiceRoutes = new Hono<AppEnv>()
  .get(routes.practiceChapters.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const userId = c.var.user.id;
    const chapters = await inSchool(c, schoolId, 'school.read', async (db) => {
      const classId = await studentClass(db, schoolId, userId);
      return (
        bank(db, schoolId)
          .select([
            'c.id',
            'c.name',
            'c.class_name as className',
            'c.subject_name as subjectName',
            'c.chapter_number as chapterNumber',
          ])
          // Chapters no longer in the exam's syllabus, or left out by the school's, are not offered.
          .where(sql<boolean>`c.status is not 'removed'`)
          .where((eb) =>
            eb.not(
              eb.exists(
                eb
                  .selectFrom('syllabus_exclusions as x')
                  .select('x.id')
                  .where('x.school_id', '=', schoolId)
                  .whereRef('x.chapter_id', '=', 'c.id')
                  .where('x.topic', 'is', null)
                  .where((w) =>
                    classId
                      ? w.or([w('x.class_id', 'is', null), w('x.class_id', '=', classId)])
                      : w('x.class_id', 'is', null),
                  ),
              ),
            ),
          )
          .orderBy('c.class_name')
          .orderBy('c.subject_name')
          .orderBy(sql`coalesce(c.chapter_number, 9999)`)
          .orderBy('c.name')
          .limit(2000)
          .execute()
      );
    });
    c.header('cache-control', 'private, max-age=60');
    return c.json(routes.practiceChapters.response.parse({ chapters }));
  })

  .get(routes.practiceHistory.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const userId = c.var.user.id;
    const body = await inSchool(c, schoolId, 'school.read', async (db) => {
      const [rows, today] = await Promise.all([
        db.query
          .selectFrom('practice_sessions')
          .selectAll()
          .where('school_id', '=', schoolId)
          .where('user_id', '=', userId)
          .orderBy('created_at', 'desc')
          .limit(50)
          .execute(),
        startedToday(db, schoolId, userId),
      ]);
      return {
        sessions: rows.map(toPracticeSummary),
        left: Math.max(0, PRACTICE_DAILY_LIMIT - today),
      };
    });
    return c.json(routes.practiceHistory.response.parse(body));
  })

  .post(
    routes.startPractice.path,
    validate('param', SchoolParams),
    validate('json', StartPracticeBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const body = c.req.valid('json');
      const userId = c.var.user.id;
      const chapterIds = [...new Set(body.chapterIds)];
      const result = await inSchool(c, schoolId, 'school.read', async (db) => {
        if ((await startedToday(db, schoolId, userId)) >= PRACTICE_DAILY_LIMIT) {
          throw new ApiError(
            429,
            'practice_limit',
            `You can start ${PRACTICE_DAILY_LIMIT} practice sets a day.`,
          );
        }
        const chapters = await bank(db, schoolId)
          .select(['c.id', 'c.name'])
          .where('c.id', 'in', chapterIds)
          .execute();
        if (chapters.length !== chapterIds.length) {
          throw new ApiError(404, 'chapter_not_found', 'One of those chapters is not available.');
        }
        const classId = await studentClass(db, schoolId, userId);
        const ids = await pickPractice(db, schoolId, userId, { ...body, chapterIds, classId });
        if (ids.length === 0) {
          throw new ApiError(409, 'no_questions', 'No questions match those choices.');
        }
        const names = new Map(chapters.map((ch) => [ch.id, ch.name]));
        const title = chapterIds
          .map((id) => names.get(id) ?? '')
          .join(', ')
          .slice(0, 200);
        const row = await db.query
          .insertInto('practice_sessions')
          .values({
            id: crypto.randomUUID(),
            school_id: schoolId,
            user_id: userId,
            title: title || '—',
            difficulty: body.difficulty ?? null,
            feedback: body.feedback,
            question_ids: JSON.stringify(ids),
            question_count: ids.length,
            status: 'in_progress',
          })
          .returningAll()
          .executeTakeFirstOrThrow();
        return practiceSet(db, row);
      });
      return c.json(routes.startPractice.response.parse(result), 201);
    },
  )

  .get(routes.practiceSet.path, validate('param', PracticeParams), async (c) => {
    const { schoolId, practiceId } = c.req.valid('param');
    const result = await inSchool(c, schoolId, 'school.read', async (db) =>
      practiceSet(db, await mySet(db, schoolId, practiceId, c.var.user.id)),
    );
    return c.json(routes.practiceSet.response.parse(result));
  })

  .post(
    routes.submitPractice.path,
    validate('param', PracticeParams),
    validate('json', SubmitPracticeBody),
    async (c) => {
      const { schoolId, practiceId } = c.req.valid('param');
      const { answers } = c.req.valid('json');
      const userId = c.var.user.id;
      const result = await inSchool(c, schoolId, 'school.read', async (db) => {
        const row = await mySet(db, schoolId, practiceId, userId);
        // Submitting twice returns the first result.
        if (row.status === 'submitted') return practiceSet(db, row);
        const ids = JSON.parse(row.question_ids) as string[];
        const questions = await practiceQuestions(db, schoolId, ids);
        const kept: ChosenOptions = {};
        let correct = 0;
        let wrong = 0;
        for (const q of questions) {
          const chosen = answers[q.id];
          if (chosen === undefined || chosen >= q.options.length) continue;
          kept[q.id] = chosen;
          if (chosen === q.correctIndex) correct++;
          else wrong++;
        }
        const done: PracticeRow = {
          ...row,
          status: 'submitted',
          answers: JSON.stringify(kept),
          correct_count: correct,
          wrong_count: wrong,
          unattempted_count: questions.length - correct - wrong,
          submitted_at: now(),
        };
        await db.query
          .updateTable('practice_sessions')
          .set({
            status: done.status,
            answers: done.answers,
            correct_count: done.correct_count,
            wrong_count: done.wrong_count,
            unattempted_count: done.unattempted_count,
            submitted_at: done.submitted_at,
          })
          .where('school_id', '=', schoolId)
          .where('user_id', '=', userId)
          .where('id', '=', practiceId)
          .where('status', '=', 'in_progress')
          .execute();
        return practiceSet(db, done);
      });
      return c.json(routes.submitPractice.response.parse(result));
    },
  );
