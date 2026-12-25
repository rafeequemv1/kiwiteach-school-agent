import * as z from 'zod';
import { ApiError } from '../../errors';
import { examsWithCounts } from '../../exams/create-exam';
import { now } from '../../exams/exam-info';
import {
  deleteExam,
  examForChange,
  examResults,
  rescheduleExam,
  setResultsMode,
} from '../../exams/manage';
import { blankCard, ist, percent, readTool, type ToolEnv, writeTool } from './types';
import { When } from './write';

/**
 * One online exam: its details and results, and the changes a teacher makes
 * after publishing (move it, cancel it, release or hold results).
 */

const STUDENTS_SHOWN = 60;

/** The exam asked for, or the latest one that has opened when the model gives none. */
async function pickExam({ db, schoolId }: ToolEnv, examId: string | undefined) {
  if (examId) return examId;
  const latest = await examsWithCounts(db, schoolId)
    .where('e.opens_at', '<=', now())
    .orderBy('e.opens_at', 'desc')
    .limit(1)
    .executeTakeFirst();
  if (!latest) throw new ApiError(404, 'exam_not_found', 'This school has no online exams yet.');
  return latest.id;
}

const ExamArgs = z.object({ examId: z.uuid().optional() });
const examParam = {
  type: 'object' as const,
  properties: {
    examId: {
      type: 'string',
      description: 'From list_online_exams; leave out for the latest exam',
    },
  },
};

async function results(t: ToolEnv, examId: string | undefined) {
  const r = await examResults(t.env, t.db, t.schoolId, await pickExam(t, examId));
  const max = r.exam.maxScore;
  const scored = r.students.flatMap((s) => (s.bestScore === null ? [] : [s.bestScore]));
  const average = scored.length ? scored.reduce((a, b) => a + b, 0) / scored.length : null;
  return { r, max, scored, average };
}

export const getOnlineExam = readTool({
  name: 'get_online_exam',
  kind: 'read',
  permission: 'tests.write',
  description:
    'One online exam: its code, window, duration, marking, classes, and a results summary (how many started and submitted, average, highest and lowest score, hardest questions). Use exam_results for each student.',
  parameters: examParam,
  args: ExamArgs,
  async run(t, { examId }) {
    const { r, max, scored, average } = await results(t, examId);
    const at = now();
    const hardest = [...r.questions]
      .filter((q) => q.answered > 0)
      .sort((a, b) => a.correct / a.answered - b.correct / b.answered)
      .slice(0, 3)
      .map((q) => ({ number: q.number, correctPercent: percent(q.correct, q.answered) }));
    return {
      count: r.students.length,
      detail: r.exam.name,
      data: {
        examId: r.exam.id,
        name: r.exam.name,
        code: r.exam.code,
        opens: ist(r.exam.opensAt),
        closes: ist(r.exam.closesAt),
        state: at < r.exam.opensAt ? 'upcoming' : at > r.exam.closesAt ? 'closed' : 'open now',
        durationMinutes: r.exam.durationMinutes,
        questions: r.exam.questionCount,
        marking: `+${r.exam.marksCorrect} / -${r.exam.marksWrong}`,
        maxScore: max,
        resultsShown: r.exam.results === 'on_submit' ? 'when each student submits' : 'after close',
        started: r.exam.started,
        submitted: r.exam.submitted,
        notStarted: r.notStarted.length,
        averageScore: average === null ? null : Math.round(average * 10) / 10,
        averagePercent: average === null ? null : percent(average, max),
        highest: scored.length ? Math.max(...scored) : null,
        lowest: scored.length ? Math.min(...scored) : null,
        hardestQuestions: hardest,
      },
    };
  },
});

export const examResultsTool = readTool({
  name: 'exam_results',
  kind: 'read',
  permission: 'tests.write',
  description:
    "Each student's score in one online exam (best attempt, correct, wrong, blank, submitted or still writing), highest first, and who has not started. Get the exam id from list_online_exams.",
  parameters: examParam,
  args: ExamArgs,
  async run(t, { examId }) {
    const { r, max } = await results(t, examId);
    return {
      count: r.students.length,
      detail: r.exam.name,
      data: {
        exam: r.exam.name,
        maxScore: max,
        students: r.students.slice(0, STUDENTS_SHOWN).map((s, i) => ({
          rank: i + 1,
          name: s.studentName,
          score: s.bestScore,
          percent: s.bestScore === null ? null : percent(s.bestScore, max),
          correct: s.correct,
          wrong: s.wrong,
          blank: s.unattempted,
          ...(s.partial && { partlyRight: s.partial }),
          status: s.status === 'submitted' ? 'submitted' : 'writing',
          attempts: s.attempts,
        })),
        more: r.students.length > STUDENTS_SHOWN,
        notStarted: r.notStarted.slice(0, STUDENTS_SHOWN).map((n) => n.name),
      },
    };
  },
});

