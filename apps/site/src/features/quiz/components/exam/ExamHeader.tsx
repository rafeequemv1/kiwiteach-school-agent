import { Clock as ClockIcon, School as SchoolIcon, User as UserIcon } from 'lucide-react';
import {
  type AutosaveState,
  type ConnectionState,
  formatTime,
  INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT,
} from './examSessionUtils';

/** Exam title bar (timer, save and connection status, warnings) and the progress bar. */
export function ExamHeader({
  embedded,
  enableIntegrityWarnings,
  attemptId,
  timeLeft,
  autosaveState,
  connectionState,
  integrityWarningCount,
  currentQuestionIndex,
  displayQuestions,
}: {
  embedded: boolean;
  enableIntegrityWarnings: boolean;
  attemptId?: string | null;
  timeLeft: number;
  autosaveState: AutosaveState;
  connectionState: ConnectionState;
  integrityWarningCount: number;
  currentQuestionIndex: number;
  displayQuestions: unknown[];
}) {
  return (
    <>
      <header
        className={`z-20 flex shrink-0 items-center justify-between border-b px-3 shadow-xs ${
          embedded
            ? 'h-11 gap-2 border-zinc-200/80 bg-white'
            : 'h-12 border-blue-950 bg-blue-950 text-white sm:h-14 sm:px-4 lg:px-5'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {!embedded && (
            <>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center border border-white/30 bg-white text-blue-950 sm:h-9 sm:w-9">
                <SchoolIcon size={19} aria-hidden />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-[10px] font-bold uppercase leading-none tracking-[0.18em] text-white sm:text-xs">
                  NEET Online Examination Console
                </h1>
                <span className="hidden text-[8px] font-semibold uppercase tracking-widest text-blue-100 sm:block">
                  National Test Practice Mode
                </span>
              </div>
            </>
          )}
          {embedded && (
            <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-zinc-600">
              Practice
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <div
            className={
              embedded
                ? `flex items-center gap-1 rounded-lg border px-2 py-1 font-mono font-bold ${
                    timeLeft < 300
                      ? 'animate-pulse border-rose-200 bg-rose-50 text-rose-600 text-[11px]'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-800 text-[11px]'
                  }`
                : `flex items-center gap-1.5 border px-2.5 py-1 sm:gap-2 sm:px-3 ${
                    timeLeft < 300
                      ? 'animate-pulse border-red-200 bg-red-50 text-red-700'
                      : 'border-white/30 bg-white text-blue-950 shadow-xs'
                  }`
            }
          >
            {!embedded && <ClockIcon size={15} aria-hidden />}
            {!embedded && (
              <span className="hidden text-[8px] font-bold uppercase tracking-widest text-blue-800 sm:inline">
                Time Left
              </span>
            )}
            <span
              className={embedded ? '' : 'font-mono text-xs font-black leading-none sm:text-sm'}
            >
              {formatTime(timeLeft)}
            </span>
          </div>
          {attemptId && autosaveState !== 'idle' && (
            <span
              className={`inline text-[8px] font-bold uppercase tracking-widest sm:text-[9px] ${
                autosaveState === 'error'
                  ? 'text-rose-500'
                  : autosaveState === 'saving'
                    ? 'text-amber-500'
                    : 'text-emerald-600'
              }`}
            >
              {autosaveState === 'saving'
                ? 'Saving…'
                : autosaveState === 'error'
                  ? 'Save issue'
                  : 'Saved'}
            </span>
          )}
          {!embedded && attemptId && (
            <span
              className={`inline rounded-sm border px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-widest sm:px-2 sm:py-1 sm:text-[8px] ${
                connectionState === 'offline'
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : connectionState === 'syncing'
                    ? 'border-blue-200 bg-blue-50 text-blue-800'
                    : connectionState === 'saved-local'
                      ? 'border-slate-200 bg-slate-50 text-slate-600'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700'
              }`}
            >
              {connectionState === 'offline'
                ? 'Offline · Local save'
                : connectionState === 'syncing'
                  ? 'Syncing'
                  : connectionState === 'saved-local'
                    ? 'Saved locally'
                    : 'Online'}
            </span>
          )}
          {!embedded && enableIntegrityWarnings && integrityWarningCount > 0 && (
            <span className="hidden rounded-sm border border-amber-300 bg-amber-50 px-2 py-1 text-[8px] font-bold uppercase tracking-widest text-amber-800 sm:inline">
              Warnings {Math.min(integrityWarningCount, INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT)}/
              {INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT}
            </span>
          )}
          {!embedded && (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-white/30 bg-blue-900 text-white">
              <UserIcon size={17} aria-hidden />
            </div>
          )}
        </div>
      </header>
      <div className={`w-full shrink-0 ${embedded ? 'h-0.5 bg-zinc-100' : 'h-1 bg-slate-300'}`}>
        <div
          className={`h-full transition-all duration-500 ease-out ${
            embedded ? 'bg-blue-700' : 'bg-blue-800'
          }`}
          style={{ width: `${((currentQuestionIndex + 1) / displayQuestions.length) * 100}%` }}
        />
      </div>
    </>
  );
}
