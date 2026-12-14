import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { type Seed, seedSchools } from './helpers';

// Migration 0096 runs again over a filled store: bank and past-year questions
// with search rows, a published paper, tags, review marks and embeddings. It
// must leave the store and everything pointing into it empty, and keep the
// exams, mock tests, knowledge bases, chapters and files untouched. 0097
// (already applied) re-pointed the old bank's children at `questions`.

const db = env.DB;
const NEET = 'defae934-b7c9-4f25-9c11-e97047736b3f';
const KB = crypto.randomUUID();
const CHAPTER = crypto.randomUUID();
const PAPER = crypto.randomUUID();
const ids = Array.from({ length: 12 }, () => crypto.randomUUID());
let s: Seed;

const count = async (table: string) =>
  (await db.prepare(`select count(*) n from ${table}`).first<{ n: number }>())?.n ?? -1;

async function runMigration(prefix: string) {
  const m = env.MIGRATIONS.find((x) => x.name.startsWith(prefix));
  if (!m) throw new Error(`migration ${prefix} is missing`);
  await db.batch(m.queries.map((q) => db.prepare(q)));
}

beforeAll(async () => {
  s = await seedSchools();
  const now = '2026-12-01T10:00:00Z';
  const question = db.prepare(
    `insert into questions (id, exam_id, subject, chapter_id, stem, options, answer, source, status, explanation)
     values (?, ?, 'physics', ?, ?, '[{"label":"A","text":"one"},{"label":"B","text":"two"}]',
       '{"index":1}', ?, 'verified', 'Because')`,
  );
  await db.batch([
    db
      .prepare(
        `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'K', ?, 0)`,
      )
      .bind(KB, now),
    db
      .prepare(
        `insert into chapters (id, subject_id, class_id, kb_id, name, created_at) values (?, 's', 'c', ?, 'Optics', ?)`,
      )
      .bind(CHAPTER, KB, now),
    db
      .prepare(
        `insert into kb_files (id, kb_id, chapter_id, file_name, content_type, size_bytes, file_key)
         values (?, ?, ?, 'notes.pdf', 'application/pdf', 10, 'kb/notes.pdf')`,
      )
      .bind(crypto.randomUUID(), KB, CHAPTER),
    db
      .prepare(
        `insert into study_materials (id, kb_id, chapter_id, kind, title, body) values (?, ?, ?, 'note', 'Note', 'Text')`,
      )
      .bind(crypto.randomUUID(), KB, CHAPTER),
    db
      .prepare(
        `insert into b2c_mock_databases (id, slug, name, sort_order, is_active, created_at, updated_at)
         values ('mdb', 'neet', 'NEET', 1, 1, ?, ?)`,
      )
      .bind(now, now),
    db
      .prepare(
        `insert into b2c_mock_tests (id, slug, database_id, title, duration_minutes, question_count,
           marks_correct, marks_wrong, marks_unattempted, access_tier, is_published, sort_order, created_at, updated_at)
         values ('mt', 'mock-1', 'mdb', 'Mock 1', 180, 2, 4, -1, 0, 'free', 1, 1, ?, ?)`,
      )
      .bind(now, now),
    ...[1, 2].map((n) =>
      db
        .prepare(
          `insert into b2c_mock_test_questions (id, mock_test_id, sort_order, stem_html, options, created_at, updated_at)
           values (?, 'mt', ?, 'Mock stem', '[]', ?, ?)`,
        )
        .bind(`mq${n}`, n, now, now),
    ),
    ...ids.map((qid, i) =>
      question.bind(qid, NEET, CHAPTER, `Stem ${i}`, i < 4 ? 'pyq' : i < 8 ? 'kiwiteach' : 'ai'),
    ),
    db
      .prepare(
        `insert into exam_papers (id, exam_id, year, status) values (?, ?, 2024, 'published')`,
      )
      .bind(PAPER, NEET),
    ...ids
      .slice(0, 4)
      .map((qid, i) =>
        db
          .prepare(
            `insert into paper_questions (paper_id, question_number, question_id) values (?, ?, ?)`,
          )
          .bind(PAPER, i + 1, qid),
      ),
    db.prepare(`update questions set duplicate_of = ? where id = ?`).bind(ids[4], ids[5]),
    ...ids.map((qid) =>
      db.prepare(`insert into question_exams (question_id, exam_id) values (?, ?)`).bind(qid, NEET),
    ),
    ...ids.map((qid) =>
      db.prepare(`insert into question_tags (question_id, tag) values (?, 'optics')`).bind(qid),
    ),
    ...ids
      .slice(4)
      .map((qid) =>
        db
          .prepare(
            `insert into question_review_marks (id, question_id, reviewer_id, mark_looks_good) values (?, ?, ?, 1)`,
          )
          .bind(crypto.randomUUID(), qid, s.users.outsider),
      ),
    ...(['bank', 'pyq', 'reference'] as const).map((source, i) =>
      db
        .prepare(
          `insert into question_embeddings (source, question_id, model, dims, vector, text_hash)
           values (?, ?, 'm', 1, x'00000000', 'h')`,
        )
        .bind(source, ids[i] as string),
    ),
  ]);
});

describe('migration 0096: a fresh start for questions', () => {
  it('starts from a filled store', async () => {
    expect(await count('questions')).toBe(12);
    expect(await count('questions_fts')).toBe(12);
    expect(await count('question_exams')).toBe(12);
    expect(await count('question_review_marks')).toBe(8);
  });

  it('empties the store, its search rows and everything pointing into it', async () => {
    await runMigration('0096_');
    for (const table of [
      'questions',
      'questions_fts',
      'question_exams',
      'question_tags',
      'paper_questions',
      'exam_papers',
      'question_review_marks',
      'question_flags',
      'class_test_questions',
      'question_usage',
      'question_enrich_log',
    ]) {
      expect(await count(table), table).toBe(0);
    }
    const left = await db
      .prepare('select source from question_embeddings')
      .all<{ source: string }>();
    expect(left.results).toEqual([{ source: 'reference' }]);
  });

  it('keeps exams, mock tests, knowledge bases, chapters and files', async () => {
    expect(await count('exams')).toBe(5);
    expect(await count('b2c_mock_test_questions')).toBe(2);
    expect(await count('b2c_mock_tests')).toBe(1);
    expect(await count('chapters')).toBeGreaterThanOrEqual(1);
    expect(await count('kb_files')).toBe(1);
    expect(await count('study_materials')).toBe(1);
  });

  it('leaves no broken references, and runs again without effect', async () => {
    await runMigration('0096_');
    const broken = await db.prepare('pragma foreign_key_check').all();
    expect(broken.results).toEqual([]);
    const bank = await db
      .prepare(`select count(*) n from sqlite_master where name = 'question_bank_neet'`)
      .first<{ n: number }>();
    expect(bank?.n).toBe(0);
    // The store works again after the reset: a new question gets its search row.
    await db
      .prepare(
        `insert into questions (id, exam_id, subject, stem, options, answer, source, status)
         values (?, ?, 'physics', 'Refraction', '[{"label":"A","text":"x"},{"label":"B","text":"y"}]',
           '{"index":0}', 'kiwiteach', 'verified')`,
      )
      .bind(crypto.randomUUID(), NEET)
      .run();
    expect(await count('questions_fts')).toBe(1);
  });
});
