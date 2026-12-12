import * as z from 'zod';
import { classReport, studentReport } from '../../lib/reports';
import { classesQuery, loadClass, toClass } from '../../lib/roster';
import {
  BANDS,
  bandOf,
  bestScores,
  type Dataset,
  MAX_ROWS,
  overall,
  recentExams,
  rowsOf,
  short,
} from './stats-util';
import { percent, type ReadOutcome, readTool } from './types';

/**
 * Analytics tools over the school's results. Each returns a dataset make_chart
 * can plot (and the model can read as rows). Only the school's own rows,
 * through the tenant guard; never free-form SQL.
 */

const MAX_CLASSES = 12;

/** A dataset as a tool outcome: rows for the model, the dataset for make_chart. */
export function outcome(d: Dataset, detail: string | null = null): ReadOutcome {
  const empty = d.labels.length === 0 || d.series.every((s) => s.data.every((v) => v === null));
  return {
    count: empty ? 0 : d.labels.length,
    detail,
    ...(empty ? {} : { dataset: d }),
    data: empty
      ? { empty: true, note: 'There is no data for this yet; say so.' }
      : { title: d.title, unit: d.unit, rows: rowsOf(d) },
  };
}

const Limit = z.coerce.number().int().min(1).max(MAX_ROWS);

export const examResultsOverTime = readTool({
  name: 'exam_results_over_time',
  kind: 'read',
  permission: 'students.manage',
  description:
    "Average score (%) of each recent online exam, oldest first: the whole school's exams, or one class's (classId). Use for results over time or trends.",
  parameters: {
    type: 'object',
    properties: {
      classId: { type: 'string' },
      limit: { type: 'integer', description: 'How many recent exams (default 10, at most 30)' },
    },
  },
  args: z.object({ classId: z.uuid().optional(), limit: Limit.default(10) }),
  async run({ db, schoolId }, { classId, limit }) {
    const klass = classId ? await loadClass(db, schoolId, classId) : null;
    const exams = await recentExams(db, schoolId, limit, classId);
    const best = await bestScores(
      db,
      schoolId,
      exams.map((e) => e.id),
    );
    let members: Set<string> | null = null;
    if (classId) {
      const rows = await db.query
        .selectFrom('school_students')
        .select('user_id')
        .where('school_id', '=', schoolId)
        .where('class_id', '=', classId)
        .where('user_id', 'is not', null)
        .limit(2000)
        .execute();
      members = new Set(rows.map((r) => r.user_id ?? ''));
    }
    const data = exams.map((e) => {
      const scores = [...(best.get(e.id) ?? new Map()).entries()]
        .filter(([u]) => !members || members.has(u))
        .map(([, s]) => s);
      return percent(
        scores.reduce((a, b) => a + b, 0),
        scores.length * e.maxScore,
      );
    });
    return outcome(
      {
        title: `${klass ? `${short(klass.name)}: ` : ''}average score by exam`,
        labels: exams.map((e) => short(e.name)),
        series: [{ label: 'Average %', data }],
        unit: '%',
        defaultType: 'line',
      },
      klass?.name ?? null,
    );
  },
});

export const classAverages = readTool({
  name: 'class_averages',
  kind: 'read',
  permission: 'students.manage',
  description:
    "Each class's (section's) average score (%) over its last N exams (lastTests, default all recent). Use to compare classes.",
  parameters: {
    type: 'object',
    properties: { lastTests: { type: 'integer', description: 'e.g. 5 for the last 5 tests' } },
  },
  args: z.object({ lastTests: Limit.optional() }),
  async run({ db, schoolId }, { lastTests }) {
    const classes = (await classesQuery(db, schoolId).limit(MAX_CLASSES).execute()).map(toClass);
    const labels: string[] = [];
    const data: (number | null)[] = [];
    for (const k of classes) {
      const r = await classReport(db, schoolId, k.id);
      const exams = lastTests ? r.exams.slice(-lastTests) : r.exams;
      const maxOf = new Map(exams.map((e) => [e.id, e.maxScore]));
      const each = r.students
        .map((s) => overall(s.scores, maxOf))
        .filter((n): n is number => n !== null);
      labels.push(short(k.name));
      data.push(each.length ? Math.round(each.reduce((a, b) => a + b, 0) / each.length) : null);
    }
    return outcome({
      title: lastTests ? `Class averages, last ${lastTests} tests` : 'Class averages',
      labels,
      series: [{ label: 'Average %', data }],
      unit: '%',
      defaultType: 'bar',
    });
  },
});

