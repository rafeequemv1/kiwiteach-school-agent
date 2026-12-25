import { isWideKind, type QuestionCorrection, questionKind, stemHash } from '@kiwiteach/shared';
import { sql } from 'kysely';
import type * as z from 'zod';
import { ApiError } from '../errors';
import { type StoreQuestionRow, storeChanges } from './bank-store';
import { storedOptions } from './question-store';

/**
 * Columns of `questions` to write for a correction (decision 0028). `current`
 * is the stored options, answer and images, used to check the answer when the
 * options stay as they are and to keep option pictures and matching pairs.
 */
export function questionUpdate(
  fix: z.output<typeof QuestionCorrection>,
  difficulty: 'Easy' | 'Medium' | 'Hard' | undefined,
  current: Pick<StoreQuestionRow, 'question_type' | 'options' | 'answer' | 'images'>,
) {
  const stored = storedOptions(current.options).length;
  const optionCount = fix.options?.length ?? stored;
  // A correction holds one right option: it must not replace a number or several options.
  if (
    isWideKind(questionKind(current.question_type)) &&
    (fix.correctIndex !== undefined || optionCount !== stored)
  ) {
    throw new ApiError(
      409,
      'answer_not_editable',
      'The answer and the number of options of this question cannot be changed here.',
    );
  }
  if (fix.correctIndex !== undefined && fix.correctIndex >= optionCount) {
    throw new ApiError(400, 'invalid_input', 'The answer must be one of the options.', {
      details: { correctIndex: ['Pick one of the options.'] },
    });
  }
  const set = storeChanges(
    {
      ...(fix.questionText !== undefined ? { questionText: fix.questionText } : {}),
      ...(fix.options !== undefined ? { options: fix.options } : {}),
      ...(fix.correctIndex !== undefined ? { correctIndex: fix.correctIndex } : {}),
      ...(fix.explanation !== undefined ? { explanation: fix.explanation || null } : {}),
      ...(difficulty !== undefined ? { difficulty } : {}),
    },
    current,
  );
  return {
    ...set,
    ...(fix.questionText !== undefined
      ? { meta: sql<string>`json_set(meta, '$.stem_hash', ${stemHash(fix.questionText)})` }
      : {}),
  };
}
