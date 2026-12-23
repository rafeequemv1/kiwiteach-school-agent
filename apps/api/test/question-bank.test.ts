import { env } from 'cloudflare:workers';
import type { BankChaptersResponse, BankQuestionsResponse } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, seed } from './support';

type Chapters = z.infer<typeof BankChaptersResponse> & ErrorJson;
type Questions = z.infer<typeof BankQuestionsResponse> & ErrorJson;

const id = () => crypto.randomUUID();
const kb = { licensed: id(), catalog: id() };
const chapter = { licensed: id(), catalog: id() };

beforeAll(async () => {
  const kbRow = env.DB.prepare(
    `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, ?, '2026-01-01', ?)`,
  );
  const chapterRow = env.DB.prepare(
    `insert into chapters (id, subject_id, class_id, kb_id, name, class_name, subject_name, chapter_number, created_at)
     values (?, 's', 'c', ?, ?, 'Class 11', 'Physics', ?, '2026-01-01')`,
  );
  const q = (
    chapterId: string,
    createdAt: string,
    type: string,
    difficulty: string,
    figure: string | null,
  ) =>
    env.DB.prepare(
      `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
         question_type, figure_url, column_a, created_at, source, option_image_urls, visual_type, sample_key,
         student_batch, figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
       values (?, ?, 'What is $x^2$?', '["1","2","3","4"]', 1, ?, ?, ?, ?, ?, 'test', '{}', 'none', 0.5,
         'regular', 0, 1, '{}', 'auto', '[]')`,
    ).bind(
      id(),
      chapterId,
      difficulty,
      type,
      figure,
      type === 'match' ? '["a","b"]' : null,
      createdAt,
    );
  await env.DB.batch([
    kbRow.bind(kb.licensed, 'NEET test set', 0),
    kbRow.bind(kb.catalog, 'Open test set', 1),
    chapterRow.bind(chapter.licensed, kb.licensed, 'Units and Measurement', 1),
    chapterRow.bind(chapter.catalog, kb.catalog, 'Motion in a Plane', 3),
    q(chapter.licensed, '2026-01-01T00:00:01Z', 'mcq', 'Easy', null),
    q(chapter.licensed, '2026-01-01T00:00:02Z', 'match', 'Hard', '/files/question-images/a.png'),
    q(chapter.licensed, '2026-01-01T00:00:03Z', 'reasoning', 'Easy', null),
    q(chapter.catalog, '2026-01-01T00:00:01Z', 'mcq', 'Medium', null),
    env.DB.prepare(`insert into question_bank_grants (school_id, kb_id) values (?, ?)`).bind(
      seed.schoolA,
      kb.licensed,
    ),
  ]);
});

const chaptersPath = (schoolId: string) => `/api/schools/${schoolId}/question-bank/chapters`;
const questionsPath = (schoolId: string, query: string) =>
  `/api/schools/${schoolId}/question-bank/questions?${query}`;

describe('GET question bank chapters', () => {
  it('lists the granted and catalog collections with question counts', async () => {
    const { status, body } = await callAs<Chapters>(
      seed.users.aTeacher,
      chaptersPath(seed.schoolA),
    );
    expect(status).toBe(200);
    expect(body.collections.map((c) => c.id)).toEqual(
      expect.arrayContaining([kb.licensed, kb.catalog]),
    );
    expect(body.chapters.find((c) => c.id === chapter.licensed)).toMatchObject({
      name: 'Units and Measurement',
      className: 'Class 11',
      subjectName: 'Physics',
      questionCount: 3,
    });
  });

  it('hides collections the school was not granted', async () => {
    const { body } = await callAs<Chapters>(seed.users.bTeacher, chaptersPath(seed.schoolB));
    expect(body.collections.map((c) => c.id)).toContain(kb.catalog);
    expect(body.collections.map((c) => c.id)).not.toContain(kb.licensed);
    expect(body.chapters.map((c) => c.id)).not.toContain(chapter.licensed);
  });

  it('is for staff only', async () => {
    const student = await callAs<Chapters>(seed.users.aStudent, chaptersPath(seed.schoolA));
    expect(student.status).toBe(403);
    const outsider = await callAs<Chapters>(seed.users.outsider, chaptersPath(seed.schoolA));
    expect(outsider.status).toBe(404);
  });
});

