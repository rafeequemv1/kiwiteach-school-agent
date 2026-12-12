import * as z from 'zod';
import type { RouteSpec } from './contract';
import {
  BankQuestion,
  DifficultySchema,
  QuestionKindSchema,
  StudentBatchSchema,
} from './question-bank';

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

export const TEST_STATUSES = ['draft', 'ready', 'scheduled', 'done'] as const;
export const TestStatusSchema = z.enum(TEST_STATUSES);
export type TestStatus = z.infer<typeof TestStatusSchema>;

/** The bank's question styles a paper can mix (QUESTION_KINDS without 'other'). */
export const STYLE_KINDS = ['mcq', 'assertion', 'matching', 'statements'] as const;
const Count = z.number().int().min(0).max(100);
export const DifficultyMix = z.partialRecord(DifficultySchema, Count);
export const StyleMix = z.partialRecord(QuestionKindSchema.exclude(['other']), Count);
export type DifficultyMix = z.infer<typeof DifficultyMix>;
export type StyleMix = z.infer<typeof StyleMix>;

const sum = (mix: Record<string, number | undefined> | undefined) =>
  Object.values(mix ?? {}).reduce<number>((a, b) => a + (b ?? 0), 0);

export const TestChapterPick = z
  .strictObject({
    chapterId: Id,
    count: z.number().int().min(1).max(100),
    /** Only this difficulty; any when left out. */
    difficulty: DifficultySchema.optional(),
    /** Only questions with these topic tags; any topic when left out. */
    topics: z.array(z.string().min(1).max(200)).max(50).optional(),
    /** How many of each difficulty; the rest may be any. */
    difficultyMix: DifficultyMix.optional(),
    /** How many of each question style; the rest may be any. */
    styleMix: StyleMix.optional(),
    /** How many questions with a figure (the rest without one). */
    figureCount: Count.optional(),
  })
  .refine((p) => sum(p.difficultyMix) <= p.count && sum(p.styleMix) <= p.count, {
    message: 'A mix cannot ask for more questions than the chapter count.',
    path: ['count'],
  })
  .refine((p) => (p.figureCount ?? 0) <= p.count, {
    message: 'More figure questions than the chapter count.',
    path: ['figureCount'],
  });
export type TestChapterPick = z.infer<typeof TestChapterPick>;

/** YYYY-MM-DD, a calendar day. */
export const DaySchema = z.iso.date();

export const CreateTestBody = z
  .strictObject({
    name: z.string().trim().min(1).max(200),
    chapters: z.array(TestChapterPick).max(120).default([]),
    /** Questions picked by hand, placed first. */
    questionIds: z.array(Id).max(300).default([]),
    folderId: z.uuid().nullable().optional(),
    status: TestStatusSchema.optional(),
    scheduledOn: DaySchema.nullable().optional(),
    classIds: z.array(z.uuid()).max(50).optional(),
    /** The class it is for: that class's syllabus exclusions apply too. */
    classId: z.uuid().optional(),
    /** Skip questions the school used in the last so many days (picked questions only). */
    avoidUsedDays: z.number().int().min(1).max(3650).optional(),
    /** Only the repeater or regular (+1/+2) batch's questions (picked questions only). */
    studentBatch: StudentBatchSchema.optional(),
  })
  .refine((b) => b.chapters.length + b.questionIds.length > 0, {
    message: 'Pick chapters or questions.',
    path: ['chapters'],
  });

export const TestParams = z.object({ schoolId: z.uuid(), testId: z.uuid() });
export const TestQuestionParams = TestParams.extend({ questionId: Id });

/**
 * A multiple-choice paper (bank and own questions), or a written paper: short
 * and long answer questions owned by the test (written-tests.ts).
 */
export const PAPER_KINDS = ['mcq', 'written'] as const;
export const PaperKindSchema = z.enum(PAPER_KINDS);
export type PaperKind = z.infer<typeof PaperKindSchema>;

