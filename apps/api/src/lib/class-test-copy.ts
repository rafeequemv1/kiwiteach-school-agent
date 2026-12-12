import type { TenantDb } from '@kiwiteach/db';
import { insertTestQuestions, loadTest } from './class-test';
import { setClassRows } from './class-test-checks';
import { bankIdsOf, insertOwnTestQuestions } from './own-questions';
import { recordUsage } from './question-usage';
import { copyWrittenQuestions } from './written-test';

/**
 * Copies a class test as a draft: its questions in order and its classes,
 * never its day. Shared by the Duplicate button and the chat's
 * duplicate_class_test. `to` names the copy and its folder (default: the
 * original's folder and "<name> (copy)").
 */
export async function duplicateClassTest(
  db: TenantDb,
  schoolId: string,
  userId: string,
  testId: string,
  to: { name?: string; folderId?: string | null } = {},
) {
  const from = await loadTest(db, schoolId, testId);
  // The copy keeps the order; own questions are shared, not copied (own-questions.ts).
  const placed = from.questions.map((q, position) => ({
    id: q.id,
    position,
    own: q.chapterId === '',
  }));
  const copyId = crypto.randomUUID();
  const suffix = ' (copy)';
  // A written paper's questions are its own, so the copy gets copies, and its header layout.
  const layout =
    from.paperKind === 'written'
      ? await db.query
          .selectFrom('class_test_layouts')
          .select('layout')
          .where('school_id', '=', schoolId)
          .where('test_id', '=', testId)
          .executeTakeFirst()
      : undefined;
  await db.batch([
    db.query.insertInto('class_tests').values({
      id: copyId,
      school_id: schoolId,
      created_by: userId,
      name: to.name ?? from.name.slice(0, 200 - suffix.length) + suffix,
      folder_id: to.folderId === undefined ? from.folderId : to.folderId,
      status: 'draft',
      scheduled_on: null,
      paper_kind: from.paperKind,
      subject: from.subject,
    }),
    ...copyWrittenQuestions(db, schoolId, copyId, from.written),
    ...(layout
      ? [
          db.query
            .insertInto('class_test_layouts')
            .values({ test_id: copyId, school_id: schoolId, layout: layout.layout }),
        ]
      : []),
    ...insertTestQuestions(
      db,
      schoolId,
      copyId,
      placed.filter((p) => !p.own).map((p) => p.id),
      placed.filter((p) => !p.own).map((p) => p.position),
    ),
    ...insertOwnTestQuestions(
      db,
      schoolId,
      copyId,
      placed.filter((p) => p.own).map((p) => ({ questionId: p.id, position: p.position })),
    ),
    ...recordUsage(db, schoolId, 'class_test', copyId, bankIdsOf(from.questions)),
    ...setClassRows(db, schoolId, copyId, from.classIds).slice(1),
  ]);
  return loadTest(db, schoolId, copyId);
}