export const studentPerformance = readTool({
  name: 'student_performance',
  kind: 'read',
  permission: 'students.manage',
  description:
    "Per-student performance: with classId, each student's overall score (%) in that class, best first; with studentId, that student's score per exam over time.",
  parameters: {
    type: 'object',
    properties: { classId: { type: 'string' }, studentId: { type: 'string' } },
  },
  args: z
    .object({ classId: z.uuid().optional(), studentId: z.uuid().optional() })
    .refine((a) => Boolean(a.classId) !== Boolean(a.studentId), {
      message: 'give exactly one of classId or studentId',
    }),
  async run({ db, schoolId }, { classId, studentId }) {
    if (studentId) {
      const r = await studentReport(db, schoolId, studentId);
      const counted = r.attempts.filter((x) => x.counted).slice(-MAX_ROWS);
      return outcome(
        {
          title: `${short(r.student.name)}: score by exam`,
          labels: counted.map((x) => short(x.examName)),
          series: [{ label: 'Score %', data: counted.map((x) => percent(x.score, x.maxScore)) }],
          unit: '%',
          defaultType: 'line',
        },
        r.student.name,
      );
    }
    const r = await classReport(db, schoolId, classId ?? '');
    const maxOf = new Map(r.exams.map((e) => [e.id, e.maxScore]));
    const ranked = r.students
      .map((s) => ({ name: s.name, p: overall(s.scores, maxOf) }))
      .filter((s): s is { name: string; p: number } => s.p !== null)
      .sort((a, b) => b.p - a.p)
      .slice(0, MAX_ROWS);
    return outcome(
      {
        title: `${short(r.class.name)}: students by overall score`,
        labels: ranked.map((s) => short(s.name, 30)),
        series: [{ label: 'Overall %', data: ranked.map((s) => s.p) }],
        unit: '%',
        defaultType: 'bar',
      },
      r.class.name,
    );
  },
});

export const scoreDistribution = readTool({
  name: 'score_distribution',
  kind: 'read',
  permission: 'students.manage',
  description:
    'How many students score 0-39, 40-59, 60-79 and 80-100%: in one exam (examId), or overall in one class (classId).',
  parameters: {
    type: 'object',
    properties: { examId: { type: 'string' }, classId: { type: 'string' } },
  },
  args: z
    .object({ examId: z.uuid().optional(), classId: z.uuid().optional() })
    .refine((a) => a.examId || a.classId, { message: 'give examId or classId' }),
  async run({ db, schoolId }, { examId, classId }) {
    const counts = [0, 0, 0, 0];
    let title = '';
    if (examId) {
      const exam = await db.query
        .selectFrom('online_exams')
        .select(['id', 'name', 'question_count', 'marks_correct'])
        .where('school_id', '=', schoolId)
        .where('id', '=', examId)
        .executeTakeFirst();
      if (!exam) return { data: { error: 'exam_not_found' } };
      const best = (await bestScores(db, schoolId, [exam.id])).get(exam.id) ?? new Map();
      for (const s of best.values()) {
        const p = percent(s, exam.question_count * exam.marks_correct);
        if (p !== null) counts[bandOf(p)] = (counts[bandOf(p)] ?? 0) + 1;
      }
      title = `${short(exam.name)}: score distribution`;
    } else {
      const r = await classReport(db, schoolId, classId ?? '');
      const maxOf = new Map(r.exams.map((e) => [e.id, e.maxScore]));
      for (const s of r.students) {
        const p = overall(s.scores, maxOf);
        if (p !== null) counts[bandOf(p)] = (counts[bandOf(p)] ?? 0) + 1;
      }
      title = `${short(r.class.name)}: students by overall score`;
    }
    return outcome({
      title,
      labels: [...BANDS],
      series: [{ label: 'Students', data: counts.every((n) => n === 0) ? [null] : counts }],
      unit: null,
      defaultType: 'pie',
    });
  },
});
