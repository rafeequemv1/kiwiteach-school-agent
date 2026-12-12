import * as z from 'zod';
import type { RouteSpec } from './contract';
import { EmbeddingSourceSchema } from './embeddings';

/**
 * Background jobs for operators: the embeddings backfill and the AI quality
 * check of a chapter run in a Durable Object (apps/api/src/jobs/runner.ts),
 * one chunk per alarm, so they keep going after the admin page is closed.
 * The page polls the status. A job's id names what it works on, so starting
 * one that is already running returns it instead of starting another.
 */

/** `embed.<source>` or `quality.<chapter id>`. */
export const BgJobId = z
  .string()
  .regex(/^(embed\.(bank|pyq|reference)|quality\.[A-Za-z0-9-]{1,64})$/, 'not a job id');

export const BgJobStatusSchema = z.enum(['running', 'done', 'cancelled', 'failed', 'paused']);

export const BgJob = z.object({
  id: z.string(),
  kind: z.enum(['embed', 'quality']),
  /** paused: the platform's monthly AI ceiling was reached. */
  status: BgJobStatusSchema,
  /** Questions embedded or checked so far by this run. */
  done: z.number(),
  /** Issues found so far (quality check). */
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
    kind: z.literal('quality'),
    chapterId: z.string().min(1).max(64),
    /** Check again questions last checked before this time (unix seconds). */
    since: z.number().int().min(0).optional(),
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
