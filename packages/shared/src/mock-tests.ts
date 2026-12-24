import * as z from 'zod';
import type { RouteSpec } from './contract';
import { ExamScore } from './online-exams';
import { BankQuestion } from './question-bank';

/**
 * Mock tests inside the app, for students: the free NEET/JEE-style mock tests
 * from the public site, taken with a timer and a palette, then reviewed with
 * the right answers and explanations. Attempts are kept in the student's
 * history (b2c_mock_test_reports, shared with the public site).
 */

export const MockAttemptSummary = ExamScore.extend({
  id: z.string(),
  submittedAt: z.string(),
});

export const MockTestSummary = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  durationMinutes: z.number(),
  questionCount: z.number(),
  marksCorrect: z.number(),
  marksWrong: z.number(),
  /** The student's latest attempt, if any. */
  lastAttempt: MockAttemptSummary.nullable(),
  attempts: z.number(),
});
export type MockTestSummary = z.infer<typeof MockTestSummary>;

export const MockCatalogResponse = z.object({
  groups: z.array(
    z.object({
      id: z.string(),
      slug: z.string(),
      name: z.string(),
      description: z.string().nullable(),
      tests: z.array(MockTestSummary),
    }),
  ),
});

export const MockTestParams = z.object({ testId: z.uuid() });
export const MockAttemptParams = z.object({ attemptId: z.uuid() });

const MockQuestion = BankQuestion.omit({ correctIndex: true, explanation: true });
export const MockPaperResponse = z.object({
  test: MockTestSummary.omit({ lastAttempt: true, attempts: true }),
  questions: z.array(MockQuestion),
});

/** Question id → chosen option index. */
export const MockSubmitBody = z.strictObject({
  answers: z.record(z.string().min(1).max(64), z.number().int().min(0).max(9)),
  durationSeconds: z
    .number()
    .int()
    .min(0)
    .max(24 * 3600),
});
export const MockSubmitResponse = z.object({ attemptId: z.string() });

export const SubjectScore = z.object({
  subject: z.string(),
  correct: z.number(),
  wrong: z.number(),
  unattempted: z.number(),
});

export const MockResultResponse = z.object({
  test: MockTestSummary.pick({ id: true, title: true, durationMinutes: true }),
  result: MockAttemptSummary.extend({ durationSeconds: z.number().nullable() }),
  subjects: z.array(SubjectScore),
  questions: z.array(BankQuestion.extend({ chosen: z.number().nullable() })),
});

export const MockHistoryResponse = z.object({
  attempts: z.array(MockAttemptSummary.extend({ testId: z.string(), title: z.string() })),
});

export const mockTestRoutes = {
  mockCatalog: { method: 'GET', path: '/api/mock-tests', response: MockCatalogResponse },
  mockHistory: { method: 'GET', path: '/api/mock-tests/attempts', response: MockHistoryResponse },
  mockResult: {
    method: 'GET',
    path: '/api/mock-tests/attempts/:attemptId',
    response: MockResultResponse,
  },
  mockPaper: { method: 'GET', path: '/api/mock-tests/:testId', response: MockPaperResponse },
  mockSubmit: {
    method: 'POST',
    path: '/api/mock-tests/:testId/attempts',
    body: MockSubmitBody,
    response: MockSubmitResponse,
  },
} as const satisfies Record<string, RouteSpec>;
