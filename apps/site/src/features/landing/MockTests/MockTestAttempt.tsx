import { ArrowLeft, Grid3X3 } from 'lucide-react';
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
import { MockTestGuestGate, MockTestPaletteSheet } from './MockTestOverlays';
import { MockTestQuestionPanel } from './MockTestQuestionPanel';
import {
  MockTestLoadError,
  MockTestLoading,
  MockTestPaidGate,
  MockTestReportView,
} from './MockTestScreens';
import { formatMmSs, GUEST_PREVIEW_LIMIT, QuestionNavGrid } from './mockTestAttemptParts';
import { isPublicMockTest } from './publicMockTests';

type Props = {
  dbSlug: string;
  testId: string;
  isLoggedIn: boolean;
  onBack: () => void;
  onSignUpClick: () => void;
  onLoginClick: () => void;
};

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
        const meta = isPublicMockTest(dbSlug, testId) ? await getB2cMockTest(testId) : null;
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
  }, [dbSlug, testId, isLoggedIn, loadQuestions]);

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
    return <MockTestLoading />;
  }

  if (error && !test) {
    return <MockTestLoadError error={error} onBack={onBack} dbSlug={dbSlug} />;
  }

  if (test?.access_tier === 'paid') {
    return <MockTestPaidGate test={test} onBack={onBack} />;
  }

  if (report) {
    return <MockTestReportView report={report} test={test} onBack={onBack} />;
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

        <MockTestQuestionPanel
          questions={questions}
          isLoggedIn={isLoggedIn}
          onSignUpClick={onSignUpClick}
          onLoginClick={onLoginClick}
          current={current}
          currentLocked={currentLocked}
          index={index}
          totalQuestions={totalQuestions}
          isOptionSelected={isOptionSelected}
          selectOption={selectOption}
          goPrev={goPrev}
          handleSubmit={handleSubmit}
          submitting={submitting}
          previewExhausted={previewExhausted}
          setGateOpen={setGateOpen}
          goNext={goNext}
        />

        {/* Mobile bottom palette sheet */}
        <MockTestPaletteSheet
          paletteOpen={paletteOpen}
          questions={questions}
          setPaletteOpen={setPaletteOpen}
          answeredCount={answeredCount}
          index={index}
          answers={answers}
          isLoggedIn={isLoggedIn}
          jumpTo={jumpTo}
        />

        <MockTestGuestGate
          gateOpen={gateOpen}
          isLoggedIn={isLoggedIn}
          index={index}
          setGateOpen={setGateOpen}
          onSignUpClick={onSignUpClick}
          onLoginClick={onLoginClick}
          setIndex={setIndex}
        />
      </div>
    </section>
  );
};

export default MockTestAttempt;
