import { Loader2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import InteractiveQuizSession from '../../features/quiz/components/InteractiveQuizSession';
import type { Question } from '../../features/quiz/types';
import { SignInToContinue } from '../pyq-pages/NeetPyqPage';
import { pyqRowToQuestion } from '../pyq-pages/neetPyqRows';
import { PdfModal } from '../pyq-pages/PyqPdfButton';

/**
 * /iiser/mock-test/start: the screen that runs the IAT mock test series
 * (apps/api lib/iat-tests.ts). The part after the # says what to open:
 * #test=<slug> a test, #pdf=<name> a printable file. The Worker's pages under
 * /iiser/mock-test link here. Signed-out visitors attend the first questions.
 */
export const IAT_TEST_PATH = '/iiser/mock-test/start';
const SERIES = '/iiser/mock-test';
const CHAPTERS = `${SERIES}/chapter-wise`;
const BOOK = 'iat-mock-test-book';

type TestSummary = {
  slug: string;
  kind: 'full' | 'subject' | 'chapter';
  subject?: string;
  title: string;
  question_count: number;
  minutes: number;
};
type Row = Parameters<typeof pyqRowToQuestion>[0];
type Loaded = { test: TestSummary; questions: Question[]; preview: boolean };

async function getJson<T>(url: string): Promise<T | 'signin'> {
  const res = await fetch(url, { headers: { accept: 'application/json' } });
  if (res.status === 401) return 'signin';
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as T;
}

async function loadTest(slug: string): Promise<Loaded> {
  const api = (kind: 'public' | 'content', rest = '') =>
    `/api/${kind}/iat-tests${rest && `/${encodeURIComponent(slug)}${rest === '/' ? '' : rest}`}`;
  const [list, whole] = await Promise.all([
    getJson<TestSummary[]>(api('public')),
    getJson<Row[]>(api('content', '/')),
  ]);
  const preview = whole === 'signin';
  const rows = preview ? await getJson<Row[]>(api('public', '/preview')) : whole;
  const test = list === 'signin' ? undefined : list.find((t) => t.slug === slug);
  const questions =
    rows === 'signin' ? [] : rows.map(pyqRowToQuestion).filter((q): q is Question => q != null);
  if (!test || questions.length === 0) throw new Error('empty');
  return { test, questions, preview };
}

function pdfTitle(name: string): string {
  if (name === BOOK) return 'IAT mock test book';
  return `IAT mock test ${name.split('-').pop()}`;
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white px-6 text-center text-zinc-700">
      {children}
      <a href={SERIES} className="text-sm font-semibold text-zinc-900 underline">
        All IAT mock tests
      </a>
    </main>
  );
}

export default function IatTestPage() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const update = () => setHash(window.location.hash);
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  const { slug, pdf } = useMemo(() => {
    const q = new URLSearchParams(hash.slice(1));
    return { slug: q.get('test'), pdf: q.get('pdf') };
  }, [hash]);

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setLoaded(null);
    setFailed(false);
    if (!slug) return;
    let live = true;
    loadTest(slug)
      .then((l) => live && setLoaded(l))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [slug]);

  if (pdf) {
    const href = `/api/content/iat-pdf/${encodeURIComponent(pdf)}`;
    return (
      <>
        <Notice>
          <p className="text-lg font-semibold text-zinc-900">{pdfTitle(pdf)}</p>
        </Notice>
        <PdfModal
          title={`${pdfTitle(pdf)} (PDF)`}
          note="With answer key and explanations"
          href={href}
          downloadHref={`${href}?download=1`}
          onClose={() => window.location.assign(pdf === BOOK ? `${SERIES}/book` : SERIES)}
        />
      </>
    );
  }
  if (!slug) {
    return (
      <Notice>
        <p>Choose a test to start.</p>
      </Notice>
    );
  }
  if (failed) {
    return (
      <Notice>
        <p>This test could not be loaded. Please try again.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-full bg-zinc-900 px-5 py-2 text-sm font-semibold text-white"
        >
          Try again
        </button>
      </Notice>
    );
  }
  if (!loaded) {
    return (
      <Notice>
        <p className="flex items-center gap-2">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Opening your test…
        </p>
      </Notice>
    );
  }

  const { test, questions, preview } = loaded;
  const here = `${IAT_TEST_PATH}#test=${test.slug}`;
  const signIn = () => window.location.assign(`/login?return=${encodeURIComponent(here)}`);
  const leave = () =>
    window.location.assign(test.kind === 'full' ? SERIES : `${CHAPTERS}#${test.subject ?? ''}`);
  return (
    <InteractiveQuizSession
      key={`${test.slug}-${preview}`}
      questions={questions}
      topic={test.title}
      title={test.title}
      subtitle={`${test.question_count} questions · ${test.minutes} minutes · +4 / −1`}
      onExit={leave}
      exitButtonLabel="Back to mock tests"
      layout="fullscreen"
      showExplanations
      record={
        preview ? undefined : { kind: test.kind === 'full' ? 'mock' : 'test', slug: test.slug }
      }
      examDurationSeconds={test.minutes * 60}
      gate={
        preview
          ? ({ seeScore, close }) => (
              <SignInToContinue
                examName="IAT"
                yearPath={here}
                year={0}
                paperName={test.title}
                answeredUpTo={questions.length}
                onEmail={signIn}
                onSeeScore={seeScore}
                onClose={close}
              />
            )
          : undefined
      }
      resultAction={preview ? { label: 'Sign in to continue', onClick: signIn } : undefined}
    />
  );
}
