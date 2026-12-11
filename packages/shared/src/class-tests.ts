import * as z from 'zod';
import type { RouteSpec } from './contract';
import { BankQuestion, DifficultySchema } from './question-bank';

/**
 * Teachers' reports on bank questions, and class tests: question papers a
 * school builds from the bank, previews, prints with an answer key, and edits.
 */

export const FLAG_REASONS = ['out_of_syllabus', 'incorrect_figure'] as const;
export const FlagReasonSchema = z.enum(FLAG_REASONS);
export type FlagReason = z.infer<typeof FlagReasonSchema>;

const Id = z.string().min(1).max(64);
const Ok = z.object({ ok: z.literal(true) });

export const ReportQuestionBody = z.strictObject({ questionId: Id, reason: FlagReasonSchema });
export const ReportParams = z.object({
  schoolId: z.uuid(),
  questionId: Id,
  reason: FlagReasonSchema,
});

/** Reports for operators: one row per reported question. */
export const QuestionReport = z.object({
  question: BankQuestion,
  chapterName: z.string().nullable(),
  reasons: z.array(FlagReasonSchema),
  schools: z.array(z.string()),
  firstReportedAt: z.number(),
});
export const QuestionReportsResponse = z.object({ reports: z.array(QuestionReport) });
export const AdminReportParams = z.object({ questionId: Id });

// Class tests

export const TestChapterPick = z.strictObject({
  chapterId: Id,
  count: z.number().int().min(1).max(100),
  /** Only this difficulty; any when left out. */
  difficulty: DifficultySchema.optional(),
});

export const CreateTestBody = z.strictObject({
  name: z.string().trim().min(1).max(200),
  chapters: z.array(TestChapterPick).min(1).max(40),
  /** The class it is for: that class's syllabus exclusions apply too. */
  classId: z.uuid().optional(),
});

export const TestParams = z.object({ schoolId: z.uuid(), testId: z.uuid() });
export const TestQuestionParams = TestParams.extend({ questionId: Id });

export const ClassTestSummary = z.object({
  id: z.string(),
  name: z.string(),
  questionCount: z.number(),
  createdBy: z.string().nullable(),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export const ClassTestsResponse = z.object({ tests: z.array(ClassTestSummary) });

export const TestQuestion = BankQuestion.extend({ chapterName: z.string().nullable() });
export const ClassTest = ClassTestSummary.extend({ questions: z.array(TestQuestion) });
export const ClassTestResponse = z.object({
  test: ClassTest,
  /** Chapters that had fewer questions than asked for: chapter name and how many were found. */
  shortfalls: z.array(z.object({ chapterName: z.string(), wanted: z.number(), found: z.number() })),
});

export const RenameTestBody = z.strictObject({ name: z.string().trim().min(1).max(200) });

export const classTestRoutes = {
  reportQuestion: {
    method: 'POST',
    path: '/api/schools/:schoolId/question-bank/reports',
    body: ReportQuestionBody,
    response: Ok,
  },
  unreportQuestion: {
    method: 'DELETE',
    path: '/api/schools/:schoolId/question-bank/reports/:questionId/:reason',
    response: Ok,
  },
  questionReports: {
    method: 'GET',
    path: '/api/admin/question-reports',
    response: QuestionReportsResponse,
  },
  dismissReports: {
    method: 'DELETE',
    path: '/api/admin/question-reports/:questionId',
    response: Ok,
  },
  classTests: {
    method: 'GET',
    path: '/api/schools/:schoolId/tests',
    response: ClassTestsResponse,
  },
  createTest: {
    method: 'POST',
    path: '/api/schools/:schoolId/tests',
    body: CreateTestBody,
    response: ClassTestResponse,
  },
  classTest: {
    method: 'GET',
    path: '/api/schools/:schoolId/tests/:testId',
    response: ClassTestResponse,
  },
  renameTest: {
    method: 'PATCH',
    path: '/api/schools/:schoolId/tests/:testId',
    body: RenameTestBody,
    response: ClassTestResponse,
  },
  deleteTest: {
    method: 'DELETE',
    path: '/api/schools/:schoolId/tests/:testId',
    response: Ok,
  },
  replaceTestQuestion: {
    method: 'POST',
    path: '/api/schools/:schoolId/tests/:testId/questions/:questionId/replace',
    response: ClassTestResponse,
  },
  removeTestQuestion: {
    method: 'DELETE',
    path: '/api/schools/:schoolId/tests/:testId/questions/:questionId',
    response: ClassTestResponse,
  },
} as const satisfies Record<string, RouteSpec>;
