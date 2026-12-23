import * as z from 'zod';
import type { RouteSpec } from './contract';
import {
  BankQuestion,
  DifficultySchema,
  QUESTION_VISUALS,
  QuestionKindSchema,
} from './question-bank';

/**
 * The operators' question table (Admin > Libraries > Question table): every
 * bank question of a collection, or those whose chapter is gone, with
 * server-side paging, search and "gap" filters for what a question lacks.
 * Editing goes through adminEditQuestion (review-admin.ts); a figure is
 * replaced by sending the image to ADMIN_FIGURE_PATH.
 */

export const QUESTION_GAPS = [
  'explanation',
  'difficulty',
  'topic',
  'chapter',
  'figure',
  'answer',
  'rating',
  'time',
] as const;
export type QuestionGap = (typeof QUESTION_GAPS)[number];
const GapSchema = z.enum(QUESTION_GAPS);

/** `gaps=explanation,topic`: questions missing every one of these. */
const GapList = z
  .string()
  .max(200)
  .transform((s) => s.split(',').filter(Boolean))
  .pipe(z.array(GapSchema).max(QUESTION_GAPS.length));

export const QuestionTableQuery = z.object({
  /** Required unless the "chapter" gap is asked for (those questions have no collection). */
  collectionId: z.string().min(1).max(64).optional(),
  chapterId: z.string().min(1).max(64).optional(),
  subject: z.string().trim().min(1).max(200).optional(),
  difficulty: DifficultySchema.optional(),
  kind: QuestionKindSchema.optional(),
  visual: z.enum(QUESTION_VISUALS).optional(),
  /** Words in the question text, or a question id. */
  q: z.string().trim().min(2).max(100).optional(),
  gaps: GapList.optional(),
  /** Retired questions are left out unless asked for. */
  retired: z.stringbool().optional(),
  page: z.coerce.number<number>().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number<number>().int().min(10).max(100).default(25),
});

export const QuestionTableRow = z.object({
  question: BankQuestion,
  chapterName: z.string().nullable(),
  subjectName: z.string().nullable(),
  className: z.string().nullable(),
  /** The chapter the question pointed at no longer exists (or it never had one). */
  orphan: z.boolean(),
  /** The chapter name stored on the question itself (kept from the old app). */
  storedChapterName: z.string().nullable(),
  storedSubjectName: z.string().nullable(),
  timeToSolve: z.number().nullable(),
  qualityRating: z.number().nullable(),
  sourceFigureUrl: z.string().nullable(),
  studentBatch: z.string(),
  retired: z.boolean(),
  createdAt: z.string(),
});
export type QuestionTableRow = z.infer<typeof QuestionTableRow>;

export const QuestionTableResponse = z.object({
  rows: z.array(QuestionTableRow),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

export const QuestionTableParams = z.object({ questionId: z.string().min(1).max(64) });
export const QuestionTableRowResponse = z.object({ row: QuestionTableRow });

/** A figure sent as the request body: PNG, JPEG or WebP, at most 3 MB. */
export const ADMIN_FIGURE_PATH = '/api/admin/questions/:questionId/figure';
export const FIGURE_MAX_BYTES = 3 * 1024 * 1024;
export const FIGURE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

export const questionTableRoutes = {
  questionTable: {
    method: 'GET',
    path: '/api/admin/question-table',
    query: QuestionTableQuery,
    response: QuestionTableResponse,
  },
  questionTableRow: {
    method: 'GET',
    path: '/api/admin/question-table/:questionId',
    response: QuestionTableRowResponse,
  },
  removeQuestionFigure: {
    method: 'DELETE',
    path: ADMIN_FIGURE_PATH,
    response: QuestionTableRowResponse,
  },
} as const satisfies Record<string, RouteSpec>;
