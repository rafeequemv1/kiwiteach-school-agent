import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * Question embeddings for KiwiTeach operators: coverage, a backfill run in
 * batches, "find similar", a near-duplicate finder for a chapter and a 2D map
 * (PCA) of a subject's questions. Vectors stay on the server.
 */

export const EMBEDDING_SOURCES = ['bank', 'pyq', 'reference'] as const;
export const EmbeddingSourceSchema = z.enum(EMBEDDING_SOURCES);
export type EmbeddingSource = z.infer<typeof EmbeddingSourceSchema>;

const Id = z.string().min(1).max(64);

export const EmbeddingCoverage = z.object({
  source: EmbeddingSourceSchema,
  /** Questions that can be embedded (bank: not retired). */
  total: z.number(),
  /** Of those, embedded with the current model and text. */
  embedded: z.number(),
});
export const EmbeddingStatsResponse = z.object({
  model: z.string(),
  dims: z.number(),
  sources: z.array(EmbeddingCoverage),
});

export const BackfillBody = z.strictObject({
  source: EmbeddingSourceSchema,
  /** Questions to embed in this call. */
  batch: z.number().int().min(1).max(100).default(40),
});
export const BackfillResponse = z.object({
  embedded: z.number(),
  remaining: z.number(),
});

export const SimilarQuery = z.object({
  source: EmbeddingSourceSchema.default('bank'),
  questionId: Id,
  /** Where to look; by default the question's own bank. */
  in: z.enum([...EMBEDDING_SOURCES, 'all']).optional(),
  limit: z.coerce.number<number>().int().min(1).max(30).default(10),
});
export const EmbeddedQuestion = z.object({
  id: z.string(),
  source: EmbeddingSourceSchema,
  questionText: z.string(),
  chapterName: z.string().nullable(),
  difficulty: z.string().nullable(),
});
export const SimilarMatch = EmbeddedQuestion.extend({ score: z.number() });
export const SimilarResponse = z.object({
  question: EmbeddedQuestion,
  matches: z.array(SimilarMatch),
  /** Embeddings compared (search is limited to the question's subject). */
  scanned: z.number(),
});

export const NearDuplicatesQuery = z.object({
  chapterId: Id,
  /** Cosine similarity at or above which two questions are listed. */
  threshold: z.coerce.number<number>().min(0.5).max(1).default(0.92),
});
export const NearDuplicatePair = z.object({
  a: EmbeddedQuestion,
  b: EmbeddedQuestion,
  score: z.number(),
});
export const NearDuplicatesResponse = z.object({
  pairs: z.array(NearDuplicatePair),
  /** Embedded questions compared, and the chapter's questions not embedded yet. */
  scanned: z.number(),
  missing: z.number(),
});

export const EmbeddingMapQuery = z.object({
  kbId: Id,
  subjectName: z.string().min(1).max(200),
});
export const MapPoint = z.object({
  id: z.string(),
  x: z.number(),
  y: z.number(),
  chapterId: z.string().nullable(),
  chapterName: z.string().nullable(),
  difficulty: z.string().nullable(),
  questionText: z.string(),
});
export const EmbeddingMapResponse = z.object({
  points: z.array(MapPoint),
  /** Share of the variance the two axes explain, 0 to 1. */
  explained: z.number(),
});

const BASE = '/api/admin/embeddings';

export const embeddingRoutes = {
  embeddingStats: { method: 'GET', path: `${BASE}/stats`, response: EmbeddingStatsResponse },
  embeddingBackfill: {
    method: 'POST',
    path: `${BASE}/backfill`,
    body: BackfillBody,
    response: BackfillResponse,
  },
  embeddingSimilar: {
    method: 'GET',
    path: `${BASE}/similar`,
    query: SimilarQuery,
    response: SimilarResponse,
  },
  embeddingNearDuplicates: {
    method: 'GET',
    path: `${BASE}/near-duplicates`,
    query: NearDuplicatesQuery,
    response: NearDuplicatesResponse,
  },
  embeddingMap: {
    method: 'GET',
    path: `${BASE}/map`,
    query: EmbeddingMapQuery,
    response: EmbeddingMapResponse,
  },
} as const satisfies Record<string, RouteSpec>;
