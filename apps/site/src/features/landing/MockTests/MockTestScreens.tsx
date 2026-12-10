import { ArrowLeft, Loader2, Lock } from 'lucide-react';
import type { B2cMockReport, B2cMockTest } from '../../../services/b2cMockTests';

/** Shown while the test and its questions load. */
export function MockTestLoading() {
  return (
    <section className="border-b border-border bg-background px-4 pb-24 pt-28 md:px-6 md:pt-24">
      <div className="mx-auto flex max-w-3xl items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        Loading mock test…
      </div>
    </section>
  );
}

/** The test could not be loaded. */
export function MockTestLoadError({
  error,
  onBack,
  dbSlug,
}: {
  error: string | null;
  onBack: () => void;
  dbSlug: string;
}) {
  return (
    <section className="border-b border-border bg-background px-4 pb-24 pt-28 md:px-6 md:pt-24">
      <div className="mx-auto max-w-3xl">
        <button
          type="button"
          onClick={onBack}
          className="mb-6 text-sm text-muted-foreground hover:text-foreground"
        >
          ← Back to {dbSlug}
        </button>
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      </div>
    </section>
  );
}

/** Paid tests are not available on the free site. */
export function MockTestPaidGate({ test, onBack }: { test: B2cMockTest; onBack: () => void }) {
  return (
    <section className="border-b border-border bg-background px-4 pb-24 pt-28 md:px-6 md:pt-24">
      <div className="mx-auto max-w-3xl">
        <button
          type="button"
          onClick={onBack}
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back
        </button>
        <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
          <Lock className="mx-auto h-8 w-8 text-amber-700" aria-hidden />
          <h1 className="mt-4 font-heading text-2xl font-semibold">{test.title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Paid mocks will unlock soon.</p>
        </div>
      </div>
    </section>
  );
}

/** Score report after submitting. */
export function MockTestReportView({
  report,
  test,
  onBack,
}: {
  report: B2cMockReport;
  test: B2cMockTest | null;
  onBack: () => void;
}) {
  return (
    <section className="border-b border-border bg-background px-4 pb-24 pt-28 md:px-6 md:pt-24">
      <div className="mx-auto max-w-3xl">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">Result</h1>
        <p className="mt-2 text-muted-foreground">{test?.title}</p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Score</p>
            <p className="mt-1 text-2xl font-semibold">
              {report.score ?? 0} / {report.max_score ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Breakdown</p>
            <p className="mt-1 text-sm">
              Correct {report.correct_count ?? 0} · Wrong {report.wrong_count ?? 0} · Unattempted{' '}
              {report.unattempted_count ?? 0}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="mt-8 inline-flex h-10 items-center rounded-full border border-border px-4 text-sm font-medium"
        >
          Back to mocks
        </button>
      </div>
    </section>
  );
}
