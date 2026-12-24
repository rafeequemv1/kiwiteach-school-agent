import { CheckCheck as CheckCheckIcon, X as XIcon } from 'lucide-react';
import { type Dispatch, type ReactNode, type SetStateAction, useMemo } from 'react';
import type { Question } from '../../types';
import { ExamCountList } from './ExamConfirmDialog';
import { type QuestionStatus, resolveExamSectionLabel, STATUS_STYLE } from './examSessionUtils';

const EXAM_LEGEND: QuestionStatus[] = ['answered', 'not_answered', 'marked', 'not_visited'];
const REVIEW_LEGEND: QuestionStatus[] = ['correct', 'partial', 'wrong', 'skipped'];

/** Section buttons, status legend and per-question buttons, shared by the sidebar and the sheet. */
export function useExamPaletteParts({
  displayQuestions,
  currentQuestionIndex,
  getStatus,
  setCurrentQuestionIndex,
  setQuestionMapOpen,
  review = false,
}: {
  displayQuestions: Question[];
  currentQuestionIndex: number;
  getStatus: (index: number) => QuestionStatus;
  setCurrentQuestionIndex: Dispatch<SetStateAction<number>>;
  setQuestionMapOpen: Dispatch<SetStateAction<boolean>>;
  review?: boolean;
}) {
  const questionSections = useMemo(() => {
    const sections: Array<{ label: string; start: number; end: number; count: number }> = [];
    displayQuestions.forEach((question, index) => {
      const label = resolveExamSectionLabel(question);
      const last = sections[sections.length - 1];
      if (!last || last.label !== label) {
        sections.push({ label, start: index, end: index, count: 1 });
        return;
      }
      last.end = index;
      last.count += 1;
    });
    return sections;
  }, [displayQuestions]);

  const go = (idx: number) => {
    setCurrentQuestionIndex(idx);
    setQuestionMapOpen(false);
  };

  const questionSectionNav =
    questionSections.length > 1 ? (
      <div className="flex flex-wrap gap-1.5">
        {questionSections.map((section) => {
          const active =
            currentQuestionIndex >= section.start && currentQuestionIndex <= section.end;
          return (
            <button
              key={`${section.label}-${section.start}`}
              type="button"
              onClick={() => go(section.start)}
              aria-pressed={active}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                active
                  ? 'border-zinc-900 bg-zinc-900 text-white'
                  : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400'
              }`}
            >
              {section.label}
            </button>
          );
        })}
      </div>
    ) : null;

  const questionMapButtons = (
    <div className="space-y-5">
      {questionSections.map((section) => (
        <section
          key={`${section.label}-${section.start}`}
          aria-label={`${section.label} questions`}
        >
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-xs font-semibold text-zinc-800">{section.label}</span>
            <span className="text-[11px] tabular-nums text-zinc-400">
              {section.start + 1}–{section.end + 1}
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1.5 lg:grid-cols-6 xl:grid-cols-7">
            {displayQuestions.slice(section.start, section.end + 1).map((_, localIdx) => {
              const idx = section.start + localIdx;
              const status = getStatus(idx);
              const current = currentQuestionIndex === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => go(idx)}
                  aria-label={`Question ${idx + 1}, ${STATUS_STYLE[status].label}`}
                  aria-current={current ? 'step' : undefined}
                  className={`relative flex aspect-square w-full items-center justify-center text-xs font-semibold tabular-nums transition-colors ${
                    STATUS_STYLE[status].button
                  } ${current ? 'ring-2 ring-zinc-900 ring-offset-2' : ''}`}
                >
                  {idx + 1}
                  {status === 'marked_answered' && (
                    <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-white bg-emerald-500" />
                  )}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );

  const counts = new Map<QuestionStatus, number>();
  displayQuestions.forEach((_, idx) => {
    let s = getStatus(idx);
    if (s === 'marked_answered') s = 'answered';
    counts.set(s, (counts.get(s) ?? 0) + 1);
  });
  const legend = (review ? REVIEW_LEGEND : EXAM_LEGEND).filter(
    (s) => s !== 'partial' || counts.has('partial'),
  );
  const questionMapLegend = (
    <ExamCountList
      items={legend.map((s) => ({
        label: STATUS_STYLE[s].label,
        count: counts.get(s) ?? 0,
        swatch: STATUS_STYLE[s].swatch,
      }))}
    />
  );

  return { questionSectionNav, questionMapButtons, questionMapLegend };
}

interface PaletteParts {
  questionSectionNav: ReactNode;
  questionMapButtons: ReactNode;
  questionMapLegend: ReactNode;
}

/** Embedded layout: a compact strip of question numbers. */
export function ExamInlineQuestionStrip({
  embedded,
  displayQuestions,
  currentQuestionIndex,
  getStatus,
  setCurrentQuestionIndex,
}: {
  embedded: boolean;
  displayQuestions: Question[];
  currentQuestionIndex: number;
  getStatus: (index: number) => QuestionStatus;
  setCurrentQuestionIndex: Dispatch<SetStateAction<number>>;
}) {
  if (!embedded) return null;
  return (
    <div className="shrink-0 overflow-x-auto border-b border-zinc-100 bg-zinc-50/90 px-2 py-1.5">
      <div className="mx-auto flex w-max max-w-full gap-1">
        {displayQuestions.map((_, idx) => {
          const status = getStatus(idx);
          const on = currentQuestionIndex === idx;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => setCurrentQuestionIndex(idx)}
              className={`h-7 min-w-7 rounded-md px-1.5 text-[10px] font-bold transition-colors ${
                on
                  ? 'bg-blue-900 text-white'
                  : status === 'answered'
                    ? 'bg-emerald-100 text-emerald-800'
                    : status === 'marked' || status === 'marked_answered'
                      ? 'bg-violet-100 text-violet-800'
                      : 'bg-white text-zinc-500 ring-1 ring-zinc-200'
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The palette's bottom button: submit while attending, back to the result while reviewing. */
function PaletteFooter({
  review,
  handleSubmit,
  onBackToResults,
}: {
  review: boolean;
  handleSubmit: () => void;
  onBackToResults: () => void;
}) {
  return review ? (
    <button
      type="button"
      onClick={onBackToResults}
      className="flex w-full items-center justify-center rounded-lg border border-zinc-200 bg-white py-2.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
    >
      Back to result
    </button>
  ) : (
    <button
      type="button"
      onClick={handleSubmit}
      className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
    >
      <CheckCheckIcon size={17} aria-hidden />
      Submit test
    </button>
  );
}

/** Large screens: the question palette sidebar. */
export function ExamPaletteAside({
  embedded,
  parts: { questionSectionNav, questionMapButtons, questionMapLegend },
  handleSubmit,
  review = false,
  onBackToResults = () => undefined,
}: {
  embedded: boolean;
  parts: PaletteParts;
  handleSubmit: () => void;
  review?: boolean;
  onBackToResults?: () => void;
}) {
  if (embedded) return null;
  return (
    <aside className="hidden min-h-0 w-72 shrink-0 flex-col border-l border-zinc-200 bg-white lg:flex xl:w-80">
      <div className="space-y-3 border-b border-zinc-200 p-4">
        <h2 className="text-sm font-semibold text-zinc-900">Question palette</h2>
        {questionMapLegend}
        {questionSectionNav}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4 custom-scrollbar">
        {questionMapButtons}
      </div>
      <div className="space-y-2 border-t border-zinc-200 p-4">
        <PaletteFooter
          review={review}
          handleSubmit={handleSubmit}
          onBackToResults={onBackToResults}
        />
        {!review && (
          <p className="text-center text-[11px] text-zinc-400">Keys: A–D to choose · ← → to move</p>
        )}
      </div>
    </aside>
  );
}

/** Small screens: the question palette as a bottom sheet. */
export function ExamPaletteSheet({
  embedded,
  isLgExamLayout,
  questionMapOpen,
  setQuestionMapOpen,
  parts: { questionSectionNav, questionMapButtons, questionMapLegend },
  handleSubmit,
  review = false,
  onBackToResults = () => undefined,
}: {
  embedded: boolean;
  isLgExamLayout: boolean;
  questionMapOpen: boolean;
  setQuestionMapOpen: Dispatch<SetStateAction<boolean>>;
  parts: PaletteParts;
  handleSubmit: () => void;
  review?: boolean;
  onBackToResults?: () => void;
}) {
  if (embedded || isLgExamLayout || !questionMapOpen) return null;
  return (
    <>
      <button
        type="button"
        aria-label="Close question palette"
        className="fixed inset-0 z-125 animate-fade-in bg-zinc-950/40"
        onClick={() => setQuestionMapOpen(false)}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="exam-map-title"
        className="animate-slide-up fixed inset-x-0 bottom-0 z-130 flex max-h-[85vh] flex-col rounded-t-2xl bg-white shadow-[0_-12px_48px_rgba(0,0,0,0.15)]"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        <div className="flex justify-center pt-2 pb-1" aria-hidden>
          <div className="h-1 w-10 rounded-full bg-zinc-300" />
        </div>
        <div className="flex shrink-0 items-center justify-between px-4 py-2">
          <h2 id="exam-map-title" className="text-sm font-semibold text-zinc-900">
            Question palette
          </h2>
          <button
            type="button"
            className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100"
            onClick={() => setQuestionMapOpen(false)}
            aria-label="Close"
          >
            <XIcon size={20} aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4">
          {questionMapLegend}
          {questionSectionNav}
          {questionMapButtons}
        </div>
        <div className="shrink-0 border-t border-zinc-200 px-4 pt-3">
          <PaletteFooter
            review={review}
            handleSubmit={() => {
              setQuestionMapOpen(false);
              handleSubmit();
            }}
            onBackToResults={onBackToResults}
          />
        </div>
      </div>
    </>
  );
}
