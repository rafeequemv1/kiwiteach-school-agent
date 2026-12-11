import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * Syllabus exclusions: chapters or topics a school leaves out of question
 * selection, for the whole school or for one class. Class tests and student
 * practice skip excluded questions.
 */

const Id = z.string().min(1).max(64);
const Ok = z.object({ ok: z.literal(true) });

export const Exclusion = z.object({
  id: z.string(),
  /** Null: the whole school. */
  classId: z.string().nullable(),
  chapterId: z.string(),
  /** Null: the whole chapter. */
  topic: z.string().nullable(),
});
export type Exclusion = z.infer<typeof Exclusion>;

export const ExclusionsResponse = z.object({ exclusions: z.array(Exclusion) });

export const ExcludeBody = z.strictObject({
  classId: z.uuid().nullable(),
  chapterId: Id,
  topic: z.string().trim().min(1).max(200).nullable(),
});
export const ExclusionResponse = z.object({ exclusion: Exclusion });

export const ExclusionParams = z.object({ schoolId: z.uuid(), exclusionId: z.uuid() });
export const SyllabusChapterParams = z.object({ schoolId: z.uuid(), chapterId: Id });

export const SyllabusTopicsResponse = z.object({
  topics: z.array(z.object({ topic: z.string(), questionCount: z.number() })),
});

export const syllabusRoutes = {
  exclusions: {
    method: 'GET',
    path: '/api/schools/:schoolId/syllabus/exclusions',
    response: ExclusionsResponse,
  },
  exclude: {
    method: 'POST',
    path: '/api/schools/:schoolId/syllabus/exclusions',
    body: ExcludeBody,
    response: ExclusionResponse,
  },
  include: {
    method: 'DELETE',
    path: '/api/schools/:schoolId/syllabus/exclusions/:exclusionId',
    response: Ok,
  },
  syllabusTopics: {
    method: 'GET',
    path: '/api/schools/:schoolId/syllabus/chapters/:chapterId/topics',
    response: SyllabusTopicsResponse,
  },
} as const satisfies Record<string, RouteSpec>;
