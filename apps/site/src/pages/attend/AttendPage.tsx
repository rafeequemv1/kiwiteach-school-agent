import { shortSource } from '@kiwiteach/shared/paper-source';
import { Loader2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import InteractiveQuizSession from '../../features/quiz/components/InteractiveQuizSession';
import type { Question } from '../../features/quiz/types';
import {
  type PyqPaper,
  type PyqRow,
  pyqRowToQuestion,
  sortRowsInPaperOrder,
  splitByPaper,
} from '../pyq-pages/neetPyqRows';

/**
 * /attend: runs one test for a signed-in person who opened it from their
 * dashboard at /app, and goes back there afterwards. The part after the # says
 * which: exam=neet|iiser-iat with test=<slug> or year=<year>, and from=<the
 * dashboard page to go back to>; draft=1 opens a paper still private, for
 * KiwiTeach operators. Signed-out visitors are sent to sign in.
 */
type Catalog = {
  mocks: TestInfo[];
  subjectTests: TestInfo[];
  chapterTests: TestInfo[];
};
type TestInfo = { slug: string; title: string; questionCount: number; minutes: number };
type Session = {
  title: string;
  subtitle: string;
  questions: Question[];
  seconds: number;
  /** Kept in the student's history; a private draft is not. */
  record?:
    | { kind: 'mock' | 'test'; slug: string }
    | { kind: 'pyq'; exam: string; year: number; paper: string; questionCount: number };
};
type Exam = {
  slug: string;
  name: string;
  secondsPerQuestion: number;
  /** Papers with a fixed length whatever their number of questions. */
  paperMinutes?: number;
  /** Marks and question types differ by paper, so the title bar gives none. */
  ownMarks?: boolean;
};
type State =
  | { step: 'loading' }
  | { step: 'failed' }
  | { step: 'choose'; papers: PyqPaper[] }
  | { step: 'test'; session: Session };

const EXAMS: Record<string, Exam> = {
  neet: { slug: 'neet', name: 'NEET', secondsPerQuestion: 60 },
  'jee-advanced': {
    slug: 'jee-advanced',
    name: 'JEE Advanced',
    secondsPerQuestion: 180,
    paperMinutes: 180,
    ownMarks: true,
  },
  'jee-main': {
    slug: 'jee-main',
    name: 'JEE Main',
    secondsPerQuestion: 144,
    paperMinutes: 180,
  },
  'jee-main-paper-2': {
    slug: 'jee-main-paper-2',
    name: 'JEE Main Paper 2',
    // 100 questions in 180 minutes; the drawing test of B.Arch is not part of the online test.
    secondsPerQuestion: 108,
  },
  'iiser-iat': { slug: 'iiser-iat', name: 'IISER IAT', secondsPerQuestion: 180 },
};
const MARKS = '+4 / −1';
const BUTTON = 'rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white';

class SignedOut extends Error {}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { accept: 'application/json' } });
  if (res.status === 401) throw new SignedOut();
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as T;
}

const toQuestions = (rows: PyqRow[]) => {
  const questions = rows.map(pyqRowToQuestion).filter((q): q is Question => q != null);
  if (questions.length === 0) throw new Error('empty');
  return questions;
};

async function loadTest(exam: Exam, slug: string): Promise<Session> {
  const catalog = await getJson<Catalog>(`/api/me/study/${exam.slug}`);
  const isMock = catalog.mocks.some((t) => t.slug === slug);
  const info = [...catalog.mocks, ...catalog.subjectTests, ...catalog.chapterTests].find(
    (t) => t.slug === slug,
  );
  if (!info) throw new Error('unknown');
  const list = exam.slug === 'iiser-iat' ? 'iat-tests' : isMock ? 'neet-mocks' : 'neet-tests';
  const questions = toQuestions(await getJson<PyqRow[]>(`/api/content/${list}/${slug}`));
  return {
    title: info.title,
    subtitle: `${questions.length} questions · ${info.minutes} minutes · ${MARKS}${exam.slug === 'neet' ? ` · ${shortSource('neet', null)}` : ''}`,
    questions,
    seconds: info.minutes * 60,
    record: { kind: isMock ? 'mock' : 'test', slug },
  };
}

const loadPapers = async (exam: Exam, year: number, draft: boolean) =>
  splitByPaper(
    await getJson<PyqRow[]>(
      draft
        ? `/api/admin/paper-drafts/${exam.slug}/${year}`
        : `/api/content/pyq/years/${year}?exam=${exam.slug}&limit=500`,
    ),
  );

