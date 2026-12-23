import { env } from 'cloudflare:workers';
import type { ExamSyllabus, ExamSyllabusDetail, OutOfSyllabusQuestion } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { callAs, type ErrorJson, seed, sessionFor } from './support';

/** Admin > Syllabus: topics by year, question counts, and questions out of syllabus. */

const operator = crypto.randomUUID();
const reviewer = crypto.randomUUID();
const neet = crypto.randomUUID();
const iiser = crypto.randomUUID();
const y2025 = crypto.randomUUID();
const y2026 = crypto.randomUUID();
const y2027 = crypto.randomUUID();
const iiser2026 = crypto.randomUUID();
const topic = {
  motion: crypto.randomUUID(),
  waves: crypto.randomUUID(),
  optics: crypto.randomUUID(),
  cells: crypto.randomUUID(),
  iiserWaves: crypto.randomUUID(),
};
const q = {
  motion: crypto.randomUUID(),
  waves: crypto.randomUUID(),
  both: crypto.randomUUID(),
  retired: crypto.randomUUID(),
  unmapped: crypto.randomUUID(),
  shared: crypto.randomUUID(),
};
const base = '/api/admin/exam-syllabuses';

type OutPage = { rows: OutOfSyllabusQuestion[]; total: number; page: number; pageSize: number };
const list = async () =>
  (await callAs<{ syllabuses: ExamSyllabus[] }>(operator, base)).body.syllabuses;
const detail = async (id: string) =>
  (await callAs<ExamSyllabusDetail>(operator, `${base}/${id}`)).body;
const outside = async (id: string, query = '') =>
  (await callAs<OutPage>(operator, `${base}/${id}/out-of-syllabus${query}`)).body;
const topicsOf = (d: ExamSyllabusDetail) =>
  d.subjects.flatMap((s) => s.units).flatMap((u) => u.topics);

beforeAll(async () => {
  for (const id of [operator, reviewer]) await sessionFor(id);
  const run = (query: string, ...values: unknown[]) => env.DB.prepare(query).bind(...values);
  const exam = (id: string, slug: string, order: number) =>
    run(
      'insert into exams (id, slug, name, sort_order) values (?, ?, ?, ?)',
      id,
      slug,
      slug,
      order,
    );
  const syllabus = (id: string, examId: string, year: number, current: number) =>
    run(
      `insert into exam_syllabuses (id, exam_id, year, title, source, source_url, checked_on, is_current)
       values (?, ?, ?, 'Syllabus', 'NMC', 'https://example.test/s.pdf', '2026-12-20', ?)`,
      id,
      examId,
      year,
      current,
    );
  const addTopic = (id: string, examId: string, subject: string, unit: string, origin: string) =>
    run(
      `insert into syllabus_topics (id, exam_id, code, subject, unit, title, origin)
       values (?, ?, ?, ?, ?, ?, ?)`,
      id,
      examId,
      id.slice(0, 8),
      subject,
      unit,
      `Topic ${id}`,
      origin,
    );
  const inYear = (syllabusId: string, topicId: string, position: number) =>
    run('insert into syllabus_year_topics values (?, ?, ?)', syllabusId, topicId, position);
  const question = (id: string, source: string, status: string) => [
    run(
      `insert into questions (id, exam_id, subject, stem, source, status) values (?, ?, 'physics', ?, ?, ?)`,
      id,
      neet,
      `Stem ${id} ${'x'.repeat(500)}`,
      source,
      status,
    ),
    run('insert into question_exams (question_id, exam_id) values (?, ?)', id, neet),
  ];
  const map = (questionId: string, topicId: string, main = 1) =>
    run('insert into question_topics values (?, ?, ?)', questionId, topicId, main);
  await env.DB.batch([
    run("insert into platform_roles (user_id, role) values (?, 'operator')", operator),
    run("insert into platform_roles (user_id, role) values (?, 'reviewer')", reviewer),
    exam(neet, 'test-neet', 90),
    exam(iiser, 'test-iiser', 91),
    syllabus(y2025, neet, 2025, 0),
    syllabus(y2026, neet, 2026, 1),
    syllabus(iiser2026, iiser, 2026, 1),
    addTopic(topic.motion, neet, 'physics', 'Unit 1', 'official'),
    addTopic(topic.waves, neet, 'physics', 'Unit 2', 'official'),
    addTopic(topic.optics, neet, 'physics', 'Unit 1', 'ncert'),
    addTopic(topic.cells, neet, 'biology', 'Unit 1', 'official'),
    addTopic(topic.iiserWaves, iiser, 'physics', 'Waves', 'official'),
    // 2026 drops waves and adds optics.
    inYear(y2025, topic.motion, 0),
    inYear(y2025, topic.waves, 1),
    inYear(y2025, topic.cells, 2),
    inYear(y2026, topic.cells, 2),
    inYear(y2026, topic.motion, 0),
    inYear(y2026, topic.optics, 1),
    inYear(iiser2026, topic.iiserWaves, 0),
    ...question(q.motion, 'pyq', 'verified'),
    ...question(q.waves, 'ai', 'review'),
    ...question(q.both, 'ai', 'verified'),
    ...question(q.retired, 'ai', 'retired'),
    ...question(q.unmapped, 'ai', 'verified'),
    ...question(q.shared, 'ai', 'verified'),
    run('insert into question_exams (question_id, exam_id) values (?, ?)', q.shared, iiser),
    map(q.motion, topic.motion),
    map(q.waves, topic.waves),
    map(q.both, topic.waves),
    map(q.both, topic.motion, 0),
    map(q.retired, topic.waves),
    // Out of NEET 2026, but in IISER 2026: the other exam's topic must not save it.
    map(q.shared, topic.waves),
    map(q.shared, topic.iiserWaves),
  ]);
});

