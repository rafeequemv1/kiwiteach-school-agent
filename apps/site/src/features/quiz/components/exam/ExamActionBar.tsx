import {
  ArrowLeft as ArrowLeftIcon,
  ArrowRight as ArrowRightIcon,
  Bookmark as BookmarkIcon,
  CheckCheck as CheckCheckIcon,
} from 'lucide-react';

const GHOST =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:pointer-events-none disabled:opacity-40 sm:px-4';
const PRIMARY =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:pointer-events-none disabled:opacity-40 sm:px-5';

/** Mark for review, clear, previous, save & next and submit (or, after submit, review moves). */
export function ExamActionBar({
  embedded,
  handleMarkReviewNext,
  handleClearResponse,
  handleSaveNext,
  handleSubmit,
  handlePrevious,
  isFirst,
  isLast,
  review,
  onBackToResults,
}: {
  embedded: boolean;
  handleMarkReviewNext: () => void;
  handleClearResponse: () => void;
  handleSaveNext: () => void;
  handleSubmit: () => void;
  handlePrevious: () => void;
  isFirst: boolean;
  isLast: boolean;
  review: boolean;
  onBackToResults: () => void;
}) {
  if (embedded) {
    return (
      <div className="z-10 shrink-0 border-t border-zinc-200 bg-zinc-50/90 px-3 py-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={handleMarkReviewNext}
            className="rounded-lg border border-violet-300 bg-white px-2 py-1.5 text-[9px] font-semibold uppercase text-violet-800"
          >
            Mark for Review
          </button>
          <button
            type="button"
            onClick={handleClearResponse}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[9px] font-semibold uppercase text-slate-600"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={handleSaveNext}
            className="ml-auto rounded-lg bg-blue-950 px-4 py-2 text-[10px] font-semibold uppercase text-white"
          >
            Save & Next
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="w-full rounded-lg bg-emerald-700 py-2 text-[10px] font-semibold uppercase text-white"
          >
            Submit Test
          </button>
        </div>
      </div>
    );
  }

  if (review) {
    return (
      <div className="z-10 shrink-0 border-t border-zinc-200 bg-white px-3 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <button type="button" onClick={onBackToResults} className={GHOST}>
            Back to result
          </button>
          <div className="ml-auto flex gap-2">
            <button type="button" onClick={handlePrevious} disabled={isFirst} className={GHOST}>
              <ArrowLeftIcon size={16} aria-hidden />
              <span className="hidden sm:inline">Previous</span>
            </button>
            <button type="button" onClick={handleSaveNext} disabled={isLast} className={PRIMARY}>
              Next
              <ArrowRightIcon size={16} aria-hidden />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="z-10 shrink-0 border-t border-zinc-200 bg-white px-3 py-3 sm:px-5"
      style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleMarkReviewNext} className={GHOST}>
          <BookmarkIcon size={15} aria-hidden className="text-violet-600" />
          <span className="sm:hidden">Mark</span>
          <span className="hidden sm:inline">Mark for review & next</span>
        </button>
        <button type="button" onClick={handleClearResponse} className={GHOST}>
          <span className="sm:hidden">Clear</span>
          <span className="hidden sm:inline">Clear response</span>
        </button>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={handlePrevious}
            disabled={isFirst}
            className={GHOST}
            aria-label="Previous question"
          >
            <ArrowLeftIcon size={16} aria-hidden />
            <span className="hidden md:inline">Previous</span>
          </button>
          {isLast ? (
            <button type="button" onClick={handleSubmit} className={PRIMARY}>
              <CheckCheckIcon size={16} aria-hidden />
              Submit test
            </button>
          ) : (
            <button type="button" onClick={handleSaveNext} className={PRIMARY}>
              Save & next
              <ArrowRightIcon size={16} aria-hidden />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
