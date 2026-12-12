import { constraintOf, type TenantDb } from '@kiwiteach/db';
import type { DuplicateExamBody } from '@kiwiteach/shared';
import type * as z from 'zod';
import { requireFeature } from '../billing/limits';
import type { Bindings } from '../env';
import { ApiError } from '../errors';
import { recordUsage } from '../lib/question-usage';
import { EXAM_COLUMNS, newExamCode, now } from './exam-info';
import { deletePaper, getKey, getPaper, putPaper } from './paper-store';

/**
 * Filing online exams in the class test explorer's folders (one tree per
 * school, as the old dashboard reused it) and copying an exam with a new code
 * and window.
 */

/** 404 unless the folder is one of this school's class test folders. */
export async function requireFolder(db: TenantDb, schoolId: string, folderId: string) {
  const folder = await db.query
    .selectFrom('class_test_folders')
    .select('id')
    .where('school_id', '=', schoolId)
    .where('id', '=', folderId)
    .executeTakeFirst();
  if (!folder) throw new ApiError(404, 'folder_not_found', 'Folder not found.');
}

/** Files an exam in a folder, or at the top with null. Allowed at any time. */
export async function moveExam(
  db: TenantDb,
  schoolId: string,
  examId: string,
  folderId: string | null,
) {
  if (folderId) await requireFolder(db, schoolId, folderId);
  const done = await db.query
    .updateTable('online_exams')
    .set({ folder_id: folderId })
    .where('school_id', '=', schoolId)
    .where('id', '=', examId)
    .executeTakeFirst();
  if (Number(done.numUpdatedRows) === 0) {
    throw new ApiError(404, 'exam_not_found', 'Exam not found.');
  }
}

/**
 * A copy of an exam: the same paper, key, marking, rules and classes, with a
 * new code, name and window, and no attempts. Returns the new exam's id.
 */
export async function duplicateExam(
  env: Bindings,
  db: TenantDb,
  schoolId: string,
  userId: string,
  examId: string,
  body: z.infer<typeof DuplicateExamBody>,
): Promise<string> {
  const source = await db.query
    .selectFrom('online_exams as e')
    .select(EXAM_COLUMNS)
    .where('e.school_id', '=', schoolId)
    .where('e.id', '=', examId)
    .executeTakeFirst();
  if (!source) throw new ApiError(404, 'exam_not_found', 'Exam not found.');
  await requireFeature(db, schoolId, 'onlineExams');
  const duration = body.durationMinutes ?? source.duration_minutes;
  if (body.closesAt <= now()) {
    throw new ApiError(400, 'invalid_input', 'The exam must close in the future.');
  }
  if (body.closesAt - body.opensAt < duration * 60) {
    throw new ApiError(400, 'invalid_input', 'The window is shorter than the exam.');
  }
  const folderId = body.folderId === undefined ? source.folder_id : body.folderId;
  if (folderId) await requireFolder(db, schoolId, folderId);
  const [paper, key, classes] = await Promise.all([
    getPaper(env, examId),
    getKey(env, examId),
    db.query
      .selectFrom('exam_classes')
      .select('class_id')
      .where('school_id', '=', schoolId)
      .where('exam_id', '=', examId)
      .execute(),
  ]);
  if (!paper || !key) throw new ApiError(404, 'exam_not_found', 'This exam was deleted.');
  const id = crypto.randomUUID();
  await putPaper(env, id, paper, key);
  for (let tries = 0; ; tries++) {
    try {
      await db.query
        .insertInto('online_exams')
        .values({
          id,
          school_id: schoolId,
          created_by: userId,
          test_id: source.test_id,
          name: body.name,
          school_name: source.school_name,
          code: newExamCode(),
          opens_at: body.opensAt,
          closes_at: body.closesAt,
          duration_minutes: duration,
          marks_correct: source.marks_correct,
          marks_wrong: source.marks_wrong,
          shuffle: source.shuffle,
          results: source.results,
          question_count: source.question_count,
          max_attempts: source.max_attempts,
          require_fullscreen: source.require_fullscreen,
          violation_limit: source.violation_limit,
          shuffle_options: source.shuffle_options,
          folder_id: folderId,
        })
        .execute();
      break;
    } catch (err) {
      if (tries >= 2 || constraintOf(err)?.kind !== 'unique') {
        await deletePaper(env, id);
        throw err;
      }
    }
  }
  const q = db.query;
  await db.batch([
    ...(classes.length
      ? [
          q
            .insertInto('exam_classes')
            .values(
              classes.map((k) => ({ exam_id: id, class_id: k.class_id, school_id: schoolId })),
            ),
        ]
      : []),
    ...recordUsage(
      db,
      schoolId,
      'online_exam',
      id,
      paper.map((p) => p.id),
    ),
  ]);
  return id;
}
