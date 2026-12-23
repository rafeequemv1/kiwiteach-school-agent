import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * Each exam's syllabus by year, for Admin > Syllabus: its topics, how many
 * bank questions each has, what changed since the year before, and the
 * questions that fell out of the syllabus. Retired questions are never counted.
 * Schools' own syllabus exclusions are in syllabus.ts.
 */

const Count = z.number();

export const ExamSyllabus = z.object({
  id: z.string(),
  examId: z.string(),
  examName: z.string(),
  year: z.number(),
  title: z.string(),
  isCurrent: z.boolean(),
  source: z.string(),
  sourceUrl: z.string().nullable(),
  note: z.string().nullable(),
  /** YYYY-MM-DD: last compared with the official text. */
  checkedOn: z.string().nullable(),
  topics: Count,
  /** The exam's questions with at least one topic, of any year. */
  mapped: Count,
  unmapped: Count,
});
export type ExamSyllabus = z.infer<typeof ExamSyllabus>;

const Topic = z.object({
  id: z.string(),
  code: z.string(),
  subject: z.string(),
  unit: z.string(),
  title: z.string(),
  /** A question with two topics counts in both. */
  questions: Count,
});

export const ExamSyllabusTopic = Topic.omit({ subject: true, unit: true }).extend({
  detail: z.string().nullable(),
  chapterName: z.string().nullable(),
  /** "ncert": an NCERT section heading, not the official syllabus's words. */
  origin: z.enum(['official', 'ncert']),
  /** Past-paper questions among `questions`. */
  pyq: Count,
});
export type ExamSyllabusTopic = z.infer<typeof ExamSyllabusTopic>;

export const ChangedTopic = Topic;
export type ChangedTopic = z.infer<typeof ChangedTopic>;

export const SyllabusSubject = z.object({
  name: z.string(),
  units: z.array(z.object({ name: z.string(), topics: z.array(ExamSyllabusTopic) })),
});
export type SyllabusSubject = z.infer<typeof SyllabusSubject>;

export const ExamSyllabusDetail = z.object({
  syllabus: ExamSyllabus,
  subjects: z.array(SyllabusSubject),
  /** Against the latest earlier year stored for the exam; null when there is none. */
  changes: z
    .object({
      sinceYear: z.number(),
      added: z.array(ChangedTopic),
      dropped: z.array(ChangedTopic),
    })
    .nullable(),
  /** Mapped questions with no topic in this year. */
  outOfSyllabus: Count,
});
export type ExamSyllabusDetail = z.infer<typeof ExamSyllabusDetail>;

export const ExamSyllabusParams = z.object({ syllabusId: z.string().min(1).max(64) });

export const OutOfSyllabusQuery = z.object({
  page: z.coerce.number<number>().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number<number>().int().min(1).max(50).default(20),
});

export const OutOfSyllabusQuestion = z.object({
  id: z.string(),
  /** The start of the question text. */
  stem: z.string(),
  subject: z.string(),
  chapterName: z.string().nullable(),
  /** Its topics, the main one first. */
  topics: z.array(z.string()),
});
export type OutOfSyllabusQuestion = z.infer<typeof OutOfSyllabusQuestion>;

export const examSyllabusRoutes = {
  examSyllabuses: {
    method: 'GET',
    path: '/api/admin/exam-syllabuses',
    response: z.object({ syllabuses: z.array(ExamSyllabus) }),
  },
  examSyllabus: {
    method: 'GET',
    path: '/api/admin/exam-syllabuses/:syllabusId',
    response: ExamSyllabusDetail,
  },
  outOfSyllabusQuestions: {
    method: 'GET',
    path: '/api/admin/exam-syllabuses/:syllabusId/out-of-syllabus',
    query: OutOfSyllabusQuery,
    response: z.object({
      rows: z.array(OutOfSyllabusQuestion),
      total: Count,
      page: z.number(),
      pageSize: z.number(),
    }),
  },
} as const satisfies Record<string, RouteSpec>;
