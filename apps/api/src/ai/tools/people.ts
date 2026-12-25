import type { SubjectTally } from '@kiwiteach/shared';
import * as z from 'zod';
import { classReport, studentReport } from '../../lib/reports';
import { classesQuery, loadClass, toClass } from '../../lib/roster';
import { ist, percent, readTool } from './types';

/**
 * Classes, students and reports. Only names and roll numbers reach the model,
 * never contact details.
 */

const MAX_CLASSES = 50;
const MAX_STUDENTS = 60;
const EXAMS_SHOWN = 10;

const classId = {
  type: 'object' as const,
  properties: { classId: { type: 'string' } },
  required: ['classId'],
};
const ClassArgs = z.object({ classId: z.uuid() });

export const listClasses = readTool({
  name: 'list_classes',
  kind: 'read',
  permission: 'students.manage',
  description:
    "Lists the school's classes with their ids, how many students each has and how many joined the app.",
  parameters: { type: 'object', properties: {} },
  args: z.object({}),
  async run({ db, schoolId }) {
    const rows = await classesQuery(db, schoolId)
      .limit(MAX_CLASSES + 1)
      .execute();
    return {
      count: Math.min(rows.length, MAX_CLASSES),
      data: {
        classes: rows.slice(0, MAX_CLASSES).map((r) => {
          const k = toClass(r);
          return { classId: k.id, name: k.name, students: k.studentCount, joined: k.joinedCount };
        }),
        more: rows.length > MAX_CLASSES,
      },
    };
  },
});

export const listStudents = readTool({
  name: 'list_students',
  kind: 'read',
  permission: 'students.manage',
  description:
    'Lists the students of one class (names, roll numbers, ids, whether they joined the app). Get the class id from list_classes.',
  parameters: classId,
  args: ClassArgs,
  async run({ db, schoolId }, { classId }) {
    const klass = await loadClass(db, schoolId, classId);
    const rows = await db.query
      .selectFrom('school_students')
      .select(['id', 'name', 'roll_number', 'user_id'])
      .where('school_id', '=', schoolId)
      .where('class_id', '=', classId)
      .orderBy('roll_number')
      .orderBy('name')
      .limit(MAX_STUDENTS + 1)
      .execute();
    return {
      count: klass.studentCount,
      detail: klass.name,
      data: {
        class: klass.name,
        total: klass.studentCount,
        students: rows.slice(0, MAX_STUDENTS).map((s) => ({
          studentId: s.id,
          name: s.name,
          roll: s.roll_number,
          joined: s.user_id !== null,
        })),
        more: rows.length > MAX_STUDENTS,
      },
    };
  },
});

export const classSummary = readTool({
  name: 'class_summary',
  kind: 'read',
  permission: 'students.manage',
  description:
    "Summarises a class's online exam results: each recent exam's average and how many submitted, the class average, and the strongest and weakest students.",
  parameters: classId,
  args: ClassArgs,
  async run({ db, schoolId }, { classId }) {
    const report = await classReport(db, schoolId, classId);
    const exams = report.exams.slice(-EXAMS_SHOWN).map((e) => {
      const scores = report.students
        .map((s) => s.scores[e.id])
        .filter((n): n is number => n !== undefined);
      const total = scores.reduce((a, b) => a + b, 0);
      return {
        name: e.name,
        date: ist(e.opensAt),
        submitted: scores.length,
        averagePercent: percent(total, scores.length * e.maxScore),
      };
    });
    const maxOf = new Map(report.exams.map((e) => [e.id, e.maxScore]));
    const ranked = report.students
      .map((s) => {
        let got = 0;
        let max = 0;
        for (const [id, score] of Object.entries(s.scores)) {
          got += score;
          max += maxOf.get(id) ?? 0;
        }
        return { name: s.name, roll: s.rollNumber, percent: percent(got, max), taken: max > 0 };
      })
      .filter((s) => s.taken && s.percent !== null)
      .sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0));
    const strip = ({ taken: _taken, ...s }: (typeof ranked)[number]) => s;
    const avg = ranked.length
      ? Math.round(ranked.reduce((n, s) => n + (s.percent ?? 0), 0) / ranked.length)
      : null;
    return {
      count: report.exams.length,
      detail: report.class.name,
      data: {
        class: report.class.name,
        students: report.students.length,
        studentsWithResults: ranked.length,
        averagePercent: avg,
        exams,
        strongest: ranked.slice(0, 3).map(strip),
        weakest: ranked.slice(-3).reverse().map(strip),
      },
    };
  },
});

