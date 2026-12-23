import type { PracticeSessionsTable, TenantDb } from '@kiwiteach/db';
import { type Answers, EXAM_GRACE_SECONDS, type PracticeSummary } from '@kiwiteach/shared';
import { type Selectable, sql } from 'kysely';
import { QUESTION_COLUMNS, toBankQuestion } from './bank-question';
import { currentSyllabusSql, LIVE_STATUS, toStoreDifficulty } from './bank-store';
import { bank } from './class-test';
import { excludedFor } from './syllabus';

/** Student practice: choosing questions, and reading a practice set back. */

export type PracticeRow = Selectable<PracticeSessionsTable>;

/** Practice sets looked at to find questions already practised. */
const RECENT_SETS = 200;
/** Candidates drawn before preferring unpractised ones. */
const CANDIDATES = 2000;

const now = () => Math.floor(Date.now() / 1000);

/** The class a student is on the roster of at this school, if any. */
export async function studentClass(db: TenantDb, schoolId: string, userId: string) {
  const row = await db.query
    .selectFrom('school_students')
    .select('class_id')
    .where('school_id', '=', schoolId)
    .where('user_id', '=', userId)
    .executeTakeFirst();
  return row?.class_id ?? null;
}

/**
 * Up to `count` question ids from these chapters: gradable, not retired, not reported by
 * the school, not left out by the syllabus, and not in any of the school's
 * online exams that are still open or to come (so practice cannot leak an
 * exam's answers). Questions this student has not practised come first.
 */
export async function pickPractice(
  db: TenantDb,
  schoolId: string,
  userId: string,
  pick: { chapterIds: string[]; difficulty?: string; count: number; classId: string | null },
): Promise<string[]> {
  let query = bank(db, schoolId)
    .innerJoin('questions as q', 'q.chapter_id', 'c.id')
    .select('q.id')
    .where('c.id', 'in', pick.chapterIds)
    .where(sql<boolean>`json_extract(q.answer, '$.index') is not null`)
    .where('q.status', '=', LIVE_STATUS)
    .where(currentSyllabusSql)
    .where('q.id', 'not in', (eb) =>
      eb
        .selectFrom('question_flags as f')
        .select('f.question_id')
        .where('f.school_id', '=', schoolId),
    )
    .where('q.id', 'not in', (eb) =>
      eb
        .selectFrom('online_exams as e')
        .innerJoin('class_test_questions as t', 't.test_id', 'e.test_id')
        .select('t.question_id')
        .where('e.school_id', '=', schoolId)
        .where('t.school_id', '=', schoolId)
        .where('e.closes_at', '>', now() - EXAM_GRACE_SECONDS),
    )
    .where((eb) => eb.not(eb.exists(excludedFor(db, schoolId, pick.classId))));
  if (pick.difficulty) query = query.where('q.difficulty', '=', toStoreDifficulty(pick.difficulty));
  const [candidates, recent] = await Promise.all([
    query.orderBy(sql`random()`).limit(CANDIDATES).execute(),
    db.query
      .selectFrom('practice_sessions')
      .select('question_ids')
      .where('school_id', '=', schoolId)
      .where('user_id', '=', userId)
      .orderBy('created_at', 'desc')
      .limit(RECENT_SETS)
      .execute(),
  ]);
  const seen = new Set(recent.flatMap((r) => parseList(r.question_ids)));
  const fresh = candidates.filter((c) => !seen.has(c.id));
  const again = candidates.filter((c) => seen.has(c.id));
  return [...fresh, ...again].slice(0, pick.count).map((c) => c.id);
}

/** The questions of a set, in its order; ones since removed from the bank are left out. */
export async function practiceQuestions(db: TenantDb, schoolId: string, ids: string[]) {
  if (ids.length === 0) return [];
  const rows = await bank(db, schoolId)
    .innerJoin('questions as q', 'q.chapter_id', 'c.id')
    .select(QUESTION_COLUMNS)
    .where('q.id', 'in', ids)
    .execute();
  const byId = new Map(rows.map((r) => [r.id, toBankQuestion(r)]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

export function toPracticeSummary(r: PracticeRow): PracticeSummary {
  return {
    id: r.id,
    title: r.title,
    difficulty: r.difficulty,
    feedback: r.feedback,
    questionCount: r.question_count,
    status: r.status,
    createdAt: r.created_at,
    submittedAt: r.submitted_at,
    correct: r.correct_count,
    wrong: r.wrong_count,
    unattempted: r.unattempted_count,
  };
}

/** A set as the student sees it: right answers only with instant feedback or once submitted. */
export async function practiceSet(db: TenantDb, r: PracticeRow) {
  const all = await practiceQuestions(db, r.school_id, parseList(r.question_ids));
  const open = r.feedback === 'instant' || r.status === 'submitted';
  return {
    practice: toPracticeSummary(r),
    questions: open ? all : all.map((q) => ({ ...q, correctIndex: null, explanation: null })),
    answers: (r.answers ? JSON.parse(r.answers) : {}) as Answers,
  };
}

export function parseList(text: string): string[] {
  try {
    const list = JSON.parse(text) as unknown;
    return Array.isArray(list) ? list.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}
