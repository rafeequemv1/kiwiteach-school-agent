import { env } from 'cloudflare:workers';
import type {
  RefDraftResponse,
  RefFacetsResponse,
  RefImportResponse,
  RefListResponse,
  RefResponse,
  ReviewQueueResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { readDraft } from '../src/routes/reference-draft';
import { callAs, type ErrorJson, seed } from './support';

type Imported = z.infer<typeof RefImportResponse> & ErrorJson;
type List = z.infer<typeof RefListResponse> & ErrorJson;
type One = z.infer<typeof RefResponse> & ErrorJson;
type Facets = z.infer<typeof RefFacetsResponse> & ErrorJson;
type Draft = z.infer<typeof RefDraftResponse> & ErrorJson;

const id = () => crypto.randomUUID();
const kb = id();
const chapter = id();
const operator = seed.users.outsider;
const reviewer = seed.users.both;

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Refs', '2026', 0)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, class_name, subject_name, created_at)
       values (?, 's', 'c', ?, 'Ray Optics', 'Class 12', 'Physics', '2026')`,
    ).bind(chapter, kb),
    env.DB.prepare(
      `insert into platform_roles (user_id, role) values (?, 'operator'), (?, 'reviewer')`,
    ).bind(operator, reviewer),
  ]);
});

const paper = {
  exam: 'NEET',
  year: 2021,
  paperCode: 'P1',
  subjectName: 'Physics',
  chapterId: null,
};
const importAs = (userId: string, rows: unknown[], extra: Record<string, unknown> = {}) =>
  callAs<Imported>(userId, '/api/admin/references/import', {
    method: 'POST',
    body: { format: 'mathpix-html', sourceName: 'neet-2021.html', paper, rows, ...extra },
  });

describe('reference questions: access', () => {
  it('is for operators only', async () => {
    for (const userId of [reviewer, seed.users.aOwner, seed.users.aTeacher, seed.users.bStudent]) {
      expect((await importAs(userId, [{ questionText: 'Q?' }])).status).toBe(403);
      expect((await callAs(userId, '/api/admin/references')).status).toBe(403);
      expect((await callAs(userId, '/api/admin/references/facets')).status).toBe(403);
      const promote = await callAs(userId, `/api/admin/references/${id()}/promote`, {
        method: 'POST',
        body: { chapterId: chapter },
      });
      expect(promote.status).toBe(403);
      const draft = await callAs(userId, `/api/admin/references/${id()}/draft-similar`, {
        method: 'POST',
      });
      expect(draft.status).toBe(403);
    }
  });
});

describe('reference questions: import, browse, edit', () => {
  it('imports rows, skipping stems it already has', async () => {
    const rows = [
      {
        questionText: 'A convex lens has focal length $10\\,\\text{cm}$. Power?',
        options: ['10 D', '1 D', '0.1 D', '100 D'],
        correctIndex: 0,
        sourceNumber: '1',
      },
      {
        questionText: 'Which colour bends most in a prism?',
        options: ['Red', 'Violet'],
        sourceNumber: '2',
      },
      { questionText: 'which colour bends MOST in a prism' },
    ];
    const first = await importAs(operator, rows);
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ inserted: 2, skippedDuplicates: 1 });
    const again = await importAs(operator, rows.slice(0, 1));
    expect(again.body).toMatchObject({ inserted: 0, skippedDuplicates: 1 });
  });

  it('refuses an answer outside the options', async () => {
    const res = await importAs(operator, [
      { questionText: 'X?', options: ['a', 'b'], correctIndex: 3 },
    ]);
    expect(res.status).toBe(400);
  });

  it('filters by exam, year and text, with facets', async () => {
    await importAs(operator, [{ questionText: 'A JEE question about mirrors' }], {
      paper: { ...paper, exam: 'JEE', year: 2019 },
    });
    const neet = await callAs<List>(operator, '/api/admin/references?exam=NEET&year=2021');
    expect(neet.body.total).toBe(2);
    const search = await callAs<List>(operator, '/api/admin/references?search=mirrors');
    expect(search.body.questions.map((q) => q.exam)).toEqual(['JEE']);
    const facets = await callAs<Facets>(operator, '/api/admin/references/facets');
    expect(facets.body.exams).toEqual([
      { name: 'JEE', count: 1 },
      { name: 'NEET', count: 2 },
    ]);
    expect(facets.body.years.map((y) => y.year)).toEqual([2021, 2019]);
  });

  it('edits and tags a question with a chapter', async () => {
    const list = await callAs<List>(operator, '/api/admin/references?search=prism');
    const ref = list.body.questions[0];
    expect(ref?.correctIndex).toBeNull();
    const edit = await callAs<One>(operator, `/api/admin/references/${ref?.id}`, {
      method: 'PATCH',
      body: { correctIndex: 1, topic: 'Dispersion', chapterId: chapter, year: 2022 },
    });
    expect(edit.status).toBe(200);
    expect(edit.body.question).toMatchObject({
      correctIndex: 1,
      topic: 'Dispersion',
      chapterName: 'Ray Optics',
      kbId: kb,
      year: 2022,
    });
    const bad = await callAs<One>(operator, `/api/admin/references/${ref?.id}`, {
      method: 'PATCH',
      body: { correctIndex: 4 },
    });
    expect(bad.status).toBe(400);
    const missing = await callAs<One>(operator, `/api/admin/references/${ref?.id}`, {
      method: 'PATCH',
      body: { chapterId: id() },
    });
    expect(missing.body.error.code).toBe('reference_chapter_not_found');
  });
});

describe('reference questions: promote to the question bank', () => {
  it('copies the question as unreviewed, linked back, once', async () => {
    const list = await callAs<List>(operator, '/api/admin/references?search=convex');
    const ref = list.body.questions[0];
    if (!ref) throw new Error('no reference');
    const res = await callAs<{ questionId: string } & ErrorJson>(
      operator,
      `/api/admin/references/${ref.id}/promote`,
      { method: 'POST', body: { chapterId: chapter } },
    );
    expect(res.status).toBe(200);
    const row = await env.DB.prepare(
      'select chapter_id, source, tags, correct_index, question_type from question_bank_neet where id = ?',
    )
      .bind(res.body.questionId)
      .first();
    expect(row).toMatchObject({
      chapter_id: chapter,
      source: `reference:${ref.id}`,
      tags: '["NEET 2021"]',
      correct_index: 0,
      question_type: 'mcq',
    });
    const marks = await env.DB.prepare(
      'select count(*) as n from question_review_marks where question_id = ?',
    )
      .bind(res.body.questionId)
      .first<{ n: number }>();
    expect(marks?.n).toBe(0);
    // It waits in the review queue.
    const queue = await callAs<z.infer<typeof ReviewQueueResponse>>(
      reviewer,
      `/api/review/queue?chapterId=${chapter}`,
    );
    expect(JSON.stringify(queue.body)).toContain(res.body.questionId);

    const after = await callAs<List>(operator, '/api/admin/references?status=promoted');
    expect(after.body.questions.map((q) => q.promotedQuestionId)).toEqual([res.body.questionId]);
    const twice = await callAs<ErrorJson>(operator, `/api/admin/references/${ref.id}/promote`, {
      method: 'POST',
      body: { chapterId: chapter },
    });
    expect(twice.body.error.code).toBe('reference_promoted');
  });

  it('refuses incomplete questions and duplicates of bank questions', async () => {
    const list = await callAs<List>(operator, '/api/admin/references?search=mirrors');
    const incomplete = list.body.questions[0];
    const res = await callAs<ErrorJson>(
      operator,
      `/api/admin/references/${incomplete?.id}/promote`,
      {
        method: 'POST',
        body: { chapterId: chapter },
      },
    );
    expect(res.body.error.code).toBe('reference_incomplete');

    // Same stem as the promoted one, imported again under another exam.
    await env.DB.prepare(
      'update reference_questions set promoted_question_id = null where promoted_question_id is not null',
    ).run();
    const ref = (await callAs<List>(operator, '/api/admin/references?search=convex')).body
      .questions[0];
    const dup = await callAs<ErrorJson>(operator, `/api/admin/references/${ref?.id}/promote`, {
      method: 'POST',
      body: { chapterId: chapter },
    });
    expect(dup.body.error.code).toBe('reference_duplicate');
  });
});

describe('reference questions: draft similar', () => {
  it('returns a draft without saving anything', async () => {
    const ref = (await callAs<List>(operator, '/api/admin/references?search=prism')).body
      .questions[0];
    const before = await env.DB.prepare('select count(*) as n from reference_questions').first<{
      n: number;
    }>();
    const res = await callAs<Draft>(operator, `/api/admin/references/${ref?.id}/draft-similar`, {
      method: 'POST',
    });
    expect(res.status).toBe(200);
    expect(res.body.draft.options).toHaveLength(4);
    expect(res.body.draft.correctIndex).toBe(0);
    expect(res.body.draft.questionText).toContain('\\,\\text{cm}');
    const after = await env.DB.prepare('select count(*) as n from reference_questions').first<{
      n: number;
    }>();
    expect(after?.n).toBe(before?.n);
    const spend = await env.DB.prepare('select count(*) as n from ai_platform_spend').first<{
      n: number;
    }>();
    expect(spend?.n).toBeGreaterThan(0);
  });

  it('reads drafts with unescaped LaTeX and rejects unusable replies', () => {
    const draft = readDraft(
      'Here: {"question": "Find $\\frac{1}{2}$ of $\\text{4}$", "options": ["1", "2"], "answer": "(B)", "explanation": "half"}',
    );
    expect(draft).toEqual({
      questionText: 'Find $\\frac{1}{2}$ of $\\text{4}$',
      options: ['1', '2'],
      correctIndex: 1,
      explanation: 'half',
    });
    expect(readDraft('no json here')).toBeNull();
    expect(readDraft('{"question": "Only a stem", "options": []}')).toBeNull();
  });
});
