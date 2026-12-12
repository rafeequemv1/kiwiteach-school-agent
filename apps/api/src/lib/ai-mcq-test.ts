import type { TenantDb } from '@kiwiteach/db';
import { type CreateAiMcqTestBody, type PaperLayout, stemHash } from '@kiwiteach/shared';
import { loadTest } from './class-test';
import { checkClasses, checkFolder, setClassRows } from './class-test-checks';
import { insertOwnTestQuestions } from './own-questions';

/**
 * An MCQ paper the AI chat wrote, saved as a multiple-choice class test: its
 * questions become the school's own questions, marked as written by AI
 * (source 'ai_chapter', with the chat's chapter when it has one), linked to
 * the new test in the paper's order. The paper's header (class, time, marks,
 * instructions) and column count become the test's layout.
 */

/** D1's bound-value limit: a school_questions row binds 15 values. */
const QUESTIONS_PER_INSERT = 6;

/** The test's layout: the school's fonts and margins, the header from the paper. */
export function aiMcqLayout(base: PaperLayout, body: CreateAiMcqTestBody): PaperLayout {
  return {
    ...base,
    columns: body.columns ?? 2,
    coverPage: false,
    omrSheet: false,
    gridView: false,
    sections: 'none',
    answerKey: true,
    marksPerQuestion: 1,
    examName: '',
    className: body.className ?? '',
    duration: body.duration ?? '',
    maxMarks: body.maxMarks ?? '',
    instructions: body.instructions?.trim() || base.instructions,
  };
}

export async function createAiMcqTest(
  db: TenantDb,
  schoolId: string,
  userId: string,
  body: CreateAiMcqTestBody,
  defaults: PaperLayout,
) {
  const [classIds] = await Promise.all([
    checkClasses(db, schoolId, body.classIds ?? []),
    checkFolder(db, schoolId, body.folderId ?? null),
  ]);
  const testId = crypto.randomUUID();
  const scheduledOn = body.scheduledOn ?? null;
  const subject = body.subject?.trim() || null;
  const rows = body.questions.map((q) => ({
    id: crypto.randomUUID(),
    school_id: schoolId,
    created_by: userId,
    question_text: q.text,
    options: JSON.stringify(q.options),
    correct_index: q.correctIndex,
    explanation: q.explanation?.trim() || null,
    source: 'ai_chapter' as const,
    subject_name: subject,
    stem_hash: stemHash(q.text),
  }));
  const inserts = [];
  for (let i = 0; i < rows.length; i += QUESTIONS_PER_INSERT) {
    inserts.push(
      db.query.insertInto('school_questions').values(rows.slice(i, i + QUESTIONS_PER_INSERT)),
    );
  }
  await db.batch([
    db.query.insertInto('class_tests').values({
      id: testId,
      school_id: schoolId,
      created_by: userId,
      name: body.name,
      folder_id: body.folderId ?? null,
      status: body.status ?? (scheduledOn ? 'scheduled' : 'ready'),
      scheduled_on: scheduledOn,
      paper_kind: 'mcq',
      subject,
    }),
    ...inserts,
    ...insertOwnTestQuestions(
      db,
      schoolId,
      testId,
      rows.map((r, position) => ({ questionId: r.id, position })),
    ),
    db.query.insertInto('class_test_layouts').values({
      test_id: testId,
      school_id: schoolId,
      layout: JSON.stringify(aiMcqLayout(defaults, body)),
    }),
    ...setClassRows(db, schoolId, testId, classIds).slice(1),
  ]);
  return loadTest(db, schoolId, testId);
}
