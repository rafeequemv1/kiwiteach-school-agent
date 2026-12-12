import type { TenantDb } from '@kiwiteach/db';
import type { Bindings } from '../env';
import { startRunner } from '../jobs/start';
import type { StepResult } from '../jobs/steps';

/**
 * A school's files in R2, found before the school's rows are deleted and
 * removed after by a background job (jobs/runner.ts), a few thousand files
 * per alarm, so a large school resumes where it stopped instead of being cut
 * short. Every per-school file lives under a prefix named by the school or by
 * one of its online exams:
 *
 *   school-logos/<school>/   the school's logo (routes/school-extras.ts)
 *   ai-outputs/<school>/     long saved AI chat outputs (ai/outputs.ts)
 *   ai-files/<school>/       files attached in the AI chat (routes/ai-files.ts)
 *   online-exams/<exam>/     published papers and answer keys (exams/paper-store.ts)
 *
 * Study materials and knowledge-base files belong to the platform's banks,
 * not to a school, and stay.
 */

export interface PurgeTask {
  kind: 'purge';
  schoolId: string;
  /** The school's online exams, whose paper and key are deleted by name. */
  examIds: string[];
  /** Who deleted the school (for the job's record only). */
  userId: string;
}

/** R2 lists and deletes at most 1000 keys per call. */
const BATCH = 1000;
/** Pages listed and deleted per alarm: up to 10,000 files, well within one invocation. */
export const PURGE_PAGES_PER_STEP = 10;

const prefixesOf = (schoolId: string) => [
  `school-logos/${schoolId}/`,
  `ai-outputs/${schoolId}/`,
  `ai-files/${schoolId}/`,
];

/** Collects what to delete. Call inside the school's guarded scope, before deleting it. */
export async function schoolPurgeTask(
  db: TenantDb,
  schoolId: string,
  userId: string,
): Promise<PurgeTask> {
  const exams = await db.query
    .selectFrom('online_exams')
    .select('id')
    .where('school_id', '=', schoolId)
    .execute();
  return { kind: 'purge', schoolId, examIds: exams.map((e) => e.id), userId };
}

/** Hands the files to the background job, which keeps going after this request ends. */
export async function startSchoolPurge(env: Bindings, task: PurgeTask): Promise<void> {
  await startRunner(env, `purge.${task.schoolId}`, task);
}

/**
 * One chunk: empties the school's prefixes a page at a time (a deleted page
 * moves the next one to the front, so each alarm starts afresh), then deletes
 * the exam files by name. Safe to repeat: deleting a missing key is a no-op.
 */
export async function purgeStep(
  files: R2Bucket,
  task: PurgeTask,
  pagesPerStep = PURGE_PAGES_PER_STEP,
): Promise<StepResult> {
  let done = 0;
  let pages = 0;
  for (const prefix of prefixesOf(task.schoolId)) {
    let cursor: string | undefined;
    for (;;) {
      const page = await files.list({ prefix, limit: BATCH, cursor });
      const keys = page.objects.map((o) => o.key);
      if (keys.length) {
        // Only pages with files count: an empty prefix costs one listing per alarm.
        if (pages >= pagesPerStep) return { status: 'running', done, found: 0, remaining: null };
        await files.delete(keys);
        done += keys.length;
        pages++;
      }
      if (!page.truncated) break;
      // Follow the cursor only past a page that listed nothing to delete.
      cursor = keys.length ? undefined : page.cursor;
    }
  }
  const examKeys = task.examIds.flatMap((id) => [
    `online-exams/${id}/paper.json`,
    `online-exams/${id}/key.json`,
  ]);
  for (let i = 0; i < examKeys.length; i += BATCH) {
    const part = examKeys.slice(i, i + BATCH);
    await files.delete(part);
    done += part.length;
  }
  return { status: 'done', done, found: 0, remaining: 0 };
}
