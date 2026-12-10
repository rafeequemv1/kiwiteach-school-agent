import type { Dispatch, SetStateAction } from 'react';
import { formatTime, INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT } from './examSessionUtils';

/** Rules the student must accept before a strict exam starts (and fullscreen is entered). */
export function ExamFullscreenGate({
  embedded,
  enableIntegrityWarnings,
  fullscreenGateOpen,
  isSubmitted,
  questionCount,
  initialSeconds,
  prefersStandardStart,
  hasAcceptedExamRules,
  setHasAcceptedExamRules,
  enterFullscreenAndStart,
}: {
  embedded: boolean;
  enableIntegrityWarnings: boolean;
  fullscreenGateOpen: boolean;
  isSubmitted: boolean;
  questionCount: number;
  initialSeconds: number;
  prefersStandardStart: boolean;
  hasAcceptedExamRules: boolean;
  setHasAcceptedExamRules: Dispatch<SetStateAction<boolean>>;
  enterFullscreenAndStart: () => Promise<void>;
}) {
  return (
    <>
      {!embedded && enableIntegrityWarnings && fullscreenGateOpen && !isSubmitted && (
        <div className="fixed inset-0 z-145 flex items-center justify-center bg-slate-950/70 px-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="fullscreen-gate-title"
            className="w-full max-w-2xl rounded-sm border border-blue-200 bg-white shadow-2xl"
          >
            <div className="border-b border-blue-100 bg-blue-950 px-4 py-3 text-white">
              <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-blue-100">
                Secure Exam Mode
              </p>
              <h2 id="fullscreen-gate-title" className="mt-1 text-base font-bold">
                Online exam instructions
              </h2>
            </div>
            <div className="space-y-4 px-4 py-4 text-sm text-slate-700">
              <div className="grid gap-2 text-xs text-slate-600 sm:grid-cols-3">
                <div className="rounded-sm border border-slate-200 bg-slate-50 px-3 py-2">
                  <p className="font-bold uppercase tracking-wider text-slate-900">Questions</p>
                  <p>{questionCount}</p>
                </div>
                <div className="rounded-sm border border-slate-200 bg-slate-50 px-3 py-2">
                  <p className="font-bold uppercase tracking-wider text-slate-900">Timer</p>
                  <p>{formatTime(initialSeconds)}</p>
                </div>
                <div className="rounded-sm border border-slate-200 bg-slate-50 px-3 py-2">
                  <p className="font-bold uppercase tracking-wider text-slate-900">Warning Limit</p>
                  <p>{INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT} warnings</p>
                </div>
              </div>
              <ul className="list-disc space-y-2 pl-5 text-xs leading-relaxed">
                <li>
                  {prefersStandardStart
                    ? 'Stay on this exam screen until you submit.'
                    : 'Keep this exam in fullscreen until you submit.'}
                </li>
                <li>
                  Do not switch tabs, minimize the browser, use another window, or leave the exam
                  screen.
                </li>
                <li>
                  Copy, paste, right-click, print/save shortcuts, and developer shortcuts are
                  disabled.
                </li>
                <li>
                  Your answers are saved locally first and synced automatically when the internet
                  reconnects.
                </li>
                <li>
                  The exam auto-submits after {INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT} integrity
                  warnings.
                </li>
              </ul>
              <label className="flex items-start gap-2 rounded-sm border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={hasAcceptedExamRules}
                  onChange={(event) => setHasAcceptedExamRules(event.target.checked)}
                  className="mt-0.5"
                />
                <span>I have read the instructions and agree to follow the online exam rules.</span>
              </label>
            </div>
            <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-4 py-3">
              <button
                type="button"
                onClick={enterFullscreenAndStart}
                disabled={!hasAcceptedExamRules}
                className="rounded-sm bg-blue-950 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {prefersStandardStart ? 'Start exam' : 'I Agree · Enter Fullscreen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Warning shown after the student leaves the exam window or uses a blocked action. */
export function ExamIntegrityWarningDialog({
  embedded,
  enableIntegrityWarnings,
  integrityWarning,
  integrityWarningCount,
  isSubmitted,
  setIntegrityWarning,
}: {
  embedded: boolean;
  enableIntegrityWarnings: boolean;
  integrityWarning: { reason: string; eventType: string } | null;
  integrityWarningCount: number;
  isSubmitted: boolean;
  setIntegrityWarning: Dispatch<SetStateAction<{ reason: string; eventType: string } | null>>;
}) {
  return (
    <>
      {!embedded && enableIntegrityWarnings && integrityWarning && !isSubmitted && (
        <div className="fixed inset-0 z-150 flex items-center justify-center bg-slate-950/55 px-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="exam-integrity-warning-title"
            className="w-full max-w-md rounded-sm border border-amber-300 bg-white shadow-2xl"
          >
            <div className="border-b border-amber-200 bg-amber-50 px-4 py-3">
              <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-amber-700">
                Exam Integrity Warning
              </p>
              <h2
                id="exam-integrity-warning-title"
                className="mt-1 text-base font-bold text-slate-950"
              >
                Do not leave the exam window
              </h2>
            </div>
            <div className="space-y-3 px-4 py-4 text-sm text-slate-700">
              <p>{integrityWarning.reason}</p>
              <p className="rounded-sm border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600">
                Warning count:{' '}
                <span className="font-bold text-slate-950">
                  {integrityWarningCount}/{INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT}
                </span>
                . On the third warning, the exam will be auto-submitted.
              </p>
              <p className="text-xs text-slate-500">
                Please keep this exam tab open and visible until you submit the test.
              </p>
            </div>
            <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-4 py-3">
              <button
                type="button"
                onClick={() => setIntegrityWarning(null)}
                className="rounded-sm bg-blue-950 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-white hover:bg-blue-900"
              >
                I Understand
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