export const studentSummary = readTool({
  name: 'student_summary',
  kind: 'read',
  permission: 'students.manage',
  description:
    "Summarises one student's online exam results: average, recent exams and accuracy by subject. Get the student id from list_students.",
  parameters: {
    type: 'object',
    properties: { studentId: { type: 'string' } },
    required: ['studentId'],
  },
  args: z.object({ studentId: z.uuid() }),
  async run({ db, schoolId }, { studentId }) {
    const r = await studentReport(db, schoolId, studentId);
    const got = r.attempts.reduce((n, a) => n + a.score, 0);
    const max = r.attempts.reduce((n, a) => n + a.maxScore, 0);
    return {
      count: r.attempts.length,
      detail: r.student.name,
      data: {
        name: r.student.name,
        roll: r.student.rollNumber,
        class: r.className,
        joined: r.student.joined,
        exams: r.attempts.length,
        averagePercent: percent(got, max),
        recent: r.attempts.slice(-5).map((a) => ({
          exam: a.examName,
          date: ist(a.submittedAt),
          score: `${a.score}/${a.maxScore}`,
        })),
        subjects: accuracy(r.attempts.map((a) => a.subjects)),
      },
    };
  },
});

/** Accuracy per subject, summed over attempts' breakdowns. */
export function accuracy(breakdowns: Record<string, SubjectTally>[]) {
  const sum = new Map<string, SubjectTally>();
  for (const b of breakdowns) {
    for (const [subject, t] of Object.entries(b)) {
      const s = sum.get(subject) ?? { correct: 0, wrong: 0, unattempted: 0 };
      sum.set(subject, {
        correct: s.correct + t.correct,
        wrong: s.wrong + t.wrong,
        unattempted: s.unattempted + t.unattempted,
        partial: (s.partial ?? 0) + (t.partial ?? 0),
      });
    }
  }
  return [...sum.entries()]
    .map(([subject, s]) => {
      const attempted = s.correct + s.wrong + (s.partial ?? 0);
      const questions = attempted + s.unattempted;
      return {
        subject,
        accuracyPercent: percent(s.correct, attempted),
        attemptedPercent: percent(attempted, questions),
        questions,
      };
    })
    .sort((a, b) => (a.accuracyPercent ?? 0) - (b.accuracyPercent ?? 0));
}

export const topicAccuracy = readTool({
  name: 'topic_accuracy',
  kind: 'read',
  permission: 'students.manage',
  description:
    "A class's accuracy by subject across all its submitted online exams, weakest first. Use it to find what the class should revise.",
  parameters: classId,
  args: ClassArgs,
  async run({ db, schoolId }, { classId }) {
    const klass = await loadClass(db, schoolId, classId);
    const rows = await db.query
      .selectFrom('online_exams as e')
      .innerJoin('exam_attempts as a', 'a.exam_id', 'e.id')
      .innerJoin('school_students as s', 's.user_id', 'a.user_id')
      .select('a.breakdown')
      .where('s.school_id', '=', schoolId)
      .where('s.class_id', '=', classId)
      .where('e.school_id', '=', schoolId)
      .where('a.status', '=', 'submitted')
      .limit(5000)
      .execute();
    const subjects = accuracy(
      rows.map((r) => (r.breakdown ? JSON.parse(r.breakdown) : {}) as Record<string, SubjectTally>),
    );
    return {
      count: subjects.length,
      detail: klass.name,
      data: { class: klass.name, attempts: rows.length, subjects },
    };
  },
});
