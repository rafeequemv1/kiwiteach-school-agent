import { resolveFigureLayout, resolveStemImageSlotsForDisplay } from '@kiwiteach/questions/figures';
import {
  isMatchingQuestionType,
  matchingCellHasLeadingLabel,
  matchingColARowLabel,
  matchingColBRowLabel,
  resolveMatchingPaperColumns,
} from '@kiwiteach/questions/matching';
import type { PaperAnswer } from '@kiwiteach/questions/scoring';
import { LayoutGrid, Lightbulb } from 'lucide-react';
import { type Dispatch, Fragment, type SetStateAction, useMemo } from 'react';
import { renderWithSmiles } from '../../../../utils/smilesRenderer';
import type { Question } from '../../types';
import { ZoomableFigure } from '../FigureViewer';
import { QuestionFigureGrid } from '../QuestionFigureGrid';
import { ExamTable, ExplanationBody, splitAtFigures } from './ExamContent';
import { ExamOptions } from './ExamOptions';
import { hasAnswer, markQuestion, marksText, outcomeText } from './examMarks';
import { resolveExamSectionLabel } from './examSessionUtils';
import { textRenderer } from './examText';
import { FitToBox, READING_SCALE } from './FitToBox';
import { FlagQuestion } from './FlagQuestion';
import { PaperAnswerInput } from './PaperAnswerInput';

const SCORED_KINDS = {
  single: 'Single correct answer',
  multi: 'One or more correct answers',
  number: 'Number answer',
  matrix: 'Match the columns',
} as const;

/** The current question: number and section, stem, figures, matching table and options. */
export function ExamQuestionCard({
  embedded,
  displayQuestions,
  currentQuestionIndex,
  answers,
  paperAnswer,
  onPaperAnswer,
  handleOptionSelect,
  setQuestionMapOpen,
  review = false,
  onShowExplanation,
}: {
  embedded: boolean;
  displayQuestions: Question[];
  currentQuestionIndex: number;
  answers: Record<number, number>;
  /** The answer when it is not one option (several options, a number, a grid). */
  paperAnswer?: PaperAnswer;
  onPaperAnswer?: (answer: PaperAnswer) => void;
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

  const parseQ = textRenderer(currentQ);
  const stemSlots = resolveStemImageSlotsForDisplay(currentQ);
  const figureLayout = resolveFigureLayout(currentQ);
  const explanation = review ? currentQ.explanation?.trim() : '';
  const sectionLabel = resolveExamSectionLabel(currentQ);
  const isDrawing = currentQ.scoring?.given === 'drawing';
  const questionKind = isDrawing
    ? 'Drawing task'
    : currentQ.scoring
      ? SCORED_KINDS[currentQ.scoring.kind]
      : isMatchingQuestionType(currentQ.type)
        ? 'Matching'
        : currentQ.type === 'reasoning'
          ? 'Assertion and reason'
          : currentQ.type === 'statements'
            ? 'Statements'
            : 'Single correct answer';
  const marking = marksText(currentQ);
  const about = [sectionLabel, questionKind, marking].filter(Boolean).join(' · ');
  const chosen = answers[currentQuestionIndex];
  const picks =
    paperAnswer && 'picks' in paperAnswer
      ? paperAnswer.picks
      : chosen === undefined
        ? []
        : [chosen];
  const mark = markQuestion(currentQ, chosen, paperAnswer);
  const outcome = outcomeText(currentQ, mark, hasAnswer(currentQ, chosen, paperAnswer));
  const { parts, rest } = splitAtFigures(isMatching ? matchingStem : currentQ.text, stemSlots);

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
            <h2 className="whitespace-nowrap text-lg font-semibold text-zinc-900 sm:text-xl">
              <span className="max-sm:sr-only">Question </span>
              <span className="sm:hidden" aria-hidden>
                Q
              </span>
              {currentQuestionIndex + 1}
              <span className="ml-1.5 text-sm font-normal text-zinc-400">
                of {displayQuestions.length}
              </span>
            </h2>
            <span className="hidden text-xs text-zinc-500 sm:inline">{about}</span>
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
          {onShowExplanation && !review && !isDrawing ? (
            <button
              type="button"
              onClick={onShowExplanation}
              className="flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              title="Shows the answer and explanation. Your choice for this question is then locked."
            >
              <Lightbulb size={15} aria-hidden />
              <span className="max-sm:sr-only">Show </span>
              <span className="max-sm:first-letter:uppercase">explanation</span>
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
        <p className="-mt-1 mb-2 text-xs text-zinc-500 sm:hidden">{about}</p>
      </div>

      <FitToBox
        fitKey={`${currentQuestionIndex}:${review}`}
        minScale={explanation ? READING_SCALE : undefined}
        className={`mx-auto w-full min-w-0 ${explanation ? 'max-w-6xl' : 'max-w-4xl'}`}
      >
        <div className={explanation ? 'lg:grid lg:grid-cols-2 lg:items-start lg:gap-6' : ''}>
          <div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:px-6 sm:py-5">
              <div className="max-w-full overflow-x-auto overflow-y-hidden py-0.5 text-[15px] leading-7 text-zinc-900 wrap-anywhere sm:text-base">
                {parts.map((part, i) => (
                  <Fragment key={i}>
                    {renderWithSmiles(parseQ(part.text), embedded ? 100 : 140)}
                    {part.figure ? (
                      <ZoomableFigure
                        src={part.figure.src}
                        alt={`Figure of question ${currentQuestionIndex + 1}`}
                        className="mx-auto my-3 block max-w-full"
                        imageClassName="max-h-72 max-w-full object-contain"
                      />
                    ) : null}
                  </Fragment>
                ))}
              </div>

              {rest.length ? (
                <div className="mt-4 rounded-xl border border-zinc-100 bg-white p-2 sm:p-3">
                  <QuestionFigureGrid
                    slots={rest}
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

              {currentQ.table ? <ExamTable table={currentQ.table} parse={parseQ} /> : null}
              {isMatching && !currentQ.table && columnA && columnB && columnA.length > 0 && (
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

            {currentQ.options.length > 0 ? (
              <ExamOptions
                question={currentQ}
                index={currentQuestionIndex}
                chosen={picks}
                embedded={embedded}
                review={review}
                onSelect={handleOptionSelect}
              />
            ) : null}
            {isDrawing ? (
              <p className="mt-3 rounded-2xl border border-zinc-200 bg-white p-4 text-sm text-zinc-600 sm:px-6">
                Draw this on paper. It is not marked here and does not count in your score.
              </p>
            ) : null}
            {currentQ.scoring && !isDrawing && currentQ.options.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:px-6">
                <PaperAnswerInput
                  question={currentQ}
                  answer={paperAnswer}
                  review={review}
                  right={mark.state === 'correct'}
                  onChange={(a) => onPaperAnswer?.(a)}
                />
              </div>
            ) : null}
          </div>
          {explanation ? (
            <section className="mt-4 rounded-2xl border border-zinc-200 bg-white p-4 sm:px-6 sm:py-5 lg:mt-0">
              <h3 className="mb-2 text-sm font-semibold text-zinc-900">Explanation</h3>
              <div className="max-w-full overflow-x-auto overflow-y-hidden py-0.5 text-[15px] leading-7 text-zinc-700 wrap-anywhere">
                <ExplanationBody
                  text={explanation}
                  figure={currentQ.explanationFigure}
                  parse={parseQ}
                />
              </div>
            </section>
          ) : null}
        </div>
      </FitToBox>
    </div>
  );
}
