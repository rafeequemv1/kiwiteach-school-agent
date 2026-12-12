import { DurableObject } from 'cloudflare:workers';
import type { Bindings } from '../env';
import { ApiError } from '../errors';
import { errorFields, log } from '../log';
import { runStep, type StepResult, type Task } from './steps';

/**
 * One background job (decision: long jobs keep going after the page closes):
 * a knowledge generation job, the embeddings backfill of one source, bulk
 * enrichment, a chapter draft or a deleted school's files. Named after what it works on, so there is
 * one run at a time per job.
 *
 * Each alarm runs one chunk (jobs/steps.ts) and sets the next alarm until
 * the job is done, cancelled, paused by the platform's monthly AI ceiling,
 * or failed too often. Nothing depends on the admin page: it only polls the
 * status. A finished run's status is kept for a day, then cleared.
 */

export interface RunnerState {
  id: string;
  task: Task;
  status: 'running' | 'done' | 'cancelled' | 'failed' | 'paused';
  done: number;
  found: number;
  remaining: number | null;
  error: string | null;
  failures: number;
  startedAt: number;
  updatedAt: number;
}

/** Tries of one chunk before the job is marked failed. */
const MAX_FAILURES = 5;
const RETRY_SECONDS = 30;
const KEEP_SECONDS = 24 * 3600;
const now = () => Math.floor(Date.now() / 1000);

export class JobRunner extends DurableObject<Bindings> {
  private async read(): Promise<RunnerState | null> {
    return (await this.ctx.storage.get<RunnerState>('state')) ?? null;
  }

  private async write(state: RunnerState, alarmInSeconds: number | null): Promise<void> {
    await this.ctx.storage.put('state', state);
    if (alarmInSeconds === null) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(Date.now() + alarmInSeconds * 1000);
  }

  /** Starts a run, unless one is running (then returns it unchanged). */
  async start(id: string, task: Task): Promise<RunnerState> {
    const current = await this.read();
    if (current?.status === 'running') {
      // A lost alarm (it should not happen) must not leave the run stuck.
      if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now());
      return current;
    }
    const t = now();
    const state: RunnerState = {
      id,
      task,
      status: 'running',
      done: 0,
      found: 0,
      remaining: null,
      error: null,
      failures: 0,
      startedAt: t,
      updatedAt: t,
    };
    await this.write(state, 0);
    return state;
  }

  /**
   * Starts a run unless one is already running. For a generation job, whose
   * own row says whether it runs, a finished object seen again means the job
   * runs again (or was polled while ending); the next chunk finds out.
   */
  async ensure(id: string, task: Task): Promise<void> {
    const current = await this.read();
    if (current?.status === 'running' && (await this.ctx.storage.getAlarm()) !== null) return;
    await this.start(id, current?.task ?? task);
  }

  async status(): Promise<RunnerState | null> {
    return this.read();
  }

  async cancel(): Promise<RunnerState | null> {
    const current = await this.read();
    if (!current) return null;
    if (current.status !== 'running' && current.status !== 'paused') return current;
    const next = { ...current, status: 'cancelled' as const, updatedAt: now() };
    await this.write(next, KEEP_SECONDS);
    return next;
  }

  override async alarm(): Promise<void> {
    const state = await this.read();
    if (!state) return;
    if (state.status !== 'running') {
      // The keep time of a finished run is over.
      if (now() - state.updatedAt >= KEEP_SECONDS - 60) await this.ctx.storage.deleteAll();
      else await this.ctx.storage.setAlarm((state.updatedAt + KEEP_SECONDS) * 1000);
      return;
    }
    let result: StepResult;
    try {
      result = await runStep(this.env, state.task, (p) => this.ctx.waitUntil(p));
    } catch (err) {
      log('error', 'job_step_failed', { ...errorFields(err), job: state.id });
      const failures = state.failures + 1;
      // Refusals (the operator lost the role, the chapter is gone) do not get better.
      const final = failures >= MAX_FAILURES || (err instanceof ApiError && err.status < 500);
      const message = err instanceof Error ? err.message.slice(0, 300) : 'The job failed.';
      await this.write(
        {
          ...state,
          failures,
          error: message,
          status: final ? 'failed' : 'running',
          updatedAt: now(),
        },
        final ? KEEP_SECONDS : RETRY_SECONDS * failures,
      );
      return;
    }
    // Cancelled while the chunk ran: keep the cancel.
    const latest = await this.read();
    if (latest?.status !== 'running') return;
    const next: RunnerState = {
      ...state,
      task: result.task ?? state.task,
      status: result.status,
      done: state.done + result.done,
      found: state.found + result.found,
      remaining: result.remaining ?? state.remaining,
      error: result.status === 'paused' ? 'AI is paused for this month.' : null,
      failures: 0,
      updatedAt: now(),
    };
    await this.write(next, next.status === 'running' ? (result.wait ?? 0) : KEEP_SECONDS);
  }
}