describe('GET question bank questions', () => {
  it('pages through a chapter in order, with one name per kind', async () => {
    const first = await callAs<Questions>(
      seed.users.aTeacher,
      questionsPath(seed.schoolA, `chapterId=${chapter.licensed}&limit=2`),
    );
    expect(first.status).toBe(200);
    expect(first.body.total).toBe(3);
    expect(first.body.questions.map((q) => q.kind)).toEqual(['mcq', 'matching']);
    expect(first.body.questions[0]).toMatchObject({
      questionText: 'What is $x^2$?',
      options: ['1', '2', '3', '4'],
      correctIndex: 1,
      stemImageUrls: {},
    });
    expect(first.body.questions[1]?.columnA).toEqual(['a', 'b']);
    const second = await callAs<Questions>(
      seed.users.aTeacher,
      questionsPath(
        seed.schoolA,
        `chapterId=${chapter.licensed}&limit=2&cursor=${first.body.nextCursor}`,
      ),
    );
    expect(second.body.questions.map((q) => q.kind)).toEqual(['assertion']);
    expect(second.body.nextCursor).toBeNull();
  });

  it('filters by difficulty, kind and figure', async () => {
    const get = async (query: string) =>
      (
        await callAs<Questions>(
          seed.users.aOwner,
          questionsPath(seed.schoolA, `chapterId=${chapter.licensed}&${query}`),
        )
      ).body;
    expect((await get('difficulty=Easy')).total).toBe(2);
    expect((await get('kind=assertion')).questions.map((q) => q.kind)).toEqual(['assertion']);
    expect((await get('figure=true')).questions.map((q) => q.figureUrl)).toEqual([
      '/files/question-images/a.png',
    ]);
  });

  it('filters by where the pictures are: question, options only, or none', async () => {
    const get = async (visual: string) => {
      const { status, body } = await callAs<Questions>(
        seed.users.aOwner,
        questionsPath(seed.schoolA, `chapterId=${chapter.licensed}&visual=${visual}`),
      );
      return { status, ids: (body.questions ?? []).map((q) => q.id) };
    };
    const figure = await get('figure');
    const text = await get('text');
    expect([figure.ids.length, text.ids.length]).toEqual([1, 2]);
    expect((await get('options')).ids).toEqual([]);
    const picked = text.ids[0] as string;
    const old = await env.DB.prepare('select options from questions where id = ?')
      .bind(picked)
      .first<{ options: string }>();
    const setOptions = (options: string) =>
      env.DB.prepare('update questions set options = ? where id = ?').bind(options, picked).run();
    await setOptions('[{"label":"A","text":"","image_key":"question-figures/a.png"}]');
    expect((await get('options')).ids).toEqual([picked]);
    expect((await get('text')).ids).toEqual([text.ids[1]]);
    expect((await get('figure')).ids).toEqual(figure.ids);
    await setOptions(old?.options ?? '[]');
    expect((await get('other')).status).toBe(400);
  });

  it("returns nothing from a collection the school wasn't granted", async () => {
    const { status, body } = await callAs<Questions>(
      seed.users.bTeacher,
      questionsPath(seed.schoolB, `chapterId=${chapter.licensed}`),
    );
    expect(status).toBe(200);
    expect(body).toEqual({
      questions: [],
      total: 0,
      nextCursor: null,
      reports: {},
      used: [],
      usedCounts: {},
    });
  });

  it('refuses a bad cursor and a missing chapter', async () => {
    const bad = await callAs<Questions>(
      seed.users.aTeacher,
      questionsPath(seed.schoolA, `chapterId=${chapter.licensed}&cursor=nope`),
    );
    expect(bad.body.error.code).toBe('invalid_cursor');
    const missing = await callAs<Questions>(seed.users.aTeacher, questionsPath(seed.schoolA, ''));
    expect(missing.status).toBe(400);
  });
});
