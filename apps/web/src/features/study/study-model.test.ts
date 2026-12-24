import { EXAM_DAYS, type StudyAttempt, type StudyCatalog } from '@kiwiteach/shared';
import { describe, expect, it } from 'vitest';
import {
  attendHref,
  chaptersToRedo,
  daysToExam,
  doneCount,
  examFor,
  nextTest,
  onlyOtherExams,
  statsOf,
  statusMap,
  statusOf,
} from './study-model';

const attempt = (a: Partial<StudyAttempt>): StudyAttempt => ({
  id: crypto.randomUUID(),
  exam: 'iiser-iat',
  kind: 'mock',
  key: 'm1',
  title: 'Mock 1',
  questionCount: 60,
  correct: 30,
  wrong: 10,
  score: 110,
  maxScore: 240,
  durationSeconds: 600,
  startedAt: 1,
  submittedAt: 2,
  ...a,
});
const test = (slug: string) => ({ slug, title: slug, questionCount: 60, minutes: 180 });
const catalog: StudyCatalog = {
  exam: 'iiser-iat',
  papers: [{ year: 2025, papers: 1, questionCount: 60 }],
  mocks: [
    { ...test('m1'), pdf: null },
    { ...test('m2'), pdf: null },
  ],
  subjectTests: [],
  chapterTests: ['c1', 'c2'].map((s) => ({
    ...test(s),
    subject: 'physics',
    name: s,
    classLevel: 11 as const,
  })),
};

describe('a student’s progress', () => {
  it('keeps the last and the best result of each test, for the exam asked', () => {
    const newest = attempt({ score: 90 });
    const older = attempt({ score: 150 });
    const map = statusMap(
      [
        newest,
        older,
        attempt({ exam: 'neet', key: 'n1' }),
        attempt({ key: 'm2', submittedAt: null }),
      ],
      'iiser-iat',
    );
    expect(statusOf(map, 'mock', 'm1')).toEqual({ last: newest, best: older });
    expect(statusOf(map, 'mock', 'n1').last).toBeNull();
    expect(doneCount(map, 'mock', ['m1', 'm2'])).toBe(1);
  });

  it('adds up scores, with a negative total as 0%', () => {
    expect(statsOf([])).toBeNull();
    expect(statsOf([attempt({ submittedAt: null, score: null })])).toBeNull();
    const low = attempt({ score: -10, correct: 0, wrong: 10 });
    expect(statsOf([attempt({ score: 120 }), low])).toEqual({
      tests: 2,
      average: 25,
      best: 50,
      accuracy: 60,
    });
  });

  it('offers the next mock, then a past paper, then nothing', () => {
    const m1 = attempt({});
    const m2 = attempt({ key: 'm2' });
    const paper = attempt({ kind: 'pyq', key: '2025' });
    const next = (...list: StudyAttempt[]) => nextTest(catalog, statusMap(list, 'iiser-iat'));
    expect(next()).toMatchObject({ mock: { slug: 'm1' } });
    expect(next(m1)).toMatchObject({ mock: { slug: 'm2' } });
    expect(next(m1, m2)).toMatchObject({ paper: { year: 2025 } });
    expect(next(m1, m2, paper)).toBeNull();
  });

  it('lists chapters under half right, by the last try', () => {
    const c = (key: string, correct: number) =>
      attempt({ kind: 'test', key, correct, questionCount: 20 });
    const map = statusMap([c('c1', 15), c('c1', 2), c('c2', 9)], 'iiser-iat');
    expect(chaptersToRedo(catalog, map).map((x) => x.slug)).toEqual(['c2']);
  });
});

describe('which exam', () => {
  it('follows what they chose when they joined', () => {
    expect(examFor({ exams: ['jee', 'iiser'] })).toBe('iiser-iat');
    expect(examFor({ exams: ['jee'] })).toBe('neet');
    expect(onlyOtherExams(['jee', 'cuet'])).toBe(true);
    expect(onlyOtherExams(['jee', 'neet'])).toBe(false);
    expect(onlyOtherExams([])).toBe(false);
  });

  it('counts the days, only for the year they sit it', () => {
    expect(EXAM_DAYS['iiser-iat'].date).toBe('2027-06-06');
    const day = new Date(2027, 5, 1, 23, 0);
    expect(daysToExam('iiser-iat', 2027, day)).toEqual({ days: 5, year: 2027 });
    expect(daysToExam('iiser-iat', null, day)?.days).toBe(5);
    expect(daysToExam('iiser-iat', 2028, day)).toBeNull();
    expect(daysToExam('iiser-iat', 2027, new Date(2027, 5, 7))).toBeNull();
  });

  it('opens tests on the site and names where to come back to', () => {
    expect(attendHref('neet', { year: 2024 }, 'past-papers')).toBe(
      '/attend/#exam=neet&year=2024&from=past-papers',
    );
  });
});
