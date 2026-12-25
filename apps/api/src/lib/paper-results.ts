import type { TenantDb } from '@kiwiteach/db';
import {
  answerKey,
  DEFAULT_MARKING,
  DEFAULT_PAPER_LAYOUT,
  grade,
  type KeyItem,
  type Marking,
  PaperLayout,
  type PaperResult,
  type PaperResultsResponse,
  questionStats,
  rollKey,
  type SetCode,
  unmarkedNumbers,
} from '@kiwiteach/shared';
import { loadVariants, parsed, schoolSettings } from '../routes/paper-print';
import { loadTest } from './class-test';

/**
 * Grading a printed test's OMR sheets (decision 0020): each set's key in the
 * order the paper printed it, the test's marking, and matching roll numbers
 * to the roster.
 */

export const RESULT_COLUMNS = [
  'r.id',
  'r.student_id',
  'r.roll_number',
  'r.set_code',
  'r.answers',
  'r.source',
  'r.score',
  'r.max_score',
  'r.correct_count',
  'r.wrong_count',
  'r.blank_count',
  'r.multi_count',
  'r.updated_at',
  's.name as student_name',
] as const;

export type Grading = Awaited<ReturnType<typeof gradingContext>>;

/** The test, its keys by set, and how its sheets are marked and matched. 404 for another school's test. */
export async function gradingContext(db: TenantDb, schoolId: string, testId: string) {
  const test = await loadTest(db, schoolId, testId);
  const [variants, own, school, settings] = await Promise.all([
    loadVariants(db, schoolId, testId),
    db.query
      .selectFrom('class_test_layouts')
      .select('layout')
      .where('school_id', '=', schoolId)
      .where('test_id', '=', testId)
      .executeTakeFirst(),
    schoolSettings(db, schoolId),
    db.query
      .selectFrom('paper_result_settings')
      .selectAll()
      .where('school_id', '=', schoolId)
      .where('test_id', '=', testId)
      .executeTakeFirst(),
  ]);
  const layout = parsed(PaperLayout, own?.layout ?? null, school.defaults ?? DEFAULT_PAPER_LAYOUT);
  const testKey = answerKey(test.questions, undefined, layout.sections);
  const keys = new Map<SetCode, KeyItem[]>(
    variants.map((v) => [v.setCode, answerKey(test.questions, v, layout.sections)]),
  );
  const marking: Marking = settings
    ? { correct: settings.marks_correct, wrong: settings.marks_wrong, blank: settings.marks_blank }
    : { ...DEFAULT_MARKING, correct: layout.marksPerQuestion };
  return {
    test,
    testKey,
    keys,
    marking,
    classId: settings ? settings.class_id : (test.classIds[0] ?? null),
  };
}

/** A set's key; a sheet without a set (or any sheet of a test without sets) uses set A. */
export function keyFor(ctx: Grading, setCode: SetCode | null): KeyItem[] | undefined {
  if (ctx.keys.size === 0) return setCode === null || setCode === 'A' ? ctx.testKey : undefined;
  return ctx.keys.get(setCode ?? 'A');
}

/** The graded columns of one sheet. */
export function gradedValues(key: readonly KeyItem[], answers: string, marking: Marking) {
  const g = grade(key, answers, marking);
  return {
    score: g.score,
    max_score: g.maxScore,
    correct_count: g.correct,
    wrong_count: g.wrong,
    blank_count: g.blank,
    multi_count: g.multi,
    breakdown: JSON.stringify(g.subjects),
  };
}

/** Finds a roster entry by roll number, in one class or the whole school. */
export async function rosterMatcher(db: TenantDb, schoolId: string, classId: string | null) {
  let query = db.query
    .selectFrom('school_students')
    .select(['id', 'roll_number'])
    .where('school_id', '=', schoolId)
    .where('roll_number', 'is not', null);
  if (classId) query = query.where('class_id', '=', classId);
  const rows = await query.limit(5000).execute();
  const exact = new Map<string, string>();
  const loose = new Map<string, string>();
  for (const r of rows) {
    if (!r.roll_number) continue;
    exact.set(r.roll_number.trim(), r.id);
    loose.set(rollKey(r.roll_number), r.id);
  }
  return (roll: string) => exact.get(roll.trim()) ?? loose.get(rollKey(roll)) ?? null;
}

