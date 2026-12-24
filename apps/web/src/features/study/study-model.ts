import {
  APP_PATH,
  EXAM_DAYS,
  STUDY_EXAMS,
  type StudyAttempt,
  type StudyCatalog,
  type StudyExam,
  type StudyProgress,
} from '@kiwiteach/shared';

/** What the student pages work out from the catalogue and the student's own attempts. */

/** What someone did with one test. */
export interface TestStatus {
  best: StudyAttempt | null;
  last: StudyAttempt | null;
}
export type StatusMap = ReadonlyMap<string, TestStatus>;
type Kind = StudyAttempt['kind'];

const statusKey = (kind: Kind, key: string | number) => `${kind}:${key}`;
const NOT_TAKEN: TestStatus = { best: null, last: null };

export const submitted = (attempts: readonly StudyAttempt[]) =>
  attempts.filter((a) => a.submittedAt !== null && a.score !== null && a.maxScore !== null);

/** Score as a share of full marks; negative totals count as 0. */
export function percentOf(a: StudyAttempt): number {
  if (a.score === null || !a.maxScore) return 0;
  return Math.max(0, Math.round((a.score / a.maxScore) * 100));
}

/** Best and last result per test. `attempts` come newest first. */
export function statusMap(attempts: readonly StudyAttempt[], exam: StudyExam): StatusMap {
  const map = new Map<string, TestStatus>();
  for (const a of submitted(attempts)) {
    if (a.exam !== exam) continue;
    const key = statusKey(a.kind, a.key);
    const was = map.get(key);
    map.set(key, {
      last: was?.last ?? a,
      best: !was?.best || (a.score ?? 0) > (was.best.score ?? 0) ? a : was.best,
    });
  }
  return map;
}

export const statusOf = (map: StatusMap, kind: Kind, key: string | number): TestStatus =>
  map.get(statusKey(kind, key)) ?? NOT_TAKEN;

export function doneCount(map: StatusMap, kind: Kind, keys: readonly (string | number)[]) {
  return keys.filter((k) => statusOf(map, kind, k).last).length;
}

export function statsOf(attempts: readonly StudyAttempt[]) {
  const done = submitted(attempts);
  if (done.length === 0) return null;
  const percents = done.map(percentOf);
  const correct = done.reduce((n, a) => n + (a.correct ?? 0), 0);
  const wrong = done.reduce((n, a) => n + (a.wrong ?? 0), 0);
  return {
    tests: done.length,
    average: Math.round(percents.reduce((n, p) => n + p, 0) / done.length),
    best: Math.max(...percents),
    accuracy: correct + wrong > 0 ? Math.round((correct / (correct + wrong)) * 100) : null,
  };
}

/** The next full mock they have not submitted, then the newest past paper; null when all are done. */
export function nextTest(catalog: StudyCatalog, map: StatusMap) {
  const mock = catalog.mocks.find((m) => !statusOf(map, 'mock', m.slug).last);
  if (mock) return { kind: 'mock' as const, mock };
  const paper = catalog.papers.find((p) => !statusOf(map, 'pyq', p.year).last);
  return paper ? { kind: 'pyq' as const, paper } : null;
}

const REDO_BELOW = 0.5;

/** Chapter tests whose last try got less than half right, lowest first. */
export function chaptersToRedo(catalog: StudyCatalog, map: StatusMap, limit = 3) {
  return catalog.chapterTests
    .flatMap((test) => {
      const { last } = statusOf(map, 'test', test.slug);
      const share = last ? (last.correct ?? 0) / last.questionCount : 1;
      return share < REDO_BELOW ? [{ test, share }] : [];
    })
    .sort((a, b) => a.share - b.share)
    .slice(0, limit)
    .map((r) => r.test);
}

/** Onboarding names an exam family (`iiser`); the tests are filed under its paper (`iiser-iat`). */
const FROM_ONBOARDING: Record<string, StudyExam> = { neet: 'neet', iiser: 'iiser-iat' };

export function examFor(progress: Pick<StudyProgress, 'exams'>): StudyExam {
  for (const id of progress.exams) {
    const exam = FROM_ONBOARDING[id];
    if (exam) return exam;
  }
  return STUDY_EXAMS[0];
}

/** True when none of the exams they chose has tests here yet. */
export const onlyOtherExams = (exams: readonly string[]) =>
  exams.length > 0 && exams.every((id) => id !== 'other' && !(id in FROM_ONBOARDING));

/** Whole days from today to the exam day; null once it has passed or when they sit a later year. */
export function daysToExam(exam: StudyExam, targetYear: number | null, today = new Date()) {
  const { date } = EXAM_DAYS[exam];
  const [y = 0, m = 1, d = 1] = date.split('-').map(Number);
  if (targetYear !== null && targetYear !== y) return null;
  const days = Math.round(
    (Date.UTC(y, m - 1, d) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) /
      86_400_000,
  );
  return days < 0 ? null : { days, year: y };
}

type From = 'home' | 'past-papers' | 'mock-tests' | 'chapter-tests' | 'results';

/** The public site's test screen (apps/site AttendPage), which comes back to `from` afterwards. */
export function attendHref(
  exam: StudyExam,
  what: { test: string } | { year: number | string },
  from: From,
) {
  const q = new URLSearchParams({ exam });
  if ('test' in what) q.set('test', what.test);
  else q.set('year', String(what.year));
  q.set('from', from);
  return `/attend/#${q}`;
}

export const paperPdfHref = (exam: StudyExam, year: number) =>
  `/api/content/pyq/pdf/${exam}/${year}`;

/** The exam's own pace: NEET a minute a question, IAT three. */
export const paperMinutes = (exam: StudyExam, questions: number) =>
  questions * (exam === 'neet' ? 1 : 3);

export const subjectName = (subject: string) => subject.charAt(0).toUpperCase() + subject.slice(1);

export const RESULTS_PATH = `${APP_PATH}/results`;
