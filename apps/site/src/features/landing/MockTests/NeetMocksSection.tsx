import { shortSource } from '@kiwiteach/shared/paper-source';
import { ArrowRight, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { kiwiApi } from '@/lib/kiwiApi';
import { SourceCredit } from '../../../components/SourceCredit';
import { SignInToContinue } from '../../../pages/pyq-pages/NeetPyqPage';
import { pyqRowToQuestion } from '../../../pages/pyq-pages/neetPyqRows';
import InteractiveQuizSession from '../../quiz/components/InteractiveQuizSession';
import type { Question } from '../../quiz/types';
import { statsLine, type TestStats } from './NeetTestsSection';

/**
 * NEET full mock tests made of real past-paper questions (apps/api lib/neet-mocks.ts):
 * 180 questions in the current pattern, run in the same full-screen test as the
 * past papers. Signed-out visitors attend the first questions, then sign in.
 */
type MockSummary = {
  slug: string;
  title: string;
  question_count: number;
  stats: TestStats | null;
};
type Row = Parameters<typeof pyqRowToQuestion>[0];

const MOCK_PATH = '/neet/mock-tests';

export function NeetMocksSection({
  isLoggedIn,
  onLoginClick,
}: {
  isLoggedIn: boolean;
  onLoginClick: () => void;
}) {
  const [mocks, setMocks] = useState<MockSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<{
    mock: MockSummary;
    questions: Question[];
    preview: boolean;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    kiwiApi<MockSummary[]>('/api/public/neet-mocks')
      .then((rows) => {
        if (!cancelled) setMocks(rows);
      })
      .catch(() => {
        if (!cancelled) setMocks([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const start = async (mock: MockSummary) => {
    const preview = !isLoggedIn;
    setStarting(mock.slug);
    setError(null);
    try {
      const rows = await kiwiApi<Row[]>(
        preview
          ? `/api/public/neet-mocks/${mock.slug}/preview`
          : `/api/content/neet-mocks/${mock.slug}`,
      );
      const questions = rows.map(pyqRowToQuestion).filter((q): q is Question => q != null);
      if (questions.length === 0) throw new Error('This mock test could not be loaded.');
      setSession({ mock, questions, preview });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'This mock test could not be loaded.');
    } finally {
      setStarting(null);
    }
  };

  if (session) {
    const signIn = () => {
      setSession(null);
      onLoginClick();
    };
    return (
      <InteractiveQuizSession
        key={`${session.mock.slug}-${session.preview}`}
        questions={session.questions}
        topic={session.mock.title}
        title={session.mock.title}
        subtitle={`180 questions from NEET papers 2012–2026 · +4 / −1 · ${shortSource('neet', null)}`}
        onExit={() => setSession(null)}
        exitButtonLabel="Back to mock tests"
        layout="fullscreen"
        showExplanations
        record={session.preview ? undefined : { kind: 'mock', slug: session.mock.slug }}
        examDurationSeconds={180 * 60}
        gate={
          session.preview
            ? ({ seeScore, close }) => (
                <SignInToContinue
                  examName="NEET"
                  yearPath={MOCK_PATH}
                  year={0}
                  paperName={session.mock.title}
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
    <div className="mt-10" id="neet-mocks">
      <h2 className="font-heading text-2xl font-semibold text-foreground">NEET full mock tests</h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground md:text-base">
        Each mock is a full NEET paper in the 2026 pattern: 180 questions (Physics 45, Chemistry 45,
        Botany 45, Zoology 45), 3 hours, +4 for a correct answer and −1 for a wrong one. The
        questions are real NEET questions from 2012–2026, chosen so every chapter appears as often
        as it does in the exam, with chapters no longer in the syllabus left out. No question
        repeats across the mocks, and every one has an answer and explanation.
      </p>
      {loading ? (
        <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading mock tests…
        </p>
      ) : null}
      {error ? (
        <p className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {mocks.map((mock) => (
          <button
            key={mock.slug}
            type="button"
            onClick={() => void start(mock)}
            disabled={starting !== null}
            className="group rounded-2xl border border-border bg-card p-5 text-left shadow-xs transition hover:border-primary/40 hover:shadow-md disabled:opacity-60"
          >
            <span className="block font-heading text-lg font-semibold text-foreground">
              {mock.title}
            </span>
            <span className="mt-1 block text-sm text-muted-foreground">
              {mock.question_count} questions · 3 hours · 720 marks
            </span>
            {mock.stats ? (
              <span className="mt-1 block text-xs text-muted-foreground">
                {statsLine(mock.stats)} · {mock.stats.chapters} chapters
              </span>
            ) : null}
            <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
              {starting === mock.slug ? (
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
      {!isLoggedIn && mocks.length > 0 ? (
        <p className="mt-4 text-xs text-muted-foreground">
          The first 10 questions are open to everyone; sign in free to attend the whole mock.
        </p>
      ) : null}
      <SourceCredit exam="neet" year={null} />
    </div>
  );
}

export default NeetMocksSection;
