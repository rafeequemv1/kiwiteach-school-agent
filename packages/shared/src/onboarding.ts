import * as z from 'zod';
import type { RouteSpec } from './contract';

/** The questions asked once after signing up, and Admin > Onboarding, which shows the answers. */

/** The same as AccountType in contract.ts, which imports this file's routes. */
const AccountType = z.enum(['student', 'teacher']);

export const ONBOARDING_EXAMS = ['neet', 'jee', 'iiser', 'cuet', 'other'] as const;
export const ONBOARDING_CLASSES = ['8', '9', '10', '11', '12', 'repeaters'] as const;
export const ONBOARDING_SUBJECTS = [
  'physics',
  'chemistry',
  'biology',
  'mathematics',
  'other',
] as const;

/** Where a new person answers; `?return=` is where they were going. */
export const WELCOME_PATH = '/app/welcome';

/** The exam years to offer: this year's exams are over by July. */
export function examYears(now: Date): number[] {
  const first = now.getFullYear() + (now.getMonth() >= 6 ? 1 : 0);
  return [first, first + 1, first + 2];
}

const Answers = {
  /** A student's exams and the year they will sit them (null: not sure yet). */
  exams: z.array(z.enum(ONBOARDING_EXAMS)).max(ONBOARDING_EXAMS.length),
  targetYear: z.number().int().min(2026).max(2100).nullable(),
  /** What a teacher teaches. */
  classes: z.array(z.enum(ONBOARDING_CLASSES)).max(ONBOARDING_CLASSES.length),
  subjects: z.array(z.enum(ONBOARDING_SUBJECTS)).max(ONBOARDING_SUBJECTS.length),
  skipped: z.boolean(),
};

export const OnboardingBody = z
  .strictObject({
    accountType: AccountType,
    exams: Answers.exams.default([]),
    targetYear: Answers.targetYear.default(null),
    classes: Answers.classes.default([]),
    subjects: Answers.subjects.default([]),
    skipped: Answers.skipped.default(false),
  })
  .refine(
    (b) =>
      b.skipped ||
      (b.accountType === 'student'
        ? b.exams.length > 0
        : b.classes.length > 0 && b.subjects.length > 0),
    { message: 'Answer the questions or skip them.' },
  );

const Count = z.object({ id: z.string(), count: z.number() });

export const OnboardingAnswer = z.object({
  userId: z.string(),
  email: z.string(),
  displayName: z.string().nullable(),
  accountType: AccountType.nullable(),
  ...Answers,
  answeredAt: z.number(),
});
export type OnboardingAnswer = z.infer<typeof OnboardingAnswer>;

export const OnboardingReport = z.object({
  answered: z.number(),
  skipped: z.number(),
  /** Accounts that have not opened the app since the questions were added. */
  waiting: z.number(),
  students: z.number(),
  teachers: z.number(),
  exams: z.array(Count),
  /** "none" is "not sure yet". */
  years: z.array(Count),
  classes: z.array(Count),
  subjects: z.array(Count),
  /** The newest answers. */
  latest: z.array(OnboardingAnswer),
});
export type OnboardingReport = z.infer<typeof OnboardingReport>;

export const onboardingRoutes = {
  saveOnboarding: {
    method: 'POST',
    path: '/api/me/onboarding',
    body: OnboardingBody,
    response: z.object({ ok: z.literal(true) }),
  },
  onboardingReport: {
    method: 'GET',
    path: '/api/admin/onboarding',
    response: OnboardingReport,
  },
} as const satisfies Record<string, RouteSpec>;
