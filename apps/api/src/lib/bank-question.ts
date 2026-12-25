import { type BankQuestion, isWideKind, questionKind } from '@kiwiteach/shared';
import { bankView, STORE_QUESTION_COLUMNS, type StoreQuestionRow } from './bank-store';
import { questionExtras } from './question-view';

/** The question columns the API sends, and how a stored question becomes a BankQuestion. */
export const QUESTION_COLUMNS = STORE_QUESTION_COLUMNS;

export type QuestionRow = StoreQuestionRow;

export function toBankQuestion(q: StoreQuestionRow): BankQuestion {
  const v = bankView(q);
  const kind = questionKind(v.questionType);
  return {
    id: v.id,
    chapterId: v.chapterId ?? '',
    kind,
    difficulty: v.difficulty,
    questionText: v.questionText,
    options: v.options,
    correctIndex: isWideKind(kind) ? null : v.correctIndex,
    explanation: v.explanation,
    topicTag: v.topicTag,
    figureUrl: v.figureUrl,
    stemImageUrls: v.stemImageUrls,
    optionImageUrls: v.optionImageUrls,
    figureLayout: v.figureLayout,
    columnA: v.columnA,
    columnB: v.columnB,
    ...questionExtras(q, v.options.length),
    ...(v.oldSyllabus && { oldSyllabus: true }),
  };
}
