import type { TenantDb } from '@kiwiteach/db';
import type { GenJob } from '@kiwiteach/shared';
import type { Context } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { ensureRunner } from '../jobs/start';
import { draftValues, generateFor } from './drafts';
import type { Difficulty } from './generate';
import { resolvePrompts } from './prompts';

/**
 * Generation jobs (decision 0024). A job's chapters are worked through in
 * short chunks of at most CHUNK questions, each one Workers AI request. The
 * chunks run in a Durable Object, one per alarm (jobs/runner.ts), so a job
 * keeps going after the admin page is closed; the page only polls for
 * progress. A chunk holds the job's lease, so only one runs at a time. A
 * chunk cut off by the platform just lets its lease run out, and the same
 * questions are tried again.
 */

export const CHUNK = 5;
const LEASE_SECONDS = 45;
const now = () => Math.floor(Date.now() / 1000);

/** The difficulties of a chapter's questions, in order. */
export function planOf(job: { easy: number; medium: number; hard: number }): Difficulty[] {
  return [
    ...Array<Difficulty>(job.easy).fill('Easy'),
    ...Array<Difficulty>(job.medium).fill('Medium'),
    ...Array<Difficulty>(job.hard).fill('Hard'),
  ];
}

export async function loadJobs(db: TenantDb, where: { jobId?: string; kbId?: string }) {
  let q = db.query
    .selectFrom('kb_gen_jobs as j')
    .select([
      'j.id',
      'j.kb_id',
      'j.question_type',
      'j.easy',
      'j.medium',
      'j.hard',
      'j.topic',
      'j.prompt_set_id',
      'j.status',
      'j.created_at',
    ]);
  if (where.jobId) q = q.where('j.id', '=', where.jobId);
  if (where.kbId) q = q.where('j.kb_id', '=', where.kbId);
  const jobs = await q.orderBy('j.created_at', 'desc').limit(20).execute();
  if (jobs.length === 0) return [];
  const items = await db.query
    .selectFrom('kb_gen_items as i')
    .leftJoin('chapters as ch', 'ch.id', 'i.chapter_id')
    .select([
      'i.id',
      'i.job_id',
      'i.chapter_id',
      'ch.name as chapter_name',
      'i.planned',
      'i.attempted',
      'i.produced',
      'i.status',
      'i.error',
      'i.position',
    ])
    .where(
      'i.job_id',
      'in',
      jobs.map((j) => j.id),
    )
    .orderBy('i.position')
    .execute();
  return jobs.map((j): GenJob => {
    const mine = items.filter((i) => i.job_id === j.id);
    const sum = (k: 'planned' | 'attempted' | 'produced') => mine.reduce((n, i) => n + i[k], 0);
    return {
      id: j.id,
      kbId: j.kb_id,
      type: j.question_type,
      easy: j.easy,
      medium: j.medium,
      hard: j.hard,
      topic: j.topic,
      promptSetId: j.prompt_set_id,
      status: j.status,
      planned: sum('planned'),
      attempted: sum('attempted'),
      produced: sum('produced'),
      createdAt: j.created_at,
      items: mine.map((i) => ({
        id: i.id,
        chapterId: i.chapter_id,
        chapterName: i.chapter_name,
        planned: i.planned,
        attempted: i.attempted,
        produced: i.produced,
        status: i.status,
        error: i.error,
      })),
    };
  });
}

export async function loadJob(db: TenantDb, jobId: string) {
  const [job] = await loadJobs(db, { jobId });
  if (!job) throw new ApiError(404, 'gen_job_not_found', 'Generation job not found.');
  return job;
}

/** Takes the job's lease if it is running and no chunk holds it. */
export async function claimJob(db: TenantDb, jobId: string): Promise<boolean> {
  const t = now();
  const rows = await db.query
    .updateTable('kb_gen_jobs')
    .set({ lease_until: t + LEASE_SECONDS, updated_at: t })
    .where('id', '=', jobId)
    .where('status', '=', 'running')
    .where('lease_until', '<', t)
    .returning('id')
    .execute();
  return rows.length > 0;
}

