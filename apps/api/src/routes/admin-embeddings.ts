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
import { fromStoreDifficulty } from '../lib/bank-store';
import { inChunks } from '../lib/chunks';
import { backfillBatch, embeddingCounts } from '../lib/embeddings';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Question embeddings for operators: coverage, the backfill (one batch per
 * call; the admin page runs it as a background job, admin-bg-jobs.ts), find similar,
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
    if (source === 'bank' || source === 'pyq') {
      // The question store (decision 0028): the chapter's name, else the topic.
      const rows = await db.query
        .selectFrom('questions as q')
        .leftJoin('chapters as c', 'c.id', 'q.chapter_id')
        .select(['q.id', 'q.stem', 'q.difficulty', 'q.topic', 'c.name'])
        .where('q.id', 'in', part)
        .execute();
      return rows.map((r) => ({
        id: r.id,
        question_text: r.stem,
        difficulty: fromStoreDifficulty(r.difficulty) as string | null,
        chapter_name: r.name ?? r.topic,
      }));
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

export const adminEmbeddingRoutes = new Hono<AppEnv>()
  .get(routes.embeddingStats.path, async (c) => {
    const model = embedder(c.env).model;
    const sources = await asPlatform(c, OPERATOR, (db) =>
      Promise.all(EMBEDDING_SOURCES.map((s) => embeddingCounts(db, s, model))),
    );
    return c.json(routes.embeddingStats.response.parse({ model, dims: EMBEDDING_DIMS, sources }));
  })

  .post(routes.embeddingBackfill.path, validate('json', BackfillBody), async (c) => {
    const { source, batch } = c.req.valid('json');
    const model = embedder(c.env);
    const result = await asPlatform(c, OPERATOR, async (db) => {
      const done = await backfillBatch(
        db,
        model,
        c.var.config.aiPlatformMonthlyLimitMicros,
        source,
        batch,
      );
      if ('refused' in done) {
        c.header('Retry-After', '3600');
        throw new ApiError(503, 'ai_platform_limit', 'AI is paused for this month.');
      }
      return done;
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
          .innerJoin('questions as q', 'q.id', 'e.question_id')
          .select(['e.question_id', 'e.vector'])
          .where('e.source', '=', 'bank')
          .where('q.chapter_id', '=', chapterId)
          .where('q.status', '!=', 'retired')
          .limit(MAX_CHAPTER)
          .execute(),
        db.query
          .selectFrom('questions')
          .select((eb) => eb.fn.countAll<number>().as('n'))
          .where('chapter_id', '=', chapterId)
          .where('source', '!=', 'pyq')
          .where('status', '!=', 'retired')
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
        .innerJoin('questions as q', 'q.id', 'e.question_id')
        .innerJoin('chapters as c', 'c.id', 'q.chapter_id')
        .select([
          'e.question_id',
          'e.vector',
          'q.chapter_id',
          'c.name as chapter_name',
          'q.difficulty',
          'q.stem',
        ])
        .where('e.source', '=', 'bank')
        .where('c.kb_id', '=', kbId)
        .where('c.subject_name', '=', subjectName)
        .where('q.status', '!=', 'retired')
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
          difficulty: fromStoreDifficulty(r.difficulty),
          questionText: r.stem.slice(0, 160),
        })),
      };
    });
    return c.json(routes.embeddingMap.response.parse(result));
  });
