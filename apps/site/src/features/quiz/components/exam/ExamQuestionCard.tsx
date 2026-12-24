import {
  figureGridClassName,
  resolveFigureGridKind,
  resolveFigureLayout,
  resolveStemImageSlotsForDisplay,
} from '@kiwiteach/questions/figures';
import { parsePseudoLatexAndMathAllowTables } from '@kiwiteach/questions/latex';
import {
  isMatchingQuestionType,
  matchingCellHasLeadingLabel,
  matchingColARowLabel,
  matchingColBRowLabel,
  resolveMatchingPaperColumns,
} from '@kiwiteach/questions/matching';
import { hasOptionImageUrls, optionImageUrlsAt } from '@kiwiteach/questions/option-images';
import { Check as CheckIcon, LayoutGrid, Lightbulb, X as XIcon } from 'lucide-react';
import {
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { renderWithSmiles } from '../../../../utils/smilesRenderer';
import type { Question } from '../../types';
import { QuestionFigureGrid } from '../QuestionFigureGrid';
import { alpha, resolveExamSectionLabel } from './examSessionUtils';
import { FlagQuestion } from './FlagQuestion';

const parseQ = (s: string) => parsePseudoLatexAndMathAllowTables(s);

/** How an option looks: while attending (chosen or not) or, in review, right and wrong. */
function optionTone(review: boolean, isSelected: boolean, isCorrect: boolean) {
  if (review) {
    if (isCorrect)
      return {
        row: 'border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500',
        badge: 'border-emerald-600 bg-emerald-600 text-white',
      };
    if (isSelected)
      return {
        row: 'border-rose-400 bg-rose-50 ring-1 ring-rose-400',
        badge: 'border-rose-500 bg-rose-500 text-white',
      };
    return { row: 'border-zinc-200 bg-white opacity-80', badge: 'border-zinc-300 text-zinc-500' };
  }
  if (isSelected)
    return {
      row: 'border-zinc-900 bg-zinc-50 ring-1 ring-zinc-900',
      badge: 'border-zinc-900 bg-zinc-900 text-white',
    };
  return {
    row: 'border-zinc-200 bg-white hover:border-zinc-400 hover:bg-zinc-50/60',
    badge: 'border-zinc-300 text-zinc-600 group-hover:border-zinc-500',
  };
}

/** The current question: number and section, stem, figures, matching table and options. */
export function ExamQuestionCard({
  embedded,
  displayQuestions,
  currentQuestionIndex,
  answers,
  handleOptionSelect,
  setQuestionMapOpen,
  review = false,
  onShowExplanation,
}: {
  embedded: boolean;
  displayQuestions: Question[];
  currentQuestionIndex: number;
  answers: Record<number, number>;
  handleOptionSelect: (optIndex: number) => void;
  setQuestionMapOpen: Dispatch<SetStateAction<boolean>>;
  review?: boolean;
  /** When set, a button shows this question's answer and explanation. */
  onShowExplanation?: () => void;
}) {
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
    : // One choice a row on every screen, so A–D are always in the same place.
      'grid grid-cols-1 gap-2';
  const explanation = review ? currentQ.explanation?.trim() : '';
  const sectionLabel = resolveExamSectionLabel(currentQ);
  const questionKind = isMatchingQuestionType(currentQ.type)
    ? 'Matching'
    : currentQ.type === 'reasoning'
      ? 'Assertion and reason'
      : currentQ.type === 'statements'
        ? 'Statements'
        : 'Single correct answer';
  const chosen = answers[currentQuestionIndex];
  const keyed = currentQ.correctIndex >= 0;
  const outcome = !keyed
    ? { text: 'No answer key for this question', tone: 'text-zinc-500' }
    : chosen === undefined
      ? { text: 'Not answered · 0', tone: 'text-zinc-500' }
      : chosen === currentQ.correctIndex
        ? { text: 'Correct · +4', tone: 'text-emerald-700' }
        : { text: 'Wrong · −1', tone: 'text-rose-700' };

  return (
    <div
      className={`flex min-h-0 flex-1 flex-col ${
        embedded ? 'px-3 pb-3' : 'bg-zinc-50/60 px-4 pb-3 sm:px-6 lg:px-10'
      }`}
    >
      <div
        className={`mx-auto w-full min-w-0 shrink-0 ${explanation ? 'max-w-6xl' : 'max-w-4xl'} ${
          embedded ? 'pt-2' : 'pt-3 sm:pt-4'
        }`}
      >
        <div className="mb-3 flex items-center gap-3">
          <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-lg font-semibold text-zinc-900 sm:text-xl">
              Question {currentQuestionIndex + 1}
              <span className="ml-1.5 text-sm font-normal text-zinc-400">
                of {displayQuestions.length}
              </span>
            </h2>
            <span className="text-xs text-zinc-500">
              {sectionLabel} · {questionKind}
            </span>
            {currentQ.syllabusNote ? (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">
                {currentQ.syllabusNote}
              </span>
            ) : null}
          </div>
          {review && (
            <span className={`text-sm font-semibold ${outcome.tone}`}>{outcome.text}</span>
          )}
          {embedded ? null : <FlagQuestion key={currentQ.id} questionId={currentQ.id} />}
          {onShowExplanation && !review ? (
            <button
              type="button"
              onClick={onShowExplanation}
              className="flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              title="Shows the answer and explanation. Your choice for this question is then locked."
            >
              <Lightbulb size={15} aria-hidden />
              Show explanation
            </button>
          ) : null}
          {!embedded && (
            <button
              type="button"
              onClick={() => setQuestionMapOpen(true)}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 lg:hidden"
            >
              <LayoutGrid size={15} aria-hidden />
              Palette
            </button>
          )}
        </div>
      </div>

      <FitToBox
        fitKey={`${currentQuestionIndex}:${review}`}
        className={`mx-auto w-full min-w-0 ${explanation ? 'max-w-6xl' : 'max-w-4xl'}`}
      >
        <div className={explanation ? 'lg:grid lg:grid-cols-2 lg:items-start lg:gap-6' : ''}>
          <div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:px-6 sm:py-5">
              <div className="max-w-full overflow-x-auto overflow-y-hidden py-0.5 text-[15px] leading-7 text-zinc-900 wrap-anywhere sm:text-base">
                {renderWithSmiles(
                  parseQ(isMatching ? matchingStem : currentQ.text),
                  embedded ? 100 : 140,
                )}
              </div>

              {stemSlots.length ? (
                <div className="mt-4 rounded-xl border border-zinc-100 bg-white p-2 sm:p-3">
                  <QuestionFigureGrid
                    slots={stemSlots}
                    layout={figureLayout}
                    variant="cbt"
                    maxHeightClass={
                      embedded
                        ? 'max-h-52 w-full object-contain'
                        : 'max-h-56 w-full object-contain sm:max-h-72'
                    }
                  />
                </div>
              ) : null}

              {isMatching && columnA && columnB && columnA.length > 0 && (
                <div className="mt-4 overflow-x-auto">
                  <table className="match-exam-table w-full min-w-[280px] border-collapse text-sm text-zinc-800">
                    <thead>
                      <tr className="border-b border-zinc-300">
                        <th className="w-1/2 py-1.5 pr-4 text-left text-xs font-semibold text-zinc-500">
                          {matchingHeaders.left}
                        </th>
                        <th className="w-1/2 py-1.5 pl-1 text-left text-xs font-semibold text-zinc-500">
                          {matchingHeaders.right}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: Math.max(columnA.length, columnB.length) }).map(
                        (_, index) => (
                          <tr key={index} className="border-b border-zinc-100 last:border-zinc-300">
                            <td className="py-2 pr-4 align-top">
                              {columnA[index] && (
                                <div className="flex items-start gap-3">
                                  {!matchingCellHasLeadingLabel(columnA[index]) && (
                                    <span className="shrink-0 font-medium text-zinc-500">
                                      ({matchingColARowLabel(index, colALabelKind)})
                                    </span>
                                  )}
                                  <span>{renderWithSmiles(parseQ(columnA[index]), 90)}</span>
                                </div>
                              )}
                            </td>
                            <td className="py-2 pl-1 align-top">
                              {columnB[index] && (
                                <div className="flex items-start gap-3">
                                  {!matchingCellHasLeadingLabel(columnB[index]) && (
                                    <span className="shrink-0 font-medium text-zinc-500">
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
            </div>

            <div
              className={`mt-3 ${optionGridClass}`}
              role="radiogroup"
              aria-label={`Options for question ${currentQuestionIndex + 1}`}
            >
              {currentQ.options.map((opt, idx) => {
                const isSelected = chosen === idx;
                const isCorrect = review && keyed && idx === currentQ.correctIndex;
                const tone = optionTone(review, isSelected, isCorrect);
                const optionImgs = optionImageUrlsAt(
                  currentQ.optionImageUrls || currentQ.option_image_urls,
                  idx,
                );
                return (
                  <label
                    key={idx}
                    className={`group relative flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors sm:px-4 ${
                      review ? 'cursor-default' : 'cursor-pointer'
                    } ${tone.row}`}
                  >
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold ${tone.badge}`}
                    >
                      {alpha(idx)}
                    </span>
                    <input
                      type="radio"
                      name={`q-${currentQuestionIndex}`}
                      checked={isSelected}
                      disabled={review}
                      onChange={() => handleOptionSelect(idx)}
                      className="sr-only"
                    />
                    <div className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden py-0.5 text-[15px] leading-6 text-zinc-800">
                      {opt?.trim() ? renderWithSmiles(parseQ(opt), embedded ? 72 : 100) : null}
                      {optionImgs.map((optionImg) => (
                        <img
                          key={optionImg}
                          src={optionImg}
                          alt={`Option ${alpha(idx)}`}
                          className="mt-2 max-h-48 w-full rounded-lg bg-white object-contain p-1"
                        />
                      ))}
                    </div>
                    {review && isCorrect && (
                      <CheckIcon
                        size={18}
                        className="shrink-0 text-emerald-600"
                        aria-label="Correct answer"
                      />
                    )}
                    {review && isSelected && !isCorrect && (
                      <XIcon
                        size={18}
                        className="shrink-0 text-rose-500"
                        aria-label="Your answer"
                      />
                    )}
                    {!review && isSelected && (
                      <CheckIcon size={18} className="shrink-0 text-zinc-900" aria-hidden />
                    )}
                  </label>
                );
              })}
            </div>
          </div>
          {explanation ? (
            <section className="mt-4 rounded-2xl border border-zinc-200 bg-white p-4 sm:px-6 sm:py-5 lg:mt-0">
              <h3 className="mb-2 text-sm font-semibold text-zinc-900">Explanation</h3>
              <div className="max-w-full overflow-x-auto overflow-y-hidden py-0.5 text-[15px] leading-7 text-zinc-700 wrap-anywhere">
                {renderWithSmiles(parseQ(explanation), 120)}
              </div>
            </section>
          ) : null}
        </div>
      </FitToBox>
    </div>
  );
}

/** Smallest the content may shrink to; below this it scrolls instead (very long items only). */
const MIN_SCALE = 0.5;

/**
 * Shows its content whole in the space it has: when the content is taller,
 * it is scaled down (CSS zoom, so text reflows) just enough to fit, so a
 * question and all its choices are on screen without scrolling. Refits when
 * the window, the content or a picture's size changes.
 */
function FitToBox({
  fitKey,
  className,
  children,
}: {
  fitKey: string;
  className: string;
  children: ReactNode;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [tooTall, setTooTall] = useState(false);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const inner = innerRef.current;
    if (!box || !inner) return;
    let frame = 0;
    let last = '';
    const fits = (s: number) => {
      inner.style.zoom = String(s);
      return inner.getBoundingClientRect().height <= box.clientHeight + 0.5;
    };
    const fit = () => {
      const space = box.clientHeight;
      if (space <= 0) return;
      let s = 1;
      if (!fits(1)) {
        // Binary search the largest scale that fits.
        let lo = MIN_SCALE;
        let hi = 1;
        for (let i = 0; i < 8; i += 1) {
          const mid = (lo + hi) / 2;
          if (fits(mid)) lo = mid;
          else hi = mid;
        }
        s = lo;
      }
      const over = !fits(s);
      const state = `${s.toFixed(3)}:${over}`;
      if (state !== last) {
        last = state;
        setTooTall(over);
      }
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };
    fit();
    box.scrollTop = 0;
    const observer = new ResizeObserver(schedule);
    observer.observe(box);
    for (const child of Array.from(inner.children)) observer.observe(child);
    // Pictures and formulas that load late change the height.
    inner.addEventListener('load', schedule, true);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      inner.removeEventListener('load', schedule, true);
    };
  }, [fitKey]);

  return (
    <div
      ref={boxRef}
      className={`min-h-0 flex-1 ${tooTall ? 'overflow-y-auto custom-scrollbar' : 'overflow-hidden'}`}
    >
      <div ref={innerRef} className={className}>
        {children}
      </div>
    </div>
  );
}
