import { constraintOf } from '@kiwiteach/db';
import {
  ExcludeBody,
  ExclusionParams,
  routes,
  SchoolParams,
  SyllabusChapterParams,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { LIVE_STATUS } from '../lib/bank-store';
import { bank } from '../lib/class-test';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Syllabus exclusions: a school's teachers leave chapters or topics out of
 * question selection, for the whole school or one class. Class tests and
 * practice apply them through lib/syllabus.ts.
 */

const COLUMNS = ['id', 'class_id', 'chapter_id', 'topic'] as const;

function toExclusion(r: {
  id: string;
  class_id: string | null;
  chapter_id: string;
  topic: string | null;
}) {
  return { id: r.id, classId: r.class_id, chapterId: r.chapter_id, topic: r.topic };
}

export const syllabusRoutes = new Hono<AppEnv>()
  .get(routes.exclusions.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const rows = await inSchool(c, schoolId, 'tests.write', (db) =>
      db.query
        .selectFrom('syllabus_exclusions')
        .select(COLUMNS)
        .where('school_id', '=', schoolId)
        .orderBy('created_at')
        .limit(2000)
        .execute(),
    );
    return c.json(routes.exclusions.response.parse({ exclusions: rows.map(toExclusion) }));
  })

  .post(
    routes.exclude.path,
    validate('param', SchoolParams),
    validate('json', ExcludeBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const body = c.req.valid('json');
      const row = await inSchool(c, schoolId, 'tests.write', async (db) => {
        const chapter = await bank(db, schoolId)
          .select('c.id')
          .where('c.id', '=', body.chapterId)
          .executeTakeFirst();
        if (!chapter) {
          throw new ApiError(404, 'chapter_not_found', 'That chapter is not available.');
        }
        if (body.classId) {
          const klass = await db.query
            .selectFrom('school_classes')
            .select('id')
            .where('school_id', '=', schoolId)
            .where('id', '=', body.classId)
            .executeTakeFirst();
          if (!klass) throw new ApiError(404, 'class_not_found', 'Class not found.');
        }
        const same = () => {
          let q = db.query
            .selectFrom('syllabus_exclusions')
            .select(COLUMNS)
            .where('school_id', '=', schoolId)
            .where('chapter_id', '=', body.chapterId);
          q = body.classId
            ? q.where('class_id', '=', body.classId)
            : q.where('class_id', 'is', null);
          q = body.topic ? q.where('topic', '=', body.topic) : q.where('topic', 'is', null);
          return q.executeTakeFirst();
        };
        // Excluding twice is not an error: the first one stands.
        const existing = await same();
        if (existing) return existing;
        try {
          return await db.query
            .insertInto('syllabus_exclusions')
            .values({
              id: crypto.randomUUID(),
              school_id: schoolId,
              class_id: body.classId,
              chapter_id: body.chapterId,
              topic: body.topic,
              created_by: c.var.user.id,
            })
            .returning(COLUMNS)
            .executeTakeFirstOrThrow();
        } catch (err) {
          const hit = constraintOf(err);
          if (hit?.detail === 'exclusion_limit') {
            throw new ApiError(409, 'exclusion_limit', 'This school has 2,000 exclusions.');
          }
          if (hit?.kind !== 'unique') throw err;
          const raced = await same();
          if (!raced) throw err;
          return raced;
        }
      });
      return c.json(routes.exclude.response.parse({ exclusion: toExclusion(row) }), 201);
    },
  )

  .delete(routes.include.path, validate('param', ExclusionParams), async (c) => {
    const { schoolId, exclusionId } = c.req.valid('param');
    await inSchool(c, schoolId, 'tests.write', async (db) => {
      const done = await db.query
        .deleteFrom('syllabus_exclusions')
        .where('school_id', '=', schoolId)
        .where('id', '=', exclusionId)
        .executeTakeFirst();
      if (Number(done.numDeletedRows) === 0) {
        throw new ApiError(404, 'exclusion_not_found', 'That exclusion no longer exists.');
      }
    });
    return c.json({ ok: true as const });
  })

  .get(routes.syllabusTopics.path, validate('param', SyllabusChapterParams), async (c) => {
    const { schoolId, chapterId } = c.req.valid('param');
    const topics = await inSchool(c, schoolId, 'tests.write', (db) =>
      bank(db, schoolId)
        .innerJoin('questions as q', 'q.chapter_id', 'c.id')
        .select((eb) => ['q.topic as topic', eb.fn.countAll<number>().as('questionCount')])
        .where('c.id', '=', chapterId)
        .where('q.status', '=', LIVE_STATUS)
        .where('q.topic', 'is not', null)
        .where('q.topic', '!=', '')
        .groupBy('q.topic')
        .orderBy('q.topic')
        .limit(500)
        .execute(),
    );
    c.header('cache-control', 'private, max-age=60');
    return c.json(
      routes.syllabusTopics.response.parse({
        topics: topics.map((t) => ({
          topic: t.topic ?? '',
          questionCount: Number(t.questionCount),
        })),
      }),
    );
  });
