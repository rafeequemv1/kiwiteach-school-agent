import * as z from 'zod';
import { ClassTestResponse, DaySchema, TestStatusSchema } from './class-tests';
import type { RouteSpec } from './contract';

/**
 * Written class tests (migration 0091): a short and long answer paper, as the
 * AI chat's descriptive paper skill writes it, saved as a class test of its
 * own. Its questions have no options; each has its marks, its section and a
 * marking scheme, and prints on the written paper's A4 pages. A written test
 * is not tied to the question bank and cannot be an online exam (nothing in
 * it can be marked automatically).
 */

export const MAX_WRITTEN_QUESTIONS = 60;

const Text = (max: number) => z.string().trim().max(max);

export const WrittenQuestionInput = z.strictObject({
  section: Text(200).optional(),
  text: z.string().trim().min(1).max(20000),
  /** Half marks allowed ("2.5"). */
  marks: z
    .number()
    .positive()
    .max(100)
    .refine((n) => Number.isInteger(n * 2), { message: 'Marks go in halves.' })
    .nullable()
    .optional(),
  answer: Text(20000).optional(),
});
export type WrittenQuestionInput = z.infer<typeof WrittenQuestionInput>;

export const CreateWrittenTestBody = z.strictObject({
  name: z.string().trim().min(1).max(200),
  subject: Text(200).optional(),
  /** The class printed in the header ("10"), not a school class. */
  className: Text(100).optional(),
  /** The time allowed, as printed ("45 min"). */
  duration: Text(60).optional(),
  /** The paper's total marks; counted from the questions when left out. */
  totalMarks: z.number().positive().max(1000).optional(),
  questions: z.array(WrittenQuestionInput).min(1).max(MAX_WRITTEN_QUESTIONS),
  folderId: z.uuid().nullable().optional(),
  status: TestStatusSchema.optional(),
  scheduledOn: DaySchema.nullable().optional(),
  classIds: z.array(z.uuid()).max(50).optional(),
});
export type CreateWrittenTestBody = z.infer<typeof CreateWrittenTestBody>;

export const writtenTestRoutes = {
  createWrittenTest: {
    method: 'POST',
    path: '/api/schools/:schoolId/written-tests',
    body: CreateWrittenTestBody,
    response: ClassTestResponse,
  },
} as const satisfies Record<string, RouteSpec>;
