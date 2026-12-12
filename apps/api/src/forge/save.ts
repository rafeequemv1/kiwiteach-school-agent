import type { TenantDb } from '@kiwiteach/db';
import type { DraftedQuestion } from '@kiwiteach/shared';
import { inChunks } from '../lib/chunks';
import { bank, insertTestQuestions } from '../lib/class-test';
import { insertOwnQuestions, insertOwnTestQuestions } from '../lib/own-questions';
import { recordUsage } from '../lib/question-usage';

/**
 * Putting a draft's questions into a class test, in the draft's order from
 * `start`: bank questions mixed into a chapter draft by reference, the rest
 * as new school's own questions marked as written by AI (from a file or
 * from a chapter). Bank questions the school can no longer use are skipped.
 */
export async function draftInserts(
  db: TenantDb,
  schoolId: string,
  userId: string,
  testId: string,
  draft: {
    kind: 'file' | 'chapters';
    attachment_id: string | null;
    questions: readonly DraftedQuestion[];
  },
  start = 0,
  /** Bank questions already in the test, not added twice. */
  skip: ReadonlySet<string> = new Set(),
) {
  const bankIds = draft.questions.flatMap((q) => (q.bankQuestionId ? [q.bankQuestionId] : []));
  const chapterIds = [
    ...new Set(draft.questions.flatMap((q) => (q.chapterId ? [q.chapterId] : []))),
  ];
  const [usable, chapters] = await Promise.all([
    inChunks(bankIds, (part) =>
      bank(db, schoolId)
        .innerJoin('question_bank_neet as q', 'q.chapter_id', 'c.id')
        .select('q.id')
        .where('q.id', 'in', part)
        .execute(),
    ),
    inChunks(chapterIds, (part) =>
      bank(db, schoolId)
        .select(['c.id', 'c.name', 'c.subject_name'])
        .where('c.id', 'in', part)
        .execute(),
    ),
  ]);
  const ok = new Set(usable.map((r) => r.id));
  const kept = draft.questions.filter(
    (q) => !q.bankQuestionId || (ok.has(q.bankQuestionId) && !skip.has(q.bankQuestionId)),
  );
  const own = kept.filter((q) => !q.bankQuestionId);
  const { ids, inserts } = insertOwnQuestions(db, schoolId, userId, own, {
    attachmentId: draft.attachment_id,
    source: draft.kind === 'chapters' ? 'ai_chapter' : 'ai_file',
    chapters: new Map(chapters.map((c) => [c.id, { name: c.name, subject: c.subject_name }])),
  });
  const ownRows: { questionId: string; position: number }[] = [];
  const bankRows: { id: string; position: number }[] = [];
  let next = 0;
  kept.forEach((q, i) => {
    if (q.bankQuestionId) bankRows.push({ id: q.bankQuestionId, position: start + i });
    else ownRows.push({ questionId: ids[next++] as string, position: start + i });
  });
  return {
    count: kept.length,
    statements: [
      ...inserts,
      ...insertOwnTestQuestions(db, schoolId, testId, ownRows),
      ...insertTestQuestions(
        db,
        schoolId,
        testId,
        bankRows.map((r) => r.id),
        bankRows.map((r) => r.position),
      ),
      ...recordUsage(
        db,
        schoolId,
        'class_test',
        testId,
        bankRows.map((r) => r.id),
      ),
    ],
  };
}