const RescheduleArgs = z.object({
  examId: z.uuid(),
  opensAt: When,
  closesAt: When.optional(),
});

/** How long an exam stays open after its last possible start, when no end is given. */
const EXTRA_WINDOW = 30 * 60;

export const rescheduleOnlineExamTool = writeTool({
  name: 'reschedule_online_exam',
  kind: 'write',
  permission: 'tests.write',
  description:
    'Moves an online exam that has not opened yet to a new time (Indian time, "YYYY-MM-DD HH:mm"); the end defaults to the duration plus 30 minutes. The teacher must approve it first.',
  parameters: {
    type: 'object',
    properties: {
      examId: { type: 'string' },
      opensAt: { type: 'string', description: 'YYYY-MM-DD HH:mm in Indian time' },
      closesAt: { type: 'string', description: 'YYYY-MM-DD HH:mm; defaults to shortly after' },
    },
    required: ['examId', 'opensAt'],
  },
  args: RescheduleArgs,
  async propose({ db, schoolId }, args) {
    const exam = await examForChange(db, schoolId, args.examId);
    if (exam.opens_at <= now() || exam.started > 0) {
      throw new ApiError(409, 'exam_started', 'This exam has already opened.');
    }
    const opensAt = Math.max(args.opensAt, now());
    const closesAt = args.closesAt ?? opensAt + exam.duration_minutes * 60 + EXTRA_WINDOW;
    if (closesAt - opensAt < exam.duration_minutes * 60) {
      throw new ApiError(400, 'invalid_input', 'The window is shorter than the exam.');
    }
    return {
      args: { examId: args.examId, opensAt, closesAt },
      card: blankCard(exam.name, {
        opensAt,
        closesAt,
        durationMinutes: exam.duration_minutes,
        change: { fromDay: null },
      }),
    };
  },
  async execute({ db, schoolId }, args) {
    const closesAt = args.closesAt ?? args.opensAt + EXTRA_WINDOW;
    const done = await rescheduleExam(db, schoolId, args.examId, args.opensAt, closesAt);
    return {
      kind: 'change',
      tool: 'reschedule_online_exam',
      name: done.name,
      count: null,
      day: null,
      at: done.opensAt,
      id: done.id,
    };
  },
});

export const cancelOnlineExamTool = writeTool({
  name: 'cancel_online_exam',
  kind: 'write',
  // Deleting throws away every student's result: school admins only, as in the app.
  permission: 'members.manage',
  description:
    'Cancels (deletes) an online exam and any results in it. Not while it is open. Only school admins can. The teacher must approve it first.',
  parameters: {
    type: 'object',
    properties: { examId: { type: 'string' } },
    required: ['examId'],
  },
  args: z.object({ examId: z.uuid() }),
  async propose({ db, schoolId }, args) {
    const exam = await examForChange(db, schoolId, args.examId);
    const at = now();
    if (at >= exam.opens_at && at <= exam.closes_at) {
      throw new ApiError(409, 'exam_running', 'This exam is running; cancel it after it closes.');
    }
    return {
      args,
      card: blankCard(exam.name, {
        opensAt: exam.opens_at,
        closesAt: exam.closes_at,
        change: { started: exam.started },
      }),
    };
  },
  async execute({ db, env, schoolId, userId, requestId }, args) {
    const done = await deleteExam(env, db, schoolId, args.examId, {
      actorId: userId,
      requestId: requestId ?? 'ai-chat',
    });
    return {
      kind: 'change',
      tool: 'cancel_online_exam',
      name: done.name,
      count: null,
      day: null,
      at: null,
      id: null,
    };
  },
});

export const setExamResultsTool = writeTool({
  name: 'set_exam_results',
  kind: 'write',
  permission: 'tests.write',
  description:
    'Publishes or hides an online exam\'s results for students: results "on_submit" shows each student their score as soon as they submit (and now, for those who did); "after_close" holds scores until the exam closes. The teacher must approve it first.',
  parameters: {
    type: 'object',
    properties: {
      examId: { type: 'string' },
      results: { type: 'string', enum: ['on_submit', 'after_close'] },
    },
    required: ['examId', 'results'],
  },
  args: z.object({ examId: z.uuid(), results: z.enum(['on_submit', 'after_close']) }),
  async propose({ db, schoolId }, args) {
    const exam = await examForChange(db, schoolId, args.examId);
    return { args, card: blankCard(exam.name, { change: { results: args.results } }) };
  },
  async execute({ db, schoolId }, args) {
    const done = await setResultsMode(db, schoolId, args.examId, args.results);
    return {
      kind: 'change',
      tool: 'set_exam_results',
      name: done.name,
      count: null,
      day: done.results,
      at: null,
      id: done.id,
    };
  },
});
