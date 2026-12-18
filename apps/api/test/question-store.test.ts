import { env } from 'cloudflare:workers';
import type {
  QuestionImportResponse,
  QuestionRehashResponse,
  StoreExamsResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { call, callAs, type ErrorJson, seed } from './support';

type Imported = z.infer<typeof QuestionImportResponse> & ErrorJson;

const operator = seed.users.outsider;
const kb = crypto.randomUUID();
const chapter = crypto.randomUUID();
const PATH = '/api/admin/question-store/import';

const paper = {
  exam: 'neet',
  paper: { year: 2024, session: 'main', markingScheme: { correct: 4, wrong: -1 } },
  questions: [
    {
      number: 1,
      section: 'Physics',
      subject: 'Physics',
      chapter: 'Units and Measurement',
      stem: 'A body of $m = 2\\,\\text{kg}$ moves at $v = \\frac{d}{t}$. Its momentum is',
      options: ['$2v$', '$v/2$', '$4v$', '$v$'],
      answer: { index: 0 },
      explanation: 'Since $p = mv$.',
    },
    {
      number: 2,
      section: 'Chemistry',
      subject: 'Chemistry',
      stem: 'Balance $\\ce{H2 + O2 -> H2O}$. The coefficient of water is',
      options: ['1', '2', '3', '4'],
      answer: { index: 1 },
      tags: ['stoichiometry', 'NCERT'],
      timeToSolve: 60,
    },
    {
      number: 4,
      section: 'Zoology',
      subject: 'Zoology',
      type: 'match',
      stem: 'Match List I with List II.',
      matchColumns: { a: ['Insulin', 'Thyroxine'], b: ['Pancreas', 'Thyroid'] },
      options: ['A-1, B-2', 'A-2, B-1'],
      answer: { index: 0, matches: { A: '1', B: '2' } },
    },
    {
      number: 3,
      section: 'Botany',
      subject: 'Botany',
      stem: 'Identify the labelled part in the figure.',
      options: [{ text: 'Xylem', imageKey: 'pyq-images/neet/2024/q3-a.png' }, 'Phloem'],
      answer: { index: 1 },
      images: ['/files/pyq-images/neet/2024/q3.png'],
    },
  ],
};

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(`insert into platform_roles (user_id, role) values (?, 'operator')`).bind(
      operator,
    ),
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'NEET', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, created_at)
       values (?, 's', 'c', ?, 'Units and Measurement', '2026')`,
    ).bind(chapter, kb),
    env.DB.prepare(`update exams set kb_id = ? where slug = 'neet'`).bind(kb),
  ]);
});

const count = async (sql: string) => (await env.DB.prepare(sql).first<{ n: number }>())?.n ?? -1;

describe('question store import', () => {
  it('is for operators only', async () => {
    expect((await call(PATH, { method: 'POST', body: paper })).status).toBe(401);
    for (const user of [seed.users.aOwner, seed.users.aTeacher]) {
      expect((await callAs(user, PATH, { method: 'POST', body: paper })).status).toBe(403);
      expect((await callAs(user, '/api/admin/question-store/exams')).status).toBe(403);
    }
  });

  it('refuses payloads that do not fit', async () => {
    const bad = [
      { ...paper, questions: [{ ...paper.questions[1], number: undefined }] },
      { ...paper, questions: [paper.questions[1], paper.questions[1]] },
      { ...paper, questions: [{ ...paper.questions[1], answer: { index: 7 } }] },
      { ...paper, questions: [{ ...paper.questions[1], options: ['only one'] }] },
      { ...paper, questions: [{ ...paper.questions[1], images: ['https://evil.example/x.png'] }] },
      { ...paper, exam: 'NEET UG' },
    ];
    for (const body of bad) {
      expect((await callAs(operator, PATH, { method: 'POST', body })).status).toBe(400);
    }
    const unknown = await callAs<ErrorJson>(operator, PATH, {
      method: 'POST',
      body: { ...paper, exam: 'gate' },
    });
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('exam_not_found');
  });

  it('imports a paper once: a second run changes nothing, an edit updates one', async () => {
    const first = await callAs<Imported>(operator, PATH, { method: 'POST', body: paper });
    expect(first.status).toBe(200);
    expect(first.body.counts).toEqual({
      created: 4,
      updated: 0,
      unchanged: 0,
      reused: 0,
      drafts: 0,
    });
    const q1 = await env.DB.prepare(
      `select subject, chapter_id, images, options, source, status from questions where id = ?`,
    )
      .bind(first.body.questions[0]?.id)
      .first();
    expect(q1).toMatchObject({
      subject: 'physics',
      chapter_id: chapter,
      source: 'pyq',
      status: 'verified',
    });
    const q3 = await env.DB.prepare(`select subject, images, options from questions where id = ?`)
      .bind(first.body.questions[3]?.id)
      .first<{ subject: string; images: string; options: string }>();
    expect(q3?.subject).toBe('biology');
    expect(JSON.parse(q3?.images ?? '')).toEqual(['pyq-images/neet/2024/q3.png']);
    expect(JSON.parse(q3?.options ?? '')[0]).toEqual({
      label: 'A',
      text: 'Xylem',
      image_key: 'pyq-images/neet/2024/q3-a.png',
    });

    const again = await callAs<Imported>(operator, PATH, { method: 'POST', body: paper });
    expect(again.body.counts).toMatchObject({ created: 0, unchanged: 4 });
    expect(await count(`select count(*) n from question_tags`)).toBe(2);
    const match = await env.DB.prepare(`select match_columns, answer from questions where id = ?`)
      .bind(first.body.questions[2]?.id)
      .first<{ match_columns: string; answer: string }>();
    expect(JSON.parse(match?.match_columns ?? '').b).toEqual(['Pancreas', 'Thyroid']);
    expect(JSON.parse(match?.answer ?? '')).toEqual({ index: 0, matches: { A: '1', B: '2' } });
    expect(again.body.paperId).toBe(first.body.paperId);
    expect(await count(`select count(*) n from questions`)).toBe(4);
    expect(await count(`select count(*) n from paper_questions`)).toBe(4);

    const edited = structuredClone(paper);
    (edited.questions[1] as { answer: unknown }).answer = { index: 2 };
    const third = await callAs<Imported>(operator, PATH, { method: 'POST', body: edited });
    expect(third.body.counts).toMatchObject({ updated: 1, unchanged: 3 });
    expect(await count(`select count(*) n from questions`)).toBe(4);
    (edited.questions[1] as { tags: string[] }).tags = ['NCERT'];
    const fourth = await callAs<Imported>(operator, PATH, { method: 'POST', body: edited });
    expect(fourth.body.counts).toMatchObject({ updated: 1, unchanged: 3 });
    expect(await count(`select count(*) n from question_tags`)).toBe(1);
  });

  it('keeps questions whose maths does not render as drafts, with the reasons', async () => {
    const res = await callAs<Imported>(operator, PATH, {
      method: 'POST',
      body: {
        exam: 'neet',
        paper: { year: 2023 },
        questions: [
          {
            number: 1,
            subject: 'Physics',
            stem: 'Find $\\frac{1}{$',
            options: ['a', 'b'],
            answer: { index: 0 },
          },
          { number: 2, subject: 'Physics', stem: 'No key yet', options: ['a', 'b'] },
          {
            number: 3,
            subject: 'Physics',
            stem: 'Wrong chapter',
            chapter: 'Nope',
            options: ['a', 'b'],
            answer: { index: 1 },
          },
        ],
      },
    });
    expect(res.body.counts.drafts).toBe(3);
    expect(res.body.questions[0]?.renderErrors[0]).toMatch(/^stem: /);
    expect(res.body.questions[1]?.notes).toEqual(['No answer yet.']);
    expect(res.body.questions[2]?.notes[0]).toContain('Nope');
  });

  it('reuses the same question in another paper, and flags duplicates', async () => {
    const reExam = {
      exam: 'neet',
      alsoExams: ['jee-main'],
      paper: { year: 2024, session: 're-exam' },
      questions: [{ ...paper.questions[1], number: 5, answer: { index: 2 } }],
    };
    const res = await callAs<Imported>(operator, PATH, { method: 'POST', body: reExam });
    expect(res.body.questions[0]?.outcome).toBe('reused');
    expect(
      await count(
        `select count(*) n from paper_questions where question_id = '${res.body.questions[0]?.id}'`,
      ),
    ).toBe(2);
    expect(
      await count(
        `select count(*) n from question_exams where question_id = '${res.body.questions[0]?.id}'`,
      ),
    ).toBe(2);

    // A question set without a paper: the same text twice is stored once.
    const set = {
      exam: 'neet',
      source: 'kiwiteach',
      questions: [{ ...paper.questions[0], number: undefined, stem: 'A new one: $x^2$' }],
    };
    const a = await callAs<Imported>(operator, PATH, { method: 'POST', body: set });
    const b = await callAs<Imported>(operator, PATH, { method: 'POST', body: set });
    expect(a.body.questions[0]?.outcome).toBe('created');
    expect(b.body.questions[0]).toMatchObject({ outcome: 'reused', id: a.body.questions[0]?.id });
    expect(a.body.paperId).toBeNull();
  });

  it('shows students only published papers', async () => {
    const before = await callAs<unknown[]>(seed.users.aStudent, '/api/content/pyq/years/2024');
    expect(before.body).toEqual([]);
    await callAs(operator, PATH, {
      method: 'POST',
      body: { ...paper, paper: { ...paper.paper, status: 'published' } },
    });
    const after = await callAs<
      {
        question_text: string;
        image_url: string | null;
        option_image_urls: Record<string, string> | null;
        column_a: string[] | null;
        column_b: string[] | null;
        tags: string[];
      }[]
    >(seed.users.aStudent, '/api/content/pyq/years/2024');
    expect(after.body).toHaveLength(4);
    expect(after.body[2]?.image_url).toBe('/files/pyq-images/neet/2024/q3.png');
    expect(after.body[2]?.option_image_urls).toEqual({
      '0': '/files/pyq-images/neet/2024/q3-a.png',
    });
    expect(after.body[1]?.option_image_urls).toBeNull();
    expect(after.body[3]?.column_a).toEqual(['Insulin', 'Thyroxine']);
    expect(after.body[3]?.column_b).toEqual(['Pancreas', 'Thyroid']);
    expect(after.body[1]?.column_a).toBeNull();
    expect(after.body[1]?.tags.sort()).toEqual(['NCERT', 'stoichiometry']);
  });

  it('lists exams and fills in missing content hashes', async () => {
    await env.DB.prepare(
      `insert into questions (id, exam_id, subject, stem, options, source)
       select ?, id, 'physics', 'Old', '[]', 'pyq' from exams where slug = 'neet'`,
    )
      .bind(crypto.randomUUID())
      .run();
    const rehash = await callAs<z.infer<typeof QuestionRehashResponse>>(
      operator,
      '/api/admin/question-store/rehash',
      { method: 'POST', body: {} },
    );
    expect(rehash.body).toEqual({ hashed: 1, remaining: 0 });
    const exams = await callAs<z.infer<typeof StoreExamsResponse>>(
      operator,
      '/api/admin/question-store/exams',
    );
    expect(exams.body.exams.map((e) => e.slug)).toEqual([
      'neet',
      'jee-main',
      'jee-advanced',
      'iiser-iat',
      'cuet-ug',
    ]);
    expect(exams.body.exams[0]).toMatchObject({ kbId: kb, papers: 3 });
  });
});
