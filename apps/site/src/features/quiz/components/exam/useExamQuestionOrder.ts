import { useCallback, useMemo } from 'react';
import type { Question } from '../../types';
import { comparePaperSubjectSections } from '../../utils/paperSubjectLabel';
import {
  reorderOptionImageUrls,
  resolveExamSectionLabel,
  shuffleIndexes,
} from './examSessionUtils';

/**
 * Display order of questions and options (NEET subject order or the paper's own, shuffled per attempt in strict
 * exams) and the mapping of answers between display order and the server's order.
 */
export function useExamQuestionOrder({
  questions,
  embedded,
  enableIntegrityWarnings,
  examShuffleSeed,
  shouldShuffleExam,
}: {
  questions: Question[];
  embedded: boolean;
  enableIntegrityWarnings: boolean;
  examShuffleSeed: string;
  shouldShuffleExam: boolean;
}) {
  const { displayQuestions, questionOrder, optionOrders } = useMemo(() => {
    // Sort into NEET subject order first so section buckets stay contiguous
    // (avoids Chemistry rows landing inside a Physics nav block when order is mixed).
    // A paper with Mathematics is not NEET (the IAT): its sections stay in the paper's
    // own order, so question numbers match its PDF.
    const labels = questions.map((q) => resolveExamSectionLabel(q));
    const ownOrder = labels.includes('Mathematics');
    const sectionSortedIndexes = Array.from({ length: questions.length }, (_, idx) => idx).sort(
      (a, b) =>
        ownOrder
          ? labels.indexOf(labels[a]) - labels.indexOf(labels[b])
          : comparePaperSubjectSections(labels[a], labels[b]),
    );
    const contiguousSections: Array<{ label: string; indexes: number[] }> = [];
    sectionSortedIndexes.forEach((originalIdx) => {
      const label = labels[originalIdx];
      const last = contiguousSections[contiguousSections.length - 1];
      if (!last || last.label !== label) contiguousSections.push({ label, indexes: [originalIdx] });
      else last.indexes.push(originalIdx);
    });

    const orderedQuestionIndexes = shouldShuffleExam
      ? contiguousSections.flatMap((section, sectionIdx) => {
          const localOrder = shuffleIndexes(
            section.indexes.length,
            `${examShuffleSeed}:section:${section.label}:${sectionIdx}`,
          );
          return localOrder.map((localIdx) => section.indexes[localIdx]);
        })
      : sectionSortedIndexes;

    const optionIndexOrders = orderedQuestionIndexes.map(
      (originalQuestionIdx, displayQuestionIdx) => {
        const optionCount = questions[originalQuestionIdx]?.options?.length || 0;
        return shouldShuffleExam
          ? shuffleIndexes(
              optionCount,
              `${examShuffleSeed}:options:${originalQuestionIdx}:${displayQuestionIdx}`,
            )
          : Array.from({ length: optionCount }, (_, idx) => idx);
      },
    );

    return {
      displayQuestions: orderedQuestionIndexes.map((originalQuestionIdx, displayQuestionIdx) => {
        const original = questions[originalQuestionIdx];
        const optionOrder = optionIndexOrders[displayQuestionIdx] || [];
        const correctIndex =
          typeof original.correctIndex === 'number'
            ? optionOrder.indexOf(original.correctIndex)
            : -1;
        return {
          ...original,
          options: optionOrder.map((optionIdx) => original.options[optionIdx]),
          optionImageUrls: reorderOptionImageUrls(
            original.optionImageUrls || original.option_image_urls,
            optionOrder,
          ),
          option_image_urls: reorderOptionImageUrls(
            original.option_image_urls || original.optionImageUrls,
            optionOrder,
          ),
          optionFigurePrompts: Array.isArray(original.optionFigurePrompts)
            ? optionOrder.map((optionIdx) => original.optionFigurePrompts?.[optionIdx] || '')
            : original.optionFigurePrompts,
          correctIndex: correctIndex >= 0 ? correctIndex : original.correctIndex,
        };
      }),
      questionOrder: orderedQuestionIndexes,
      optionOrders: optionIndexOrders,
    };
  }, [embedded, enableIntegrityWarnings, examShuffleSeed, questions, shouldShuffleExam]);

  const mapDisplayAnswersToServer = useCallback(
    (displayAnswers: Record<number, number | undefined>): Record<number, number | undefined> => {
      const mapped: Record<number, number | undefined> = {};
      Object.entries(displayAnswers).forEach(([displayQuestionKey, displayOptionValue]) => {
        const displayQuestionIdx = Number(displayQuestionKey);
        const displayOptionIdx = Number(displayOptionValue);
        if (!Number.isInteger(displayQuestionIdx) || !Number.isInteger(displayOptionIdx)) return;
        const originalQuestionIdx = questionOrder[displayQuestionIdx];
        const originalOptionIdx = optionOrders[displayQuestionIdx]?.[displayOptionIdx];
        if (originalQuestionIdx === undefined || originalOptionIdx === undefined) return;
        mapped[originalQuestionIdx] = originalOptionIdx;
      });
      return mapped;
    },
    [optionOrders, questionOrder],
  );

  const mapServerAnswersToDisplay = useCallback(
    (serverAnswers?: Record<number, number>): Record<number, number> => {
      if (!serverAnswers) return {};
      const mapped: Record<number, number> = {};
      questionOrder.forEach((originalQuestionIdx, displayQuestionIdx) => {
        const originalOptionIdx = serverAnswers[originalQuestionIdx];
        if (originalOptionIdx === undefined) return;
        const displayOptionIdx = optionOrders[displayQuestionIdx]?.indexOf(originalOptionIdx) ?? -1;
        if (displayOptionIdx >= 0) mapped[displayQuestionIdx] = displayOptionIdx;
      });
      return mapped;
    },
    [optionOrders, questionOrder],
  );

  return {
    displayQuestions,
    questionOrder,
    optionOrders,
    mapDisplayAnswersToServer,
    mapServerAnswersToDisplay,
  };
}
