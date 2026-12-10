import { ArrowLeft, ClipboardList, LockKeyhole, Play } from 'lucide-react';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { LandingCtaButton } from '../../features/landing/LandingCtaButton';
import { pathForNeetPyqYear } from '../../features/landing/marketingRoutes';
import { landingTheme } from '../../features/landing/theme';
import InteractiveQuizSession from '../../features/quiz/components/InteractiveQuizSession';
import type { Question, QuestionType } from '../../features/quiz/types';
import { supabaseDatabaseAdapter } from '../../services/databaseAdapter';

interface NeetPyqPageProps {
  isLoggedIn: boolean;
  onLoginClick: () => void;
  selectedYear?: number | null;
  onYearSelect?: (year: number) => void;
}

type PyqRow = {
  id: string;
  question_text: string;
  options: unknown;
  choice_a: string | null;
  choice_b: string | null;
  choice_c: string | null;
  choice_d: string | null;
  correct_answer: string | null;
  correct_index: number | null;
  explanation: string | null;
  question_type: string | null;
  question_format: string | null;
  difficulty: string | null;
  subject_name: string | null;
  chapter_name: string | null;
  topic_tag: string | null;
  year: number | null;
  paper_code: string | null;
  image_url: string | null;
  source_figure_url: string | null;
  metadata: Record<string, unknown> | null;
};

const PYQ_YEARS = Array.from({ length: 2026 - 2011 + 1 }, (_, i) => 2011 + i);

function getOptions(row: PyqRow): string[] {
  if (Array.isArray(row.options)) {
    const fromJson = row.options.map((x) => String(x ?? '').trim()).filter(Boolean);
    if (fromJson.length >= 2) return fromJson;
  }

  return [row.choice_a, row.choice_b, row.choice_c, row.choice_d]
    .map((x) => String(x ?? '').trim())
    .filter(Boolean);
}

function answerIndex(row: PyqRow, optionCount: number): number {
  if (
    typeof row.correct_index === 'number' &&
    row.correct_index >= 0 &&
    row.correct_index < optionCount
  ) {
    return row.correct_index;
  }

  const answer = String(row.correct_answer ?? '')
    .trim()
    .toUpperCase();
  const byLetter: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };
  if (answer in byLetter && byLetter[answer] < optionCount) return byLetter[answer];
  return 0;
}

function sourceQuestionNumber(row: PyqRow): string {
  const raw = row.metadata?.source_question_number;
  return raw == null ? '' : String(raw).trim();
}

function paperPart(row: PyqRow): string {
  const raw = row.metadata?.paper_part;
  return raw == null ? '' : String(raw).trim();
}

function sortRowsInPaperOrder(rows: PyqRow[]): PyqRow[] {
  return [...rows].sort((a, b) => {
    const paper = String(a.paper_code || '').localeCompare(String(b.paper_code || ''), undefined, {
      numeric: true,
      sensitivity: 'base',
    });
    if (paper !== 0) return paper;

    const part = paperPart(a).localeCompare(paperPart(b), undefined, {
      numeric: true,
      sensitivity: 'base',
    });
    if (part !== 0) return part;

    const qa = sourceQuestionNumber(a);
    const qb = sourceQuestionNumber(b);
    if (qa || qb) {
      return qa.localeCompare(qb, undefined, { numeric: true, sensitivity: 'base' });
    }

    return String(a.id).localeCompare(String(b.id));
  });
}

