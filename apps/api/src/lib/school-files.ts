import type { TenantDb } from '@kiwiteach/db';
import { errorFields, log } from '../log';

/**
 * A school's files in R2, found before the school's rows are deleted and
 * removed after. Every per-school file lives under a prefix named by the
 * school or by one of its online exams:
 *
 *   school-logos/<school>/   the school's logo (routes/school-extras.ts)
 *   ai-outputs/<school>/     long saved AI chat outputs (ai/outputs.ts)
 *   ai-files/<school>/       files attached in the AI chat
 *   online-exams/<exam>/     published papers and answer keys (exams/paper-store.ts)
 *
 * Study materials and knowledge-base files belong to the platform's banks,
 * not to a school, and stay.
 */

/** R2 lists and deletes at most 1000 keys per call. */
const BATCH = 1000;
/** A ceiling on pages per prefix (ten million files), so a misbehaving listing cannot loop forever. */
const MAX_PAGES = 10_000;

export interface SchoolFiles {
  schoolId: string;
  /** Exact keys known from the rows (each exam's paper and key). */
  keys: string[];
  /** Prefixes listed and emptied page by page. */
  prefixes: string[];
}

/** Collects what to delete. Call inside the school's guarded scope, before deleting it. */
export async function schoolFilesOf(db: TenantDb, schoolId: string): Promise<SchoolFiles> {
  const exams = await db.query
    .selectFrom('online_exams')
    .select('id')
    .where('school_id', '=', schoolId)
    .execute();
  return {
    schoolId,
    keys: exams.flatMap((e) => [
      `online-exams/${e.id}/paper.json`,
      `online-exams/${e.id}/key.json`,
    ]),
    prefixes: [`school-logos/${schoolId}/`, `ai-outputs/${schoolId}/`, `ai-files/${schoolId}/`],
  };
}

/**
 * Deletes the files, a page at a time, so a school with many files never needs
 * one huge request. Returns how many keys it asked R2 to delete. Never throws:
 * the school is already gone, so a failure is logged for an operator to finish.
 */
export async function purgeSchoolFiles(files: R2Bucket, target: SchoolFiles): Promise<number> {
  let deleted = 0;
  try {
    for (let i = 0; i < target.keys.length; i += BATCH) {
      const part = target.keys.slice(i, i + BATCH);
      await files.delete(part);
      deleted += part.length;
    }
    for (const prefix of target.prefixes) {
      // Deleting what was listed moves the next page to the front, so no cursor is needed;
      // the cursor is still followed for listings that report more than they return.
      let cursor: string | undefined;
      for (let pages = 0; pages < MAX_PAGES; pages++) {
        const page = await files.list({ prefix, limit: BATCH, cursor });
        const keys = page.objects.map((o) => o.key);
        if (keys.length) {
          await files.delete(keys);
          deleted += keys.length;
        }
        if (!page.truncated) break;
        cursor = keys.length ? undefined : page.cursor;
      }
    }
  } catch (err) {
    log('error', 'school_files_purge_failed', { deleted, ...errorFields(err) });
    return deleted;
  }
  if (deleted) log('info', 'school files deleted', { files: deleted });
  return deleted;
}
