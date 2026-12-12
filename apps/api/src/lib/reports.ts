import type { TenantDb } from '@kiwiteach/db';
import type { SubjectTally } from '@kiwiteach/shared';
import { practiceReport, readNote } from './report-card';
import { loadClass, loadStudent, toRosterStudent } from './roster';

/**
 * Reports on online tests, shared by the reports routes and the AI chat's
 * tools: a class's students across its tests, and one student's history.
 * Results reach a roster entry through the account that joined with the
 * class code.
 */

const EXAMS_SHOWN = 60;

interface ReportExam {
  id: string;
  name: string;
  opensAt: number;
  maxScore: number;
  kind: 'online' | 'paper';
}

/** A printed test's day: its scheduled day (UTC midnight), else when its sheets were graded. */
function paperDay(day: string | null, gradedAt: number): number {
  const at = day ? Date.parse(`${day}T00:00:00Z`) / 1000 : Number.NaN;
  return Number.isFinite(at) ? at : gradedAt;
}

/** Graded OMR sheets of printed tests matched to roster entries (decision 0020). */
function paperResults(db: TenantDb, schoolId: string) {
  return db.query
    .selectFrom('paper_results as r')
    .innerJoin('class_tests as t', 't.id', 'r.test_id')
    .innerJoin('school_students as s', 's.id', 'r.student_id')
    .select([
      's.id as student_id',
      'r.test_id',
      'r.score',
      'r.max_score',
      'r.correct_count',
      'r.wrong_count',
      'r.blank_count',
      'r.multi_count',
      'r.breakdown',
      'r.updated_at',
      't.name',
      't.scheduled_on',
    ])
    .where('r.school_id', '=', schoolId)
    .where('t.school_id', '=', schoolId)
    .where('s.school_id', '=', schoolId);
}

export async function classReport(db: TenantDb, schoolId: string, classId: string) {
  const klass = await loadClass(db, schoolId, classId);
  const [students, assigned, results, paper] = await Promise.all([
    db.query
      .selectFrom('school_students')
      .select(['id', 'name', 'roll_number', 'user_id'])
      .where('school_id', '=', schoolId)
      .where('class_id', '=', classId)
      .orderBy('roll_number')
      .orderBy('name')
      .limit(2000)
      .execute(),
    // Exams set for the class, taken or not.
    db.query
      .selectFrom('exam_classes as k')
      .innerJoin('online_exams as e', 'e.id', 'k.exam_id')
      .select(['e.id', 'e.name', 'e.opens_at', 'e.question_count', 'e.marks_correct'])
      .where('k.school_id', '=', schoolId)
      .where('k.class_id', '=', classId)
      .where('e.school_id', '=', schoolId)
      .execute(),
    // Every graded attempt by a student of this class at this school's exams.
    db.query
      .selectFrom('online_exams as e')
      .innerJoin('exam_attempts as a', 'a.exam_id', 'e.id')
      .innerJoin('school_students as s', 's.user_id', 'a.user_id')
      .select([
        's.id as student_id',
        'a.score',
        'e.id',
        'e.name',
        'e.opens_at',
        'e.question_count',
        'e.marks_correct',
      ])
      .where('s.school_id', '=', schoolId)
      .where('s.class_id', '=', classId)
      .where('e.school_id', '=', schoolId)
      .where('a.status', '=', 'submitted')
      .execute(),
    paperResults(db, schoolId).where('s.class_id', '=', classId).execute(),
  ]);
  const exams = new Map<string, ReportExam>();
  for (const e of [...assigned, ...results]) {
    exams.set(e.id, {
      id: e.id,
      name: e.name,
      opensAt: e.opens_at,
      maxScore: e.question_count * e.marks_correct,
      kind: 'online',
    });
  }
  for (const p of paper) {
    const old = exams.get(p.test_id);
    exams.set(p.test_id, {
      id: p.test_id,
      name: p.name,
      opensAt: Math.min(old?.opensAt ?? Infinity, paperDay(p.scheduled_on, p.updated_at)),
      maxScore: Math.max(old?.maxScore ?? 0, p.max_score),
      kind: 'paper',
    });
  }
  const shown = [...exams.values()]
    .sort((a, b) => b.opensAt - a.opensAt)
    .slice(0, EXAMS_SHOWN)
    .reverse();
  const scores = new Map<string, Record<string, number>>();
  for (const r of [...results, ...paper.map((p) => ({ ...p, id: p.test_id }))]) {
    if (r.score === null) continue;
    const row = scores.get(r.student_id) ?? {};
    // With retakes, a student's best attempt counts.
    row[r.id] = Math.max(row[r.id] ?? Number.NEGATIVE_INFINITY, r.score);
    scores.set(r.student_id, row);
  }
  return {
    class: klass,
    exams: shown,
    students: students.map((s) => ({
      id: s.id,
      name: s.name,
      rollNumber: s.roll_number,
      joined: s.user_id !== null,
      scores: scores.get(s.id) ?? {},
    })),
  };
}

