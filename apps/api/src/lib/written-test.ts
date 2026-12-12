import type { TenantDb } from '@kiwiteach/db';
import {
  type CreateWrittenTestBody,
  DEFAULT_PAPER_LAYOUT,
  type PaperLayout,
  type WrittenQuestionInput,
  type WrittenTestQuestion,
} from '@kiwiteach/shared';
import { ApiError } from '../errors';
import { loadTest } from './class-test';
import { checkClasses, checkFolder, setClassRows } from './class-test-checks';

/**
 * Written class tests (migration 0091): a short and long answer paper saved
 * as a class test. Its questions live in class_test_written_questions and
 * belong to the test alone (not the bank, not the school's question library).
 * Everything that works on multiple-choice questions (editing from the bank,
 * paper sets, online exams, OMR sheets) refuses a written test with
 * requireMcqTest.
 */

/** Refuses (409 written_test) what only a multiple-choice paper can do. */
export function requireMcqTest(test: { paperKind: 'mcq' | 'written' }, what: string) {
  if (test.paperKind === 'written') {
    throw new ApiError(
      409,
      'written_test',
      `This is a written paper: ${what} needs a multiple-choice test. Written answers are marked by hand.`,
    );
  }
}

/** D1 allows 100 bound values per statement; a written question row binds 8. */
const ROWS_PER_INSERT = 12;

/** Inserts for a written test's questions, in order. */
export function insertWrittenQuestions(
  db: TenantDb,
  schoolId: string,
  testId: string,
  questions: readonly WrittenQuestionInput[],
) {
  const values = questions.map((q, position) => ({
    id: crypto.randomUUID(),
    test_id: testId,
    school_id: schoolId,
    position,
    section: q.section?.trim() || null,
    question_text: q.text,
    marks: q.marks ?? null,
    answer: q.answer?.trim() || null,
  }));
  const inserts = [];
  for (let i = 0; i < values.length; i += ROWS_PER_INSERT) {
    inserts.push(
      db.query
        .insertInto('class_test_written_questions')
        .values(values.slice(i, i + ROWS_PER_INSERT)),
    );
  }
  return inserts;
}

/** Total marks to print: the paper's own, or the questions' marks added up. */
export function totalMarks(body: Pick<CreateWrittenTestBody, 'totalMarks' | 'questions'>) {
  if (body.totalMarks) return body.totalMarks;
  return body.questions.reduce((sum, q) => sum + (q.marks ?? 0), 0);
}

/**
 * A written paper's layout: the school's fonts and margins, one column, no
 * cover page or OMR sheet, the marking scheme as the answer key, sections
 * as headings, and the header from the paper.
 */
export function writtenPaperLayout(
  base: PaperLayout,
  header: { className: string; duration: string; maxMarks: string },
): PaperLayout {
  return {
    ...base,
    columns: 1,
    coverPage: false,
    coverChapters: false,
    omrSheet: false,
    gridView: false,
    sourceFigure: false,
    showMarks: false,
    showTopic: false,
    showChapter: false,
    showDifficulty: false,
    showTime: false,
    showRating: false,
    sections: 'chapter',
    answerKey: true,
    explanations: true,
    answerLines: base.answerLines > 0 ? base.answerLines : DEFAULT_PAPER_LAYOUT.answerLines || 4,
    examName: '',
    className: header.className.slice(0, 100),
    duration: header.duration.slice(0, 60),
    maxMarks: header.maxMarks.slice(0, 20),
  };
}

/** Makes a written class test with its questions, classes and paper layout. */
export async function createWrittenTest(
  db: TenantDb,
  schoolId: string,
  userId: string,
  body: CreateWrittenTestBody,
  defaults: PaperLayout,
) {
  const [classIds] = await Promise.all([
    checkClasses(db, schoolId, body.classIds ?? []),
    checkFolder(db, schoolId, body.folderId ?? null),
  ]);
  const testId = crypto.randomUUID();
  const scheduledOn = body.scheduledOn ?? null;
  const marks = totalMarks(body);
  const layout = writtenPaperLayout(defaults, {
    className: body.className ?? '',
    duration: body.duration ?? '',
    maxMarks: marks > 0 ? String(marks) : '',
  });
  await db.batch([
    db.query.insertInto('class_tests').values({
      id: testId,
      school_id: schoolId,
      created_by: userId,
      name: body.name,
      folder_id: body.folderId ?? null,
      status: body.status ?? (scheduledOn ? 'scheduled' : 'ready'),
      scheduled_on: scheduledOn,
      paper_kind: 'written',
      subject: body.subject?.trim() || null,
    }),
    ...insertWrittenQuestions(db, schoolId, testId, body.questions),
    db.query.insertInto('class_test_layouts').values({
      test_id: testId,
      school_id: schoolId,
      layout: JSON.stringify(layout),
    }),
    ...setClassRows(db, schoolId, testId, classIds).slice(1),
  ]);
  return loadTest(db, schoolId, testId);
}

/** Statements copying a written test's questions to another test. */
export function copyWrittenQuestions(
  db: TenantDb,
  schoolId: string,
  toTestId: string,
  from: readonly WrittenTestQuestion[],
) {
  return insertWrittenQuestions(
    db,
    schoolId,
    toTestId,
    from.map((q) => ({
      section: q.section ?? undefined,
      text: q.text,
      marks: q.marks,
      answer: q.answer ?? undefined,
    })),
  );
}
