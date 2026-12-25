import { env, exports } from 'cloudflare:workers';
import type { BankQuestion, QuestionStatsResponse, QuestionTableRow } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  call,
  callAs,
  type ErrorJson,
  seed,
  sessionCookie,
  sessionFor,
  TEST_ORIGIN,
} from './support';

/** The operators' question table: gap filters, orphans, re-attaching, the full editor, figures. */

type Page = { rows: QuestionTableRow[]; total: number } & ErrorJson;
type RowJson = { row: QuestionTableRow } & ErrorJson;

const id = () => crypto.randomUUID();
const operator = id();
const reviewer = id();
const kb = id();
const chapter = id();
const other = id();
const q = { full: id(), bare: id(), orphan: id(), figure: id() };
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

beforeAll(async () => {
  await sessionFor(operator);
  await sessionFor(reviewer);
  const row = (
    qid: string,
    chapterId: string,
    text: string,
    extra: { explanation?: string; difficulty?: string; topic?: string; visual?: string },
  ) =>
    env.DB.prepare(
      `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
         explanation, topic_tag, question_type, created_at, source, option_image_urls, visual_type, sample_key,
         student_batch, figure_high_density, concept_index, stem_image_urls, figure_layout, tags, chapter_name)
       values (?, ?, ?, '["a","b","c","d"]', 0, ?, ?, ?, 'mcq', '2026-01-01', 'test', '{}', ?, 0.5,
         'repeater', 0, 1, '{}', 'auto', '[]', 'Old chapter')`,
    ).bind(
      qid,
      chapterId,
      text,
      extra.difficulty ?? null,
      extra.explanation ?? null,
      extra.topic ?? null,
      extra.visual ?? 'none',
    );
  await env.DB.batch([
    env.DB.prepare(
      "insert into platform_roles (user_id, role) values (?, 'operator'), (?, 'reviewer')",
    ).bind(operator, reviewer),
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Table set', '2026', 0)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, subject_name, class_name, name, created_at)
       values (?1, 's', 'c', ?3, 'Physics', 'Class 11', 'Optics', '2026'),
              (?2, 's', 'c', ?3, 'Physics', 'Class 11', 'Waves', '2026')`,
    ).bind(chapter, other, kb),
    row(q.full, chapter, 'A full question', {
      explanation: 'Because.',
      difficulty: 'Easy',
      topic: 'Lenses',
    }),
    row(q.bare, chapter, 'A bare question', {}),
    row(q.figure, chapter, 'Look at the figure', { visual: 'figure' }),
    // Its chapter no longer exists (decision 0005).
    row(q.orphan, id(), 'An orphaned question', {}),
  ]);
});

async function upload(questionId: string, type: string, bytes: Uint8Array) {
  const session = await sessionFor(operator);
  return exports.default.fetch(
    new Request(`${TEST_ORIGIN}/api/admin/questions/${questionId}/figure`, {
      method: 'POST',
      headers: { cookie: sessionCookie(session), origin: TEST_ORIGIN, 'content-type': type },
      body: bytes,
    }),
  );
}

const table = (query: string) => callAs<Page>(operator, `/api/admin/question-table?${query}`);

describe('question table', () => {
  it('is for operators only', async () => {
    for (const actor of [reviewer, seed.users.aOwner]) {
      expect((await callAs(actor, `/api/admin/question-table?collectionId=${kb}`)).status).toBe(
        403,
      );
      expect((await callAs(actor, `/api/admin/question-table/${q.full}`)).status).toBe(403);
      const del = await callAs(actor, `/api/admin/questions/${q.full}/figure`, {
        method: 'DELETE',
      });
      expect(del.status).toBe(403);
    }
  });

  it('pages a collection and filters by gaps', async () => {
    const all = await table(`collectionId=${kb}`);
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(3);
    const noExplanation = await table(`collectionId=${kb}&gaps=explanation,topic`);
    expect(noExplanation.body.rows.map((r) => r.question.id).sort()).toEqual(
      [q.bare, q.figure].sort(),
    );
    const noFigure = await table(`collectionId=${kb}&gaps=figure`);
    expect(noFigure.body.rows.map((r) => r.question.id)).toEqual([q.figure]);
    const visuals = await Promise.all(
      ['figure', 'options', 'text'].map((v) => table(`collectionId=${kb}&visual=${v}`)),
    );
    expect(visuals.reduce((n, r) => n + r.body.total, 0)).toBe(3);
    const search = await table(`collectionId=${kb}&q=bare`);
    expect(search.body.rows.map((r) => r.question.id)).toEqual([q.bare]);
    expect((await table('')).status).toBe(400);
  });

  it('counts what a bank holds, for operators only', async () => {
    expect((await callAs(reviewer, '/api/admin/question-stats')).status).toBe(403);
    const path = `/api/admin/question-stats?collectionId=${kb}`;
    const { status, body } = await callAs<QuestionStatsResponse>(operator, path);
    expect(status).toBe(200);
    expect(body.collectionId).toBe(kb);
    expect(body.collections.find((k) => k.id === kb)?.count).toBe(3);
    const inBanks = body.collections.reduce((n, k) => n + k.count, 0);
    expect(body.all.live).toBeGreaterThanOrEqual(3);
    expect(body.all.live + body.all.drafts).toBeGreaterThanOrEqual(inBanks);
    const optics = body.chapters.find((c) => c.id === chapter);
    expect(optics).toMatchObject({ live: 3, review: 0, text: 3, easy: 1, unrated: 2 });
    expect(optics?.kinds).toEqual({ mcq: 3 });
    expect(body.chapters.find((c) => c.id === other)).toMatchObject({ live: 0, removed: false });
    const missing = await callAs(operator, `/api/admin/question-stats?collectionId=${id()}`);
    expect(missing.status).toBe(404);
  });

  it('finds questions whose chapter is gone and re-attaches them', async () => {
    const orphans = await table('gaps=chapter');
    expect(orphans.body.rows.map((r) => r.question.id)).toContain(q.orphan);
    const row = orphans.body.rows.find((r) => r.question.id === q.orphan);
    expect(row).toMatchObject({ orphan: true, storedChapterName: 'Old chapter' });
    const edit = await callAs<{ question: BankQuestion }>(
      operator,
      `/api/admin/questions/${q.orphan}`,
      {
        method: 'PATCH',
        body: { chapterId: other, questionType: 'assertion', timeToSolve: 90 },
      },
    );
    expect(edit.status).toBe(200);
    expect(edit.body.question).toMatchObject({ chapterId: other, kind: 'assertion' });
    const after = await callAs<RowJson>(operator, `/api/admin/question-table/${q.orphan}`);
    expect(after.body.row).toMatchObject({
      orphan: false,
      chapterName: 'Waves',
      storedChapterName: 'Waves',
      timeToSolve: 90,
    });
    const missing = await callAs<ErrorJson>(operator, `/api/admin/questions/${q.orphan}`, {
      method: 'PATCH',
      body: { chapterId: id() },
    });
    expect(missing.status).toBe(404);
  });

  it('replaces and removes a figure', async () => {
    expect((await upload(q.figure, 'image/jpeg', PNG)).status).toBe(415);
    expect((await upload(q.figure, 'text/html', PNG)).status).toBe(415);
    const res = await upload(q.figure, 'image/png', PNG);
    expect(res.status).toBe(200);
    const { row } = (await res.json()) as RowJson;
    expect(row.question.figureUrl).toMatch(/^\/files\/question-figures\/edited\//);
    const file = await call(row.question.figureUrl ?? '');
    expect(file.status).toBe(200);
    expect((await table(`collectionId=${kb}&gaps=figure`)).body.total).toBe(0);
    const removed = await callAs<RowJson>(operator, `/api/admin/questions/${q.figure}/figure`, {
      method: 'DELETE',
    });
    expect(removed.body.row.question.figureUrl).toBeNull();
  });
});
