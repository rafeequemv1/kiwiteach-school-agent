import * as z from 'zod';

/** Which bank questions a school used, and where (question_usage). */

export const UseKind = z.enum(['class_test', 'online_exam', 'paper']);
export type UseKind = z.infer<typeof UseKind>;

/** One test, online exam or printed paper that used bank questions. */
export const QuestionUse = z.object({
  kind: UseKind,
  /** The class test (class_test, paper) or online exam it was. */
  id: z.string(),
  /** Null once that test was deleted. */
  name: z.string().nullable(),
  /** The question banks its questions came from, e.g. ["JEE Main"]. */
  exams: z.array(z.string()),
  classes: z.array(z.string()),
  /** Unix seconds. */
  usedAt: z.number(),
  questions: z.number(),
  /** Made by the teacher who asks. */
  mine: z.boolean(),
});
export type QuestionUse = z.infer<typeof QuestionUse>;

/** A bank's questions: how many there are, and how many were used at least once. */
export const BankCount = z.object({
  name: z.string(),
  total: z.number(),
  /** By anyone in the school. */
  used: z.number(),
  /** By the teacher who asks. */
  mine: z.number(),
});
export type BankCount = z.infer<typeof BankCount>;

export const QuestionUsageResponse = z.object({
  banks: z.array(BankCount),
  /** The latest uses, newest first. */
  recent: z.array(QuestionUse),
});
export type QuestionUsageResponse = z.infer<typeof QuestionUsageResponse>;

export const QuestionUsesParams = z.object({
  schoolId: z.uuid(),
  questionId: z.string().min(1).max(64),
});
export const QuestionUsesResponse = z.object({ uses: z.array(QuestionUse) });

export const bankUseRoutes = {
  bankUse: {
    method: 'GET',
    path: '/api/schools/:schoolId/question-bank/used',
    response: QuestionUsageResponse,
  },
  questionUses: {
    method: 'GET',
    path: '/api/schools/:schoolId/question-bank/questions/:questionId/uses',
    response: QuestionUsesResponse,
  },
} as const;
