import { shortSource } from '@kiwiteach/shared/paper-source';
import { ClipboardList, Play } from 'lucide-react';
import type React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { GoogleButton, googleStartHref } from '../../auth/GoogleButton';
import { SourceCredit } from '../../components/SourceCredit';
import { LandingCtaButton } from '../../features/landing/LandingCtaButton';
import { landingTheme } from '../../features/landing/theme';
import InteractiveQuizSession from '../../features/quiz/components/InteractiveQuizSession';
import type { Question } from '../../features/quiz/types';
import { apiDatabaseAdapter } from '../../services/databaseAdapter';
import { type PyqPaper, pyqRowToQuestion, sortRowsInPaperOrder, splitByPaper } from './neetPyqRows';
import { PyqPdfButton } from './PyqPdfButton';
import { NEET_PYQ_EXAM, type PyqExam, takePyqTestStart } from './pyqExams';

interface NeetPyqPageProps {
  isLoggedIn: boolean;
  onLoginClick: () => void;
  selectedYear?: number | null;
  onYearSelect?: (year: number) => void;
  /** Whose past papers: NEET unless told otherwise. */
  exam?: PyqExam;
}

const NeetPyqPage: React.FC<NeetPyqPageProps> = ({
  isLoggedIn,
  onLoginClick,
  selectedYear = null,
  onYearSelect,
  exam = NEET_PYQ_EXAM,
}) => {
  const PYQ_YEARS = exam.years;
  const firstYear = PYQ_YEARS[0];
  const lastYear = PYQ_YEARS[PYQ_YEARS.length - 1];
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
        const counts = await apiDatabaseAdapter.pyq.fetchYearCounts(firstYear, lastYear, exam.slug);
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
  }, [firstYear, lastYear, exam.slug]);

  useEffect(() => {
    if (paperChoice) {
      document.getElementById('pyq-years')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [paperChoice]);

  const availableYears = useMemo(
    () => PYQ_YEARS.filter((year) => (yearCounts[year] || 0) > 0),
    [PYQ_YEARS, yearCounts],
  );

  const startPaper = useCallback(
    (year: number, paper: PyqPaper, preview: boolean) => {
      const questions = sortRowsInPaperOrder(paper.rows)
        .map(pyqRowToQuestion)
        .filter((q): q is Question => q != null);
      if (questions.length === 0) {
        setError(`No attendable MCQ questions are uploaded for ${exam.name} ${year} yet.`);
        return;
      }
      setPaperChoice(null);
      setSession({ year, questions, preview, paperLabel: paper.label });
    },
    [exam.name],
  );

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
            ? await apiDatabaseAdapter.pyq.fetchYearPreview(year, exam.slug)
            : await apiDatabaseAdapter.pyq.fetchYearQuestions(year, 500, exam.slug),
        );

        if (papers.length === 0) {
          setError(`No attendable MCQ questions are uploaded for ${exam.name} ${year} yet.`);
          return;
        }
        if (papers.length > 1) {
          setPaperChoice({ year, preview, papers });
          return;
        }
        startPaper(year, papers[0], preview);
      } catch (e: unknown) {
        setError(
          e instanceof Error ? e.message : `Could not load ${exam.name} ${year} PYQ questions.`,
        );
      } finally {
        setStartingYear(null);
      }
    },
    [exam.name, exam.slug, isLoggedIn, onYearSelect, startPaper],
  );

  // A hub's year card asked for this paper: open the test straight away.
  useEffect(() => {
    if (selectedYear && takePyqTestStart(exam.slug, selectedYear)) void startYearTest(selectedYear);
  }, [exam.slug, selectedYear, startYearTest]);

  const { heading } = exam;
  const pageTitle = selectedYear
    ? (heading?.year(selectedYear) ?? `${exam.name} ${selectedYear} previous year question paper`)
    : (heading?.list ?? `Attend ${exam.name} previous year papers by year`);

  const pageSubtitle = selectedYear
    ? (heading?.yearLead(selectedYear) ??
      `Open the ${exam.name} ${selectedYear} PYQ test, practice online, and review answers after submission.`)
    : (heading?.listLead ??
      `Choose a year from ${firstYear} to ${lastYear} and attend the ${exam.name} paper online.`);

  if (session) {
    const signIn = () => {
      setSession(null);
      onLoginClick();
    };
    return (
      <InteractiveQuizSession
        key={`${session.year}-${session.paperLabel}-${session.preview}`}
        questions={session.questions}
        topic={`${exam.name} ${session.year} PYQ`}
        title={`${exam.name} ${session.year}`}
        subtitle={`${session.paperLabel} · +4 / −1 · ${shortSource(exam.slug, session.year)}`}
        onExit={() => setSession(null)}
        exitButtonLabel="Back to past papers"
        layout="fullscreen"
        showExplanations
        record={
          session.preview
            ? undefined
            : {
                kind: 'pyq',
                exam: exam.slug,
                year: session.year,
                paper: session.paperLabel.slice(0, 80),
                questionCount: session.questions.length,
              }
        }
        // The exam's own pace (NEET a minute a question, IAT three).
        examDurationSeconds={Math.max(60, session.questions.length * exam.secondsPerQuestion)}
        gate={
          session.preview
            ? ({ seeScore, close }) => (
                <SignInToContinue
                  examName={exam.name}
                  yearPath={exam.pathForYear(session.year)}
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
            {exam.name} PYQ
          </Badge>
          <h1 className="mt-6 font-heading text-4xl font-semibold tracking-tight text-white md:text-6xl">
            {pageTitle}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-white/75 md:text-lg">
            {pageSubtitle}
          </p>
          {selectedYear ? (
            <nav
              aria-label={`${exam.name} ${selectedYear} questions by subject`}
              className="mx-auto mt-5 flex max-w-2xl flex-wrap items-center justify-center gap-2 text-sm"
            >
              <span className="text-white/60">By subject:</span>
              {exam.subjects.map((s) => (
                <a
                  key={s}
                  href={`${exam.pathForYear(selectedYear)}/${s}`}
                  className="rounded-full border border-white/25 bg-white/10 px-3 py-1 font-medium text-white no-underline transition-colors hover:bg-white/20"
                >
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </a>
              ))}
            </nav>
          ) : exam.slug === 'neet' ? (
            <nav
              aria-label="NEET questions by chapter"
              className="mx-auto mt-5 flex max-w-2xl flex-wrap items-center justify-center gap-2 text-sm"
            >
              <span className="text-white/60">By chapter:</span>
              {['physics', 'chemistry', 'botany', 'zoology'].map((s) => (
                <a
                  key={s}
                  href={`/neet/pyq/${s}`}
                  className="rounded-full border border-white/25 bg-white/10 px-3 py-1 font-medium text-white no-underline transition-colors hover:bg-white/20"
                >
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </a>
              ))}
              <a
                href="/neet/chapter-weightage"
                className="rounded-full border border-white/25 bg-white/10 px-3 py-1 font-medium text-white no-underline transition-colors hover:bg-white/20"
              >
                Weightage
              </a>
              <a
                href="/neet/syllabus"
                className="rounded-full border border-white/25 bg-white/10 px-3 py-1 font-medium text-white no-underline transition-colors hover:bg-white/20"
              >
                Syllabus
              </a>
              <a
                href="/neet/exam-pattern"
                className="rounded-full border border-white/25 bg-white/10 px-3 py-1 font-medium text-white no-underline transition-colors hover:bg-white/20"
              >
                Pattern
              </a>
            </nav>
          ) : exam.guides ? (
            <nav
              aria-label={`${exam.name} guides`}
              className="mx-auto mt-5 flex max-w-2xl flex-wrap items-center justify-center gap-2 text-sm"
            >
              {exam.guides.map((g) => (
                <a
                  key={g.href}
                  href={g.href}
                  className="rounded-full border border-white/25 bg-white/10 px-3 py-1 font-medium text-white no-underline transition-colors hover:bg-white/20"
                >
                  {g.label}
                </a>
              ))}
            </nav>
          ) : null}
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
                {exam.name} PYQ list from {firstYear} to {lastYear}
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
                {exam.name} {paperChoice.year} has {paperChoice.papers.length} papers. Which one?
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

          <nav aria-label={`${exam.name} PYQ year list`}>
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
                        <span>
                          {exam.name} {year} PYQ
                        </span>
                      ) : (
                        <a
                          href={exam.pathForYear(year)}
                          onClick={(e) => {
                            e.preventDefault();
                            void startYearTest(year);
                          }}
                          aria-current={selectedYear === year ? 'page' : undefined}
                          className="no-underline transition-colors hover:text-primary"
                        >
                          {exam.name} {year} PYQ
                        </a>
                      )}
                    </h3>
                    <p className="mt-1.5 flex-1 text-sm leading-relaxed text-zinc-600">
                      {comingSoon
                        ? 'Questions for this year are not uploaded yet. Check back soon.'
                        : hasQuestions
                          ? `${count} questions · timed like ${exam.name}.`
                          : `Full paper, timed like ${exam.name}.`}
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
                      <div className="mt-4 flex gap-2">
                        <button
                          type="button"
                          onClick={() => void startYearTest(year)}
                          disabled={loadingThisYear || startingYear != null}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-wait disabled:opacity-60"
                        >
                          <Play className="size-3.5" aria-hidden />
                          {loadingThisYear ? 'Loading paper…' : 'Start test'}
                        </button>
                        <PyqPdfButton
                          examSlug={exam.slug}
                          examName={exam.name}
                          year={year}
                          className="px-4 text-sm"
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
          <SourceCredit exam={exam.slug} year={selectedYear} />
        </div>
      </section>
    </div>
  );
};

/** After the first questions: sign in (Google or an email code) to attend the whole paper. */
export function SignInToContinue({
  examName,
  yearPath,
  year,
  answeredUpTo,
  paperName,
  onEmail,
  onSeeScore,
  onClose,
}: {
  examName: string;
  yearPath: string;
  year: number;
  /** What the visitor is attending, if not "<exam> <year> paper" (e.g. "NEET full mock test 1"). */
  paperName?: string;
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
          You have done questions 1 to {answeredUpTo}. Sign in to attend the full{' '}
          {paperName ?? `${examName} ${year} paper`} and keep your results. It is free for students.
        </p>
        <div className="mt-5 grid gap-2">
          <GoogleButton href={googleStartHref(yearPath)} className="h-11" />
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
