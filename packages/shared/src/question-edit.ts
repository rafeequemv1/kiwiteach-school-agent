import * as z from 'zod';
import { BankQuestion, DifficultySchema, ONE_OPTION_KINDS } from './question-bank';

/** KiwiTeach operators correct any bank question. */

export const QuestionCorrection = z.strictObject({
  questionText: z.string().trim().min(1).max(20_000).optional(),
  options: z.array(z.string().max(5_000)).min(2).max(6).optional(),
  correctIndex: z.number().int().min(0).max(5).optional(),
  explanation: z.string().max(20_000).optional(),
});

export const AdminQuestionParams = z.object({ questionId: z.string().min(1).max(64) });
export const AdminEditQuestionBody = QuestionCorrection.extend({
  difficulty: DifficultySchema.optional(),
  /** The question's topic (content tools); '' clears it. */
  topicTag: z.string().trim().max(200).optional(),
  /** The question's style; stored in the bank's main spelling. Only between one-option kinds. */
  questionType: z.enum(ONE_OPTION_KINDS).optional(),
  /** Move (or re-attach an orphaned question) to this chapter. */
  chapterId: z.string().min(1).max(64).optional(),
  /** Estimated seconds to solve; null clears it. */
  timeToSolve: z.number().int().min(5).max(3600).nullable().optional(),
  /** Take the figure off the question (the file stays for old papers). */
  removeFigure: z.literal(true).optional(),
});
export const AdminQuestionResponse = z.object({ question: BankQuestion });
