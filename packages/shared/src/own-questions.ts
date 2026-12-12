import * as z from 'zod';
import type { RouteSpec } from './contract';
import { DifficultySchema } from './question-bank';

/**
 * The school's own questions (migration 0074): multiple-choice questions its
 * teachers wrote or saved from an AI chat draft. Never shared with other
 * schools or the bank. Teachers list, search, edit, delete and add them to
 * class tests from Question bank > Browse > Our questions.
 */

const Id = z.uuid();
const Name = z.string().trim().max(200);

export const OwnQuestion = z.object({
  id: z.string(),
  questionText: z.string(),
  options: z.array(z.string()),
  correctIndex: z.number().nullable(),
  explanation: z.string().nullable(),
  difficulty: z.string().nullable(),
  topicTag: z.string().nullable(),
  subjectName: z.string().nullable(),
  chapterName: z.string().nullable(),
  source: z.enum(['manual', 'ai_file', 'ai_chapter']),
  createdBy: z.string().nullable(),
  createdAt: z.number(),
  /** Class tests of this school that use it. */
  usedIn: z.number(),
});
export type OwnQuestion = z.infer<typeof OwnQuestion>;

export const OwnQuestionsQuery = z.object({
  /** Words in the question text. */
  q: z.string().trim().min(2).max(100).optional(),
  subject: z.string().trim().min(1).max(200).optional(),
  chapter: z.string().trim().min(1).max(200).optional(),
  difficulty: DifficultySchema.optional(),
  limit: z.coerce.number<number>().int().min(1).max(50).default(20),
  offset: z.coerce.number<number>().int().min(0).max(100_000).default(0),
});

export const OwnQuestionsResponse = z.object({
  questions: z.array(OwnQuestion),
  /** Questions matching the filters, across all pages. */
  total: z.number(),
  /** Subject and chapter names the school's own questions use, for the filters. */
  subjects: z.array(z.string()),
  chapters: z.array(z.object({ name: z.string(), subjectName: z.string().nullable() })),
});

export const OwnQuestionBody = z
  .strictObject({
    questionText: z.string().trim().min(1).max(20_000),
    options: z.array(z.string().trim().min(1).max(5_000)).min(2).max(6),
    correctIndex: z.number().int().min(0).max(5).nullable(),
    explanation: z.string().trim().max(20_000).default(''),
    difficulty: DifficultySchema.nullable().default(null),
    topicTag: Name.default(''),
    subjectName: Name.default(''),
    chapterName: Name.default(''),
  })
  .refine((b) => b.correctIndex === null || b.correctIndex < b.options.length, {
    message: 'The answer must be one of the options.',
    path: ['correctIndex'],
  });

export const OwnQuestionParams = z.object({ schoolId: Id, questionId: Id });
export const DeleteOwnQuestionQuery = z.object({
  /** Delete even when class tests use it (they lose the question). */
  force: z.stringbool().optional(),
});
export const OwnQuestionResponse = z.object({
  question: OwnQuestion,
  /** The class tests that use it. */
  tests: z.array(z.object({ id: z.string(), name: z.string() })),
});

export const AddOwnToTestBody = z.strictObject({
  questionIds: z.array(Id).min(1).max(100),
});
export const AddOwnToTestResponse = z.object({
  /** How many were added (questions already in the test are skipped). */
  added: z.number(),
  questionCount: z.number(),
});

const Ok = z.object({ ok: z.literal(true) });
const BASE = '/api/schools/:schoolId/own-questions';

export const ownQuestionRoutes = {
  ownQuestions: {
    method: 'GET',
    path: BASE,
    query: OwnQuestionsQuery,
    response: OwnQuestionsResponse,
  },
  ownQuestion: {
    method: 'GET',
    path: `${BASE}/:questionId`,
    response: OwnQuestionResponse,
  },
  createOwnQuestion: {
    method: 'POST',
    path: BASE,
    body: OwnQuestionBody,
    response: OwnQuestionResponse,
  },
  updateOwnQuestion: {
    method: 'PATCH',
    path: `${BASE}/:questionId`,
    body: OwnQuestionBody,
    response: OwnQuestionResponse,
  },
  deleteOwnQuestion: {
    method: 'DELETE',
    path: `${BASE}/:questionId`,
    query: DeleteOwnQuestionQuery,
    response: Ok,
  },
  addOwnQuestionsToTest: {
    method: 'POST',
    path: '/api/schools/:schoolId/tests/:testId/own-questions',
    body: AddOwnToTestBody,
    response: AddOwnToTestResponse,
  },
} as const satisfies Record<string, RouteSpec>;
