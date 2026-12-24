import type { SubmitAttemptResult } from '../../services/studentTestService';
import type { SectionResult } from './examSessionUtils';

/** Shown while the attempt is being saved. */
export function ExamSavingScreen({ embedded }: { embedded: boolean }) {
  return (
    <div
      className={`flex flex-col items-center justify-center p-6 font-sans ${
        embedded ? 'absolute inset-0 z-20 rounded-xl bg-white/95' : 'fixed inset-0 z-120 bg-zinc-50'
      }`}
    >
      <div className="mb-4 size-10 animate-spin rounded-full border-4 border-zinc-200 border-t-zinc-900" />
      <p className="text-sm font-medium text-zinc-600">Saving your result…</p>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string | number; tone: string }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${tone}`}>{value}</p>
    </div>
  );
}

/** Score summary after submit (the server's scoring when there is one), with marks per section. */
export function ExamScorecard({
  embedded,
  topic,
  testId,
  serverSummary,
  local,
  marking = '+4 for a correct answer, −1 for a wrong one',
  questionCount,
  sections,
  onExit,
  exitButtonLabel,
  onReview,
  extraAction,
}: {
  embedded: boolean;
  topic: string;
  testId?: string | null;
  serverSummary: SubmitAttemptResult | null;
  local: {
    score: number;
    correct: number;
    wrong: number;
    attempted: number;
    max: number;
    partial: number;
  };
  /** The line beside the total: how the paper is marked. */
  marking?: string;
  questionCount: number;
  sections: SectionResult[];
  onExit: () => void;
  exitButtonLabel: string;
  onReview?: () => void;
  extraAction?: { label: string; onClick: () => void };
}) {
  const fromServer = serverSummary;
  const score = fromServer ? fromServer.score : local.score;
  const correct = fromServer ? fromServer.correct_count : local.correct;
  const wrong = fromServer ? fromServer.wrong_count : local.wrong;
  const attempted = fromServer ? fromServer.attempted_count : local.attempted;
  const maxMarks = fromServer ? fromServer.max_score : local.max;
  const unanswered = fromServer ? fromServer.unanswered_count : questionCount - attempted;
  const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;

  return (
    <div
      className={`font-sans ${
        embedded
          ? 'relative mx-auto w-full max-w-md'
          : 'fixed inset-0 z-120 overflow-y-auto bg-zinc-50'
      }`}
    >
      <div className={`mx-auto w-full max-w-3xl ${embedded ? 'p-2' : 'px-4 py-10 sm:py-14'}`}>
        <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">Result</p>
        <h1 className="mt-1 text-2xl font-semibold text-zinc-900">{topic}</h1>
        {testId && fromServer ? (
          <p className="mt-1 text-sm text-emerald-700">Saved to your record</p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-6">
          <div>
            <p className="text-sm text-zinc-500">Total marks</p>
            <p className="mt-1 text-5xl font-semibold tabular-nums text-zinc-900">
              {score}
              <span className="ml-2 text-xl font-normal text-zinc-400">/ {maxMarks}</span>
            </p>
          </div>
          <p className="text-sm text-zinc-500">{marking}</p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Attempted" value={attempted} tone="text-zinc-900" />
          <Stat label="Correct" value={correct} tone="text-emerald-700" />
          <Stat label="Wrong" value={wrong} tone="text-rose-700" />
          <Stat label="Accuracy" value={`${accuracy}%`} tone="text-zinc-900" />
        </div>
        {unanswered > 0 ? (
          <p className="mt-3 text-sm text-zinc-500">{unanswered} not answered</p>
        ) : null}
        {!fromServer && local.partial > 0 ? (
          <p className="mt-1 text-sm text-amber-700">{local.partial} partly correct</p>
        ) : null}

        {!fromServer && sections.length > 1 ? (
          <div className="mt-6 overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-left text-xs text-zinc-500">
                  <th className="px-4 py-3 font-medium">Subject</th>
                  <th className="px-4 py-3 text-right font-medium">Correct</th>
                  <th className="px-4 py-3 text-right font-medium">Wrong</th>
                  <th className="px-4 py-3 text-right font-medium">Not answered</th>
                  <th className="px-4 py-3 text-right font-medium">Marks</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {sections.map((s) => (
                  <tr key={s.label} className="border-b border-zinc-100 last:border-0">
                    <td className="px-4 py-3 font-medium text-zinc-900">{s.label}</td>
                    <td className="px-4 py-3 text-right text-emerald-700">{s.correct}</td>
                    <td className="px-4 py-3 text-right text-rose-700">{s.wrong}</td>
                    <td className="px-4 py-3 text-right text-zinc-500">{s.skipped}</td>
                    <td className="px-4 py-3 text-right font-semibold text-zinc-900">
                      {s.marks} <span className="font-normal text-zinc-400">/ {s.max}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        <div className="mt-8 flex flex-wrap gap-3">
          {onReview ? (
            <button
              type="button"
              onClick={onReview}
              className="rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
            >
              Review answers
            </button>
          ) : null}
          {extraAction ? (
            <button
              type="button"
              onClick={extraAction.onClick}
              className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              {extraAction.label}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onExit}
            className="rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            {exitButtonLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
