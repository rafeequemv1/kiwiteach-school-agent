import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * What one question bank (collection) holds, for Admin > Question DB: counts
 * per chapter, source, style, difficulty and past-paper year. Retired
 * questions are not counted.
 */

const Count = z.number();

export const QuestionStatsChapter = z.object({
  id: z.string(),
  name: z.string(),
  subjectName: z.string().nullable(),
  className: z.string().nullable(),
  /** The exam's syllabus no longer has this chapter. */
  removed: z.boolean(),
  live: Count,
  review: Count,
  text: Count,
  figure: Count,
  options: Count,
  easy: Count,
  medium: Count,
  hard: Count,
  unrated: Count,
  /** By source: pyq, import, kiwiteach, ai, reference. */
  sources: z.record(z.string(), Count),
  /** By style: mcq, assertion, matching, statements, other. */
  kinds: z.record(z.string(), Count),
});
export type QuestionStatsChapter = z.infer<typeof QuestionStatsChapter>;

export const QuestionStatsQuery = z.object({
  /** Defaults to the bank with the most questions. */
  collectionId: z.string().min(1).max(64).optional(),
});

export const QuestionStatsResponse = z.object({
  collections: z.array(z.object({ id: z.string(), name: z.string(), count: Count })),
  /** Every bank together: questions ready to use, and private drafts no one can use yet. */
  all: z.object({ live: Count, drafts: Count }),
  collectionId: z.string().nullable(),
  chapters: z.array(QuestionStatsChapter),
  /** Past-paper questions per year and subject. */
  years: z.array(z.object({ year: z.number(), subjectName: z.string().nullable(), count: Count })),
});
export type QuestionStatsResponse = z.infer<typeof QuestionStatsResponse>;

export const questionStatsRoutes = {
  questionStats: {
    method: 'GET',
    path: '/api/admin/question-stats',
    query: QuestionStatsQuery,
    response: QuestionStatsResponse,
  },
} as const satisfies Record<string, RouteSpec>;
