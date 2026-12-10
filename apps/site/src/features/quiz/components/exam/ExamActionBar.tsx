import {
  ArrowRight as ArrowRightIcon,
  Bookmark as BookmarkIcon,
  CheckCheck as CheckCheckIcon,
} from 'lucide-react';

/** Mark for review, clear, save & next and submit. */
export function ExamActionBar({
  embedded,
  handleMarkReviewNext,
  handleClearResponse,
  handleSaveNext,
  handleSubmit,
}: {
  embedded: boolean;
  handleMarkReviewNext: () => void;
  handleClearResponse: () => void;
  handleSaveNext: () => void;
  handleSubmit: () => void;
}) {
  return (
    <div
      className={`z-10 shrink-0 border-t px-3 py-2 ${
        embedded
          ? 'border-zinc-200 bg-zinc-50/90 py-2'
          : 'border-slate-300 bg-white sm:px-4 lg:px-5'
      }`}
    >
      <div className="mx-auto flex w-full max-w-full min-w-0 flex-col gap-2 lg:max-w-none lg:flex-row lg:items-center lg:justify-between lg:gap-3">
        <div className={`flex flex-wrap ${embedded ? 'gap-1.5' : 'gap-2 sm:gap-3'}`}>
          <button
            type="button"
            onClick={handleMarkReviewNext}
            className={`flex flex-1 items-center justify-center gap-1 rounded-lg border border-violet-300 bg-white font-semibold uppercase tracking-wide text-violet-800 shadow-xs transition-all hover:bg-violet-50 sm:flex-none ${
              embedded
                ? 'px-2 py-1.5 text-[9px]'
                : 'rounded-sm px-3 py-2 text-[8.5px] font-black tracking-widest sm:px-4 sm:py-2.5 sm:text-[9px]'
            }`}
          >
            <BookmarkIcon size={16} className="text-base text-violet-700 sm:text-lg" aria-hidden />
            <span className="max-[360px]:sr-only">Mark for Review</span>
            <span className="hidden max-[360px]:inline">Mark</span>
          </button>
          <button
            type="button"
            onClick={handleClearResponse}
            className={`border border-slate-200 bg-white text-slate-600 transition-all hover:bg-slate-50 ${
              embedded
                ? 'rounded-lg px-3 py-1.5 text-[9px] font-semibold uppercase'
                : 'rounded-sm px-4 py-2 text-[8.5px] font-black uppercase tracking-widest sm:px-5 sm:py-2.5 sm:text-[9px]'
            }`}
          >
            Clear
          </button>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3 lg:contents">
          <button
            type="button"
            onClick={handleSaveNext}
            className={`group flex w-full items-center justify-center gap-2 bg-blue-950 text-white transition-all hover:bg-blue-900 active:scale-95 sm:order-0 sm:w-auto lg:ml-auto ${
              embedded
                ? 'rounded-lg px-4 py-2 text-[10px] font-semibold uppercase tracking-wide'
                : 'rounded-sm px-5 py-2.5 text-[9px] font-black uppercase tracking-[0.15em] shadow-xs sm:px-6 sm:py-3 sm:text-[10px] sm:tracking-[0.18em]'
            }`}
          >
            Save & Next{' '}
            <ArrowRightIcon
              size={18}
              className="transition-transform group-hover:translate-x-1"
              aria-hidden
            />
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className={`order-2 flex w-full items-center justify-center gap-2 bg-emerald-700 text-white transition-all hover:bg-emerald-800 active:scale-95 ${
              embedded ? '' : 'lg:hidden'
            } ${
              embedded
                ? 'rounded-lg py-2 text-[10px] font-semibold uppercase'
                : 'rounded-sm py-2.5 text-[9px] font-black uppercase tracking-[0.15em] shadow-xs'
            }`}
          >
            <CheckCheckIcon size={16} className="text-base" aria-hidden />
            Submit Test
          </button>
        </div>
      </div>
    </div>
  );
}