type ResultRowRead = {
  id: string;
  student_id: string | null;
  roll_number: string;
  set_code: SetCode | null;
  answers: string;
  source: PaperResult['source'];
  score: number;
  max_score: number;
  correct_count: number;
  wrong_count: number;
  blank_count: number;
  multi_count: number;
  updated_at: number;
  student_name: string | null;
};

export function toPaperResult(r: ResultRowRead): PaperResult {
  return {
    id: r.id,
    studentId: r.student_id,
    studentName: r.student_name,
    rollNumber: r.roll_number,
    setCode: r.set_code,
    answers: r.answers,
    source: r.source,
    score: r.score,
    maxScore: r.max_score,
    correct: r.correct_count,
    wrong: r.wrong_count,
    blank: r.blank_count,
    multi: r.multi_count,
    updatedAt: r.updated_at,
  };
}

export function resultsQuery(db: TenantDb, schoolId: string, testId: string) {
  return db.query
    .selectFrom('paper_results as r')
    .leftJoin('school_students as s', (j) =>
      j.onRef('s.id', '=', 'r.student_id').on('s.school_id', '=', schoolId),
    )
    .select(RESULT_COLUMNS)
    .where('r.school_id', '=', schoolId)
    .where('r.test_id', '=', testId);
}

/** Every sheet of the test, matched ones first by roll number, with per-question counts. */
export async function resultsBody(
  db: TenantDb,
  schoolId: string,
  ctx: Grading,
): Promise<PaperResultsResponse> {
  const rows = await resultsQuery(db, schoolId, ctx.test.id)
    .orderBy('r.roll_number')
    .limit(3000)
    .execute();
  const sheets = rows.flatMap((r) => {
    const key = keyFor(ctx, r.set_code);
    return key ? [{ key, answers: r.answers }] : [];
  });
  return {
    test: {
      id: ctx.test.id,
      name: ctx.test.name,
      questionCount: ctx.test.questions.length,
      unmarked: unmarkedNumbers(ctx.testKey),
      sets: [...ctx.keys.keys()],
    },
    classId: ctx.classId,
    marking: ctx.marking,
    results: rows.map(toPaperResult),
    stats: questionStats(ctx.testKey, sheets),
  };
}

/** Grades every sheet again (after the marking or class changed), and matches unmatched ones. */
export async function regradeAll(db: TenantDb, schoolId: string, ctx: Grading) {
  const rows = await db.query
    .selectFrom('paper_results')
    .select(['id', 'student_id', 'roll_number', 'set_code', 'answers'])
    .where('school_id', '=', schoolId)
    .where('test_id', '=', ctx.test.id)
    .limit(3000)
    .execute();
  if (rows.length === 0) return;
  const match = await rosterMatcher(db, schoolId, ctx.classId);
  const taken = new Set(rows.flatMap((r) => (r.student_id ? [r.student_id] : [])));
  const updates = rows.flatMap((r) => {
    const key = keyFor(ctx, r.set_code);
    if (!key) return [];
    let studentId = r.student_id;
    const found = studentId ? null : match(r.roll_number);
    if (found && !taken.has(found)) {
      taken.add(found);
      studentId = found;
    }
    return [
      db.query
        .updateTable('paper_results')
        .set({ ...gradedValues(key, r.answers, ctx.marking), student_id: studentId })
        .where('school_id', '=', schoolId)
        .where('id', '=', r.id),
    ];
  });
  for (let i = 0; i < updates.length; i += 50) await db.batch(updates.slice(i, i + 50));
}
