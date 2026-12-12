import * as z from 'zod';
import { ClassTestResponse, DaySchema, TestStatusSchema } from './class-tests';
import type { RouteSpec } from './contract';

/**
 * An MCQ paper the AI chat wrote itself (no question bank, or the teacher
 * asked for AI-written questions), saved as an ordinary multiple-choice class
 * test. Its questions become the school's own questions (source 'ai_chapter',
 * shown as "Written by AI"), so the test prints, takes OMR sheets and can be
 * an online exam like any other. A question's correct answer may be unset
 * when the paper gave none; the teacher can set it later in the test.
 */

export const MAX_AI_MCQ_QUESTIONS = 100;

const Text = (max: number) => z.string().trim().max(max);

export const AiMcqQuestionInput = z
  .strictObject({
    text: z.string().trim().min(1).max(20000),
    options: z.array(z.string().trim().min(1).max(5000)).min(2).max(6),
    /** 0 for (A); null when the paper gave no answer. */
    correctIndex: z.number().int().min(0).max(5).nullable(),
    explanation: Text(20000).optional(),
  })
  .refine((q) => q.correctIndex === null || q.correctIndex < q.options.length, {
    message: 'The answer must be one of the options.',
    path: ['correctIndex'],
  });
export type AiMcqQuestionInput = z.infer<typeof AiMcqQuestionInput>;

export const CreateAiMcqTestBody = z.strictObject({
  name: z.string().trim().min(1).max(200),
  subject: Text(200).optional(),
  /** The class printed in the header ("10"), not a school class. */
  className: Text(100).optional(),
  /** The time allowed, as printed ("30 min"). */
  duration: Text(60).optional(),
  /** The paper's total marks, as printed. */
  maxMarks: Text(20).optional(),
  /** The instructions printed on the paper, one per line. */
  instructions: Text(2000).optional(),
  columns: z.union([z.literal(1), z.literal(2)]).optional(),
  questions: z.array(AiMcqQuestionInput).min(1).max(MAX_AI_MCQ_QUESTIONS),
  folderId: z.uuid().nullable().optional(),
  status: TestStatusSchema.optional(),
  scheduledOn: DaySchema.nullable().optional(),
  classIds: z.array(z.uuid()).max(50).optional(),
});
export type CreateAiMcqTestBody = z.infer<typeof CreateAiMcqTestBody>;

export const aiMcqTestRoutes = {
  createAiMcqTest: {
    method: 'POST',
    path: '/api/schools/:schoolId/ai-mcq-tests',
    body: CreateAiMcqTestBody,
    response: ClassTestResponse,
  },
} as const satisfies Record<string, RouteSpec>;
