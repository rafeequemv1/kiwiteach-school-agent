import type { EmbeddingSource, TenantDb } from '@kiwiteach/db';
import type { EnrichField, EnrichScope } from '@kiwiteach/shared';
import { embedder } from '../ai/embed';
import type { Bindings } from '../env';
import { ApiError } from '../errors';
import { type FigureTask, runFigureStep } from '../figures/job';
import { type ForgeTask, runForgeStep } from '../forge/job';
import { claimJob, releaseJob, runChunk } from '../knowledge/jobs';
import { backfillBatch } from '../lib/embeddings';
import { runQualityBatch } from '../lib/quality-run';
import { runEnrichBatch } from '../lib/question-enrich';
import { type PurgeTask, purgeStep } from '../lib/school-files';
import { asPlatformUserId } from '../lib/tenant';
import { jobContext } from './context';

/**
 * What a background job does in one alarm (jobs/runner.ts): one chunk that
 * fits well within a Worker's limits. Each returns whether the job is
 * finished and what it did, for the progress the admin page shows.
 */

export type Task =
  | { kind: 'gen'; jobId: string; userId: string }
  | { kind: 'embed'; source: EmbeddingSource; userId: string }
  | { kind: 'quality'; chapterId: string; since?: number | undefined; userId: string }
  | PurgeTask
  | {
      kind: 'enrich';
      scope: EnrichScope;
      fields: EnrichField[];
      runId: string;
      jobId: string;
      userId: string;
    }
  | ForgeTask
  | FigureTask;

export interface StepResult {
  /** running: call again; paused: the platform's AI ceiling was reached. */
  status: 'running' | 'done' | 'cancelled' | 'paused';
  done: number;
  found: number;
  remaining: number | null;
  /** Seconds to wait before the next chunk. */
  wait?: number;
  /** The task for the next chunk, when it carries a cursor (figures). */
  task?: Task;
}

const OPERATOR = ['operator'] as const;
/** Questions embedded per alarm (one Workers AI call per 100 texts). */
export const EMBED_BATCH = 40;
/** Questions reviewed per alarm (one model request). */
export const QUALITY_BATCH = 6;

export async function runStep(
  env: Bindings,
  task: Task,
  waitUntil: (p: Promise<unknown>) => void,
): Promise<StepResult> {
  // A deleted school's files: R2 only, no database and no operator role involved.
  if (task.kind === 'purge') return purgeStep(env.FILES, task);
  // A chapter draft runs as the teacher who asked for it, in their school (forge/job.ts).
  if (task.kind === 'forge') return runForgeStep(env, task, waitUntil);
  const c = jobContext(env, task.userId, `job-${crypto.randomUUID()}`, waitUntil);
  return asPlatformUserId(env, task.userId, OPERATOR, async (db): Promise<StepResult> => {
    if (task.kind === 'gen') {
      const idle = { done: 0, found: 0, remaining: null };
      // Another chunk (an older Worker's) holds the lease: look again soon.
      if (!(await claimJob(db, task.jobId))) {
        const status = await genStatus(db, task.jobId);
        return { ...idle, status: status === 'running' ? 'running' : 'done', wait: 5 };
      }
      try {
        await runChunk(c, db, task.jobId);
      } finally {
        await releaseJob(db, task.jobId);
      }
      const status = await genStatus(db, task.jobId);
      return { ...idle, status: status === 'running' ? 'running' : 'done' };
    }
    if (task.kind === 'figures') return runFigureStep(env, db, task);
    if (task.kind === 'embed') {
      const out = await backfillBatch(
        db,
        embedder(env),
        c.var.config.aiPlatformMonthlyLimitMicros,
        task.source,
        EMBED_BATCH,
      );
      if ('refused' in out) return { status: 'paused', done: 0, found: 0, remaining: null };
      const finished = out.remaining === 0 || out.embedded === 0;
      return {
        status: finished ? 'done' : 'running',
        done: out.embedded,
        found: 0,
        remaining: out.remaining,
      };
    }
    if (task.kind === 'enrich') {
      try {
        const out = await runEnrichBatch(c, db, task);
        return {
          status: out.remaining === 0 || out.visited === 0 ? 'done' : 'running',
          done: out.visited,
          found: out.filled,
          remaining: out.remaining,
        };
      } catch (err) {
        if (err instanceof ApiError && err.code === 'ai_platform_limit') {
          return { status: 'paused', done: 0, found: 0, remaining: null };
        }
        throw err;
      }
    }
    try {
      const out = await runQualityBatch(c, db, {
        chapterId: task.chapterId,
        batch: QUALITY_BATCH,
        since: task.since,
      });
      const finished = out.remaining === 0 || out.checked === 0;
      return {
        status: finished ? 'done' : 'running',
        done: out.checked,
        found: out.found,
        remaining: out.remaining,
      };
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ai_platform_limit') {
        return { status: 'paused', done: 0, found: 0, remaining: null };
      }
      throw err;
    }
  });
}

async function genStatus(db: TenantDb, jobId: string) {
  const row = await db.query
    .selectFrom('kb_gen_jobs')
    .select('status')
    .where('id', '=', jobId)
    .executeTakeFirst();
  return row?.status ?? 'cancelled';
}
