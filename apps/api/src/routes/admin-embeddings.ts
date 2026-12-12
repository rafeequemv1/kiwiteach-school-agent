import type { EmbeddingSource, TenantDb } from '@kiwiteach/db';
import {
  BackfillBody,
  EMBEDDING_SOURCES,
  EmbeddingMapQuery,
  NearDuplicatesQuery,
  routes,
  SimilarQuery,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { dot, EMBEDDING_DIMS, embedder, fromBlob, pca2, similarPairs } from '../ai/embed';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { inChunks } from '../lib/chunks';
import { embedAndStore, questionsToEmbed } from '../lib/embeddings';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Question embeddings for operators: coverage, the backfill (one batch per
 * call; the admin page calls it again until nothing is left), find similar,
 * near duplicates in a chapter and a 2D map of a subject. Vectors are compared
 * in the Worker; no vector index is needed.
 */

const OPERATOR = ['operator'] as const;
/** Embeddings compared for "find similar" (one subject). */
const MAX_SCAN = 6000;
const MAX_CHAPTER = 1200;
const MAX_MAP = 1500;
const SNIPPET = 300;

interface Meta {
  id: string;
  source: EmbeddingSource;
  questionText: string;
  chapterName: string | null;
  difficulty: string | null;
}

/** Text, chapter and difficulty of questions, by source and id. */
async function metaOf(
  db: TenantDb,
  source: EmbeddingSource,
  ids: readonly string[],
): Promise<Map<string, Meta>> {
  const rows = await inChunks(ids, async (part) => {
    if (source === 'bank') {
      return db.query
        .selectFrom('question_bank_neet as q')
        .leftJoin('chapters as c', 'c.id', 'q.chapter_id')
        .select(['q.id', 'q.question_text', 'q.difficulty', 'c.name as chapter_name'])
        .where('q.id', 'in', part)
        .execute();
    }
    if (source === 'pyq') {
      return db.query
        .selectFrom('pyq_questions_neet as q')
        .select(['q.id', 'q.question_text', 'q.difficulty', 'q.chapter_name'])
        .where('q.id', 'in', part)
        .execute();
    }
    return db.query
      .selectFrom('reference_questions as q')
      .select(['q.id', 'q.question_text', 'q.difficulty', 'q.chapter_name'])
      .where('q.id', 'in', part)
      .execute();
  });
  return new Map(
    rows.map((r) => [
      r.id,
      {
        id: r.id,
        source,
        questionText: r.question_text.slice(0, SNIPPET),
        chapterName: r.chapter_name,
        difficulty: r.difficulty,
      },
    ]),
  );
}

async function counts(db: TenantDb, source: EmbeddingSource, model: string) {
  const embedded = db.query
    .selectFrom('question_embeddings')
    .select((eb) => eb.fn.countAll<number>().as('n'))
    .where('source', '=', source)
    .where('model', '=', model);
  const total =
    source === 'bank'
      ? db.query
          .selectFrom('question_bank_neet')
          .select((eb) => eb.fn.countAll<number>().as('n'))
          .where('retired_at', 'is', null)
      : db.query
          .selectFrom(source === 'pyq' ? 'pyq_questions_neet' : 'reference_questions')
          .select((eb) => eb.fn.countAll<number>().as('n'));
  const [t, e] = await Promise.all([
    total.executeTakeFirstOrThrow(),
    embedded.executeTakeFirstOrThrow(),
  ]);
  return { source, total: Number(t.n), embedded: Math.min(Number(t.n), Number(e.n)) };
}

export const adminEmbeddingRoutes = new Hono<AppEnv>()
  .get(routes.embeddingStats.path, async (c) => {
    const model = embedder(c.env).model;
    const sources = await asPlatform(c, OPERATOR, (db) =>
      Promise.all(EMBEDDING_SOURCES.map((s) => counts(db, s, model))),
    );
    return c.json(routes.embeddingStats.response.parse({ model, dims: EMBEDDING_DIMS, sources }));
  })

  .post(routes.embeddingBackfill.path, validate('json', BackfillBody), async (c) => {
    const { source, batch } = c.req.valid('json');
    const model = embedder(c.env);
    const result = await asPlatform(c, OPERATOR, async (db) => {
      const rows = await questionsToEmbed(db, source, { missing: model.model, limit: batch });
      const done = await embedAndStore(
        db,
        model,
        c.var.config.aiPlatformMonthlyLimitMicros,
        source,
        rows,
      );
      if ('refused' in done) {
        c.header('Retry-After', '3600');
        throw new ApiError(503, 'ai_platform_limit', 'AI is paused for this month.');
      }
      const left = await counts(db, source, model.model);
      return { embedded: done.embedded, remaining: Math.max(0, left.total - left.embedded) };
    });
    return c.json(routes.embeddingBackfill.response.parse(result));
  })

  .get(routes.embeddingSimilar.path, validate('query', SimilarQuery), async (c) => {
    const { source, questionId, limit } = c.req.valid('query');
    const where = c.req.valid('query').in ?? source;
    const result = await asPlatform(c, OPERATOR, async (db) => {
      const target = await db.query
        .selectFrom('question_embeddings')
        .select(['vector', 'subject_name'])
        .where('source', '=', source)
        .where('question_id', '=', questionId)
        .executeTakeFirst();
      const meta = (await metaOf(db, source, [questionId])).get(questionId);
      if (!meta) throw new ApiError(404, 'question_not_found', 'Question not found.');
      if (!target) {
        throw new ApiError(409, 'not_embedded', 'This question has no embedding yet.');
      }
      const v = fromBlob(target.vector);
      let query = db.query
        .selectFrom('question_embeddings')
        .select(['source', 'question_id', 'vector'])
        .where('dims', '=', v.length);
      if (where !== 'all') query = query.where('source', '=', where);
      if (target.subject_name) query = query.where('subject_name', '=', target.subject_name);
      const rows = await query.limit(MAX_SCAN).execute();
      const scored = rows
        .filter((r) => !(r.source === source && r.question_id === questionId))
        .map((r) => ({ source: r.source, id: r.question_id, score: dot(v, fromBlob(r.vector)) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
      const metas = new Map<string, Meta>();
      for (const s of EMBEDDING_SOURCES) {
        const ids = scored.filter((m) => m.source === s).map((m) => m.id);
        if (ids.length > 0)
          for (const [id, m] of await metaOf(db, s, ids)) metas.set(`${s}:${id}`, m);
      }
      const matches = scored.flatMap((m) => {
        const found = metas.get(`${m.source}:${m.id}`);
        return found ? [{ ...found, score: m.score }] : [];
      });
      return { question: meta, matches, scanned: rows.length };
    });
    return c.json(routes.embeddingSimilar.response.parse(result));
  })

  .get(routes.embeddingNearDuplicates.path, validate('query', NearDuplicatesQuery), async (c) => {
    const { chapterId, threshold } = c.req.valid('query');
    const result = await asPlatform(c, OPERATOR, async (db) => {
      const [rows, total] = await Promise.all([
        db.query
          .selectFrom('question_embeddings as e')
          .innerJoin('question_bank_neet as q', 'q.id', 'e.question_id')
          .select(['e.question_id', 'e.vector'])
          .where('e.source', '=', 'bank')
          .where('q.chapter_id', '=', chapterId)
          .where('q.retired_at', 'is', null)
          .limit(MAX_CHAPTER)
          .execute(),
        db.query
          .selectFrom('question_bank_neet')
          .select((eb) => eb.fn.countAll<number>().as('n'))
          .where('chapter_id', '=', chapterId)
          .where('retired_at', 'is', null)
          .executeTakeFirstOrThrow(),
      ]);
      const pairs = similarPairs(
        rows.map((r) => fromBlob(r.vector)),
        threshold,
        100,
      );
      const ids = [...new Set(pairs.flatMap((p) => [p.i, p.j]))].map(
        (i) => rows[i]?.question_id ?? '',
      );
      const metas = await metaOf(db, 'bank', ids);
      return {
        pairs: pairs.flatMap((p) => {
          const a = metas.get(rows[p.i]?.question_id ?? '');
          const b = metas.get(rows[p.j]?.question_id ?? '');
          return a && b ? [{ a, b, score: p.score }] : [];
        }),
        scanned: rows.length,
        missing: Math.max(0, Number(total.n) - rows.length),
      };
    });
    return c.json(routes.embeddingNearDuplicates.response.parse(result));
  })

  .get(routes.embeddingMap.path, validate('query', EmbeddingMapQuery), async (c) => {
    const { kbId, subjectName } = c.req.valid('query');
    const result = await asPlatform(c, OPERATOR, async (db) => {
      const rows = await db.query
        .selectFrom('question_embeddings as e')
        .innerJoin('question_bank_neet as q', 'q.id', 'e.question_id')
        .innerJoin('chapters as c', 'c.id', 'q.chapter_id')
        .select([
          'e.question_id',
          'e.vector',
          'q.chapter_id',
          'c.name as chapter_name',
          'q.difficulty',
          'q.question_text',
        ])
        .where('e.source', '=', 'bank')
        .where('c.kb_id', '=', kbId)
        .where('c.subject_name', '=', subjectName)
        .where('q.retired_at', 'is', null)
        .limit(MAX_MAP)
        .execute();
      const { points, explained } = pca2(rows.map((r) => fromBlob(r.vector)));
      return {
        explained,
        points: rows.map((r, i) => ({
          id: r.question_id,
          x: points[i]?.[0] ?? 0,
          y: points[i]?.[1] ?? 0,
          chapterId: r.chapter_id,
          chapterName: r.chapter_name,
          difficulty: r.difficulty,
          questionText: r.question_text.slice(0, 160),
        })),
      };
    });
    return c.json(routes.embeddingMap.response.parse(result));
  });
