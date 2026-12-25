import { hasAnswer } from '@kiwiteach/questions/scoring';
import * as z from 'zod';
import { examsWithCounts, withNames } from '../../exams/create-exam';
import { now } from '../../exams/exam-info';
import { loadTest } from '../../lib/class-test';
import { ownCounts } from '../../lib/own-questions';
import { ist, istDay, readTool, shortStem } from './types';

/** Class tests and online exams: listing them, one test's contents, and the exam calendar. */

const MAX_TESTS = 20;
const MAX_EXAMS = 20;
const QUESTIONS_SHOWN = 10;

export const listClassTests = readTool({
  name: 'list_class_tests',
  kind: 'read',
  permission: 'tests.write',
  description:
    "Lists the school's class tests (question papers), newest first, with their ids and question counts. Filter by words in the name.",
  parameters: {
    type: 'object',
    properties: { query: { type: 'string', description: 'Words in the test name' } },
  },
  args: z.object({ query: z.string().max(80).optional() }),
  async run({ db, schoolId }, { query }) {
    let q = db.query
      .selectFrom('class_tests as t')
      .select((eb) => [
        't.id',
        't.name',
        't.updated_at',
        eb
          .selectFrom('class_test_questions as q')
          .select((sub) => sub.fn.countAll<number>().as('n'))
          .whereRef('q.test_id', '=', 't.id')
          .where('q.school_id', '=', schoolId)
          .as('questions'),
      ])
      .where('t.school_id', '=', schoolId);
    if (query?.trim()) q = q.where('t.name', 'like', `%${query.trim()}%`);
    const rows = await q
      .orderBy('t.updated_at', 'desc')
      .limit(MAX_TESTS + 1)
      .execute();
    const own = await ownCounts(
      db,
      schoolId,
      rows.map((r) => r.id),
    );
    return {
      count: Math.min(rows.length, MAX_TESTS),
      detail: query ?? null,
      data: {
        tests: rows.slice(0, MAX_TESTS).map((r) => ({
          testId: r.id,
          name: r.name,
          questions: Number(r.questions ?? 0) + (own.get(r.id) ?? 0),
          updated: ist(r.updated_at),
        })),
        more: rows.length > MAX_TESTS,
      },
    };
  },
});

export const getClassTest = readTool({
  name: 'get_class_test',
  kind: 'read',
  permission: 'tests.write',
  description:
    'Reads one class test: its chapters, difficulty mix, question types (numeric: a typed number; multi: one or more right options), how many questions have answers, and the start of the first questions.',
  parameters: {
    type: 'object',
    properties: { testId: { type: 'string' } },
    required: ['testId'],
  },
  args: z.object({ testId: z.uuid() }),
  async run({ db, schoolId }, { testId }) {
    const test = await loadTest(db, schoolId, testId);
    const chapters: Record<string, number> = {};
    const difficulty: Record<string, number> = {};
    const types: Record<string, number> = {};
    for (const q of test.questions) {
      chapters[q.chapterName] = (chapters[q.chapterName] ?? 0) + 1;
      types[q.kind] = (types[q.kind] ?? 0) + 1;
      const d = q.difficulty ?? 'Unrated';
      difficulty[d] = (difficulty[d] ?? 0) + 1;
    }
    return {
      count: test.questionCount,
      detail: test.name,
      data: {
        testId: test.id,
        name: test.name,
        questions: test.questionCount,
        withAnswers: test.questions.filter(hasAnswer).length,
        chapters,
        difficulty,
        types,
        firstQuestions: test.questions.slice(0, QUESTIONS_SHOWN).map((q, i) => ({
          n: i + 1,
          difficulty: q.difficulty,
          stem: shortStem(q.questionText, 100),
        })),
      },
    };
  },
});

async function examRows(
  t: Parameters<typeof listClassTests.run>[0],
  filter: { from?: number; to?: number; desc: boolean },
) {
  const { db, schoolId } = t;
  let q = examsWithCounts(db, schoolId);
  if (filter.from !== undefined) q = q.where('e.closes_at', '>=', filter.from);
  if (filter.to !== undefined) q = q.where('e.opens_at', '<=', filter.to);
  const rows = await q
    .orderBy('e.opens_at', filter.desc ? 'desc' : 'asc')
    .limit(MAX_EXAMS + 1)
    .execute();
  const exams = await withNames(db, schoolId, rows.slice(0, MAX_EXAMS));
  const classIds = [...new Set(exams.flatMap((e) => e.classIds))];
  const classes =
    classIds.length === 0
      ? []
      : await db.query
          .selectFrom('school_classes')
          .select(['id', 'name'])
          .where('school_id', '=', schoolId)
          .where('id', 'in', classIds.slice(0, 90))
          .execute();
  const className = new Map(classes.map((k) => [k.id, k.name]));
  const at = now();
  return {
    more: rows.length > MAX_EXAMS,
    exams: exams.map((e) => ({
      examId: e.id,
      name: e.name,
      code: e.code,
      opens: ist(e.opensAt),
      closes: ist(e.closesAt),
      state: at < e.opensAt ? 'upcoming' : at > e.closesAt ? 'closed' : 'open now',
      durationMinutes: e.durationMinutes,
      questions: e.questionCount,
      classes: e.classIds.map((id) => className.get(id) ?? 'a class'),
      started: e.started,
      submitted: e.submitted,
    })),
  };
}

export const listOnlineExams = readTool({
  name: 'list_online_exams',
  kind: 'read',
  permission: 'tests.write',
  description:
    "Lists the school's online exams (newest first) with their codes, windows, classes and how many students started and submitted. when = upcoming, past or all.",
  parameters: {
    type: 'object',
    properties: { when: { type: 'string', enum: ['upcoming', 'past', 'all'] } },
  },
  args: z.object({ when: z.enum(['upcoming', 'past', 'all']).default('all') }),
  async run(t, { when }) {
    const at = now();
    const data = await examRows(t, {
      ...(when === 'upcoming' && { from: at }),
      ...(when === 'past' && { to: at }),
      desc: when !== 'upcoming',
    });
    return { count: data.exams.length, detail: null, data };
  },
});

/** Class tests given a date (class-test workflow) within these days, in date order. */
async function scheduledTests(
  t: Parameters<typeof listClassTests.run>[0],
  from: string,
  to: string,
) {
  const rows = await t.db.query
    .selectFrom('class_tests')
    .select(['id', 'name', 'scheduled_on', 'status'])
    .where('school_id', '=', t.schoolId)
    .where('scheduled_on', '>=', from)
    .where('scheduled_on', '<=', to)
    .orderBy('scheduled_on')
    .limit(MAX_TESTS)
    .execute();
  return rows.map((r) => ({ testId: r.id, name: r.name, date: r.scheduled_on, status: r.status }));
}

export const examCalendar = readTool({
  name: 'exam_calendar',
  kind: 'read',
  permission: 'tests.write',
  description:
    'The test calendar: class tests scheduled on a day and online exams that are open or open in the next days (default 14), in date order. Use it for "what is scheduled this week" questions.',
  parameters: {
    type: 'object',
    properties: { days: { type: 'integer', minimum: 1, maximum: 60 } },
  },
  args: z.object({ days: z.coerce.number().int().min(1).max(60).default(14) }),
  async run(t, { days }) {
    const at = now();
    const data = await examRows(t, { from: at, to: at + days * 86_400, desc: false });
    const classTests = await scheduledTests(t, istDay(at), istDay(at + days * 86_400));
    return {
      count: data.exams.length + classTests.length,
      detail: null,
      data: { days, today: istDay(at), classTests, ...data },
    };
  },
});
