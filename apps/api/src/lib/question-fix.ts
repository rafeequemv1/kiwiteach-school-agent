import { type QuestionCorrection, stemHash } from '@kiwiteach/shared';
import type * as z from 'zod';
import { ApiError } from '../errors';

/**
 * Columns to write for a correction to a bank question. `currentOptions` is
 * the stored options JSON, used to check the answer when options stay as they are.
 */
export function questionUpdate(
  fix: z.output<typeof QuestionCorrection>,
  difficulty: 'Easy' | 'Medium' | 'Hard' | undefined,
  currentOptions: string | null,
) {
  const optionCount =
    fix.options?.length ?? (JSON.parse(currentOptions ?? '[]') as unknown[]).length;
  if (fix.correctIndex !== undefined && fix.correctIndex >= optionCount) {
    throw new ApiError(400, 'invalid_input', 'The answer must be one of the options.', {
      details: { correctIndex: ['Pick one of the options.'] },
    });
  }
  return {
    ...(fix.questionText !== undefined
      ? { question_text: fix.questionText, stem_hash: stemHash(fix.questionText) }
      : {}),
    ...(fix.options !== undefined ? { options: JSON.stringify(fix.options) } : {}),
    ...(fix.correctIndex !== undefined ? { correct_index: fix.correctIndex } : {}),
    ...(fix.explanation !== undefined ? { explanation: fix.explanation || null } : {}),
    ...(difficulty !== undefined ? { difficulty } : {}),
  };
}
