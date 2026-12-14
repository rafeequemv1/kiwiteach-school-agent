import { env } from 'cloudflare:workers';
import type {
  BankQuestionsResponse,
  DuplicatesResponse,
  ImportResponse,
  RetiredResponse,
  ReviewQueueResponse,
} from '@kiwiteach/shared';
import { stemHash } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { ROWS_PER_INSERT } from '../src/lib/content-import';
import { callAs, type ErrorJson, seed } from './support';

type Imported = z.infer<typeof ImportResponse> & ErrorJson;
type Retired = z.infer<typeof RetiredResponse> & ErrorJson;
type Duplicates = z.infer<typeof DuplicatesResponse> & ErrorJson;
type Bank = z.infer<typeof BankQuestionsResponse> & ErrorJson;
type Queue = z.infer<typeof ReviewQueueResponse> & ErrorJson;

const id = () => crypto.randomUUID();
const kb = id();
const otherKb = id();
const chapter = id();
const otherChapter = id();
const seeded = [id(), id(), id()];
const operator = seed.users.outsider;
const reviewer = seed.users.aTeacher;
const school = seed.schoolA;

beforeAll(async () => {
  const insertQuestion = (qid: string, text: string, createdAt: string) =>
    env.DB.prepare(
      `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
         created_at, source, option_image_urls, visual_type, sample_key, student_batch,
         figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
       values (?, ?, ?, '["a","b","c","d"]', 0, 'Easy', ?, 'test', '{}', 'none', 0.5, 'regular', 0, 1,
         '{}', 'auto', '[]')`,
    ).bind(qid, chapter, text, createdAt);
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Open set', '2026', 1), (?, 'Other', '2026', 0)`,
    ).bind(kb, otherKb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, class_name, subject_name, created_at)
       values (?, 's', 'c', ?, 'Optics', 'Class 12', 'Physics', '2026'), (?, 's', 'c', ?, 'Elsewhere', 'Class 12', 'Physics', '2026')`,
    ).bind(chapter, kb, otherChapter, otherKb),
    insertQuestion(seeded[0] as string, 'What is a lens?', '2026-01-01T00:00:01Z'),
    // Same stem as the first, spelt differently: a duplicate.
    insertQuestion(seeded[1] as string, 'What  is a LENS', '2026-01-01T00:00:02Z'),
    insertQuestion(seeded[2] as string, 'Define focal length.', '2026-01-01T00:00:03Z'),
    env.DB.prepare(
      `insert into platform_roles (user_id, role) values (?, 'operator'), (?, 'reviewer')`,
    ).bind(operator, reviewer),
  ]);
});

const row = (n: number, extra: Record<string, unknown> = {}) => ({
  chapterId: chapter,
  questionText: `Imported question number ${n}: what is $${n}^2$?`,
  options: [`${n}`, `${n * n}`, `${n + 1}`, `${n * 2}`],
  correctIndex: 1,
  ...extra,
});
const importAs = (userId: string, body: unknown) =>
  callAs<Imported>(userId, '/api/admin/content/import', { method: 'POST', body });

describe('content tools: access', () => {
  it('is for operators only: reviewers, teachers and outsiders get 403', async () => {
    for (const userId of [reviewer, seed.users.aOwner, seed.users.bStudent]) {
      expect((await importAs(userId, { kbId: kb, format: 'csv', rows: [row(1)] })).status).toBe(
        403,
      );
      const retire = await callAs(userId, '/api/admin/content/retire', {
        method: 'POST',
        body: { questionIds: [seeded[2]], reason: 'wrong' },
      });
      expect(retire.status).toBe(403);
      expect((await callAs(userId, '/api/admin/content/retired')).status).toBe(403);
      expect((await callAs(userId, `/api/admin/content/duplicates?kbId=${kb}`)).status).toBe(403);
      expect((await callAs(userId, '/api/admin/pyq')).status).toBe(403);
      expect((await callAs(userId, `/api/admin/content/syllabus?kbId=${kb}`)).status).toBe(403);
      const suggest = await callAs(userId, `/api/admin/content/questions/${seeded[0]}/suggest`, {
        method: 'POST',
        body: { kind: 'explanation' },
      });
      expect(suggest.status).toBe(403);
    }
  });
});

describe('content tools: import', () => {
  it('inserts in statements under D1’s bound-value limit, as unreviewed questions', async () => {
    expect(ROWS_PER_INSERT * 18).toBeLessThanOrEqual(100);
    const rows = Array.from({ length: 23 }, (_, i) =>
      row(i + 10, i === 0 ? { source: 'NEET 2019', topic: 'Lenses', difficulty: 'Hard' } : {}),
    );
    const res = await importAs(operator, { kbId: kb, format: 'csv', rows });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ inserted: 23, skippedDuplicates: 0 });
    const first = await env.DB.prepare(
      `select (select json_group_array(t.tag) from question_tags t where t.question_id = q.id) as tags,
         q.topic, q.difficulty, q.source, q.status, json_extract(q.meta, '$.stem_hash') as stem_hash,
         json_extract(q.meta, '$.import_format') as format, q.created_by
       from questions q where q.stem = ?`,
    )
      .bind(rows[0]?.questionText)
      .first();
    expect(first).toEqual({
      tags: '["NEET 2019"]',
      topic: 'Lenses',
      difficulty: 'hard',
      source: 'import',
      status: 'verified',
      stem_hash: stemHash(rows[0]?.questionText ?? ''),
      format: 'csv',
      created_by: operator,
    });
    // Imported questions wait in the review queue (seeded ones have no hash yet).
    const queue = await callAs<Queue>(reviewer, `/api/review/queue?chapterId=${chapter}&limit=20`);
    expect(queue.body.remaining).toBe(26);
  });

  it('skips stems already in the collection, so a chunk sent twice adds nothing', async () => {
    const again = await importAs(operator, {
      kbId: kb,
      format: 'xlsx',
      rows: [row(10), row(11), row(99), row(99)],
    });
    expect(again.body).toEqual({ inserted: 1, skippedDuplicates: 3 });
    const check = await callAs<{ existing: string[] }>(
      operator,
      '/api/admin/content/import/check',
      {
        method: 'POST',
        body: { kbId: kb, hashes: [stemHash(row(99).questionText), stemHash('Brand new stem')] },
      },
    );
    expect(check.body.existing).toEqual([stemHash(row(99).questionText)]);
  });

  it('validates rows: a missing or impossible answer, a chapter of another collection', async () => {
    const noAnswer = await importAs(operator, {
      kbId: kb,
      format: 'csv',
      rows: [{ ...row(200), correctIndex: undefined }],
    });
    expect(noAnswer.status).toBe(400);
    const outside = await importAs(operator, {
      kbId: kb,
      format: 'csv',
      rows: [row(201, { correctIndex: 7 })],
    });
    expect(outside.status).toBe(400);
    const wrongKb = await importAs(operator, {
      kbId: kb,
      format: 'csv',
      rows: [row(202, { chapterId: otherChapter })],
    });
    expect(wrongKb.status).toBe(404);
    expect(wrongKb.body.error.code).toBe('import_chapter_not_found');
    const tooMany = await importAs(operator, {
      kbId: kb,
      format: 'csv',
      rows: Array.from({ length: 51 }, (_, i) => row(300 + i)),
    });
    expect(tooMany.status).toBe(400);
  });
});

describe('content tools: retire and duplicates', () => {
  it('finds duplicates once the collection is indexed', async () => {
    const before = await callAs<Duplicates>(operator, `/api/admin/content/duplicates?kbId=${kb}`);
    expect(before.body.unindexed).toBe(3);
    expect(before.body.groups).toEqual([]);
    const indexed = await callAs<{ indexed: number; remaining: number }>(
      operator,
      '/api/admin/content/duplicates/index',
      { method: 'POST', body: { kbId: kb } },
    );
    expect(indexed.body).toEqual({ indexed: 3, remaining: 0 });
    const after = await callAs<Duplicates>(operator, `/api/admin/content/duplicates?kbId=${kb}`);
    expect(after.body.unindexed).toBe(0);
    expect(after.body.groups).toHaveLength(1);
    expect(after.body.groups[0]?.sameOptions).toBe(true);
    expect(after.body.groups[0]?.questions.map((q) => q.id)).toEqual([seeded[0], seeded[1]]);
  });

  it('merges a duplicate: hidden from browsing, review and new tests, kept for old tests', async () => {
    const bankPath = `/api/schools/${school}/question-bank/questions?chapterId=${chapter}&limit=50`;
    // A class test that already uses the duplicate keeps it.
    const test = await callAs<{ test: { id: string } }>(reviewer, `/api/schools/${school}/tests`, {
      method: 'POST',
      body: { name: 'Before', chapters: [{ chapterId: chapter, count: 50 }] },
    });
    expect(test.status).toBe(201);

    const bad = await callAs(operator, '/api/admin/content/retire', {
      method: 'POST',
      body: { questionIds: [seeded[1]], reason: 'duplicate', duplicateOf: seeded[1] },
    });
    expect(bad.status).toBe(400);
    const merged = await callAs<{ retired: number }>(operator, '/api/admin/content/retire', {
      method: 'POST',
      body: { questionIds: [seeded[1]], reason: 'duplicate', duplicateOf: seeded[0] },
    });
    expect(merged.body.retired).toBe(1);

    const bank = await callAs<Bank>(reviewer, bankPath);
    expect(bank.body.questions.map((q) => q.id)).not.toContain(seeded[1]);
    expect(bank.body.total).toBe(26);
    const queue = await callAs<Queue>(reviewer, `/api/review/queue?chapterId=${chapter}&limit=20`);
    expect(queue.body.remaining).toBe(26);
    const fresh = await callAs<{ test: { questions: { id: string }[] } }>(
      reviewer,
      `/api/schools/${school}/tests`,
      { method: 'POST', body: { name: 'After', chapters: [{ chapterId: chapter, count: 50 }] } },
    );
    expect(fresh.body.test.questions.map((q) => q.id)).not.toContain(seeded[1]);
    const old = await callAs<{ test: { questions: { id: string }[] } }>(
      reviewer,
      `/api/schools/${school}/tests/${test.body.test.id}`,
    );
    expect(old.body.test.questions.map((q) => q.id)).toContain(seeded[1]);

    const dupes = await callAs<Duplicates>(operator, `/api/admin/content/duplicates?kbId=${kb}`);
    expect(dupes.body.groups).toEqual([]);
  });

  it('lists retired questions and restores them; retiring clears reports', async () => {
    await callAs(reviewer, `/api/schools/${school}/question-bank/reports`, {
      method: 'POST',
      body: { questionId: seeded[2], reason: 'out_of_syllabus' },
    });
    const retired = await callAs<{ retired: number }>(operator, '/api/admin/content/retire', {
      method: 'POST',
      body: { questionIds: [seeded[2], seeded[2], seeded[1]], reason: 'out_of_syllabus' },
    });
    // seeded[1] was retired already.
    expect(retired.body.retired).toBe(1);
    const inbox = await callAs<{ reports: unknown[] }>(operator, '/api/admin/question-reports');
    expect(inbox.body.reports).toEqual([]);

    const list = await callAs<Retired>(operator, `/api/admin/content/retired?kbId=${kb}&limit=1`);
    expect(list.body.total).toBe(2);
    expect(list.body.questions).toHaveLength(1);
    expect(list.body.nextCursor).not.toBeNull();
    const other = await callAs<Retired>(operator, `/api/admin/content/retired?kbId=${otherKb}`);
    expect(other.body.total).toBe(0);

    const restored = await callAs<{ restored: number }>(operator, '/api/admin/content/restore', {
      method: 'POST',
      body: { questionIds: [seeded[1], seeded[2]] },
    });
    expect(restored.body.restored).toBe(2);
    const bank = await callAs<Bank>(
      reviewer,
      `/api/schools/${school}/question-bank/questions?chapterId=${chapter}&limit=50`,
    );
    expect(bank.body.total).toBe(27);
  });
});
