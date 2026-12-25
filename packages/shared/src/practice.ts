import * as z from 'zod';
import type { RouteSpec } from './contract';
import { ChosenOptions } from './online-exams';
import { BankQuestion, DifficultySchema } from './question-bank';

/**
 * Self-practice, for students: pick chapters, a difficulty and how many
 * questions from the banks their school may use, and get a practice set at
 * once (not a teacher's exam). Right answers show after each question or at
 * the end, as the student chose. Questions they have not practised come first.
 */

export const PRACTICE_MIN_QUESTIONS = 5;
export const PRACTICE_MAX_QUESTIONS = 50;
export const PRACTICE_MAX_CHAPTERS = 10;
/** Practice sets one student may start in a day, per school. */
export const PRACTICE_DAILY_LIMIT = 30;

const Id = z.string().min(1).max(64);

export const PracticeFeedback = z.enum(['instant', 'end']);
export type PracticeFeedback = z.infer<typeof PracticeFeedback>;

export const PracticeParams = z.object({ schoolId: z.uuid(), practiceId: z.uuid() });

export const PracticeChapter = z.object({
  id: z.string(),
  name: z.string(),
  className: z.string().nullable(),
  subjectName: z.string().nullable(),
  chapterNumber: z.number().nullable(),
});
export type PracticeChapter = z.infer<typeof PracticeChapter>;
export const PracticeChaptersResponse = z.object({ chapters: z.array(PracticeChapter) });

export const StartPracticeBody = z.strictObject({
  chapterIds: z.array(Id).min(1).max(PRACTICE_MAX_CHAPTERS),
  difficulty: DifficultySchema.optional(),
  count: z.number().int().min(PRACTICE_MIN_QUESTIONS).max(PRACTICE_MAX_QUESTIONS),
  feedback: PracticeFeedback,
});

export const PracticeSummary = z.object({
  id: z.string(),
  title: z.string(),
  difficulty: z.string().nullable(),
  feedback: PracticeFeedback,
  questionCount: z.number(),
  status: z.enum(['in_progress', 'submitted']),
  createdAt: z.number(),
  submittedAt: z.number().nullable(),
  correct: z.number().nullable(),
  wrong: z.number().nullable(),
  unattempted: z.number().nullable(),
});
export type PracticeSummary = z.infer<typeof PracticeSummary>;

export const PracticeHistoryResponse = z.object({
  sessions: z.array(PracticeSummary),
  /** Sets this student may still start today. */
  left: z.number(),
});

/**
 * A practice set. Right answers and explanations are null until submitted,
 * except with instant feedback, where they come with the questions.
 */
export const PracticeSetResponse = z.object({
  practice: PracticeSummary,
  questions: z.array(BankQuestion),
  answers: ChosenOptions,
});
export type PracticeSetResponse = z.infer<typeof PracticeSetResponse>;

export const SubmitPracticeBody = z.strictObject({ answers: ChosenOptions });

export const practiceRoutes = {
  practiceChapters: {
    method: 'GET',
    path: '/api/schools/:schoolId/practice/chapters',
    response: PracticeChaptersResponse,
  },
  practiceHistory: {
    method: 'GET',
    path: '/api/schools/:schoolId/practice',
    response: PracticeHistoryResponse,
  },
  startPractice: {
    method: 'POST',
    path: '/api/schools/:schoolId/practice',
    body: StartPracticeBody,
    response: PracticeSetResponse,
  },
  practiceSet: {
    method: 'GET',
    path: '/api/schools/:schoolId/practice/:practiceId',
    response: PracticeSetResponse,
  },
  submitPractice: {
    method: 'POST',
    path: '/api/schools/:schoolId/practice/:practiceId/submit',
    body: SubmitPracticeBody,
    response: PracticeSetResponse,
  },
} as const satisfies Record<string, RouteSpec>;
