import { Clock as ClockIcon, Maximize2, Minimize2, X as XIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  type AutosaveState,
  type ConnectionState,
  formatTime,
  INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT,
} from './examSessionUtils';

const canFullscreen = () =>
  typeof document !== 'undefined' &&
  typeof document.documentElement.requestFullscreen === 'function';

/** The browser's own full screen: whether it is on, and a toggle. */
function useBrowserFullscreen() {
  const [on, setOn] = useState(
    () => typeof document !== 'undefined' && !!document.fullscreenElement,
  );
  useEffect(() => {
    const sync = () => setOn(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  };
  return { on, toggle };
}

/** Exam title bar (title, timer, full screen, exit) and a thin bar of answered questions. */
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
  title,
  subtitle,
  answeredCount,
  review,
  onQuit,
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
  title: string;
  subtitle?: string;
  answeredCount: number;
  review: boolean;
  onQuit: () => void;
}) {
  const fullscreen = useBrowserFullscreen();
  const total = displayQuestions.length;

  if (embedded) {
    return (
      <>
        <header className="z-20 flex h-11 shrink-0 items-center justify-between gap-2 border-b border-zinc-200/80 bg-white px-3 shadow-xs">
          <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-zinc-600">
            Practice
          </span>
          <span
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[11px] font-bold ${
              timeLeft < 300
                ? 'animate-pulse border-rose-200 bg-rose-50 text-rose-600'
                : 'border-zinc-200 bg-zinc-50 text-zinc-800'
            }`}
          >
            {formatTime(timeLeft)}
          </span>
        </header>
        <div className="h-0.5 w-full shrink-0 bg-zinc-100">
          <div
            className="h-full bg-blue-700 transition-all duration-500 ease-out"
            style={{ width: `${((currentQuestionIndex + 1) / total) * 100}%` }}
          />
        </div>
      </>
    );
  }

  const low = timeLeft < 300;
  return (
    <>
      <header className="z-20 flex h-14 shrink-0 items-center gap-2 border-b border-zinc-200 bg-white px-3 sm:gap-3 sm:px-5">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-semibold text-zinc-900 sm:text-[15px]">{title}</h1>
          {subtitle ? <p className="truncate text-xs text-zinc-500">{subtitle}</p> : null}
        </div>
        {attemptId && autosaveState !== 'idle' && (
          <span
            className={`hidden text-xs font-medium sm:inline ${
              autosaveState === 'error'
                ? 'text-rose-600'
                : autosaveState === 'saving'
                  ? 'text-amber-600'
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
        {attemptId && connectionState !== 'online' && (
          <span className="hidden rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs text-amber-800 sm:inline">
            {connectionState === 'offline'
              ? 'Offline, saved on this device'
              : connectionState === 'syncing'
                ? 'Syncing'
                : 'Saved on this device'}
          </span>
        )}
        {enableIntegrityWarnings && integrityWarningCount > 0 && (
          <span className="hidden rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs text-amber-800 sm:inline">
            Warnings {Math.min(integrityWarningCount, INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT)}/
            {INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT}
          </span>
        )}
        {review ? (
          <span className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700">
            Reviewing answers
          </span>
        ) : (
          <div
            role="timer"
            aria-label="Time left"
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-sm font-semibold tabular-nums ${
              low
                ? 'animate-pulse border-rose-200 bg-rose-50 text-rose-700'
                : 'border-zinc-200 bg-zinc-50 text-zinc-900'
            }`}
          >
            <ClockIcon size={14} aria-hidden className={low ? 'text-rose-500' : 'text-zinc-400'} />
            {formatTime(timeLeft)}
          </div>
        )}
        {canFullscreen() && !enableIntegrityWarnings && (
          <button
            type="button"
            onClick={fullscreen.toggle}
            className="hidden size-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 sm:flex"
            aria-label={fullscreen.on ? 'Leave full screen' : 'Full screen'}
            title={fullscreen.on ? 'Leave full screen' : 'Full screen'}
          >
            {fullscreen.on ? (
              <Minimize2 size={17} aria-hidden />
            ) : (
              <Maximize2 size={17} aria-hidden />
            )}
          </button>
        )}
        {!enableIntegrityWarnings && (
          <button
            type="button"
            onClick={onQuit}
            className="flex h-9 items-center gap-1 rounded-lg px-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 sm:px-3"
          >
            <XIcon size={17} aria-hidden />
            <span className="hidden sm:inline">Exit</span>
          </button>
        )}
      </header>
      <div
        className="h-0.5 w-full shrink-0 bg-zinc-100"
        role="progressbar"
        aria-label="Questions answered"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={answeredCount}
      >
        <div
          className="h-full bg-emerald-500 transition-all duration-500 ease-out"
          style={{ width: `${total ? (answeredCount / total) * 100 : 0}%` }}
        />
      </div>
    </>
  );
}
