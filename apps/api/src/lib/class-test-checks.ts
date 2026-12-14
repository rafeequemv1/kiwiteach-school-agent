import type { TenantDb } from '@kiwiteach/db';
import { ApiError } from '../errors';
import { LIVE_STATUS } from './bank-store';
import { chunk, inChunks } from './chunks';
import { bank } from './class-test';

/** Checks that what a class test points at belongs to the school. */

export async function checkFolder(db: TenantDb, schoolId: string, folderId: string | null) {
  if (folderId === null) return;
  const row = await db.query
    .selectFrom('class_test_folders')
    .select('id')
    .where('school_id', '=', schoolId)
    .where('id', '=', folderId)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'folder_not_found', 'Folder not found.');
}

export async function checkClasses(db: TenantDb, schoolId: string, classIds: readonly string[]) {
  const ids = [...new Set(classIds)];
  if (ids.length === 0) return ids;
  const rows = await inChunks(ids, (part) =>
    db.query
      .selectFrom('school_classes')
      .select('id')
      .where('school_id', '=', schoolId)
      .where('id', 'in', part)
      .execute(),
  );
  if (rows.length !== ids.length) {
    throw new ApiError(404, 'class_not_found', 'One of those classes is not in this school.');
  }
  return ids;
}

/** Every id is a bank question the school may use. */
export async function checkQuestions(db: TenantDb, schoolId: string, ids: readonly string[]) {
  if (ids.length === 0) return;
  const rows = await inChunks(ids, (part) =>
    bank(db, schoolId)
      .innerJoin('questions as q', 'q.chapter_id', 'c.id')
      .select('q.id')
      .where('q.status', '=', LIVE_STATUS)
      .where('q.id', 'in', part)
      .execute(),
  );
  if (new Set(rows.map((r) => r.id)).size !== new Set(ids).size) {
    throw new ApiError(404, 'question_not_found', 'One of those questions is not available.');
  }
}

/** Statements that set a test's classes to exactly `classIds`. */
export function setClassRows(
  db: TenantDb,
  schoolId: string,
  testId: string,
  classIds: readonly string[],
) {
  const clear = db.query
    .deleteFrom('class_test_classes')
    .where('school_id', '=', schoolId)
    .where('test_id', '=', testId);
  // Three bound values a row: 30 rows stay under D1's 100.
  return [
    clear,
    ...chunk([...classIds], 30).map((part) =>
      db.query
        .insertInto('class_test_classes')
        .values(part.map((class_id) => ({ test_id: testId, class_id, school_id: schoolId }))),
    ),
  ];
}

/** Marks the test changed now. */
export function touch(db: TenantDb, schoolId: string, testId: string) {
  return db.query
    .updateTable('class_tests')
    .set({ updated_at: Math.floor(Date.now() / 1000) })
    .where('school_id', '=', schoolId)
    .where('id', '=', testId);
}