export async function studentReport(db: TenantDb, schoolId: string, studentId: string) {
  const student = await loadStudent(db, schoolId, studentId);
  const klass = student.class_id
    ? await db.query
        .selectFrom('school_classes')
        .select('name')
        .where('school_id', '=', schoolId)
        .where('id', '=', student.class_id)
        .executeTakeFirst()
    : undefined;
  const attempts = student.user_id
    ? await db.query
        .selectFrom('online_exams as e')
        .innerJoin('exam_attempts as a', 'a.exam_id', 'e.id')
        .select([
          'e.id',
          'e.name',
          'e.question_count',
          'e.marks_correct',
          'a.attempt_no',
          'a.submitted_at',
          'a.score',
          'a.correct_count',
          'a.wrong_count',
          'a.unattempted_count',
          'a.breakdown',
        ])
        .where('e.school_id', '=', schoolId)
        .where('a.user_id', '=', student.user_id)
        .where('a.status', '=', 'submitted')
        .orderBy('a.submitted_at')
        .limit(500)
        .execute()
    : [];
  // With retakes, the best attempt at each exam counts toward totals.
  const bestOf = new Map<string, (typeof attempts)[number]>();
  for (const a of attempts) {
    const seen = bestOf.get(a.id);
    if (!seen || (a.score ?? 0) > (seen.score ?? 0)) bestOf.set(a.id, a);
  }
  const [practice, note, paper] = await Promise.all([
    student.user_id ? practiceReport(db, schoolId, student.user_id) : null,
    readNote(db, schoolId, studentId),
    paperResults(db, schoolId).where('s.id', '=', studentId).limit(500).execute(),
  ]);
  const online = attempts.map((a) => ({
    attemptNo: a.attempt_no,
    counted: bestOf.get(a.id) === a,
    examId: a.id,
    examName: a.name,
    kind: 'online' as const,
    submittedAt: a.submitted_at ?? 0,
    score: a.score ?? 0,
    maxScore: a.question_count * a.marks_correct,
    correct: a.correct_count ?? 0,
    wrong: a.wrong_count ?? 0,
    unattempted: a.unattempted_count ?? 0,
    subjects: (a.breakdown ? JSON.parse(a.breakdown) : {}) as Record<string, SubjectTally>,
  }));
  // A printed test has one sheet per student, so it always counts.
  const printed = paper.map((p) => ({
    attemptNo: 1,
    counted: true,
    examId: p.test_id,
    examName: p.name,
    kind: 'paper' as const,
    submittedAt: paperDay(p.scheduled_on, p.updated_at),
    score: p.score,
    maxScore: p.max_score,
    correct: p.correct_count,
    wrong: p.wrong_count + p.multi_count,
    unattempted: p.blank_count,
    subjects: JSON.parse(p.breakdown) as Record<string, SubjectTally>,
  }));
  return {
    student: toRosterStudent(student),
    className: klass?.name ?? null,
    practice,
    note,
    attempts: [...online, ...printed].sort((a, b) => a.submittedAt - b.submittedAt),
  };
}
