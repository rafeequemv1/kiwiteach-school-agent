import type { Answers, PaperQuestion, ReviewQuestion } from '@kiwiteach/shared';
import { type Marking, markOne } from './grade';
import { inShownOrder, type OptionOrders, shownAnswer, shownIndex, shownSet } from './option-order';
import type { StoredKey } from './paper-store';

/**
 * A student's review of an attempt. Stored answers and the key use the
 * published option order; both show in the order this attempt saw. Without a
 * key (the exam has not closed for everyone) nothing about the right answers
 * is sent: no answer, marks, explanation or its diagram.
 */
export function reviewQuestions(
  paper: readonly PaperQuestion[],
  key: StoredKey | null,
  answers: Answers,
  orders: OptionOrders,
  marking: Marking,
): ReviewQuestion[] {
  return paper.map((q) => {
    const order = orders[q.id];
    const given = answers[q.id];
    const entry = key?.answers[q.id];
    const figure = key?.explanationFigures?.[q.id];
    const wide = entry !== undefined && typeof entry !== 'number';
    return {
      ...inShownOrder(q, order),
      correctIndex: typeof entry === 'number' ? shownIndex(order, entry) : null,
      ...(wide &&
        ('options' in entry
          ? { acceptedOptions: entry.options.map((set) => shownSet(order, set)) }
          : { acceptedNumbers: entry.numbers })),
      ...(wide && { outcome: outcome(markOne(entry, given, marking)) }),
      explanation: key?.explanations[q.id] ?? null,
      ...(figure && { explanationFigure: figure }),
      topicTag: null,
      chosen: given === undefined ? null : shownAnswer(order, given),
    };
  });
}

function outcome({ state, marks }: ReturnType<typeof markOne>) {
  // 'given' belongs to past papers; an exam's own questions are never that.
  return { state: state === 'given' ? ('skipped' as const) : state, marks };
}
