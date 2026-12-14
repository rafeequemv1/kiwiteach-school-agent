import type { TenantDb } from '@kiwiteach/db';
import { type DraftedQuestion, stemHash } from '@kiwiteach/shared';
import type { toBankQuestion } from './bank-question';
import { inChunks } from './chunks';

/** A school question's options (a JSON array of strings). */
function optionStrings(text: string | null): string[] {
  try {
    const parsed: unknown = JSON.parse(text ?? '[]');
    return Array.isArray(parsed)
      ? parsed.map((o) => (typeof o === 'string' ? o : String(o ?? '')))
      : [];
  } catch {
    return [];
  }
}

/**
 * The school's own questions (migration 0074) in class tests. A test keeps
 * its bank questions in class_test_questions and its own ones in
 * class_test_own_questions; positions share one order, so loadTest merges
 * the two. Own questions are multiple choice, have no chapter in the bank
 * and are never offered to other schools.
 */

/** Shown as the chapter of an own question that has none. */
export const OWN_CHAPTER_NAME = "School's own questions";

export interface OwnTestQuestion {
  position: number;
  question: ReturnType<typeof toBankQuestion> & {
    chapterName: string;
    subjectName: string | null;
  };
}

/** A test's own questions with their positions. */
export async function ownTestQuestions(
  db: TenantDb,
  schoolId: string,
  testId: string,
): Promise<OwnTestQuestion[]> {
  const rows = await db.query
    .selectFrom('class_test_own_questions as t')
    .innerJoin('school_questions as q', 'q.id', 't.question_id')
    .select([
      't.position',
      'q.id',
      'q.question_text',
      'q.options',
      'q.correct_index',
      'q.explanation',
      'q.difficulty',
      'q.topic_tag',
      'q.chapter_name',
      'q.subject_name',
    ])
    .where('t.school_id', '=', schoolId)
    .where('q.school_id', '=', schoolId)
    .where('t.test_id', '=', testId)
    .orderBy('t.position')
    .execute();
  return rows.map((r) => ({
    position: r.position,
    question: {
      id: r.id,
      chapterId: '',
      kind: 'mcq' as const,
      difficulty: r.difficulty,
      questionText: r.question_text,
      options: optionStrings(r.options),
      correctIndex: r.correct_index,
      explanation: r.explanation,
      topicTag: r.topic_tag,
      figureUrl: null,
      stemImageUrls: {},
      optionImageUrls: {},
      figureLayout: 'auto',
      columnA: null,
      columnB: null,
      chapterName: r.chapter_name ?? OWN_CHAPTER_NAME,
      subjectName: r.subject_name,
    },
  }));
}

/** How many own questions each of these tests has, by test id. */
export async function ownCounts(
  db: TenantDb,
  schoolId: string,
  testIds: readonly string[],
): Promise<Map<string, number>> {
  if (testIds.length === 0) return new Map();
  const rows = await inChunks([...testIds], (part) =>
    db.query
      .selectFrom('class_test_own_questions')
      .select((eb) => ['test_id', eb.fn.countAll<number>().as('n')])
      .where('school_id', '=', schoolId)
      .where('test_id', 'in', part)
      .groupBy('test_id')
      .execute(),
  );
  return new Map(rows.map((r) => [r.test_id, Number(r.n)]));
}

/** Of these ids, the ones that are own questions in this test. */
export async function ownIdsIn(
  db: TenantDb,
  schoolId: string,
  testId: string,
): Promise<Set<string>> {
  const rows = await db.query
    .selectFrom('class_test_own_questions')
    .select('question_id')
    .where('school_id', '=', schoolId)
    .where('test_id', '=', testId)
    .execute();
  return new Set(rows.map((r) => r.question_id));
}

/** D1 allows 100 bound values per statement; a test row has 4. */
const ROWS_PER_INSERT = 25;

/** Inserts linking own questions to a test at the given positions. */
export function insertOwnTestQuestions(
  db: TenantDb,
  schoolId: string,
  testId: string,
  rows: readonly { questionId: string; position: number }[],
) {
  const values = rows.map((r) => ({
    test_id: testId,
    school_id: schoolId,
    question_id: r.questionId,
    position: r.position,
  }));
  const inserts = [];
  for (let i = 0; i < values.length; i += ROWS_PER_INSERT) {
    inserts.push(
      db.query.insertInto('class_test_own_questions').values(values.slice(i, i + ROWS_PER_INSERT)),
    );
  }
  return inserts;
}

/** D1's bound-value limit: a school_questions row binds 15 values. */
const QUESTIONS_PER_INSERT = 6;

const DIFFICULTY = new Set(['Easy', 'Medium', 'Hard']);

/** Inserts for new own questions from a draft; returns the new ids in order too. */
export function insertOwnQuestions(
  db: TenantDb,
  schoolId: string,
  userId: string,
  drafted: readonly DraftedQuestion[],
  from: {
    attachmentId: string | null;
    /** How the AI wrote them: from a chat file (default) or a chapter's text. */
    source?: 'ai_file' | 'ai_chapter';
    /** Names of the chapters chapter-drafted questions came from. */
    chapters?: ReadonlyMap<string, { name: string; subject: string | null }>;
  },
) {
  const values = drafted.map((q) => {
    const chapter = q.chapterId ? from.chapters?.get(q.chapterId) : undefined;
    return {
      id: crypto.randomUUID(),
      school_id: schoolId,
      created_by: userId,
      question_text: q.text,
      options: JSON.stringify(q.options),
      correct_index:
        q.correctIndex !== null && q.correctIndex >= 0 && q.correctIndex < q.options.length
          ? q.correctIndex
          : null,
      explanation: q.explanation || null,
      difficulty:
        q.difficulty && DIFFICULTY.has(q.difficulty)
          ? (q.difficulty as 'Easy' | 'Medium' | 'Hard')
          : null,
      source: from.source ?? ('ai_file' as const),
      attachment_id: from.attachmentId,
      chapter_id: chapter ? (q.chapterId ?? null) : null,
      chapter_name: chapter?.name.slice(0, 200) ?? null,
      subject_name: chapter?.subject?.slice(0, 200) ?? null,
      topic_tag: q.topic?.slice(0, 200) || null,
      stem_hash: stemHash(q.text),
    };
  });
  const inserts = [];
  for (let i = 0; i < values.length; i += QUESTIONS_PER_INSERT) {
    inserts.push(
      db.query.insertInto('school_questions').values(values.slice(i, i + QUESTIONS_PER_INSERT)),
    );
  }
  return { ids: values.map((v) => v.id), inserts };
}

/**
 * The ids of a loaded test's bank questions: own questions have no bank
 * chapter (chapterId ''). Use it for anything that names bank questions,
 * such as question_usage.
 */
export function bankIdsOf(questions: readonly { id: string; chapterId: string }[]): string[] {
  return questions.filter((q) => q.chapterId !== '').map((q) => q.id);
}