export async function releaseJob(db: TenantDb, jobId: string): Promise<void> {
  await db.query
    .updateTable('kb_gen_jobs')
    .set({ lease_until: 0, updated_at: now() })
    .where('id', '=', jobId)
    .execute();
}

/**
 * Makes sure the job's Durable Object is working on it: on creation, and
 * when someone looks at a running job (which also picks up jobs started
 * before the object existed). Cheap when it is already running.
 */
export async function kick(c: Context<AppEnv>, _db: TenantDb, jobId: string): Promise<void> {
  await ensureRunner(c.env, `gen:${jobId}`, { kind: 'gen', jobId, userId: c.var.user.id });
}

/** One chunk of the job's first unfinished chapter. Hold the lease (claimJob) first. */
export async function runChunk(c: Context<AppEnv>, db: TenantDb, jobId: string): Promise<void> {
  await chunk(c, db, jobId);
}

async function chunk(c: Context<AppEnv>, db: TenantDb, jobId: string) {
  const job = await db.query
    .selectFrom('kb_gen_jobs as j')
    .selectAll('j')
    .where('j.id', '=', jobId)
    .where('j.status', '=', 'running')
    .executeTakeFirst();
  if (!job) return;
  const item = await db.query
    .selectFrom('kb_gen_items as i')
    .selectAll('i')
    .where('i.job_id', '=', jobId)
    .where('i.status', 'in', ['pending', 'running'])
    .orderBy('i.position')
    .executeTakeFirst();
  if (!item) {
    await db.query
      .updateTable('kb_gen_jobs')
      .set({ status: 'done' })
      .where('id', '=', jobId)
      .execute();
    return;
  }
  const plan = planOf(job).slice(item.attempted, item.attempted + CHUNK);
  const setItem = (values: {
    attempted?: number;
    produced?: number;
    status: 'running' | 'done' | 'failed';
    error?: string | null;
  }) =>
    db.query
      .updateTable('kb_gen_items')
      .set({ ...values, updated_at: now() })
      .where('id', '=', item.id);
  if (plan.length === 0) {
    await setItem({ status: item.produced > 0 ? 'done' : 'failed' }).execute();
    return;
  }
  await setItem({ status: 'running' }).execute();
  const attempted = item.attempted + plan.length;
  const finished = attempted >= item.planned;
  try {
    const prompts = await resolvePrompts(db, job.prompt_set_id, job.kb_id);
    const { questions, model } = await generateFor(c, db, {
      chapterId: item.chapter_id,
      type: job.question_type,
      plan,
      topic: job.topic,
      prompts,
      window: Math.floor(item.attempted / CHUNK),
    });
    const values = questions.map((q) =>
      draftValues(q, {
        jobId,
        kbId: job.kb_id,
        chapterId: item.chapter_id,
        type: job.question_type,
        topic: job.topic,
        model,
        prompts,
        userId: job.created_by ?? c.var.user.id,
      }),
    );
    const produced = item.produced + values.length;
    await db.batch([
      ...(values.length > 0 ? [db.query.insertInto('kb_question_drafts').values(values)] : []),
      setItem({
        attempted,
        produced,
        status: finished ? (produced > 0 ? 'done' : 'failed') : 'running',
        error: values.length === 0 ? 'The AI reply had no usable questions.' : null,
      }),
    ]);
  } catch (err) {
    const code = err instanceof ApiError ? err.code : 'error';
    const message = err instanceof Error ? err.message.slice(0, 500) : 'Generation failed.';
    // Without context or AI budget, the rest of this chapter (or job) cannot work either.
    if (code === 'ai_platform_limit') {
      await db.batch([
        setItem({ status: 'failed', error: message }),
        db.query.updateTable('kb_gen_jobs').set({ status: 'cancelled' }).where('id', '=', jobId),
      ]);
      return;
    }
    const stop = code === 'kb_no_context' || finished;
    await setItem({
      attempted: stop ? item.planned : attempted,
      status: stop ? (item.produced > 0 ? 'done' : 'failed') : 'running',
      error: message,
    }).execute();
  }
}
