import * as z from 'zod';
import { BankChapter, BankCollection, BankQuestion, DifficultySchema } from './question-bank';

/**
 * Question review, as in the old app's reviewer workspace: one review per
 * question, a 1-5 rating and a difficulty are required, and a review takes at
 * least 5 seconds of active time. Reviewers earn ₹500 for every 300 reviews.
 */

export const PLATFORM_ROLES = ['reviewer', 'operator'] as const;
export const PlatformRoleSchema = z.enum(PLATFORM_ROLES);
export type PlatformRole = z.infer<typeof PlatformRoleSchema>;

export const REVIEW_MIN_MS = 5_000;
export const REVIEW_PAY = { rupees: 500, reviews: 300 } as const;

/** Rupees earned for a number of reviews, pro rata as the old app paid (₹500 per 300). */
export function reviewEarnings(reviews: number): number {
  return Math.floor((Math.max(0, Math.floor(reviews)) * REVIEW_PAY.rupees) / REVIEW_PAY.reviews);
}

/** What a reviewer can flag, in the old form's order. */
export const REVIEW_FLAGS = [
  'outOfSyllabus',
  'wrongAnswerKey',
  'choicesIssue',
  'latexIssue',
  'figureIssue',
  'wrong',
] as const;
export type ReviewFlag = (typeof REVIEW_FLAGS)[number];

/** Quick notes, stored in `notes` as comma-separated tags (as before). */
export const REVIEW_NOTE_CHIPS = [
  'Top quality',
  'Confusing',
  'Out of exam style',
  'Tough English',
  'Feels AI generated',
  'Ambiguous',
  'Too easy',
  'Too hard',
  'Good distractors',
] as const;

const Flags = z.object(
  Object.fromEntries(REVIEW_FLAGS.map((f) => [f, z.boolean()])) as Record<ReviewFlag, z.ZodBoolean>,
);

export const ReviewChapter = BankChapter.extend({
  reviewedCount: z.number(),
  myCount: z.number(),
});

export const ReviewChaptersResponse = z.object({
  collections: z.array(BankCollection),
  chapters: z.array(ReviewChapter),
  myReviewCount: z.number(),
  /** Rupees KiwiTeach has recorded as paid to this reviewer. */
  myPaidRupees: z.number(),
});

export const ReviewQueueQuery = z.object({
  chapterId: z.string().min(1).max(64),
  limit: z.coerce.number<number>().int().min(1).max(20).default(10),
  /** Skip past questions the reviewer passed over. */
  cursor: z.string().max(512).optional(),
});

export const ReviewQueueResponse = z.object({
  questions: z.array(BankQuestion),
  remaining: z.number(),
  nextCursor: z.string().nullable(),
});

export const ReviewMarkBody = z.strictObject({
  flags: Flags,
  notes: z.string().trim().max(2000).default(''),
  qualityRating: z.number().int().min(1).max(5),
  difficulty: DifficultySchema,
});

export const SubmitReviewBody = ReviewMarkBody.extend({
  questionId: z.string().min(1).max(64),
  /** When the question was shown, in ms since 1970, and the active time spent on it. */
  startedAt: z.number().int().positive(),
  durationMs: z
    .number()
    .int()
    .min(REVIEW_MIN_MS)
    .max(4 * 60 * 60 * 1000),
});

/** Corrections a reviewer may make to a question they reviewed. */
export const QuestionCorrection = z.strictObject({
  questionText: z.string().trim().min(1).max(20_000).optional(),
  options: z.array(z.string().max(5_000)).min(2).max(6).optional(),
  correctIndex: z.number().int().min(0).max(5).optional(),
  explanation: z.string().max(20_000).optional(),
});

export const EditReviewBody = ReviewMarkBody.partial().extend({
  question: QuestionCorrection.optional(),
});

export const ReviewMark = z.object({
  id: z.string(),
  questionId: z.string(),
  flags: Flags,
  looksGood: z.boolean(),
  notes: z.string(),
  qualityRating: z.number().nullable(),
  difficulty: z.string().nullable(),
  durationMs: z.number().nullable(),
  status: z.enum(['open', 'approved', 'dismissed']),
  createdAt: z.number(),
});
export type ReviewMark = z.infer<typeof ReviewMark>;

export const ReviewIdParams = z.object({ markId: z.string().min(1).max(64) });

export const MyReviewsQuery = z.object({
  chapterId: z.string().min(1).max(64).optional(),
  limit: z.coerce.number<number>().int().min(1).max(50).default(20),
  cursor: z.string().max(512).optional(),
});

export const MyReview = z.object({
  mark: ReviewMark,
  question: BankQuestion,
  chapterName: z.string().nullable(),
});

export const MyReviewsResponse = z.object({
  reviews: z.array(MyReview),
  nextCursor: z.string().nullable(),
});

export const ReviewMarkResponse = z.object({ mark: ReviewMark });
