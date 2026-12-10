import { ArrowLeft, Grid3X3, Loader2, Lock, X } from 'lucide-react';
import type React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  type B2cMockQuestion,
  type B2cMockReport,
  type B2cMockTest,
  getB2cMockTest,
  loadB2cFullQuestions,
  loadB2cPreviewQuestions,
  submitB2cMockAttempt,
} from '../../../services/b2cMockTests';
import {
  parsePseudoLatexAndMath,
  parsePseudoLatexAndMathAllowSafeHtml,
} from '../../../utils/latexParser';
import { LandingCtaButton } from '../LandingCtaButton';

const GUEST_PREVIEW_LIMIT = 3;

type Props = {
  dbSlug: string;
  testId: string;
  isLoggedIn: boolean;
  onBack: () => void;
  onSignUpClick: () => void;
  onLoginClick: () => void;
};

function formatMmSs(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

const RICH_HTML_CLASS =
  'math-content prose prose-sm mt-3 max-w-none text-foreground ' +
  '[&_.katex]:text-[1.05em] ' +
  '[&_table]:my-3 [&_table]:w-full [&_table]:min-w-[16rem] [&_table]:border-collapse [&_table]:text-sm ' +
  '[&_th]:border [&_th]:border-border [&_th]:bg-muted/60 [&_th]:px-2.5 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold ' +
  '[&_td]:border [&_td]:border-border [&_td]:px-2.5 [&_td]:py-2 ' +
  '[&_.table-scroll]:-mx-1 [&_.table-scroll]:overflow-x-auto [&_.table-scroll]:pb-1';

function renderMockStem(html: string): string {
  return parsePseudoLatexAndMathAllowSafeHtml(html || '(No stem)');
}

function renderMockOption(html: string): string {
  return parsePseudoLatexAndMath(html || '');
}

function QuestionNavGrid({
  questions,
  index,
  answers,
  isLoggedIn,
  onJump,
  compact,
}: {
  questions: B2cMockQuestion[];
  index: number;
  answers: Record<string, string>;
  isLoggedIn: boolean;
  onJump: (i: number) => void;
  compact?: boolean;
}) {
  return (
    <div
      className={`grid gap-1.5 ${compact ? 'grid-cols-8 sm:grid-cols-10' : 'grid-cols-8 sm:grid-cols-10 md:grid-cols-12'}`}
      role="listbox"
      aria-label="Question navigation"
    >
      {questions.map((q, i) => {
        const answered = Boolean(answers[q.id]);
        const current = i === index;
        const locked = !isLoggedIn && i >= GUEST_PREVIEW_LIMIT;
        return (
          <button
            key={q.id}
            type="button"
            role="option"
            aria-selected={current}
            aria-label={`Question ${i + 1}${answered ? ', answered' : ''}${locked ? ', locked — sign up' : ''}`}
            onClick={() => onJump(i)}
            className={[
              'relative flex h-9 min-w-0 items-center justify-center rounded-lg text-xs font-semibold transition',
              'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/40',
              current && !locked
                ? 'bg-primary text-primary-foreground shadow-xs'
                : current && locked
                  ? 'bg-primary/40 text-primary-foreground ring-2 ring-primary/30'
                  : answered
                    ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                    : locked
                      ? 'bg-zinc-200/80 text-zinc-400 opacity-70 hover:opacity-90'
                      : 'bg-muted text-foreground hover:bg-muted/80',
            ].join(' ')}
          >
            {i + 1}
            {locked ? (
              <Lock className="absolute right-0.5 top-0.5 h-2.5 w-2.5 opacity-70" aria-hidden />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export const MockTestAttempt: React.FC<Props> = ({
  dbSlug,
  testId,
  isLoggedIn,
  onBack,
  onSignUpClick,
  onLoginClick,
}) => {
  const [test, setTest] = useState<B2cMockTest | null>(null);
  const [questions, setQuestions] = useState<B2cMockQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [startedAt] = useState(() => new Date().toISOString());
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [report, setReport] = useState<B2cMockReport | null>(null);
  const [gateOpen, setGateOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const loadQuestions = useCallback(
    async (loggedIn: boolean, meta: B2cMockTest) => {
      if (meta.access_tier === 'paid') {
        setQuestions([]);
        return;
      }
      const seed = startedAt;
      if (loggedIn) {
        setQuestions(await loadB2cFullQuestions(meta.id, seed));
      } else {
        setQuestions(await loadB2cPreviewQuestions(meta.id, seed));
      }
    },
    [startedAt],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      setReport(null);
      try {
        const meta = await getB2cMockTest(testId);
        if (!meta) {
          if (!cancelled) setError('Mock test not found');
          return;
        }
        if (!cancelled) {
          setTest(meta);
          setSecondsLeft(meta.duration_minutes * 60);
        }
        await loadQuestions(isLoggedIn, meta);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load mock test');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [testId, isLoggedIn, loadQuestions]);

  useEffect(() => {
    if (secondsLeft == null || report || !test || test.access_tier === 'paid') return;
    if (secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s == null ? s : Math.max(0, s - 1)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [secondsLeft, report, test]);

  const current = questions[index] ?? null;
  const isGuestPreview = !isLoggedIn;
  const currentLocked =
    isGuestPreview &&
    (index >= GUEST_PREVIEW_LIMIT || (current != null && current.options.length === 0));
  const previewExhausted =
    isGuestPreview && index >= GUEST_PREVIEW_LIMIT - 1 && questions.length > 0;
  const totalQuestions = Math.max(questions.length, test?.question_count ?? 0);

  const answeredCount = useMemo(
    () =>
      questions.reduce((n, q, i) => {
        if (!isLoggedIn && i >= GUEST_PREVIEW_LIMIT) return n;
        return n + (answers[q.id] ? 1 : 0);
      }, 0),
    [answers, questions, isLoggedIn],
  );

  const progressLabel = useMemo(() => {
    if (!totalQuestions) return '0 / 0';
    return `${Math.min(index + 1, totalQuestions)} / ${totalQuestions}${
      isGuestPreview ? ' (preview)' : ''
    }`;
  }, [index, totalQuestions, isGuestPreview]);

  const jumpTo = (i: number) => {
    if (!isLoggedIn && i >= GUEST_PREVIEW_LIMIT) {
      setGateOpen(true);
      setPaletteOpen(false);
      return;
    }
    setIndex(i);
    setPaletteOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectOption = (displayKey: string) => {
    if (!current || report) return;
    if (!isLoggedIn && index >= GUEST_PREVIEW_LIMIT) {
      setGateOpen(true);
      return;
    }
    const opt = current.options.find((o) => o.key === displayKey);
    const bankKey = opt?.sourceKey ?? displayKey;
    setAnswers((prev) => ({ ...prev, [current.id]: bankKey }));
  };

  const isOptionSelected = (opt: { key: string; sourceKey?: string }) =>
    answers[current?.id ?? ''] === (opt.sourceKey ?? opt.key);

  const goNext = () => {
    if (!isLoggedIn && index >= GUEST_PREVIEW_LIMIT - 1) {
      setGateOpen(true);
      return;
    }
    setIndex((i) => Math.min(i + 1, Math.max(0, questions.length - 1)));
  };

  const goPrev = () => setIndex((i) => Math.max(0, i - 1));

  const handleSubmit = async () => {
    if (!test || !isLoggedIn || test.access_tier !== 'free') {
      setGateOpen(true);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const elapsed = test.duration_minutes * 60 - (secondsLeft ?? 0);
      const result = await submitB2cMockAttempt({
        testId: test.id,
        answers,
        startedAt,
        durationSeconds: Math.max(0, elapsed),
      });
      setReport(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submit failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <section className="border-b border-border bg-background px-4 pb-24 pt-28 md:px-6 md:pt-24">
        <div className="mx-auto flex max-w-3xl items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Loading mock test…
        </div>
      </section>
    );
  }

  if (error && !test) {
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

  if (test?.access_tier === 'paid') {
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

  if (report) {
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

  return (
    <section className="border-b border-border bg-background px-3 pb-28 pt-24 sm:px-4 md:px-6 md:pb-24 md:pt-24">
      <div className="mx-auto max-w-3xl">
        {/* Sticky attempt chrome */}
        <div className="sticky top-14 z-30 -mx-3 mb-4 border-b border-border/80 bg-background/95 px-3 py-2.5 backdrop-blur-sm supports-backdrop-filter:bg-background/80 sm:-mx-4 sm:px-4 md:static md:mx-0 md:mb-6 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Exit
            </button>
            <div className="flex items-center gap-2 text-sm">
              <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground sm:text-sm sm:px-3">
                {progressLabel}
              </span>
              {secondsLeft != null ? (
                <span className="rounded-full border border-border px-2.5 py-1 font-mono text-xs text-foreground sm:px-3 sm:text-sm">
                  {formatMmSs(secondsLeft)}
                </span>
              ) : null}
              {questions.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-border bg-card px-2.5 text-xs font-semibold md:hidden"
                  aria-expanded={paletteOpen}
                >
                  <Grid3X3 className="h-3.5 w-3.5" aria-hidden />
                  Grid
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <h1 className="font-heading text-xl font-semibold tracking-tight text-foreground sm:text-2xl md:text-3xl">
          {test?.title}
        </h1>
        {questions.length > 0 ? (
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            {isGuestPreview
              ? `Preview open · ${GUEST_PREVIEW_LIMIT} of ${totalQuestions} unlocked · rest greyed until signup`
              : `Answered ${answeredCount} of ${totalQuestions}`}
          </p>
        ) : null}

        {error ? (
          <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </p>
        ) : null}

        {/* Desktop / tablet palette */}
        {questions.length > 0 ? (
          <div className="mt-5 hidden rounded-2xl border border-border bg-card p-4 md:block">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Question palette
              </p>
              <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded bg-primary" /> Current
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded bg-emerald-200" /> Answered
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded bg-muted" /> Open
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded bg-zinc-300" /> Locked
                </span>
              </div>
            </div>
            <QuestionNavGrid
              questions={questions}
              index={index}
              answers={answers}
              isLoggedIn={isLoggedIn}
              onJump={jumpTo}
            />
          </div>
        ) : null}

        {questions.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-card p-8 text-center">
            <p className="text-sm text-muted-foreground">
              Questions for this mock are not loaded yet. You can still browse the catalog — we will
              add the paper soon.
            </p>
            {!isLoggedIn ? (
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <LandingCtaButton onClick={onSignUpClick}>Sign up for updates</LandingCtaButton>
                <button
                  type="button"
                  onClick={onLoginClick}
                  className="inline-flex h-11 items-center rounded-full border border-border px-5 text-sm font-medium"
                >
                  Sign in
                </button>
              </div>
            ) : null}
          </div>
        ) : current ? (
          <div className="mt-5 rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5 md:mt-6 md:p-7">
            {currentLocked ? (
              <div className="py-6 text-center">
                <Lock className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
                <h2 className="mt-3 font-heading text-lg font-semibold">
                  Question {index + 1} is locked
                </h2>
                <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
                  Guests can try the first {GUEST_PREVIEW_LIMIT} questions. Sign up free to unlock
                  all {totalQuestions} and save your score.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <LandingCtaButton onClick={onSignUpClick}>Sign up free</LandingCtaButton>
                  <button
                    type="button"
                    onClick={onLoginClick}
                    className="inline-flex h-11 items-center rounded-full border border-border px-5 text-sm font-medium"
                  >
                    Sign in
                  </button>
                </div>
              </div>
            ) : (
              <>
                {(current.class_name || current.subject_name || current.chapter_name) && (
                  <p className="mb-3 text-xs font-medium text-emerald-800">
                    {[current.class_name, current.subject_name, current.chapter_name]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Question {index + 1}
                </p>
                <div
                  className={RICH_HTML_CLASS}
                  dangerouslySetInnerHTML={{
                    __html: renderMockStem(current.stem_html),
                  }}
                />
                <div className="mt-5 grid gap-2">
                  {current.options.map((opt) => {
                    const selected = isOptionSelected(opt);
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => selectOption(opt.key)}
                        className={`rounded-xl border px-3 py-3 text-left text-sm transition sm:px-4 ${
                          selected
                            ? 'border-primary bg-primary/10 text-foreground'
                            : 'border-border bg-background hover:border-primary/40'
                        }`}
                      >
                        <span className="mr-2 font-semibold">{opt.key}.</span>
                        <span
                          className="math-content inline [&_.katex]:text-[1.05em]"
                          dangerouslySetInnerHTML={{ __html: renderMockOption(opt.html || '') }}
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={goPrev}
                    disabled={index === 0}
                    className="min-h-11 rounded-full border border-border px-4 py-2 text-sm font-medium disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <div className="flex flex-wrap gap-2">
                    {isLoggedIn && index === questions.length - 1 ? (
                      <LandingCtaButton onClick={handleSubmit} disabled={submitting}>
                        {submitting ? 'Submitting…' : 'Submit test'}
                      </LandingCtaButton>
                    ) : (
                      <LandingCtaButton
                        onClick={() => {
                          if (previewExhausted && !isLoggedIn) setGateOpen(true);
                          else goNext();
                        }}
                      >
                        {!isLoggedIn && index >= GUEST_PREVIEW_LIMIT - 1
                          ? 'Continue (sign up)'
                          : 'Next'}
                      </LandingCtaButton>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        ) : null}

        {/* Mobile bottom palette sheet */}
        {paletteOpen && questions.length > 0 ? (
          <div className="fixed inset-0 z-70 flex items-end bg-zinc-950/45 md:hidden">
            <button
              type="button"
              className="absolute inset-0"
              aria-label="Close question grid"
              onClick={() => setPaletteOpen(false)}
            />
            <div className="relative max-h-[75vh] w-full overflow-y-auto rounded-t-2xl border border-border bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <p className="font-heading text-base font-semibold">Jump to question</p>
                  <p className="text-xs text-muted-foreground">
                    Answered {answeredCount} · Q{index + 1} of {questions.length}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPaletteOpen(false)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>
              <div className="mb-3 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded bg-primary" /> Current
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded bg-emerald-200" /> Answered
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded bg-muted" /> Open
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded bg-zinc-300" /> Locked
                </span>
              </div>
              <QuestionNavGrid
                questions={questions}
                index={index}
                answers={answers}
                isLoggedIn={isLoggedIn}
                onJump={jumpTo}
                compact
              />
            </div>
          </div>
        ) : null}

        {(gateOpen || (!isLoggedIn && index >= GUEST_PREVIEW_LIMIT)) && !isLoggedIn ? (
          <div className="fixed inset-0 z-70 flex items-end justify-center bg-zinc-950/45 p-4 sm:items-center">
            <div className="w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-xl">
              <h2 className="font-heading text-xl font-semibold">Sign up to continue</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                You have previewed {GUEST_PREVIEW_LIMIT} questions. Create a free account to unlock
                the rest of this mock and save your report.
              </p>
              <div className="mt-5 flex flex-col gap-2">
                <LandingCtaButton
                  className="w-full"
                  onClick={() => {
                    setGateOpen(false);
                    onSignUpClick();
                  }}
                >
                  Sign up free
                </LandingCtaButton>
                <button
                  type="button"
                  className="inline-flex h-11 w-full items-center justify-center rounded-full border border-border text-sm font-medium"
                  onClick={() => {
                    setGateOpen(false);
                    onLoginClick();
                  }}
                >
                  Already have an account? Sign in
                </button>
                <button
                  type="button"
                  className="mt-1 text-sm text-muted-foreground hover:text-foreground"
                  onClick={() => {
                    setGateOpen(false);
                    setIndex(Math.min(index, GUEST_PREVIEW_LIMIT - 1));
                  }}
                >
                  Stay on preview
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
};

export default MockTestAttempt;
