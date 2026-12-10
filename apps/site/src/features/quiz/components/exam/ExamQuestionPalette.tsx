import { CheckCheck as CheckCheckIcon, X as XIcon } from 'lucide-react';
import { type Dispatch, type ReactNode, type SetStateAction, useMemo } from 'react';
import type { Question } from '../../types';
import { type QuestionStatus, resolveExamSectionLabel } from './examSessionUtils';

/** Section buttons, status legend and per-question buttons, shared by the sidebar and the sheet. */
export function useExamPaletteParts({
  displayQuestions,
  currentQuestionIndex,
  getStatus,
  setCurrentQuestionIndex,
  setQuestionMapOpen,
}: {
  displayQuestions: Question[];
  currentQuestionIndex: number;
  getStatus: (index: number) => QuestionStatus;
  setCurrentQuestionIndex: Dispatch<SetStateAction<number>>;
  setQuestionMapOpen: Dispatch<SetStateAction<boolean>>;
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

  const questionSectionNav = (
    <div className="grid grid-cols-2 gap-1.5 xl:grid-cols-4">
      {questionSections.map((section) => {
        const active = currentQuestionIndex >= section.start && currentQuestionIndex <= section.end;
        return (
          <button
            key={`${section.label}-${section.start}`}
            type="button"
            onClick={() => {
              setCurrentQuestionIndex(section.start);
              setQuestionMapOpen(false);
            }}
            className={`rounded-sm border px-2 py-1 text-left text-[8px] font-bold uppercase tracking-wider transition-colors ${
              active
                ? 'border-blue-950 bg-blue-950 text-white'
                : 'border-slate-300 bg-white text-slate-600 hover:border-blue-700 hover:bg-blue-50'
            }`}
            aria-label={`Go to ${section.label} questions ${section.start + 1} to ${section.end + 1}`}
          >
            <span className="block truncate">{section.label}</span>
            <span
              className={`block font-mono text-[7px] ${active ? 'text-blue-100' : 'text-slate-400'}`}
            >
              Q{section.start + 1}-{section.end + 1}
            </span>
          </button>
        );
      })}
    </div>
  );

  const questionMapButtons = useMemo(
    () => (
      <div className="space-y-3">
        {questionSections.map((section) => (
          <section
            key={`${section.label}-${section.start}`}
            aria-label={`${section.label} question palette`}
          >
            <div className="mb-1.5 flex items-center justify-between border-b border-slate-200 pb-1">
              <span className="text-[8px] font-black uppercase tracking-[0.18em] text-blue-950">
                {section.label}
              </span>
              <span className="font-mono text-[7px] font-semibold text-slate-400">
                Q{section.start + 1}-{section.end + 1}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5 min-[380px]:grid-cols-7 lg:grid-cols-5 lg:gap-2">
              {displayQuestions.slice(section.start, section.end + 1).map((_, localIdx) => {
                const idx = section.start + localIdx;
                const status = getStatus(idx);
                let btnClass =
                  'border border-slate-300 bg-white text-slate-500 hover:border-blue-400';
                let shapeClass = 'rounded-sm';
                if (status === 'not_answered')
                  btnClass = 'border border-red-300 bg-red-50 text-red-700';
                else if (status === 'answered')
                  btnClass = 'border border-emerald-700 bg-emerald-600 text-white';
                else if (status === 'marked') {
                  btnClass = 'border border-violet-400 bg-violet-100 text-violet-800 rounded-full';
                  shapeClass = 'rounded-full';
                } else if (status === 'marked_answered') {
                  btnClass = 'border border-violet-800 bg-violet-700 text-white';
                  shapeClass = 'rounded-full';
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setCurrentQuestionIndex(idx);
                      setQuestionMapOpen(false);
                    }}
                    className={`relative flex h-8 w-8 items-center justify-center text-[10px] font-bold transition-all duration-200 sm:h-9 sm:w-9 sm:text-[11px] ${shapeClass} ${btnClass} ${currentQuestionIndex === idx ? 'z-10 ring-2 ring-blue-900 ring-offset-1' : ''}`}
                  >
                    {idx + 1}
                    {status === 'marked_answered' && (
                      <div className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 translate-x-0.5 -translate-y-0.5 rounded-full border border-violet-700 bg-emerald-400" />
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    ),
    [displayQuestions, questionSections, currentQuestionIndex, getStatus],
  );

  const questionMapLegend = (
    <div className="grid grid-cols-2 gap-1.5 text-[8px] font-semibold uppercase tracking-wider text-slate-600 sm:text-[8.5px]">
      <div className="flex items-center gap-2">
        <div className="h-3 w-3 shrink-0 rounded-sm border border-slate-300 bg-white" />
        Not Visited
      </div>
      <div className="flex items-center gap-2">
        <div className="flex h-3 w-3 shrink-0 items-center justify-center rounded-sm border border-red-300 bg-red-50 text-[8px] text-red-600">
          !
        </div>
        Not Ans
      </div>
      <div className="flex items-center gap-2">
        <div className="h-3 w-3 shrink-0 rounded-sm bg-emerald-600" />
        Answered
      </div>
      <div className="flex items-center gap-2">
        <div className="h-3 w-3 shrink-0 rounded-full bg-violet-600" />
        Marked
      </div>
    </div>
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
  return (
    <>
      {embedded && (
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
      )}
    </>
  );
}

/** Large screens: the question palette sidebar. */
export function ExamPaletteAside({
  embedded,
  parts: { questionSectionNav, questionMapButtons, questionMapLegend },
  handleSubmit,
}: {
  embedded: boolean;
  parts: PaletteParts;
  handleSubmit: () => void;
}) {
  return (
    <aside
      className={
        embedded
          ? 'hidden'
          : 'hidden min-h-0 w-64 shrink-0 flex-col border-l border-slate-300 bg-slate-50 lg:flex xl:w-72'
      }
    >
      <div className="border-b border-slate-300 bg-white p-3 lg:p-4">
        <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-500">
          Candidate Console
        </p>
        <h3 className="mb-2 mt-1 text-xs font-black uppercase tracking-widest text-blue-950">
          Question Palette
        </h3>
        <div className="mb-2">{questionSectionNav}</div>
        {questionMapLegend}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3 custom-scrollbar lg:p-4">
        {questionMapButtons}
      </div>
      <div className="border-t border-slate-300 bg-white p-3 lg:p-4">
        <button
          type="button"
          onClick={handleSubmit}
          className="flex w-full items-center justify-center gap-2 rounded-sm bg-emerald-700 py-3 text-[9px] font-black uppercase tracking-[0.18em] text-white shadow-xs transition-all hover:bg-emerald-800 active:scale-95"
        >
          <CheckCheckIcon size={18} className="text-lg" aria-hidden />
          Submit Test
        </button>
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
}: {
  embedded: boolean;
  isLgExamLayout: boolean;
  questionMapOpen: boolean;
  setQuestionMapOpen: Dispatch<SetStateAction<boolean>>;
  parts: PaletteParts;
  handleSubmit: () => void;
}) {
  return (
    <>
      {!embedded && !isLgExamLayout && questionMapOpen && (
        <>
          <button
            type="button"
            aria-label="Close question map"
            className="fixed inset-0 z-125 animate-fade-in bg-slate-900/50"
            onClick={() => setQuestionMapOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="exam-map-title"
            className="animate-slide-up fixed inset-x-0 bottom-0 z-130 flex max-h-[85vh] flex-col rounded-t-md border border-slate-300 border-b-0 bg-white shadow-[0_-12px_48px_rgba(0,0,0,0.15)]"
            style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
          >
            <div className="flex justify-center pt-2 pb-1" aria-hidden>
              <div className="h-1 w-10 rounded-full bg-slate-300" />
            </div>
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-2">
              <span
                id="exam-map-title"
                className="text-xs font-black uppercase tracking-widest text-blue-950"
              >
                Question Palette
              </span>
              <button
                type="button"
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                onClick={() => setQuestionMapOpen(false)}
                aria-label="Close"
              >
                <XIcon size={22} aria-hidden />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
              <div className="mb-3">{questionSectionNav}</div>
              <div className="mb-4">{questionMapLegend}</div>
              {questionMapButtons}
            </div>
            <div className="shrink-0 border-t border-slate-200 px-4 pt-3">
              <button
                type="button"
                onClick={handleSubmit}
                className="flex w-full items-center justify-center gap-2 rounded-sm bg-emerald-700 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-white shadow-xs active:scale-[0.99]"
              >
                <CheckCheckIcon size={18} className="text-lg" aria-hidden />
                Submit Test
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