/** One question of a written paper: no options, its marks, section and marking scheme. */
export const WrittenTestQuestion = z.object({
  id: z.string(),
  /** The section heading it prints under ("Section A"), or null. */
  section: z.string().nullable(),
  text: z.string(),
  marks: z.number().nullable(),
  /** The marking scheme: the points marks are given for. */
  answer: z.string().nullable(),
});
export type WrittenTestQuestion = z.infer<typeof WrittenTestQuestion>;

export const ClassTestSummary = z.object({
  id: z.string(),
  name: z.string(),
  paperKind: PaperKindSchema.default('mcq'),
  questionCount: z.number(),
  createdBy: z.string().nullable(),
  createdAt: z.number(),
  updatedAt: z.number(),
  folderId: z.string().nullable(),
  status: TestStatusSchema,
  scheduledOn: z.string().nullable(),
  classIds: z.array(z.string()),
});
export const ClassTestsResponse = z.object({ tests: z.array(ClassTestSummary) });

export const TestQuestion = BankQuestion.extend({ chapterName: z.string().nullable() });
export const ClassTest = ClassTestSummary.extend({
  /** A multiple-choice paper's questions; empty for a written paper. */
  questions: z.array(TestQuestion),
  /** A written paper's questions, in order; empty for a multiple-choice paper. */
  written: z.array(WrittenTestQuestion).default([]),
  /** A written paper's subject, for its header. */
  subject: z.string().nullable().default(null),
});
export const ClassTestResponse = z.object({
  test: ClassTest,
  /** Chapters that had fewer questions than asked for: chapter name and how many were found. */
  shortfalls: z.array(z.object({ chapterName: z.string(), wanted: z.number(), found: z.number() })),
});

/** Change a test's name, status, date, folder or classes; at least one. */
export const UpdateTestBody = z
  .strictObject({
    name: z.string().trim().min(1).max(200).optional(),
    status: TestStatusSchema.optional(),
    scheduledOn: DaySchema.nullable().optional(),
    folderId: z.uuid().nullable().optional(),
    classIds: z.array(z.uuid()).max(50).optional(),
  })
  .refine((b) => Object.keys(b).length > 0, { message: 'Nothing to change.' });
/** The old name of UpdateTestBody, when it only renamed. */
export const RenameTestBody = UpdateTestBody;

/** Replace options: the old paper's replace menu (same difficulty and style by default). */
export const ReplaceQuery = z.object({
  /** A difficulty, or "any"; the question's own when left out. */
  difficulty: z.union([DifficultySchema, z.literal('any')]).optional(),
  /** A style, or "any"; the question's own when left out. */
  kind: z.union([QuestionKindSchema.exclude(['other']), z.literal('any')]).optional(),
  /** Only questions with the same topic tag. */
  sameTopic: z.stringbool().optional(),
});

/** The test's questions, in order: reorder, add picked questions, undo and redo. */
export const SetTestQuestionsBody = z.strictObject({
  questionIds: z
    .array(Id)
    .max(300)
    .refine((ids) => new Set(ids).size === ids.length, {
      message: 'A question can be in a test once.',
    }),
});

export const MoveTestsBody = z.strictObject({
  testIds: z.array(z.uuid()).min(1).max(200),
  folderId: z.uuid().nullable(),
});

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
    body: UpdateTestBody,
    response: ClassTestResponse,
  },
  duplicateTest: {
    method: 'POST',
    path: '/api/schools/:schoolId/tests/:testId/duplicate',
    response: ClassTestResponse,
  },
  moveTests: {
    method: 'POST',
    path: '/api/schools/:schoolId/tests-move',
    body: MoveTestsBody,
    response: Ok,
  },
  setTestQuestions: {
    method: 'POST',
    path: '/api/schools/:schoolId/tests/:testId/questions',
    body: SetTestQuestionsBody,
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
    query: ReplaceQuery,
    response: ClassTestResponse,
  },
  removeTestQuestion: {
    method: 'DELETE',
    path: '/api/schools/:schoolId/tests/:testId/questions/:questionId',
    response: ClassTestResponse,
  },
} as const satisfies Record<string, RouteSpec>;
