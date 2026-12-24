import * as z from 'zod';
import type { RouteSpec } from './contract';
import { BankQuestion } from './question-bank';

/** Anyone signed in flags a problem on a question; operators settle the flags in Admin > Flags. */

export const FLAG_REASONS = [
  'out_of_syllabus',
  'wrong_question',
  'wrong_options',
  'wrong_answer',
  'wrong_figure',
  'wrong_explanation',
  'other',
] as const;
export const FlagReasonSchema = z.enum(FLAG_REASONS);
export type FlagReason = z.infer<typeof FlagReasonSchema>;

/** The reasons as people read them, on the public site and in the app. */
export const FLAG_REASON_TEXT: Record<FlagReason, string> = {
  out_of_syllabus: 'Out of syllabus',
  wrong_question: 'Question is wrong or unclear',
  wrong_options: 'Wrong choices',
  wrong_answer: 'Wrong answer key',
  wrong_figure: 'Wrong or missing figure',
  wrong_explanation: 'Wrong explanation',
  other: 'Something else',
};

export const FLAG_NOTE_MAX = 1000;
export const FLAG_STATUSES = ['open', 'done'] as const;
export const FLAG_PAGE = 20;

const Id = z.string().min(1).max(64);
const Ok = z.object({ ok: z.literal(true) });
const Status = z.enum(FLAG_STATUSES);

export const FlagQuestionBody = z.strictObject({
  questionId: Id,
  reason: FlagReasonSchema,
  note: z.string().trim().max(FLAG_NOTE_MAX).default(''),
});

export const AdminFlagsQuery = z.object({
  status: Status.default('open'),
  exam: z.string().max(64).optional(),
  reason: FlagReasonSchema.optional(),
  offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
});

export const QuestionFlag = z.object({
  id: z.string(),
  reason: FlagReasonSchema,
  note: z.string(),
  email: z.string(),
  displayName: z.string().nullable(),
  accountType: z.enum(['student', 'teacher']).nullable(),
  createdAt: z.number(),
});

export const FlaggedQuestion = z.object({
  question: BankQuestion,
  examName: z.string(),
  chapterName: z.string().nullable(),
  flags: z.array(QuestionFlag),
});
export type FlaggedQuestion = z.infer<typeof FlaggedQuestion>;

export const AdminFlagsResponse = z.object({
  /** Questions with a flag that matches, the latest flagged first. */
  questions: z.array(FlaggedQuestion),
  total: z.number(),
  /** Flagged questions by status, whatever the filters. */
  counts: z.object({ open: z.number(), done: z.number() }),
  exams: z.array(z.object({ id: z.string(), name: z.string() })),
});

export const FlagQuestionParams = z.object({ questionId: Id });
export const SettleFlagsBody = z.strictObject({ status: Status });

export const questionFlagRoutes = {
  flagQuestion: {
    method: 'POST',
    path: '/api/question-flags',
    body: FlagQuestionBody,
    response: Ok,
  },
  adminFlags: {
    method: 'GET',
    path: '/api/admin/flags',
    query: AdminFlagsQuery,
    response: AdminFlagsResponse,
  },
  settleFlags: {
    method: 'POST',
    path: '/api/admin/flags/:questionId/status',
    body: SettleFlagsBody,
    response: Ok,
  },
} as const satisfies Record<string, RouteSpec>;
