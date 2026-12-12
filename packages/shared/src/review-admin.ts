import * as z from 'zod';
import { BankQuestion, DifficultySchema, QuestionKindSchema } from './question-bank';
import { MyReview, QuestionCorrection, ReviewMark } from './review';

/**
 * KiwiTeach operators: resolve reviews (approve or dismiss), correct any bank
 * question, and record what reviewers have been paid.
 */

export const REVIEW_STATUSES = ['open', 'approved', 'dismissed'] as const;
export const ReviewStatusSchema = z.enum(REVIEW_STATUSES);

export const AdminReviewsQuery = z.object({
  status: z.enum([...REVIEW_STATUSES, 'all']).default('open'),
  reviewerId: z.string().min(1).max(64).optional(),
  chapterId: z.string().min(1).max(64).optional(),
  /** Only reviews that flag a problem. */
  flagged: z.stringbool().optional(),
  limit: z.coerce.number<number>().int().min(1).max(50).default(20),
  cursor: z.string().max(512).optional(),
});

export const ReviewerRef = z.object({
  id: z.string(),
  name: z.string().nullable(),
  email: z.string(),
});

export const AdminReview = MyReview.extend({ reviewer: ReviewerRef });

export const AdminReviewsResponse = z.object({
  reviews: z.array(AdminReview),
  /** Reviews matching the filters, across all pages. */
  total: z.number(),
  nextCursor: z.string().nullable(),
});

export const ResolveReviewBody = z.strictObject({ status: ReviewStatusSchema });
export const ResolveReviewResponse = z.object({ mark: ReviewMark });

export const AdminQuestionParams = z.object({ questionId: z.string().min(1).max(64) });
export const AdminEditQuestionBody = QuestionCorrection.extend({
  difficulty: DifficultySchema.optional(),
  /** The question's topic (content tools); '' clears it. */
  topicTag: z.string().trim().max(200).optional(),
  /** The question's style; stored in the bank's main spelling. */
  questionType: QuestionKindSchema.exclude(['other']).optional(),
  /** Move (or re-attach an orphaned question) to this chapter. */
  chapterId: z.string().min(1).max(64).optional(),
  /** Estimated seconds to solve; null clears it. */
  timeToSolve: z.number().int().min(5).max(3600).nullable().optional(),
  /** Take the figure off the question (the file stays for old papers). */
  removeFigure: z.literal(true).optional(),
});
export const AdminQuestionResponse = z.object({ question: BankQuestion });

export const ReviewerStats = ReviewerRef.extend({
  reviewCount: z.number(),
  openCount: z.number(),
  flaggedCount: z.number(),
  avgRating: z.number().nullable(),
  avgDurationMs: z.number().nullable(),
  lastReviewAt: z.number().nullable(),
  earnedRupees: z.number(),
  paidRupees: z.number(),
  dueRupees: z.number(),
  lastPaidAt: z.number().nullable(),
});
export const AdminReviewersResponse = z.object({ reviewers: z.array(ReviewerStats) });

export const ReviewerParams = z.object({ userId: z.string().min(1).max(64) });

export const Payout = z.object({
  id: z.string(),
  amountRupees: z.number(),
  note: z.string().nullable(),
  /** Seconds since 1970. */
  paidAt: z.number(),
  paidBy: z.string().nullable(),
});
export const PayoutsResponse = z.object({ payouts: z.array(Payout) });

export const RecordPayoutBody = z.strictObject({
  amountRupees: z.number().int().min(1).max(1_000_000),
  /** The day the money was sent (India time); today when left out. */
  paidOn: z.iso.date().optional(),
  note: z.string().trim().max(500).default(''),
  /** The old app asked for an explicit confirmation; so does the API. */
  confirm: z.literal(true),
});
export const PayoutResponse = z.object({ payout: Payout });