describe('exam syllabuses', () => {
  it('is for operators only', async () => {
    for (const user of [seed.users.aOwner, reviewer]) {
      for (const path of [base, `${base}/${y2026}`, `${base}/${y2026}/out-of-syllabus`]) {
        expect((await callAs<ErrorJson>(user, path)).status, path).toBe(403);
      }
    }
  });

  it('lists each exam by year, newest first, with its question counts', async () => {
    const mine = (await list()).filter((s) => [neet, iiser].includes(s.examId));
    expect(mine.map((s) => s.id)).toEqual([y2026, y2025, iiser2026]);
    // Retired questions are in neither count.
    expect(mine[0]).toMatchObject({ topics: 3, mapped: 4, unmapped: 1, isCurrent: true });
    expect(mine[1]).toMatchObject({ topics: 3, mapped: 4, unmapped: 1, isCurrent: false });
    expect(mine[2]).toMatchObject({ topics: 1, mapped: 1, unmapped: 0 });
  });

  it('groups a year by subject and unit, in order, with counts per topic', async () => {
    const d = await detail(y2026);
    expect(d.subjects.map((s) => [s.name, s.units.map((u) => u.name)])).toEqual([
      ['physics', ['Unit 1']],
      ['biology', ['Unit 1']],
    ]);
    expect(topicsOf(d).map((x) => [x.id, x.questions, x.pyq, x.origin])).toEqual([
      [topic.motion, 2, 1, 'official'],
      [topic.optics, 0, 0, 'ncert'],
      [topic.cells, 0, 0, 'official'],
    ]);
  });

  it('shows what changed since the year before', async () => {
    const d = await detail(y2026);
    expect(d.changes?.sinceYear).toBe(2025);
    expect(d.changes?.added.map((x) => x.id)).toEqual([topic.optics]);
    expect(d.changes?.dropped.map((x) => [x.id, x.questions])).toEqual([[topic.waves, 3]]);
    expect((await detail(y2025)).changes).toBeNull();
    // Another exam's earlier year is not a year before.
    expect((await detail(iiser2026)).changes).toBeNull();
  });

  it('finds questions with only dropped topics, not those that keep one', async () => {
    expect((await detail(y2026)).outOfSyllabus).toBe(2);
    const page = await outside(y2026);
    expect(page.total).toBe(2);
    expect(page.rows.map((r) => r.id).sort()).toEqual([q.waves, q.shared].sort());
    // Only this exam's topics are named.
    for (const r of page.rows) expect(r.topics).toEqual([`Topic ${topic.waves}`]);
    expect(page.rows[0]?.stem.length).toBe(200);
    expect((await detail(y2025)).outOfSyllabus).toBe(0);
    expect((await outside(iiser2026)).total).toBe(0);
  });

  it('pages the out-of-syllabus questions', async () => {
    const first = await outside(y2026, '?pageSize=1');
    const second = await outside(y2026, '?pageSize=1&page=2');
    expect([first.rows.length, second.rows.length, second.total]).toEqual([1, 1, 2]);
    expect(first.rows[0]?.id).not.toBe(second.rows[0]?.id);
  });

  it('answers 404 for an unknown syllabus', async () => {
    for (const path of [`${base}/${y2027}`, `${base}/${y2027}/out-of-syllabus`]) {
      const res = await callAs<ErrorJson>(operator, path);
      expect([res.status, res.body.error.code]).toEqual([404, 'syllabus_not_found']);
    }
  });
});