function pyqRowToQuestion(row: PyqRow): Question | null {
  const options = getOptions(row);
  if (options.length < 2) return null;

  const difficultyRaw = (row.difficulty || 'medium').toLowerCase();
  const difficulty: 'Easy' | 'Medium' | 'Hard' =
    difficultyRaw === 'easy' ? 'Easy' : difficultyRaw === 'hard' ? 'Hard' : 'Medium';

  const questionTypeRaw = (row.question_type || 'mcq').toLowerCase();
  const type: QuestionType = questionTypeRaw === 'reasoning' ? 'reasoning' : 'mcq';
  const label = sourceQuestionNumber(row);
  const text = label ? `${label}. ${row.question_text}` : row.question_text;

  return {
    id: row.id,
    type,
    text,
    options,
    correctIndex: answerIndex(row, options.length),
    explanation: row.explanation || '',
    difficulty,
    figureDataUrl: row.image_url || undefined,
    figure_url: row.image_url || undefined,
    sourceFigureDataUrl: row.source_figure_url || undefined,
    source_figure_url: row.source_figure_url || undefined,
    sourceChapterName: row.chapter_name || undefined,
    sourceSubjectName: row.subject_name || undefined,
    topic_tag: row.topic_tag || undefined,
  };
}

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
  const [session, setSession] = useState<{ year: number; questions: Question[] } | null>(null);
  const practiceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingCounts(true);
      try {
        const counts = await supabaseDatabaseAdapter.pyq.fetchYearCounts(2011, 2026);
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
    if (session) {
      practiceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [session]);

  const availableYears = useMemo(
    () => PYQ_YEARS.filter((year) => (yearCounts[year] || 0) > 0),
    [yearCounts],
  );

  const startYearTest = useCallback(
    async (year: number) => {
      onYearSelect?.(year);
      if (!isLoggedIn) {
        onLoginClick();
        return;
      }

      setStartingYear(year);
      setError(null);
      setSession(null);

      try {
        const questions = sortRowsInPaperOrder(
          await supabaseDatabaseAdapter.pyq.fetchYearQuestions(year, 300),
        )
          .map(pyqRowToQuestion)
          .filter((q): q is Question => q != null);

        if (questions.length === 0) {
          setError(`No attendable MCQ questions are uploaded for NEET ${year} yet.`);
          return;
        }

        setSession({ year, questions });
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : `Could not load NEET ${year} PYQ questions.`);
      } finally {
        setStartingYear(null);
      }
    },
    [isLoggedIn, onLoginClick, onYearSelect],
  );

  const pageTitle = selectedYear
    ? `NEET ${selectedYear} previous year question paper`
    : 'Attend NEET previous year papers by year';

  const pageSubtitle = selectedYear
    ? `Open the NEET ${selectedYear} PYQ test, practice online, and review answers after submission.`
    : 'Choose a NEET PYQ year from 2011 to 2026 and attend the paper online.';

  if (session) {
    return (
      <div ref={practiceRef} className="min-h-screen bg-muted/30 px-3 pb-10 pt-20 md:px-4 md:pt-24">
        <div className="mx-auto mb-4 flex max-w-7xl items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSession(null)}
            className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 shadow-xs transition-colors hover:bg-zinc-50"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            Back to PYQ years
          </button>
          <Badge variant="secondary" className="text-[10px] font-semibold uppercase tracking-wider">
            NEET {session.year}
          </Badge>
        </div>
        <InteractiveQuizSession
          questions={session.questions}
          topic={`NEET ${session.year} PYQ`}
          onExit={() => setSession(null)}
          exitButtonLabel="Back to NEET PYQ"
          layout="embedded"
          examDurationSeconds={Math.max(60, session.questions.length * 72)}
        />
      </div>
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
          {!isLoggedIn ? (
            <div className="mx-auto mt-8 max-w-md rounded-2xl border border-white/15 bg-white/10 p-4 text-left text-sm text-white/80 backdrop-blur-sm">
              <div className="flex gap-3">
                <LockKeyhole className="mt-0.5 size-5 shrink-0 text-[#f2c44e]" aria-hidden />
                <div>
                  <p className="font-semibold text-white">Sign in to attend a PYQ test.</p>
                  <p className="mt-1 text-white/65">
                    Past papers are free for students with a KiwiTeach account.
                  </p>
                  <LandingCtaButton className="mt-4 h-9! px-5! text-sm!" onClick={onLoginClick}>
                    Sign in to start
                  </LandingCtaButton>
                </div>
              </div>
            </div>
          ) : null}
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
                NEET PYQ list from 2011 to 2026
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
                        : isLoggedIn
                          ? hasQuestions
                            ? `${count} uploaded question${count === 1 ? '' : 's'} ready to attend.`
                            : 'Checking availability…'
                          : 'Sign in to attend this previous-year paper online.'}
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
                        {loadingThisYear
                          ? 'Loading paper...'
                          : isLoggedIn
                            ? `Attend ${year} test`
                            : 'Sign in to start'}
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

export default NeetPyqPage;
