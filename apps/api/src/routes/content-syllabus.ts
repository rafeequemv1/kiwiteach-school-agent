import { constraintOf, type TenantDb } from '@kiwiteach/db';
import {
  ChapterParams,
  NewChapterBody,
  NewTopicBody,
  RenameChapterBody,
  RenameTopicBody,
  ReorderBody,
  routes,
  SyllabusQuery,
  TopicParams,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { type Compilable, sql } from 'kysely';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * The syllabus admin for KiwiTeach operators (decision 0016): the
 * collections, and each collection's chapters and topics, which operators
 * add, rename and reorder. Teachers pick chapters (and later topics) from it.
 */

const OPERATOR = ['operator'] as const;
const ok = { ok: true as const };

async function chapterOf(db: TenantDb, chapterId: string) {
  const chapter = await db.query
    .selectFrom('chapters as c')
    .select(['c.id', 'c.kb_id', 'c.name'])
    .where('c.id', '=', chapterId)
    .executeTakeFirst();
  if (!chapter) throw new ApiError(404, 'chapter_missing', 'Chapter not found.');
  return chapter;
}

function topicTaken(err: unknown): never {
  if (constraintOf(err)?.kind === 'unique') {
    throw new ApiError(409, 'topic_exists', 'This chapter already has that topic.');
  }
  throw err;
}

export const contentSyllabusRoutes = new Hono<AppEnv>()
  .get(routes.contentCollections.path, async (c) => {
    const rows = await asPlatform(c, OPERATOR, (db) =>
      db.query
        .selectFrom('knowledge_bases as k')
        .select(['k.id', 'k.name', 'k.is_catalog'])
        .orderBy('k.name')
        .execute(),
    );
    const collections = rows.map((k) => ({
      id: k.id,
      name: k.name,
      isCatalog: k.is_catalog === 1,
    }));
    return c.json(routes.contentCollections.response.parse({ collections }));
  })

  .get(routes.syllabus.path, validate('query', SyllabusQuery), async (c) => {
    const { kbId } = c.req.valid('query');
    const chapters = await asPlatform(c, OPERATOR, async (db) => {
      const [chapters, topics, tags, concepts] = await Promise.all([
        db.query
          .selectFrom('chapters as c')
          .leftJoin('questions as q', 'q.chapter_id', 'c.id')
          .select((eb) => [
            'c.id',
            'c.name',
            'c.class_name',
            'c.subject_name',
            'c.chapter_number',
            eb.fn
              .sum<number>(
                eb
                  .case()
                  .when(eb.and([eb('q.id', 'is not', null), eb('q.status', '!=', 'retired')]))
                  .then(1)
                  .else(0)
                  .end(),
              )
              .as('live'),
            eb.fn
              .sum<number>(eb.case().when('q.status', '=', 'retired').then(1).else(0).end())
              .as('retired'),
          ])
          .where('c.kb_id', '=', kbId)
          .groupBy('c.id')
          .orderBy('c.class_name')
          .orderBy('c.subject_name')
          .orderBy(sql`coalesce(c.chapter_number, 9999)`)
          .orderBy('c.name')
          .execute(),
        db.query
          .selectFrom('chapter_topics as t')
          .innerJoin('chapters as c', 'c.id', 't.chapter_id')
          .select(['t.id', 't.chapter_id', 't.name', 't.position'])
          .where('c.kb_id', '=', kbId)
          .orderBy('t.position')
          .execute(),
        db.query
          .selectFrom('questions as q')
          .innerJoin('chapters as c', 'c.id', 'q.chapter_id')
          .select(['q.chapter_id', 'q.topic'])
          .distinct()
          .where('c.kb_id', '=', kbId)
          .where('q.status', '!=', 'retired')
          .where('q.topic', 'is not', null)
          .where('q.topic', '!=', '')
          .execute(),
        db.query
          .selectFrom('chapter_concepts as k')
          .innerJoin('chapters as c', 'c.id', 'k.chapter_id')
          .select((eb) => ['k.chapter_id', eb.fn.countAll<number>().as('n')])
          .where('c.kb_id', '=', kbId)
          .where('k.skipped', '=', 0)
          .groupBy('k.chapter_id')
          .execute(),
      ]);
      return chapters.map((ch) => {
        const mine = topics.filter((t) => t.chapter_id === ch.id);
        const named = new Set(mine.map((t) => t.name));
        return {
          id: ch.id,
          name: ch.name,
          className: ch.class_name,
          subjectName: ch.subject_name,
          chapterNumber: ch.chapter_number,
          questionCount: Number(ch.live ?? 0),
          retiredCount: Number(ch.retired ?? 0),
          topics: mine.map((t) => ({ id: t.id, name: t.name, position: t.position })),
          conceptCount: Number(concepts.find((k) => k.chapter_id === ch.id)?.n ?? 0),
          questionTopics: tags
            .filter((t) => t.chapter_id === ch.id && t.topic && !named.has(t.topic))
            .map((t) => t.topic as string)
            .sort(),
        };
      });
    });
    return c.json(routes.syllabus.response.parse({ chapters }));
  })

  .get(routes.chapterConcepts.path, validate('param', ChapterParams), async (c) => {
    const { chapterId } = c.req.valid('param');
    const body = await asPlatform(c, OPERATOR, async (db) => {
      await chapterOf(db, chapterId);
      const [concepts, counts] = await Promise.all([
        db.query
          .selectFrom('chapter_concepts as k')
          .select(['k.code', 'k.section', 'k.concept', 'k.kind', 'k.weight', 'k.skipped', 'k.note'])
          .where('k.chapter_id', '=', chapterId)
          .orderBy('k.position')
          .execute(),
        db.query
          .selectFrom('questions as q')
          .select((eb) => [
            sql<string | null>`json_extract(q.meta, '$.concept')`.as('code'),
            'q.status',
            eb.fn.countAll<number>().as('n'),
          ])
          .where('q.chapter_id', '=', chapterId)
          .where('q.status', '!=', 'retired')
          .groupBy([sql`json_extract(q.meta, '$.concept')`, 'q.status'])
          .execute(),
      ]);
      const codes = new Set(concepts.map((k) => k.code));
      const count = (code: string, status?: string) =>
        counts
          .filter((r) => r.code === code && (!status || r.status === status))
          .reduce((a, r) => a + Number(r.n), 0);
      return {
        concepts: concepts.map((k) => ({
          code: k.code,
          section: k.section,
          concept: k.concept,
          kind: k.kind,
          weight: Number(k.weight),
          skipped: Number(k.skipped) === 1,
          note: k.note,
          questions: {
            total: count(k.code),
            verified: count(k.code, 'verified'),
            review: count(k.code, 'review'),
          },
        })),
        untagged: counts
          .filter((r) => !r.code || !codes.has(r.code))
          .reduce((a, r) => a + Number(r.n), 0),
      };
    });
    return c.json(routes.chapterConcepts.response.parse(body));
  })

  .post(routes.createChapter.path, validate('json', NewChapterBody), async (c) => {
    const { kbId, className, subjectName, name } = c.req.valid('json');
    const id = await asPlatform(c, OPERATOR, async (db) => {
      const kb = await db.query
        .selectFrom('knowledge_bases as k')
        .select(['k.id', 'k.name'])
        .where('k.id', '=', kbId)
        .executeTakeFirst();
      if (!kb) throw new ApiError(404, 'collection_not_found', 'Collection not found.');
      // Reuse the class and subject ids of a sibling chapter, so they group together.
      const sibling = await db.query
        .selectFrom('chapters as c')
        .select((eb) => [
          eb.fn.max('c.class_id').as('class_id'),
          eb.fn.max('c.subject_id').as('subject_id'),
          eb.fn.max('c.chapter_number').as('last'),
        ])
        .where('c.kb_id', '=', kbId)
        .where('c.class_name', '=', className)
        .where('c.subject_name', '=', subjectName)
        .executeTakeFirst();
      const id = crypto.randomUUID();
      await db.query
        .insertInto('chapters')
        .values({
          id,
          kb_id: kbId,
          kb_name: kb.name,
          class_id: sibling?.class_id ?? crypto.randomUUID(),
          class_name: className,
          subject_id: sibling?.subject_id ?? crypto.randomUUID(),
          subject_name: subjectName,
          name,
          chapter_number: Number(sibling?.last ?? 0) + 1,
          created_at: new Date().toISOString(),
        })
        .execute();
      return id;
    });
    return c.json(routes.createChapter.response.parse({ id }));
  })

  .patch(
    routes.renameChapter.path,
    validate('param', ChapterParams),
    validate('json', RenameChapterBody),
    async (c) => {
      const { chapterId } = c.req.valid('param');
      const { name } = c.req.valid('json');
      await asPlatform(c, OPERATOR, async (db) => {
        await chapterOf(db, chapterId);
        // Questions read their chapter's name through chapter_id (decision 0028).
        await db.query.updateTable('chapters').set({ name }).where('id', '=', chapterId).execute();
      });
      return c.json(ok);
    },
  )

  .post(routes.reorderChapters.path, validate('json', ReorderBody), async (c) => {
    const ids = [...new Set(c.req.valid('json').ids)];
    await asPlatform(c, OPERATOR, async (db) => {
      const found = await db.query
        .selectFrom('chapters as c')
        .select(['c.id', 'c.kb_id'])
        .where('c.id', 'in', ids)
        .execute();
      if (found.length !== ids.length || new Set(found.map((f) => f.kb_id)).size !== 1) {
        throw new ApiError(400, 'reorder_mismatch', 'Reorder chapters of one collection.');
      }
      await db.batch(
        ids.map((id, i) =>
          db.query
            .updateTable('chapters')
            .set({ chapter_number: i + 1 })
            .where('id', '=', id),
        ),
      );
    });
    return c.json(ok);
  })

  .post(
    routes.createTopic.path,
    validate('param', ChapterParams),
    validate('json', NewTopicBody),
    async (c) => {
      const { chapterId } = c.req.valid('param');
      const { name } = c.req.valid('json');
      const id = await asPlatform(c, OPERATOR, async (db) => {
        await chapterOf(db, chapterId);
        const last = await db.query
          .selectFrom('chapter_topics as t')
          .select((eb) => eb.fn.max('t.position').as('p'))
          .where('t.chapter_id', '=', chapterId)
          .executeTakeFirst();
        const id = crypto.randomUUID();
        const position = last?.p === null || last?.p === undefined ? 0 : Number(last.p) + 1;
        await db.query
          .insertInto('chapter_topics')
          .values({ id, chapter_id: chapterId, name, position })
          .execute()
          .catch(topicTaken);
        return id;
      });
      return c.json(routes.createTopic.response.parse({ id }));
    },
  )

  .patch(
    routes.renameTopic.path,
    validate('param', TopicParams),
    validate('json', RenameTopicBody),
    async (c) => {
      const { topicId } = c.req.valid('param');
      const { name, renameOnQuestions } = c.req.valid('json');
      await asPlatform(c, OPERATOR, async (db) => {
        const topic = await db.query
          .selectFrom('chapter_topics as t')
          .select(['t.chapter_id', 't.name'])
          .where('t.id', '=', topicId)
          .executeTakeFirst();
        if (!topic) throw new ApiError(404, 'topic_not_found', 'Topic not found.');
        const statements: Compilable<unknown>[] = [
          db.query.updateTable('chapter_topics').set({ name }).where('id', '=', topicId),
        ];
        if (renameOnQuestions && topic.name !== name) {
          statements.push(
            db.query
              .updateTable('questions')
              .set({ topic: name })
              .where('chapter_id', '=', topic.chapter_id)
              .where('topic', '=', topic.name),
          );
        }
        await db.batch(statements).catch(topicTaken);
      });
      return c.json(ok);
    },
  )

  .delete(routes.deleteTopic.path, validate('param', TopicParams), async (c) => {
    const { topicId } = c.req.valid('param');
    await asPlatform(c, OPERATOR, (db) =>
      // Questions keep their topic name; it shows again under "on questions".
      db.query.deleteFrom('chapter_topics').where('id', '=', topicId).execute(),
    );
    return c.json(ok);
  })

  .post(
    routes.reorderTopics.path,
    validate('param', ChapterParams),
    validate('json', ReorderBody),
    async (c) => {
      const { chapterId } = c.req.valid('param');
      const ids = [...new Set(c.req.valid('json').ids)];
      await asPlatform(c, OPERATOR, (db) =>
        db.batch(
          ids.map((id, position) =>
            db.query
              .updateTable('chapter_topics')
              .set({ position })
              .where('id', '=', id)
              .where('chapter_id', '=', chapterId),
          ),
        ),
      );
      return c.json(ok);
    },
  );
