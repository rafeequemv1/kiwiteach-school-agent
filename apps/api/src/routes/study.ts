import type { TenantDb } from '@kiwiteach/db';
import {
  routes,
  STUDY_ATTEMPTS,
  type StudyCatalog,
  type StudyExam,
  StudyExamParams,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import {
  IAT_CHAPTER_TESTS,
  IAT_FULL_MOCKS,
  IAT_SUBJECT_TESTS,
  type IatTest,
  iatMinutes,
} from '../lib/iat-tests';
import { NEET_MOCKS } from '../lib/neet-mocks';
import { NEET_TESTS, type NeetTest } from '../lib/neet-tests';
import { paperCounts } from '../lib/pyq-public';
import { asUser } from '../lib/tenant';
import { validate } from '../lib/validate';

/** The student's home (decision 0031): their own results, and the tests they can take. */

const NEET_SUFFIX = / chapter test$/;

const classLevel = (t: NeetTest | IatTest) => (t.stats.class11 >= t.stats.class12 ? 11 : 12);

function neetTests(): Omit<StudyCatalog, 'papers'> {
  // NEET's pace: a minute a question.
  const base = (t: { slug: string; title: string; ids: string[] }) => ({
    slug: t.slug,
    title: t.title,
    questionCount: t.ids.length,
    minutes: t.ids.length,
  });
  return {
    exam: 'neet',
    mocks: NEET_MOCKS.map((m) => ({ ...base(m), pdf: null })),
    subjectTests: NEET_TESTS.filter((t) => t.kind === 'subject').map((t) => ({
      ...base(t),
      subject: t.subject,
    })),
    chapterTests: NEET_TESTS.filter((t) => t.kind === 'chapter').map((t) => ({
      ...base(t),
      subject: t.subject,
      name: t.title.replace(NEET_SUFFIX, ''),
      classLevel: classLevel(t),
    })),
  };
}

function iatTests(): Omit<StudyCatalog, 'papers'> {
  const base = (t: IatTest) => ({
    slug: t.slug,
    title: t.title,
    questionCount: t.ids.length,
    minutes: iatMinutes(t),
  });
  return {
    exam: 'iiser-iat',
    mocks: IAT_FULL_MOCKS.map((t) => ({ ...base(t), pdf: `/api/content/iat-pdf/${t.slug}` })),
    subjectTests: IAT_SUBJECT_TESTS.map((t) => ({ ...base(t), subject: t.subject ?? '' })),
    chapterTests: IAT_CHAPTER_TESTS.map((t) => ({
      ...base(t),
      subject: t.subject ?? '',
      name: t.name ?? t.title,
      classLevel: classLevel(t),
    })),
  };
}

async function papers(db: TenantDb, exam: StudyExam): Promise<StudyCatalog['papers']> {
  const years = new Map<number, { year: number; papers: number; questionCount: number }>();
  for (const row of await paperCounts(db, exam)) {
    const y = years.get(row.year) ?? { year: row.year, papers: 0, questionCount: 0 };
    y.papers += 1;
    y.questionCount += row.questions;
    years.set(row.year, y);
  }
  return [...years.values()].sort((a, b) => b.year - a.year);
}

export const studyRoutes = new Hono<AppEnv>()
  .get(routes.studyProgress.path, async (c) => {
    const userId = c.var.user.id;
    const [answers, rows] = await asUser(c, (db) =>
      Promise.all([
        db.query
          .selectFrom('user_onboarding')
          .select(['exams', 'target_year'])
          .where('user_id', '=', userId)
          .executeTakeFirst(),
        db.query
          .selectFrom('test_attempts')
          .select([
            'id',
            'exam',
            'kind',
            'test_key',
            'title',
            'question_count',
            'correct_count',
            'wrong_count',
            'score',
            'max_score',
            'duration_seconds',
            'started_at',
            'submitted_at',
          ])
          .where('user_id', '=', userId)
          .orderBy('started_at', 'desc')
          .orderBy('id')
          .limit(STUDY_ATTEMPTS)
          .execute(),
      ]),
    );
    c.header('Cache-Control', 'private, no-store');
    return c.json(
      routes.studyProgress.response.parse({
        exams: answers ? JSON.parse(answers.exams) : [],
        targetYear: answers?.target_year ?? null,
        attempts: rows.map((r) => ({
          id: r.id,
          exam: r.exam,
          kind: r.kind,
          key: r.test_key,
          title: r.title,
          questionCount: r.question_count,
          correct: r.correct_count,
          wrong: r.wrong_count,
          score: r.score,
          maxScore: r.max_score,
          durationSeconds: r.duration_seconds,
          startedAt: r.started_at,
          submittedAt: r.submitted_at,
        })),
      }),
    );
  })
  .get(routes.studyCatalog.path, validate('param', StudyExamParams), async (c) => {
    const { exam } = c.req.valid('param');
    const tests = exam === 'neet' ? neetTests() : iatTests();
    const list = await asUser(c, (db) => papers(db, exam));
    // The same for everyone, and it changes only with new content.
    c.header('Cache-Control', 'private, max-age=300');
    return c.json(routes.studyCatalog.response.parse({ ...tests, papers: list }));
  });
