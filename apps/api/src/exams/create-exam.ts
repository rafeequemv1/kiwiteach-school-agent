import { constraintOf, type TenantDb } from '@kiwiteach/db';
import { type CreateExamBody, type ExamSummary, MAX_EXAM_QUESTIONS } from '@kiwiteach/shared';
import { sql } from 'kysely';
import type * as z from 'zod';
import { requireFeature } from '../billing/limits';
import type { Bindings } from '../env';
import { ApiError } from '../errors';
import { inChunks } from '../lib/chunks';
import { creatorNames, loadTest } from '../lib/class-test';
import { bankIdsOf } from '../lib/own-questions';
import { recordUsage } from '../lib/question-usage';
import { requireMcqTest } from '../lib/written-test';
import { requireFolder } from './exam-folders';
import { EXAM_COLUMNS, type ExamRow, newExamCode, now } from './exam-info';
import { deletePaper, putPaper, splitPaper } from './paper-store';

/**
 * Publishing a class test as an online exam, and reading exams with their
 * counts: shared by the online exams routes and the AI chat's tools.
 */

type Counted = ExamRow & { started: number | string | bigint; submitted: number | string | bigint };

function summary(
  e: Counted,
  names: Map<string, string | null>,
  classes: Map<string, string[]>,
): ExamSummary {
  return {
    id: e.id,
    name: e.name,
    code: e.code,
    testId: e.test_id,
    opensAt: e.opens_at,
    closesAt: e.closes_at,
    durationMinutes: e.duration_minutes,
    marksCorrect: e.marks_correct,
    marksWrong: e.marks_wrong,
    shuffle: e.shuffle === 1,
    results: e.results,
    questionCount: e.question_count,
    maxScore: e.question_count * e.marks_correct,
    createdBy: names.get(e.created_by) ?? null,
    createdAt: e.created_at,
    classIds: classes.get(e.id) ?? [],
    started: Number(e.started),
    submitted: Number(e.submitted),
    maxAttempts: e.max_attempts,
    requireFullscreen: e.require_fullscreen === 1,
    violationLimit: e.violation_limit,
    shuffleOptions: e.shuffle_options === 1,
    folderId: e.folder_id,
  };
}

/** The school's exams with how many students started and finished each. */
export function examsWithCounts(db: TenantDb, schoolId: string) {
  return db.query
    .selectFrom('online_exams as e')
    .leftJoin('exam_attempts as a', 'a.exam_id', 'e.id')
    .select((eb) => [
      ...EXAM_COLUMNS,
      // Students, not attempts: a retake is the same student again.
      eb.fn.count<number>('a.user_id').distinct().as('started'),
      sql<number>`count(distinct case when ${eb.ref('a.submitted_at')} is not null then ${eb.ref('a.user_id')} end)`.as(
        'submitted',
      ),
    ])
    .where('e.school_id', '=', schoolId)
    .groupBy('e.id');
}

export async function withNames(db: TenantDb, schoolId: string, rows: Counted[]) {
  const [names, links] = await Promise.all([
    creatorNames(
      db,
      schoolId,
      rows.map((r) => r.created_by),
    ),
    // Only the links of these exams; the primary key (exam_id, class_id) serves it.
    inChunks(
      rows.map((r) => r.id),
      (part) =>
        db.query
          .selectFrom('exam_classes')
          .select(['exam_id', 'class_id'])
          .where('school_id', '=', schoolId)
          .where('exam_id', 'in', part)
          .execute(),
    ),
  ]);
  const classes = new Map<string, string[]>();
  for (const l of links) classes.set(l.exam_id, [...(classes.get(l.exam_id) ?? []), l.class_id]);
  return rows.map((r) => summary(r, names, classes));
}

export async function loadExam(db: TenantDb, schoolId: string, examId: string) {
  const row = await examsWithCounts(db, schoolId).where('e.id', '=', examId).executeTakeFirst();
  if (!row) throw new ApiError(404, 'exam_not_found', 'Exam not found.');
  const [exam] = await withNames(db, schoolId, [row]);
  return exam as ExamSummary;
}

/** Publishes a class test as a timed online exam. */
export async function createExam(
  env: Bindings,
  db: TenantDb,
  schoolId: string,
  userId: string,
  body: z.infer<typeof CreateExamBody>,
) {
  if (body.closesAt <= now()) {
    throw new ApiError(400, 'invalid_input', 'The exam must close in the future.', {
      details: { closesAt: ['The exam must close in the future.'] },
    });
  }
  await requireFeature(db, schoolId, 'onlineExams');
  const test = await loadTest(db, schoolId, body.testId);
  requireMcqTest(test, 'an online exam');
  // Only questions with a right answer can be graded.
  const gradable = test.questions.filter(
    (q) => q.correctIndex !== null && q.correctIndex < q.options.length,
  );
  if (gradable.length === 0) {
    throw new ApiError(409, 'no_gradable_questions', 'None of these questions has an answer.');
  }
  if (gradable.length > MAX_EXAM_QUESTIONS) {
    throw new ApiError(
      409,
      'too_many_questions',
      `An online exam can have at most ${MAX_EXAM_QUESTIONS} questions.`,
    );
  }
  const folderId = body.folderId ?? null;
  if (folderId) await requireFolder(db, schoolId, folderId);
  const classIds = [...new Set(body.classIds)];
  if (classIds.length > 0) {
    const found = await db.query
      .selectFrom('school_classes')
      .select('id')
      .where('school_id', '=', schoolId)
      .where('id', 'in', classIds)
      .execute();
    if (found.length !== classIds.length) {
      throw new ApiError(404, 'class_not_found', 'One of those classes no longer exists.');
    }
  }
  const school = await db.query
    .selectFrom('schools')
    .select('name')
    .where('id', '=', schoolId)
    .executeTakeFirstOrThrow();
  const examId = crypto.randomUUID();
  const { paper, key } = splitPaper(gradable);
  await putPaper(env, examId, paper, key);
  // Codes are random; on the rare clash, draw another.
  for (let tries = 0; ; tries++) {
    try {
      await db.query
        .insertInto('online_exams')
        .values({
          id: examId,
          school_id: schoolId,
          created_by: userId,
          test_id: test.id,
          name: body.name,
          school_name: school.name,
          code: newExamCode(),
          opens_at: body.opensAt,
          closes_at: body.closesAt,
          duration_minutes: body.durationMinutes,
          marks_correct: body.marksCorrect,
          marks_wrong: body.marksWrong,
          shuffle: body.shuffle ? 1 : 0,
          results: body.results,
          question_count: gradable.length,
          max_attempts: body.maxAttempts,
          require_fullscreen: body.requireFullscreen ? 1 : 0,
          violation_limit: body.violationLimit,
          shuffle_options: body.shuffleOptions ? 1 : 0,
          folder_id: folderId,
        })
        .execute();
      if (classIds.length > 0) {
        await db.query
          .insertInto('exam_classes')
          .values(classIds.map((id) => ({ exam_id: examId, class_id: id, school_id: schoolId })))
          .execute();
      }
      break;
    } catch (err) {
      if (tries >= 2 || constraintOf(err)?.kind !== 'unique') {
        await deletePaper(env, examId);
        throw err;
      }
    }
  }
  await db.batch(recordUsage(db, schoolId, 'online_exam', examId, bankIdsOf(gradable)));
  return {
    exam: await loadExam(db, schoolId, examId),
    skipped: test.questions.length - gradable.length,
  };
}
