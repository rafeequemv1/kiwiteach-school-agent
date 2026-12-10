import type { SubmitAttemptResult } from '../../services/studentTestService';

/** Shown while the attempt is being saved. */
export function ExamSavingScreen({ embedded }: { embedded: boolean }) {
  return (
    <div
      className={`flex flex-col items-center justify-center p-6 font-sans ${
        embedded
          ? 'absolute inset-0 z-20 rounded-xl bg-white/95'
          : 'fixed inset-0 z-100 bg-slate-50'
      }`}
    >
      <div className="w-12 h-12 border-4 border-blue-100 border-t-blue-900 rounded-full animate-spin mb-4" />
      <p className="text-sm font-black text-slate-600 uppercase tracking-widest">
        Saving your result…
      </p>
    </div>
  );
}

/** Score summary after submit; prefers the server's scoring when available. */
export function ExamScorecard({
  embedded,
  topic,
  testId,
  serverSummary,
  local,
  questionCount,
  onExit,
  exitButtonLabel,
}: {
  embedded: boolean;
  topic: string;
  testId?: string | null;
  serverSummary: SubmitAttemptResult | null;
  local: { score: number; correct: number; wrong: number; attempted: number };
  questionCount: number;
  onExit: () => void;
  exitButtonLabel: string;
}) {
  const fromServer = serverSummary;
  const score = fromServer ? fromServer.score : local.score;
  const correct = fromServer ? fromServer.correct_count : local.correct;
  const wrong = fromServer ? fromServer.wrong_count : local.wrong;
  const attempted = fromServer ? fromServer.attempted_count : local.attempted;
  const maxMarks = fromServer ? fromServer.max_score : questionCount * 4;
  const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
  return (
    <div
      className={`flex flex-col items-center justify-center p-4 font-sans overflow-y-auto ${
        embedded
          ? 'relative w-full max-w-md mx-auto min-h-[200px]'
          : 'fixed inset-0 z-100 bg-slate-50'
      }`}
    >
      <div
        className={`bg-white w-full overflow-hidden animate-fade-in border border-zinc-200/80 ${
          embedded ? 'rounded-xl shadow-xs' : 'max-w-4xl rounded-md shadow-xl border-slate-200'
        }`}
      >
        <div
          className={`bg-blue-950 text-white flex justify-between items-center relative overflow-hidden ${
            embedded ? 'p-4' : 'p-8'
          }`}
        >
          <div className="relative z-10">
            <h1
              className={`font-black uppercase tracking-tight ${embedded ? 'text-lg' : 'text-3xl'}`}
            >
              Exam Scorecard
            </h1>
            <p className={`text-blue-100 font-medium mt-1 ${embedded ? 'text-xs' : 'text-sm'}`}>
              {topic}
            </p>
            {testId && fromServer && (
              <p className="text-[9px] font-bold text-blue-100/90 mt-2 uppercase tracking-widest">
                Saved to your record
              </p>
            )}
          </div>
          <div className="relative z-10 text-right">
            <p className={`font-black ${embedded ? 'text-2xl' : 'text-4xl'}`}>
              {score}{' '}
              <span className={`font-medium text-blue-100 ${embedded ? 'text-sm' : 'text-xl'}`}>
                / {maxMarks}
              </span>
            </p>
            <p className="text-[10px] uppercase font-bold text-blue-100 tracking-[0.2em]">
              Total Marks
            </p>
          </div>
        </div>
        <div className={embedded ? 'p-4' : 'p-8'}>
          <div
            className={`grid grid-cols-2 md:grid-cols-4 ${embedded ? 'gap-2 mb-4' : 'gap-6 mb-10'}`}
          >
            <div
              className={`bg-slate-50 rounded-xl border border-slate-100 text-center ${embedded ? 'p-3' : 'p-5 rounded-2xl'}`}
            >
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
                Attempted
              </p>
              <p className={`font-black text-slate-700 ${embedded ? 'text-xl' : 'text-3xl'}`}>
                {attempted}
              </p>
            </div>
            <div
              className={`bg-emerald-50 border border-emerald-100 text-center ${embedded ? 'p-3 rounded-xl' : 'p-5 rounded-2xl'}`}
            >
              <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-1">
                Correct
              </p>
              <p className={`font-black text-emerald-700 ${embedded ? 'text-xl' : 'text-3xl'}`}>
                {correct}
              </p>
            </div>
            <div
              className={`bg-rose-50 border border-rose-100 text-center ${embedded ? 'p-3 rounded-xl' : 'p-5 rounded-2xl'}`}
            >
              <p className="text-[10px] font-black text-rose-600 uppercase tracking-widest mb-1">
                Wrong
              </p>
              <p className={`font-black text-rose-700 ${embedded ? 'text-xl' : 'text-3xl'}`}>
                {wrong}
              </p>
            </div>
            <div
              className={`bg-blue-50 border border-blue-100 text-center ${embedded ? 'p-3 rounded-xl' : 'p-5 rounded-2xl'}`}
            >
              <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-1">
                Accuracy
              </p>
              <p className={`font-black text-blue-700 ${embedded ? 'text-xl' : 'text-3xl'}`}>
                {accuracy}%
              </p>
            </div>
          </div>
          {fromServer && fromServer.unanswered_count > 0 && (
            <p className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Unanswered: {fromServer.unanswered_count}
            </p>
          )}
        </div>
        <div
          className={`bg-slate-50 border-t border-slate-200 flex justify-center ${embedded ? 'p-3' : 'p-6'}`}
        >
          <button
            type="button"
            onClick={onExit}
            className={`bg-blue-950 text-white rounded-lg font-black uppercase tracking-[0.2em] hover:bg-blue-900 transition-colors shadow-lg shadow-slate-900/10 text-xs ${
              embedded ? 'px-6 py-2.5' : 'px-8 py-4 rounded-sm'
            }`}
          >
            {exitButtonLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
