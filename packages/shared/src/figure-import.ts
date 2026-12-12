import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * Copying question figures that still point at outside websites (old
 * Supabase storage, other hosts; decision 0023) into our own R2 storage, for
 * operators. "Check" is a dry run: how many figure addresses are not ours,
 * by host, and a live try of a few. "Copy all" is a background job
 * (jobs/runner.ts) that fetches each image safely, stores it under
 * question-figures/imported/ and rewrites the address in place; addresses
 * that cannot be copied are logged, unchanged, as broken figures.
 */

export const FIGURE_SOURCES = ['bank', 'pyq', 'reference', 'chapter'] as const;
export type FigureSource = (typeof FIGURE_SOURCES)[number];
export const FigureSourceSchema = z.enum(FIGURE_SOURCES);

export const FIGURE_ISSUE_REASONS = [
  'http_error',
  'not_image',
  'too_big',
  'blocked',
  'unreachable',
  'not_https',
  'redirects',
] as const;
export type FigureIssueReason = (typeof FIGURE_ISSUE_REASONS)[number];
export const FigureIssueReasonSchema = z.enum(FIGURE_ISSUE_REASONS);

/** Largest image copied (bytes). */
export const FIGURE_IMPORT_MAX_BYTES = 5 * 1024 * 1024;

export const FigureProbe = z.object({
  url: z.string(),
  ok: z.boolean(),
  reason: FigureIssueReasonSchema.nullable(),
  detail: z.string().nullable(),
});

export const FigureCheckResponse = z.object({
  /** Rows read for the check (it stops at a limit on very large banks). */
  scanned: z.number(),
  truncated: z.boolean(),
  /** Distinct outside addresses found, and the rows that hold them. */
  external: z.number(),
  rows: z.number(),
  /** Outside addresses whose file is already in our storage (old Supabase buckets). */
  alreadyStored: z.number(),
  bySource: z.record(z.string(), z.number()),
  byHost: z.array(z.object({ host: z.string(), count: z.number() })),
  /** A live try of a few addresses (nothing is stored). */
  probes: z.array(FigureProbe),
  /** Broken figures logged by earlier runs. */
  broken: z.number(),
});

export const FigureIssue = z.object({
  id: z.string(),
  source: FigureSourceSchema,
  rowId: z.string(),
  field: z.string(),
  url: z.string(),
  host: z.string(),
  reason: FigureIssueReasonSchema,
  detail: z.string().nullable(),
  updatedAt: z.number(),
});
export type FigureIssue = z.infer<typeof FigureIssue>;

export const FigureIssuesQuery = z.object({
  source: FigureSourceSchema.optional(),
  page: z.coerce.number<number>().int().min(1).max(10_000).default(1),
});
export const FigureIssuesResponse = z.object({
  issues: z.array(FigureIssue),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

export const FigureJob = z.object({
  status: z.enum(['running', 'done', 'cancelled', 'failed', 'paused']),
  /** Addresses rewritten to our storage so far by this run. */
  copied: z.number(),
  /** Addresses logged as broken by this run. */
  broken: z.number(),
  /** The table the run is on. */
  source: FigureSourceSchema.nullable(),
  error: z.string().nullable(),
  startedAt: z.number(),
  updatedAt: z.number(),
});
export type FigureJob = z.infer<typeof FigureJob>;

export const StartFigureJobBody = z.strictObject({
  /** Try addresses logged as broken again (otherwise they are skipped). */
  retryBroken: z.boolean().default(false),
});
export const FigureJobResponse = z.object({ job: FigureJob.nullable() });

const BASE = '/api/admin/figure-import';

export const figureImportRoutes = {
  figureCheck: { method: 'GET', path: `${BASE}/check`, response: FigureCheckResponse },
  figureIssues: {
    method: 'GET',
    path: `${BASE}/issues`,
    query: FigureIssuesQuery,
    response: FigureIssuesResponse,
  },
  figureJobStart: {
    method: 'POST',
    path: `${BASE}/job`,
    body: StartFigureJobBody,
    response: FigureJobResponse,
  },
  figureJob: { method: 'GET', path: `${BASE}/job`, response: FigureJobResponse },
  figureJobCancel: {
    method: 'POST',
    path: `${BASE}/job/cancel`,
    response: FigureJobResponse,
  },
} as const satisfies Record<string, RouteSpec>;
