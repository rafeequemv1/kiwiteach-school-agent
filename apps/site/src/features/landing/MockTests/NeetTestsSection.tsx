import { shortSource } from '@kiwiteach/shared/paper-source';
import { ArrowRight, Loader2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { kiwiApi } from '@/lib/kiwiApi';
import { SourceCredit } from '../../../components/SourceCredit';
import { SignInToContinue } from '../../../pages/pyq-pages/NeetPyqPage';
import { pyqRowToQuestion } from '../../../pages/pyq-pages/neetPyqRows';
import InteractiveQuizSession from '../../quiz/components/InteractiveQuizSession';
import type { Question } from '../../quiz/types';

/**
 * NEET subject tests and chapter tests made of real past-paper questions
 * (apps/api lib/neet-tests.ts), in the same full-screen test as the past papers and
 * mocks: a minute a question, +4 / −1. A chapter page links here with #test=<slug>,
 * which opens that test straight away. Signed-out visitors attend the first
 * questions, then sign in.
 */
export type TestStats = {
  easy: number;
  medium: number;
  hard: number;
  class11: number;
  class12: number;
  chapters: number;
  from: number;
  to: number;
};
type TestSummary = {
  slug: string;
  kind: 'chapter' | 'subject';
  subject: string;
  chapter: string | null;
  title: string;
  question_count: number;
  stats: TestStats;
};
type Row = Parameters<typeof pyqRowToQuestion>[0];

const SUBJECTS = [
  { key: 'physics', name: 'Physics' },
  { key: 'chemistry', name: 'Chemistry' },
  { key: 'botany', name: 'Botany' },
  { key: 'zoology', name: 'Zoology' },
];
const PAGE_PATH = '/neet/mock-tests';

/** "Easy 16 · Medium 28 · Hard 1 · Class 11: 22, Class 12: 23" */
export function statsLine(s: TestStats): string {
  return `Easy ${s.easy} · Medium ${s.medium} · Hard ${s.hard} · Class 11: ${s.class11}, Class 12: ${s.class12}`;
}

export function NeetTestsSection({
  isLoggedIn,
  onLoginClick,
}: {
  isLoggedIn: boolean;
  onLoginClick: () => void;
}) {
  const [tests, setTests] = useState<TestSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<{
    test: TestSummary;
    questions: Question[];
    preview: boolean;
  } | null>(null);
  const autoStarted = useRef(false);

  useEffect(() => {
    let cancelled = false;
    kiwiApi<TestSummary[]>('/api/public/neet-tests')
      .then((rows) => {
        if (!cancelled) setTests(rows);
      })
      .catch(() => {
        if (!cancelled) setTests([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const start = useCallback(
    async (test: TestSummary) => {
      const preview = !isLoggedIn;
      setStarting(test.slug);
      setError(null);
      try {
        const rows = await kiwiApi<Row[]>(
          preview
            ? `/api/public/neet-tests/${test.slug}/preview`
            : `/api/content/neet-tests/${test.slug}`,
        );
        const questions = rows.map(pyqRowToQuestion).filter((q): q is Question => q != null);
        if (questions.length === 0) throw new Error('This test could not be loaded.');
        setSession({ test, questions, preview });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'This test could not be loaded.');
      } finally {
        setStarting(null);
      }
    },
    [isLoggedIn],
  );

  // A chapter page asked for its test: open it once the list is in.
  useEffect(() => {
    if (autoStarted.current || tests.length === 0) return;
    // Older links carry it as ?test=.
    const slug =
      new URLSearchParams(window.location.hash.slice(1)).get('test') ??
      new URLSearchParams(window.location.search).get('test');
    const test = slug ? tests.find((t) => t.slug === slug) : undefined;
    if (!test) return;
    autoStarted.current = true;
    window.history.replaceState(null, '', `${PAGE_PATH}#neet-tests`);
    void start(test);
  }, [tests, start]);

  if (session) {
    const signIn = () => {
      setSession(null);
      onLoginClick();
    };
    const { test } = session;
    return (
      <InteractiveQuizSession
        key={`${test.slug}-${session.preview}`}
        questions={session.questions}
        topic={test.title}
        title={test.title}
        subtitle={`${test.question_count} questions from NEET papers ${test.stats.from}–${test.stats.to} · +4 / −1 · ${shortSource('neet', null)}`}
        onExit={() => setSession(null)}
        exitButtonLabel="Back to tests"
        layout="fullscreen"
        showExplanations
        record={session.preview ? undefined : { kind: 'test', slug: test.slug }}
        examDurationSeconds={Math.max(60, test.question_count * 60)}
        gate={
          session.preview
            ? ({ seeScore, close }) => (
                <SignInToContinue
                  examName="NEET"
                  yearPath={PAGE_PATH}
                  year={0}
                  paperName={test.title}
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

  const subjectTests = tests.filter((t) => t.kind === 'subject');
  const chapterTests = tests.filter((t) => t.kind === 'chapter');

  return (
    <div className="mt-12" id="neet-tests">
      <h2 className="font-heading text-2xl font-semibold text-foreground">NEET subject tests</h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground md:text-base">
        45 questions from one subject in 45 minutes, spread over its chapters as the exam spreads
        them. Three tests per subject, with no question shared between them or with the full mocks.
      </p>
      {loading ? (
        <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading tests…
        </p>
      ) : null}
      {error ? (
        <p className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {subjectTests.map((test) => (
          <button
            key={test.slug}
            type="button"
            onClick={() => void start(test)}
            disabled={starting !== null}
            className="group rounded-2xl border border-border bg-card p-4 text-left shadow-xs transition hover:border-primary/40 hover:shadow-md disabled:opacity-60"
          >
            <span className="block font-heading text-base font-semibold text-foreground">
              {test.title}
            </span>
            <span className="mt-1 block text-sm text-muted-foreground">
              {test.question_count} questions · {test.question_count} min · {test.stats.chapters}{' '}
              chapters
            </span>
            <span className="mt-1 block text-xs text-muted-foreground">
              {statsLine(test.stats)}
            </span>
            <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
              {starting === test.slug ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Opening…
                </>
              ) : (
                <>
                  Start test
                  <ArrowRight
                    className="h-4 w-4 transition group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </>
              )}
            </span>
          </button>
        ))}
      </div>

      {chapterTests.length > 0 ? (
        <>
          <h2 className="mt-12 font-heading text-2xl font-semibold text-foreground">
            NEET chapter-wise tests
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground md:text-base">
            Each chapter's newest NEET questions (up to 45) as a timed test, a minute a question.{' '}
            {chapterTests.length} chapters have a test.
          </p>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {SUBJECTS.map((s) => {
              const list = chapterTests.filter((t) => t.subject === s.key);
              if (list.length === 0) return null;
              return (
                <div key={s.key} className="rounded-2xl border border-border bg-card p-4">
                  <h3 className="font-heading text-lg font-semibold text-foreground">{s.name}</h3>
                  <ul className="mt-2 divide-y divide-border">
                    {list.map((test) => (
                      <li key={test.slug}>
                        <button
                          type="button"
                          onClick={() => void start(test)}
                          disabled={starting !== null}
                          className="flex w-full items-center justify-between gap-3 py-2 text-left text-sm hover:text-primary disabled:opacity-60"
                        >
                          <span>{test.title.replace(/ chapter test$/, '')}</span>
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {starting === test.slug ? 'Opening…' : `${test.question_count} Qs`}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </>
      ) : null}
      {!isLoggedIn && tests.length > 0 ? (
        <p className="mt-4 text-xs text-muted-foreground">
          The first 10 questions of every test are open to everyone; sign in free to attend the
          whole test.
        </p>
      ) : null}
      <SourceCredit exam="neet" year={null} />
    </div>
  );
}

export default NeetTestsSection;
