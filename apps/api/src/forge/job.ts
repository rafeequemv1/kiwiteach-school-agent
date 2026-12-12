import type { Bindings } from '../env';
import { jobContext } from '../jobs/context';
import type { StepResult } from '../jobs/steps';
import { inSchool } from '../lib/tenant';
import { forgeChunk } from './chunk';

/** A chapter draft's background job (jobs/runner.ts): one chunk per alarm. */
export interface ForgeTask {
  kind: 'forge';
  draftId: string;
  schoolId: string;
  userId: string;
}

/**
 * Runs one chunk as the teacher who asked for the draft. Their membership
 * and permission are checked again every time (a refusal ends the job), and
 * the tenant guard limits every query to their school.
 */
export async function runForgeStep(
  env: Bindings,
  task: ForgeTask,
  waitUntil: (p: Promise<unknown>) => void,
): Promise<StepResult> {
  const requestId = `job-${crypto.randomUUID()}`;
  const c = jobContext(env, task.userId, requestId, waitUntil);
  const out = await inSchool(c, task.schoolId, 'ai.use', (db) =>
    forgeChunk({ db, env, schoolId: task.schoolId, userId: task.userId, requestId }, task.draftId),
  );
  if (out.state === 'busy')
    return { status: 'running', done: 0, found: 0, remaining: null, wait: 5 };
  return {
    status: out.state === 'generating' ? 'running' : 'done',
    done: out.added,
    found: 0,
    remaining: null,
  };
}