function paperSession(exam: Exam, year: number, paper: PyqPaper, draft: boolean): Session {
  const questions = toQuestions(sortRowsInPaperOrder(paper.rows));
  return {
    title: `${exam.name} ${year}`,
    subtitle: [
      draft ? 'Private draft' : null,
      paper.label,
      exam.ownMarks ? null : MARKS,
      shortSource(exam.slug, year),
    ]
      .filter(Boolean)
      .join(' · '),
    questions,
    seconds: exam.paperMinutes
      ? exam.paperMinutes * 60
      : questions.length * exam.secondsPerQuestion,
    record: draft
      ? undefined
      : {
          kind: 'pyq',
          exam: exam.slug,
          year,
          paper: paper.label.slice(0, 80),
          questionCount: questions.length,
        },
  };
}

export default function AttendPage() {
  const { exam, slug, year, draft, back } = useMemo(() => {
    const q = new URLSearchParams(window.location.hash.slice(1));
    const from = q.get('from') ?? '';
    return {
      exam: EXAMS[q.get('exam') ?? ''],
      slug: q.get('test'),
      year: Number(q.get('year')) || null,
      draft: q.get('draft') === '1',
      back: /^[a-z-]{1,30}$/.test(from) ? `/app/${from}` : '/app',
    };
  }, []);
  const [state, setState] = useState<State>({ step: 'loading' });
  const leave = () => window.location.assign(back);

  // Opening a different test from this page (a pasted link) starts over.
  useEffect(() => {
    const reload = () => window.location.reload();
    window.addEventListener('hashchange', reload);
    return () => window.removeEventListener('hashchange', reload);
  }, []);

  useEffect(() => {
    let live = true;
    async function load(): Promise<State> {
      if (!exam) throw new Error('no exam');
      if (slug) return { step: 'test', session: await loadTest(exam, slug) };
      if (!year) throw new Error('no test');
      const papers = await loadPapers(exam, year, draft);
      const [only] = papers;
      if (!only) throw new Error('empty');
      return papers.length > 1
        ? { step: 'choose', papers }
        : { step: 'test', session: paperSession(exam, year, only, draft) };
    }
    load()
      .then((next) => live && setState(next))
      .catch((e: unknown) => {
        if (!live) return;
        if (e instanceof SignedOut) {
          const here = window.location.pathname + window.location.hash;
          window.location.replace(`/login?return=${encodeURIComponent(here)}`);
          return;
        }
        setState({ step: 'failed' });
      });
    return () => {
      live = false;
    };
  }, [exam, slug, year, draft]);

  if (state.step === 'test') {
    const { session } = state;
    return (
      <InteractiveQuizSession
        questions={session.questions}
        topic={session.title}
        title={session.title}
        subtitle={session.subtitle}
        onExit={leave}
        exitButtonLabel="Back to dashboard"
        layout="fullscreen"
        showExplanations
        record={session.record}
        examDurationSeconds={session.seconds}
      />
    );
  }
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 bg-white px-6 text-center text-zinc-700">
      {state.step === 'loading' && (
        <p role="status" className="flex items-center gap-2">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Opening your test…
        </p>
      )}
      {state.step === 'failed' && (
        <>
          <p role="alert">This test could not be loaded.</p>
          <button type="button" onClick={() => window.location.reload()} className={BUTTON}>
            Try again
          </button>
        </>
      )}
      {state.step === 'choose' && exam && year && (
        <>
          <h1 className="text-2xl font-semibold text-zinc-900">
            {exam.name} {year}: which paper?
          </h1>
          <ul className="grid w-full max-w-md gap-3">
            {state.papers.map((p) => (
              <li key={p.key}>
                <button
                  type="button"
                  onClick={() =>
                    setState({ step: 'test', session: paperSession(exam, year, p, draft) })
                  }
                  className="grid w-full gap-0.5 rounded-xl border border-zinc-300 px-5 py-4 text-left hover:border-zinc-900"
                >
                  <span className="font-semibold text-zinc-900">{p.label}</span>
                  <span className="text-sm">
                    {p.rows.length} questions{p.note ? ` · ${p.note}` : ''}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {state.step !== 'loading' && (
        <a href={back} className="text-sm font-semibold text-zinc-900 underline">
          Back to dashboard
        </a>
      )}
    </main>
  );
}
