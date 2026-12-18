import { env } from 'cloudflare:workers';
import type { BankQuestionsResponse, QuestionImportResponse } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { call, callAs, type ErrorJson, seed } from './support';

// Decision 0028's access rule, end to end: a bank question imported into the
// store (no paper) is licensed. A school reads it only when its plan or a grant
// covers the chapter's collection; nobody signed out, and no unlicensed school,
// sees it. A past-year question in a published paper stays open to everyone.

type Imported = z.infer<typeof QuestionImportResponse> & ErrorJson;
type Questions = z.infer<typeof BankQuestionsResponse> & ErrorJson;

const operator = seed.users.outsider;
const kb = crypto.randomUUID();
const chapter = crypto.randomUUID();
const PATH = '/api/admin/question-store/import';
const bank = {
  exam: 'neet',
  source: 'kiwiteach',
  questions: [
    {
      subject: 'Physics',
      chapter: 'Laws of Motion',
      stem: 'A licensed question: a force of $10\\,\\text{N}$ acts on $2\\,\\text{kg}$. Find $a$.',
      options: ['$5$', '$20$', '$2$', '$10$'],
      answer: { index: 0 },
      difficulty: 'easy',
    },
  ],
};
const pyq = {
  exam: 'neet',
  paper: { year: 2024, status: 'published' },
  questions: [
    {
      number: 1,
      subject: 'Physics',
      stem: 'A past-year question about inertia.',
      options: ['Mass', 'Speed'],
      answer: { index: 0 },
    },
  ],
};
const bankPath = (school: string) =>
  `/api/schools/${school}/question-bank/questions?chapterId=${chapter}`;

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(`insert into platform_roles (user_id, role) values (?, 'operator')`).bind(
      operator,
    ),
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'NEET', '2026', 0)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, created_at)
       values (?, 's', 'c', ?, 'Laws of Motion', '2026')`,
    ).bind(chapter, kb),
    env.DB.prepare(`update exams set kb_id = ? where slug = 'neet'`).bind(kb),
    env.DB.prepare(`insert into question_bank_grants (school_id, kb_id) values (?, ?)`).bind(
      seed.schoolA,
      kb,
    ),
  ]);
});

describe('question store access', () => {
  it('imports bank questions without a paper, filed under their chapter', async () => {
    const res = await callAs<Imported>(operator, PATH, { method: 'POST', body: bank });
    expect(res.status).toBe(200);
    expect(res.body.paperId).toBeNull();
    expect(res.body.counts.created).toBe(1);
    expect(res.body.questions[0]?.status).toBe('verified');
    const row = await env.DB.prepare('select chapter_id, source from questions where id = ?')
      .bind(res.body.questions[0]?.id)
      .first();
    expect(row).toEqual({ chapter_id: chapter, source: 'kiwiteach' });
  });

  it('refuses to put a licensed question in a paper, where it would be public', async () => {
    const res = await callAs<Imported>(operator, PATH, {
      method: 'POST',
      body: { ...pyq, source: 'kiwiteach' },
    });
    expect(res.status).toBe(400);
  });

  it('lets a licensed school read the bank question, and not an unlicensed one', async () => {
    const a = await callAs<Questions>(seed.users.aTeacher, bankPath(seed.schoolA));
    expect(a.body.total).toBe(1);
    expect(a.body.questions[0]?.questionText).toContain('A licensed question');
    const b = await callAs<Questions>(seed.users.bTeacher, bankPath(seed.schoolB));
    expect(b.status).toBe(200);
    expect(b.body.total).toBe(0);
    expect(b.body.questions).toEqual([]);
  });

  it('opens it to a school once its plan includes the collection', async () => {
    await env.DB.batch([
      env.DB.prepare(`insert into plan_question_banks (plan_key, kb_id) values ('pro', ?)`).bind(
        kb,
      ),
      env.DB.prepare(
        `insert into school_plans (school_id, plan_key, source) values (?, 'pro', 'operator')`,
      ).bind(seed.schoolB),
    ]);
    const b = await callAs<Questions>(seed.users.bTeacher, bankPath(seed.schoolB));
    expect(b.body.total).toBe(1);
    await env.DB.batch([
      env.DB.prepare('delete from school_plans where school_id = ?').bind(seed.schoolB),
      env.DB.prepare('delete from plan_question_banks where kb_id = ?').bind(kb),
    ]);
  });

  it('shows signed-out visitors and other schools past-year questions only', async () => {
    expect((await callAs<Imported>(operator, PATH, { method: 'POST', body: pyq })).status).toBe(
      200,
    );
    const counts = await call('/api/public/pyq/year-counts?min=2024&max=2024');
    expect(counts.status).toBe(200);
    expect(await counts.json()).toEqual([{ year: 2024, question_count: 1 }]);
    expect((await call('/api/content/pyq/years/2024')).status).toBe(401);
    const preview = await call('/api/public/pyq/years/2024/preview');
    expect(preview.status).toBe(200);
    expect(
      ((await preview.json()) as { question_text: string }[]).map((q) => q.question_text),
    ).toEqual(['A past-year question about inertia.']);
    expect((await call(bankPath(seed.schoolA))).status).toBe(401);
    const student = await callAs<{ question_text: string }[]>(
      seed.users.bStudent,
      '/api/content/pyq/years/2024',
    );
    expect(student.body.map((q) => q.question_text)).toEqual([
      'A past-year question about inertia.',
    ]);
  });
});
