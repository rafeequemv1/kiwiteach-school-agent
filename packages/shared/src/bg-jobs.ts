import * as z from 'zod';
import type { RouteSpec } from './contract';
import { EmbeddingSourceSchema } from './embeddings';
import { ENRICH_FIELDS, EnrichFieldSchema, EnrichScope } from './question-enrich';

/**
 * Background jobs for operators: the embeddings backfill and bulk AI
 * enrichment run in a Durable Object (apps/api/src/jobs/runner.ts),
 * one chunk per alarm, so they keep going after the admin page is closed.
 * The page polls the status. A job's id names what it works on, so starting
 * one that is already running returns it instead of starting another.
 */

/** `embed.<source>` or `enrich.(ch|kb)-<id>` (question-enrich.ts). */
export const BgJobId = z
  .string()
  .regex(/^(embed\.(bank|pyq|reference)|enrich\.(ch|kb)-[A-Za-z0-9-]{1,64})$/, 'not a job id');

export const BgJobStatusSchema = z.enum(['running', 'done', 'cancelled', 'failed', 'paused']);

export const BgJob = z.object({
  id: z.string(),
  kind: z.enum(['embed', 'enrich']),
  /** paused: the platform's monthly AI ceiling was reached. */
  status: BgJobStatusSchema,
  /** Questions embedded or visited so far by this run. */
  done: z.number(),
  /** Questions filled so far (enrichment). */
  found: z.number(),
  /** Questions still to do after the last chunk; null before the first. */
  remaining: z.number().nullable(),
  error: z.string().nullable(),
  startedAt: z.number(),
  updatedAt: z.number(),
});
export type BgJob = z.infer<typeof BgJob>;

export const StartBgJobBody = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('embed'), source: EmbeddingSourceSchema }),
  z.strictObject({
    kind: z.literal('enrich'),
    scope: EnrichScope,
    fields: z.array(EnrichFieldSchema).min(1).max(ENRICH_FIELDS.length),
  }),
]);
export const BgJobParams = z.object({ jobId: BgJobId });
/** `job` is null when no run of that id is known (never started, or long finished). */
export const BgJobResponse = z.object({ job: BgJob.nullable() });

export const bgJobRoutes = {
  bgJobStart: {
    method: 'POST',
    path: '/api/admin/bg-jobs',
    body: StartBgJobBody,
    response: BgJobResponse,
  },
  bgJob: { method: 'GET', path: '/api/admin/bg-jobs/:jobId', response: BgJobResponse },
  bgJobCancel: {
    method: 'POST',
    path: '/api/admin/bg-jobs/:jobId/cancel',
    response: BgJobResponse,
  },
} as const satisfies Record<string, RouteSpec>;
