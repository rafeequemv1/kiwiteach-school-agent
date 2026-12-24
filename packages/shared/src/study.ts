import * as z from 'zod';
import { TEST_KINDS } from './admin-usage';
import type { RouteSpec } from './contract';

/** The student's home: the tests on offer for an exam, and their own results (decision 0031). */

/** Exams with tests to take, by exams.slug. */
export const STUDY_EXAMS = ['neet', 'iiser-iat'] as const;
export const StudyExam = z.enum(STUDY_EXAMS);
export type StudyExam = z.infer<typeof StudyExam>;

/**
 * The next exam day of each. `official`: the exam's own body has announced it.
 * Sources and wording: /iiser/exam-date (www.iiseradmission.in) and
 * /neet/exam-date (NTA's usual schedule, not notified yet). Update both together.
 */
export const EXAM_DAYS: Record<StudyExam, { date: string; official: boolean; page: string }> = {
  neet: { date: '2027-05-02', official: false, page: '/neet/exam-date' },
  'iiser-iat': { date: '2027-06-06', official: true, page: '/iiser/exam-date' },
};

/** The most attempts sent: the newest ones. */
export const STUDY_ATTEMPTS = 500;

export const StudyAttempt = z.object({
  id: z.string(),
  exam: z.string(),
  kind: z.enum(TEST_KINDS),
  /** A past paper's year, or a test's slug or id. */
  key: z.string(),
  title: z.string(),
  questionCount: z.number(),
  correct: z.number().nullable(),
  wrong: z.number().nullable(),
  score: z.number().nullable(),
  maxScore: z.number().nullable(),
  durationSeconds: z.number().nullable(),
  startedAt: z.number(),
  /** Null when the test was left without submitting. */
  submittedAt: z.number().nullable(),
});
export type StudyAttempt = z.infer<typeof StudyAttempt>;

export const StudyProgress = z.object({
  /** The exams they said they prepare for (onboarding ids), and the year; null: not sure. */
  exams: z.array(z.string()),
  targetYear: z.number().nullable(),
  /** Newest first. */
  attempts: z.array(StudyAttempt),
});
export type StudyProgress = z.infer<typeof StudyProgress>;

const Test = {
  slug: z.string(),
  title: z.string(),
  questionCount: z.number(),
  minutes: z.number(),
};

export const StudyCatalog = z.object({
  exam: StudyExam,
  /** Newest first. A year can have more than one paper (a re-exam). */
  papers: z.array(z.object({ year: z.number(), papers: z.number(), questionCount: z.number() })),
  mocks: z.array(z.object({ ...Test, pdf: z.string().nullable() })),
  subjectTests: z.array(z.object({ ...Test, subject: z.string() })),
  chapterTests: z.array(
    z.object({
      ...Test,
      subject: z.string(),
      /** The chapter's name alone. */
      name: z.string(),
      classLevel: z.union([z.literal(11), z.literal(12)]),
    }),
  ),
});
export type StudyCatalog = z.infer<typeof StudyCatalog>;

export const StudyExamParams = z.object({ exam: StudyExam });

export const studyRoutes = {
  studyProgress: { method: 'GET', path: '/api/me/study', response: StudyProgress },
  studyCatalog: { method: 'GET', path: '/api/me/study/:exam', response: StudyCatalog },
} as const satisfies Record<string, RouteSpec>;
