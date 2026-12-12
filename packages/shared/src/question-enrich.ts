import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * Bulk AI enrichment of bank questions (operators): fills only the blank
 * difficulty, topic, answer, explanation, reviewer-style rating and time to
 * solve of a chapter's or collection's questions. A preview runs the model
 * on a few questions without saving; the real run is a background job
 * (bg-jobs.ts, kind "enrich") metered against the platform's AI ceiling,
 * and every value it writes is logged.
 */

export const ENRICH_FIELDS = [
  'difficulty',
  'topic',
  'answer',
  'explanation',
  'rating',
  'time',
] as const;
export type EnrichField = (typeof ENRICH_FIELDS)[number];
export const EnrichFieldSchema = z.enum(ENRICH_FIELDS);

const Id = z.string().min(1).max(64);

/** A chapter, or a whole collection. */
export const EnrichScope = z.union([
  z.strictObject({ chapterId: Id }),
  z.strictObject({ collectionId: Id }),
]);
export type EnrichScope = z.infer<typeof EnrichScope>;

/** The job id for a scope: enrich.ch-<chapter> or enrich.kb-<collection>. */
export function enrichJobId(scope: EnrichScope): string {
  return 'chapterId' in scope ? `enrich.ch-${scope.chapterId}` : `enrich.kb-${scope.collectionId}`;
}

export const EnrichPreviewBody = z.strictObject({
  scope: EnrichScope,
  fields: z.array(EnrichFieldSchema).min(1).max(ENRICH_FIELDS.length),
  /** Questions to try the model on (nothing is saved). */
  sample: z.number().int().min(0).max(5).default(3),
});

export const EnrichFill = z.object({
  difficulty: z.string().optional(),
  topic: z.string().optional(),
  answer: z.number().optional(),
  explanation: z.string().optional(),
  rating: z.number().optional(),
  time: z.number().optional(),
});
export type EnrichFill = z.infer<typeof EnrichFill>;

export const EnrichPreviewResponse = z.object({
  /** Questions in the scope (not retired). */
  total: z.number(),
  /** Questions with each field blank. */
  blanks: z.record(z.string(), z.number()),
  /** Questions that have at least one of the chosen fields blank: what a run would visit. */
  todo: z.number(),
  samples: z.array(
    z.object({ questionId: z.string(), questionText: z.string(), fills: EnrichFill }),
  ),
});

export const EnrichLogQuery = z.object({
  jobId: z.string().regex(/^enrich\.(ch|kb)-[A-Za-z0-9-]{1,64}$/),
  limit: z.coerce.number<number>().int().min(1).max(200).default(100),
});
export const EnrichLogEntry = z.object({
  runId: z.string(),
  questionId: z.string(),
  questionText: z.string(),
  field: z.string(),
  /** What was written; null when the model gave nothing usable for this question. */
  value: z.string().nullable(),
  createdAt: z.number(),
});
export const EnrichLogResponse = z.object({ entries: z.array(EnrichLogEntry) });

export const questionEnrichRoutes = {
  enrichPreview: {
    method: 'POST',
    path: '/api/admin/question-enrich/preview',
    body: EnrichPreviewBody,
    response: EnrichPreviewResponse,
  },
  enrichLog: {
    method: 'GET',
    path: '/api/admin/question-enrich/log',
    query: EnrichLogQuery,
    response: EnrichLogResponse,
  },
} as const satisfies Record<string, RouteSpec>;
