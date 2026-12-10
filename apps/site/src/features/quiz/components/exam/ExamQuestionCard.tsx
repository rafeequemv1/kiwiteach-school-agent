import { Check as CheckIcon, Map as MapIcon } from 'lucide-react';
import { type Dispatch, type SetStateAction, useMemo } from 'react';
import { parsePseudoLatexAndMathAllowTables } from '../../../../utils/latexParser';
import {
  isMatchingQuestionType,
  matchingCellHasLeadingLabel,
  matchingColARowLabel,
  matchingColBRowLabel,
  resolveMatchingPaperColumns,
} from '../../../../utils/matchingPaperColumns';
import { hasOptionImageUrls, optionImageUrlsAt } from '../../../../utils/optionImageUrls';
import {
  figureGridClassName,
  resolveFigureGridKind,
  resolveFigureLayout,
  resolveStemImageSlotsForDisplay,
} from '../../../../utils/questionFigures';
import { renderWithSmiles } from '../../../../utils/smilesRenderer';
import type { Question } from '../../types';
import { QuestionFigureGrid } from '../QuestionFigureGrid';
import { alpha, resolveExamSectionLabel } from './examSessionUtils';

/** The current question: section line, number, stem, figures, matching table and options. */
export function ExamQuestionCard({
  embedded,
  displayQuestions,
  currentQuestionIndex,
  answers,
  handleOptionSelect,
  setQuestionMapOpen,
}: {
  embedded: boolean;
  displayQuestions: Question[];
  currentQuestionIndex: number;
  answers: Record<number, number>;
  handleOptionSelect: (optIndex: number) => void;
  setQuestionMapOpen: Dispatch<SetStateAction<boolean>>;
}) {
  const parseQ = (s: string) => parsePseudoLatexAndMathAllowTables(s);
  const {
    currentQ,
    columnA,
    columnB,
    isMatching,
    matchingStem,
    matchingHeaders,
    colALabelKind,
    colBLabelKind,
  } = useMemo(() => {
    const q = displayQuestions[currentQuestionIndex];
    const resolved = resolveMatchingPaperColumns(q);
    const columnA = resolved?.colA ?? q.columnA;
    const columnB = resolved?.colB ?? q.columnB;
    const isMatching = isMatchingQuestionType(q.type) || !!(columnA?.length && columnB?.length);
    return {
      currentQ: q,
      columnA,
      columnB,
      isMatching,
      matchingStem: resolved?.stemForPaper ?? q.text,
      matchingHeaders: resolved
        ? { left: resolved.headerLeft, right: resolved.headerRight }
        : { left: 'Column A', right: 'Column B' },
      colALabelKind: resolved?.colALabelKind ?? 'alpha',
      colBLabelKind: resolved?.colBLabelKind ?? 'numeric',
    };
  }, [currentQuestionIndex, displayQuestions]);

  const stemSlots = resolveStemImageSlotsForDisplay(currentQ);
  const figureLayout = resolveFigureLayout(currentQ);
  const hasChoiceFigures = hasOptionImageUrls(
    currentQ.optionImageUrls || currentQ.option_image_urls,
  );
  const optionGridClass = hasChoiceFigures
    ? figureGridClassName(resolveFigureGridKind(currentQ.options?.length || 4, figureLayout))
    : `grid grid-cols-1 ${embedded ? 'gap-2' : 'gap-2 sm:gap-2.5'}`;
  const currentSectionLabel = resolveExamSectionLabel(currentQ);
  const questionInstruction = isMatchingQuestionType(currentQ.type)
    ? 'Matching Type'
    : currentQ.type === 'reasoning'
      ? 'Assertion Reason'
      : currentQ.type === 'statements'
        ? 'Statement Based'
        : 'Single Correct Option';

  return (
    <>
      <div
        className={`flex shrink-0 items-end justify-between gap-2 px-3 pb-2 pt-2 ${embedded ? 'px-3 pt-2 pb-1' : 'border-b border-slate-200 bg-white sm:px-4 lg:px-5 lg:pt-3'}`}
      >
        <div className="flex min-w-0 flex-col gap-1">
          {!embedded && (
            <span className="text-[8.5px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Section: {currentSectionLabel} · {questionInstruction}
            </span>
          )}
          <div className="flex min-w-0 items-baseline gap-2 sm:gap-3">
            <span
              className={`font-black text-zinc-900 ${embedded ? 'text-lg' : 'text-lg text-blue-950 sm:text-xl lg:text-2xl'}`}
            >
              Question No. {currentQuestionIndex + 1}
            </span>
            <span
              className={`font-bold text-zinc-400 ${embedded ? 'text-xs' : 'text-xs text-slate-400 sm:text-sm'}`}
            >
              / {displayQuestions.length}
            </span>
          </div>
        </div>
        {!embedded && (
          <button
            type="button"
            onClick={() => setQuestionMapOpen(true)}
            className="flex items-center gap-1.5 rounded-sm border border-blue-900 bg-white px-2.5 py-1.5 text-[8.5px] font-black uppercase tracking-widest text-blue-900 shadow-xs transition-all hover:bg-blue-50 lg:hidden"
          >
            <MapIcon size={18} aria-hidden />
            Map
          </button>
        )}
      </div>
      <div
        className={`min-h-0 flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar ${
          embedded ? 'px-3 pb-3' : 'px-3 pb-3 sm:px-4 sm:pb-4 lg:px-5 lg:pb-5'
        }`}
      >
        <div className={`mx-auto w-full min-w-0 max-w-4xl ${embedded ? 'mt-1' : 'mt-2'}`}>
          <div
            className={`relative w-full max-w-full min-w-0 ${
              embedded
                ? 'rounded-lg border border-zinc-200 bg-white p-3 shadow-xs'
                : 'overflow-hidden rounded-md border border-slate-300 bg-white p-3 shadow-xs sm:p-4 lg:p-5'
            }`}
          >
            <div
              className={`overflow-x-auto max-w-full wrap-anywhere ${
                embedded
                  ? 'mb-4 text-sm font-medium leading-relaxed text-zinc-800'
                  : 'relative z-10 mb-4 border-b border-slate-200 pb-3 text-sm font-semibold leading-relaxed text-slate-900 sm:text-base'
              }`}
            >
              {renderWithSmiles(
                parseQ(isMatching ? matchingStem : currentQ.text),
                embedded ? 100 : 140,
              )}
            </div>

            {stemSlots.length ? (
              <div
                className={
                  embedded
                    ? 'mb-4 rounded-lg border border-zinc-100 bg-zinc-50 p-2'
                    : 'mb-6 rounded-sm border border-slate-200 bg-slate-50 p-3'
                }
              >
                <QuestionFigureGrid
                  slots={stemSlots}
                  layout={figureLayout}
                  variant="cbt"
                  maxHeightClass={
                    embedded ? 'max-h-52 w-full object-contain' : 'max-h-80 w-full object-contain'
                  }
                />
              </div>
            ) : null}

            {isMatching && columnA && columnB && columnA.length > 0 && (
              <div className="mb-5 overflow-x-auto sm:mb-6">
                <table className="match-exam-table w-full min-w-[280px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-400">
                      <th className="w-1/2 py-1 pr-4 text-left text-[11px] font-semibold text-slate-600">
                        {matchingHeaders.left}
                      </th>
                      <th className="w-1/2 py-1 pl-1 text-left text-[11px] font-semibold text-slate-600">
                        {matchingHeaders.right}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: Math.max(columnA.length, columnB.length) }).map(
                      (_, index) => (
                        <tr key={index} className="border-b border-slate-200 last:border-slate-400">
                          <td className="py-1.5 pr-4 align-top">
                            {columnA[index] && (
                              <div className="flex items-start gap-3">
                                {!matchingCellHasLeadingLabel(columnA[index]) && (
                                  <span className="shrink-0 font-semibold text-slate-500">
                                    ({matchingColARowLabel(index, colALabelKind)})
                                  </span>
                                )}
                                <span>{renderWithSmiles(parseQ(columnA[index]), 90)}</span>
                              </div>
                            )}
                          </td>
                          <td className="py-1.5 pl-1 align-top">
                            {columnB[index] && (
                              <div className="flex items-start gap-3">
                                {!matchingCellHasLeadingLabel(columnB[index]) && (
                                  <span className="shrink-0 font-semibold text-slate-500">
                                    ({matchingColBRowLabel(index, colBLabelKind)})
                                  </span>
                                )}
                                <span>{renderWithSmiles(parseQ(columnB[index]), 90)}</span>
                              </div>
                            )}
                          </td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
              </div>
            )}

            <div className={optionGridClass}>
              {currentQ.options.map((opt, idx) => {
                const isSelected = answers[currentQuestionIndex] === idx;
                const optionImgs = optionImageUrlsAt(
                  currentQ.optionImageUrls || currentQ.option_image_urls,
                  idx,
                );
                return (
                  <label
                    key={idx}
                    className={`group relative flex cursor-pointer items-center overflow-hidden border transition-all duration-200 ${
                      embedded
                        ? `gap-2 rounded-md border p-2 ${
                            isSelected
                              ? 'border-blue-900 bg-blue-50 text-zinc-900 ring-1 ring-blue-900'
                              : 'border-zinc-200 bg-zinc-50/80 text-zinc-700 hover:border-zinc-300'
                          }`
                        : `gap-2.5 rounded-sm border p-2.5 sm:gap-3 sm:p-3 ${
                            isSelected
                              ? 'border-blue-900 bg-blue-50 text-slate-950 shadow-xs'
                              : 'border-slate-300 bg-white text-slate-700 hover:border-blue-500 hover:bg-blue-50/30'
                          }`
                    }`}
                  >
                    <div
                      className={`flex shrink-0 items-center justify-center rounded-md border font-bold ${
                        embedded
                          ? `h-7 w-7 text-[11px] ${
                              isSelected
                                ? 'border-blue-900 bg-blue-900 text-white'
                                : 'border-zinc-200 bg-white text-zinc-500'
                            }`
                          : `h-8 w-8 border text-xs sm:h-9 sm:w-9 sm:text-sm ${
                              isSelected
                                ? 'border-blue-900 bg-blue-900 text-white'
                                : 'border-slate-300 bg-slate-50 text-slate-600 group-hover:border-blue-600 group-hover:bg-white'
                            }`
                      }`}
                    >
                      {alpha(idx)}
                    </div>
                    <input
                      type="radio"
                      name={`q-${currentQuestionIndex}`}
                      checked={isSelected}
                      onChange={() => handleOptionSelect(idx)}
                      className="hidden"
                    />
                    <div
                      className={`min-w-0 flex-1 overflow-x-auto leading-tight ${
                        embedded ? 'text-xs font-medium' : 'text-[13px] font-semibold sm:text-sm'
                      }`}
                    >
                      {opt?.trim() ? renderWithSmiles(parseQ(opt), embedded ? 72 : 100) : null}
                      {optionImgs.map((optionImg) => (
                        <img
                          key={optionImg}
                          src={optionImg}
                          alt=""
                          className={`mt-2 max-h-48 w-full rounded-lg bg-white object-contain ${
                            isSelected && !embedded ? 'p-2' : 'border border-zinc-100 p-1'
                          }`}
                        />
                      ))}
                    </div>
                    {isSelected && !embedded && (
                      <div className="animate-fade-in rounded-full bg-blue-900 p-1.5">
                        <CheckIcon
                          size={18}
                          className="block text-lg text-white sm:text-xl"
                          aria-hidden
                        />
                      </div>
                    )}
                    {isSelected && embedded && (
                      <CheckIcon size={18} className="shrink-0 text-blue-900" aria-hidden />
                    )}
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
