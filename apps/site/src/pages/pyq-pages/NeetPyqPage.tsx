import { ClipboardList, Play } from 'lucide-react';
import type React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { GoogleButton, googleStartHref } from '../../auth/GoogleButton';
import { LandingCtaButton } from '../../features/landing/LandingCtaButton';
import { pathForNeetPyqYear } from '../../features/landing/marketingRoutes';
import { landingTheme } from '../../features/landing/theme';
import InteractiveQuizSession from '../../features/quiz/components/InteractiveQuizSession';
import type { Question } from '../../features/quiz/types';
import { apiDatabaseAdapter } from '../../services/databaseAdapter';
import { type PyqPaper, pyqRowToQuestion, sortRowsInPaperOrder, splitByPaper } from './neetPyqRows';

interface NeetPyqPageProps {
  isLoggedIn: boolean;
  onLoginClick: () => void;
  selectedYear?: number | null;
  onYearSelect?: (year: number) => void;
}

const PYQ_YEARS = Array.from({ length: 2026 - 2012 + 1 }, (_, i) => 2012 + i);

const NeetPyqPage: React.FC<NeetPyqPageProps> = ({
  isLoggedIn,
  onLoginClick,
  selectedYear = null,
  onYearSelect,
}) => {
  const [yearCounts, setYearCounts] = useState<Record<number, number>>({});
  const [loadingCounts, setLoadingCounts] = useState(false);
  const [startingYear, setStartingYear] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<{
    year: number;
    questions: Question[];
    preview: boolean;
    paperLabel: string;
  } | null>(null);
  // A year with more than one paper (a cancelled exam and its re-exam) asks which one first.
  const [paperChoice, setPaperChoice] = useState<{
    year: number;
    preview: boolean;
    papers: PyqPaper[];
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingCounts(true);
      try {
        const counts = await apiDatabaseAdapter.pyq.fetchYearCounts(2012, 2026);
        if (!cancelled) setYearCounts(counts);
      } catch {
        if (!cancelled) setYearCounts({});
      } finally {
        if (!cancelled) setLoadingCounts(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (paperChoice) {
      document.getElementById('pyq-years')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [paperChoice]);

  const availableYears = useMemo(
    () => PYQ_YEARS.filter((year) => (yearCounts[year] || 0) > 0),
    [yearCounts],
  );

  const startPaper = useCallback((year: number, paper: PyqPaper, preview: boolean) => {
    const questions = sortRowsInPaperOrder(paper.rows)
      .map(pyqRowToQuestion)
      .filter((q): q is Question => q != null);
    if (questions.length === 0) {
      setError(`No attendable MCQ questions are uploaded for NEET ${year} yet.`);
      return;
    }
    setPaperChoice(null);
    setSession({ year, questions, preview, paperLabel: paper.label });
  }, []);

  const startYearTest = useCallback(
    async (year: number) => {
      onYearSelect?.(year);
      // Signed-out visitors get the paper's first questions free; the rest
      // needs an account.
      const preview = !isLoggedIn;

      setStartingYear(year);
      setError(null);
      setSession(null);
      setPaperChoice(null);

      try {
        const papers = splitByPaper(
          preview
            ? await apiDatabaseAdapter.pyq.fetchYearPreview(year)
            : await apiDatabaseAdapter.pyq.fetchYearQuestions(year, 500),
        );

        if (papers.length === 0) {
          setError(`No attendable MCQ questions are uploaded for NEET ${year} yet.`);
          return;
        }
        if (papers.length > 1) {
          setPaperChoice({ year, preview, papers });
          return;
        }
        startPaper(year, papers[0], preview);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : `Could not load NEET ${year} PYQ questions.`);
      } finally {
        setStartingYear(null);
      }
    },
    [isLoggedIn, onYearSelect, startPaper],
  );

  const pageTitle = selectedYear
    ? `NEET ${selectedYear} previous year question paper`
    : 'Attend NEET previous year papers by year';

  const pageSubtitle = selectedYear
    ? `Open the NEET ${selectedYear} PYQ test, practice online, and review answers after submission.`
    : 'Choose a NEET PYQ year from 2012 to 2026 and attend the paper online.';

  if (session) {
    const signIn = () => {
      setSession(null);
      onLoginClick();
    };
    return (
      <InteractiveQuizSession
        key={`${session.year}-${session.paperLabel}-${session.preview}`}
        questions={session.questions}
        topic={`NEET ${session.year} PYQ`}
        title={`NEET ${session.year}`}
        subtitle={`${session.paperLabel} · +4 / −1`}
        onExit={() => setSession(null)}
        exitButtonLabel="Back to past papers"
        layout="fullscreen"
        // NEET gives a minute a question (180 questions in 3 hours).
        examDurationSeconds={Math.max(60, session.questions.length * 60)}
        gate={
          session.preview
            ? ({ seeScore, close }) => (
                <SignInToContinue
                  year={session.year}
                  answeredUpTo={session.questions.length}
                  onEmail={signIn}
                  onSeeScore={seeScore}
                  onClose={close}
                />
              )
            : undefined
        }
        resultAction={
          session.preview ? { label: 'Sign in to continue', onClick: signIn } : undefined
        }
      />
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <section
        className="relative overflow-hidden border-b border-border px-4 pb-12 pt-32 md:px-6 md:pb-16 md:pt-28"
        style={{ background: landingTheme.gradients.testPrepHero }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-100"
          style={{ background: landingTheme.gradients.neetHeroWash }}
        />
        <div className="absolute right-0 top-1/2 h-128 w-lg -translate-y-1/2 translate-x-1/3 rounded-full bg-cyan-400/20 blur-[110px]" />
        <div className="relative z-10 mx-auto max-w-5xl text-center">
          <Badge
            variant="outline"
            className="rounded-full border-white/25 bg-white/10 text-[11px] font-semibold uppercase tracking-wider text-indigo-100"
          >
            NEET PYQ
          </Badge>
          <h1 className="mt-6 font-heading text-4xl font-semibold tracking-tight text-white md:text-6xl">
            {pageTitle}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-white/75 md:text-lg">
            {pageSubtitle}
          </p>
          <LandingCtaButton
            className="mt-8 h-11! px-7! text-base!"
            onClick={() =>
              selectedYear && availableYears.includes(selectedYear)
                ? void startYearTest(selectedYear)
                : document
                    .getElementById('pyq-years')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
          >
            Start test
          </LandingCtaButton>
        </div>
      </section>

      <section id="pyq-years" className="bg-muted/30 px-4 py-10 md:px-6 md:py-14">
        <div className="mx-auto max-w-6xl">
          <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Breadcrumb years
              </p>
              <h2 className="mt-2 font-heading text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
                NEET PYQ list from 2012 to 2026
              </h2>
            </div>
            {isLoggedIn && (
              <p className="text-sm text-muted-foreground">
                {loadingCounts
                  ? 'Checking uploaded papers...'
                  : availableYears.length > 0
                    ? `${availableYears.length} year${availableYears.length === 1 ? '' : 's'} have uploaded questions.`
                    : 'No past-paper questions are uploaded yet.'}
              </p>
            )}
          </div>

          {error ? (
            <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
              {error}
            </div>
          ) : null}

          {paperChoice ? (
            <div className="mb-6 rounded-2xl border border-black bg-white p-5 shadow-xs">
              <p className="font-heading text-lg font-semibold text-black">
                NEET {paperChoice.year} has {paperChoice.papers.length} papers. Which one?
              </p>
              <ul className="mt-4 grid list-none gap-3 p-0 sm:grid-cols-2">
                {paperChoice.papers.map((paper) => (
                  <li key={paper.key} className="rounded-xl border border-border p-4">
                    <p className="font-semibold text-black">{paper.label}</p>
                    {paper.note ? <p className="mt-1 text-sm text-zinc-600">{paper.note}</p> : null}
                    <button
                      type="button"
                      onClick={() => startPaper(paperChoice.year, paper, paperChoice.preview)}
                      className="mt-3 inline-flex items-center justify-center gap-2 rounded-full bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
                    >
                      <Play className="size-3.5" aria-hidden />
                      Start test
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <nav aria-label="NEET PYQ year list">
            <ul className="grid list-none grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {PYQ_YEARS.map((year) => {
                const count = yearCounts[year] || 0;
                const hasQuestions = count > 0;
                const comingSoon =
                  !loadingCounts && Object.keys(yearCounts).length > 0 && !hasQuestions;
                const loadingThisYear = startingYear === year;
                return (
                  <li
                    key={year}
                    className={`flex min-h-44 flex-col rounded-2xl border bg-white p-5 shadow-xs ${
                      comingSoon
                        ? 'border-border opacity-80'
                        : selectedYear === year
                          ? 'border-black'
                          : 'border-border'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100 text-black">
                        <ClipboardList className="size-4" aria-hidden />
                      </div>
                      {comingSoon ? (
                        <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-black/70">
                          Coming soon
                        </span>
                      ) : null}
                    </div>
                    <h3 className="mt-4 font-heading text-xl font-semibold text-black">
                      {comingSoon ? (
                        <span>NEET {year} PYQ</span>
                      ) : (
                        <a
                          href={pathForNeetPyqYear(year)}
                          onClick={(e) => {
                            e.preventDefault();
                            void startYearTest(year);
                          }}
                          aria-current={selectedYear === year ? 'page' : undefined}
                          className="no-underline transition-colors hover:text-primary"
                        >
                          NEET {year} PYQ
                        </a>
                      )}
                    </h3>
                    <p className="mt-1.5 flex-1 text-sm leading-relaxed text-zinc-600">
                      {comingSoon
                        ? 'Questions for this year are not uploaded yet. Check back soon.'
                        : hasQuestions
                          ? `${count} questions · timed like NEET.`
                          : 'Full paper, timed like NEET.'}
                    </p>
                    {comingSoon ? (
                      <button
                        type="button"
                        disabled
                        className="mt-4 inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-full border border-border bg-zinc-100 px-4 py-2 text-sm font-semibold text-zinc-500"
                      >
                        Coming soon
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void startYearTest(year)}
                        disabled={loadingThisYear || startingYear != null}
                        className="mt-4 inline-flex items-center justify-center gap-2 rounded-full bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-wait disabled:opacity-60"
                      >
                        <Play className="size-3.5" aria-hidden />
                        {loadingThisYear ? 'Loading paper…' : 'Start test'}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </section>
    </div>
  );
};

/** After the first questions: sign in (Google or an email code) to attend the whole paper. */
function SignInToContinue({
  year,
  answeredUpTo,
  onEmail,
  onSeeScore,
  onClose,
}: {
  year: number;
  answeredUpTo: number;
  onEmail: () => void;
  onSeeScore: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-140 flex items-end justify-center p-4 sm:items-center">
      <button
        type="button"
        aria-label="Back to the questions"
        className="absolute inset-0 animate-fade-in bg-zinc-950/45"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pyq-signin-title"
        className="relative w-full max-w-sm animate-fade-in rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl"
      >
        <h2 id="pyq-signin-title" className="text-lg font-semibold text-zinc-900">
          Sign in to continue
        </h2>
        <p className="mt-2 text-sm text-zinc-600">
          You have done questions 1 to {answeredUpTo}. Sign in to attend the full NEET {year} paper
          and keep your results. It is free for students.
        </p>
        <div className="mt-5 grid gap-2">
          <GoogleButton href={googleStartHref(pathForNeetPyqYear(year))} className="h-11" />
          <button
            type="button"
            onClick={onEmail}
            className="h-11 rounded-md border border-zinc-300 bg-white text-sm font-medium text-zinc-800 hover:bg-zinc-50"
          >
            Use an email code
          </button>
        </div>
        <div className="mt-4 flex items-center justify-between text-sm">
          <button type="button" onClick={onClose} className="text-zinc-500 hover:text-zinc-900">
            Back to questions
          </button>
          <button
            type="button"
            onClick={onSeeScore}
            className="font-medium text-zinc-700 hover:text-zinc-900"
          >
            See my score
          </button>
        </div>
      </div>
    </div>
  );
}

export default NeetPyqPage;
