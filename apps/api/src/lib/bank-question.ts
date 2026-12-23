import { type QuestionKind, questionKind } from '@kiwiteach/shared';
import { bankView, STORE_QUESTION_COLUMNS, type StoreQuestionRow } from './bank-store';

/** The question columns the API sends, and how a stored question becomes a BankQuestion. */
export const QUESTION_COLUMNS = STORE_QUESTION_COLUMNS;

export type QuestionRow = StoreQuestionRow;

export function toBankQuestion(q: StoreQuestionRow) {
  const v = bankView(q);
  return {
    id: v.id,
    chapterId: v.chapterId ?? '',
    kind: questionKind(v.questionType) satisfies QuestionKind,
    difficulty: v.difficulty,
    questionText: v.questionText,
    options: v.options,
    correctIndex: v.correctIndex,
    explanation: v.explanation,
    topicTag: v.topicTag,
    figureUrl: v.figureUrl,
    stemImageUrls: v.stemImageUrls,
    optionImageUrls: v.optionImageUrls,
    figureLayout: v.figureLayout,
    columnA: v.columnA,
    columnB: v.columnB,
    ...(v.oldSyllabus && { oldSyllabus: true }),
  };
}
