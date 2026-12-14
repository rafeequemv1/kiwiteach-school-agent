import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { createLegacyBankTable, createLegacyPyqTable, type Seed, seedSchools } from './helpers';

// Migration 0093 removes the "Rays Database" collection and brings back one
// study material. Here it runs again over fake rows for Rays and for NEET:
// every Rays row goes, every NEET row stays, and a second run changes nothing.

const RAYS = 'cc2250c0-2895-4736-ad2b-a9f744e00bed';
const NEET = 'dc034591-56e9-44cc-9218-a17e46d47e33';
const NEET_CHAPTER = '9cdf5a83-cdef-4bbc-a5b8-6c71cccabdcb';
const MATERIAL = '7800bf71-8351-4e69-af14-8032a622a217';

const id = () => crypto.randomUUID();
const raysChapter = id();
const raysQuestion = id();

async function runMigration() {
  const migration = env.MIGRATIONS.find((m) => m.name.startsWith('0093_'));
  if (!migration) throw new Error('migration 0093 is missing');
  await env.DB.batch(migration.queries.map((q) => env.DB.prepare(q)));
}

async function seedCollection(
  s: Seed,
  kb: string,
  chapter: string,
  name: string,
  question: string,
) {
  const now = new Date().toISOString();
  const db = env.DB;
  const setId = id();
  const jobId = id();
  const mockDb = id();
  const mockTest = id();
  await db.batch([
    db
      .prepare(`insert into knowledge_bases (id, name, created_at, is_catalog) values (?, ?, ?, 0)`)
      .bind(kb, name, now),
    db
      .prepare(
        `insert into chapters (id, subject_id, class_id, kb_id, name, created_at) values (?, 's', 'c', ?, ?, ?)`,
      )
      .bind(chapter, kb, `${name} chapter`, now),
    db
      .prepare(
        `insert into chapter_topics (id, chapter_id, name, position) values (?, ?, 'Topic', 0)`,
      )
      .bind(id(), chapter),
    db
      .prepare(
        `insert into question_bank_neet (id, chapter_id, question_text, created_at, source, option_image_urls,
           visual_type, sample_key, student_batch, figure_high_density, concept_index, stem_image_urls,
           figure_layout, tags)
         values (?, ?, 'Q', ?, 'test', '{}', 'none', 0.5, 'regular', 0, 1, '{}', 'auto', '[]')`,
      )
      .bind(question, chapter, now),
    db
      .prepare(`insert into question_bank_grants (school_id, kb_id) values (?, ?)`)
      .bind(s.schoolA, kb),
    db.prepare(`insert into plan_question_banks (plan_key, kb_id) values ('pro', ?)`).bind(kb),
    db
      .prepare(
        `insert into study_materials (id, kb_id, chapter_id, kind, title, body) values (?, ?, ?, 'note', 'Note', 'Body')`,
      )
      .bind(id(), kb, chapter),
    db
      .prepare(
        `insert into b2c_mock_databases (id, slug, name, knowledge_base_id, sort_order, is_active, created_at, updated_at)
         values (?, ?, ?, ?, 1, 1, ?, ?)`,
      )
      .bind(mockDb, `db-${mockDb}`, name, kb, now, now),
    db
      .prepare(
        `insert into b2c_mock_tests (id, slug, database_id, title, duration_minutes, question_count,
           marks_correct, marks_wrong, marks_unattempted, access_tier, is_published, sort_order,
           created_at, updated_at)
         values (?, ?, ?, 'Mock', 180, 0, 4, -1, 0, 'free', 1, 1, ?, ?)`,
      )
      .bind(mockTest, `mock-${mockTest}`, mockDb, now, now),
    db
      .prepare(
        `insert into pyq_questions_neet (id, created_at, updated_at, question_text, question_type, metadata,
           question_format, sample_key, kb_id, tags)
         values (?, ?, ?, 'Q', 'mcq', '{}', 'text', 0.5, ?, '[]')`,
      )
      .bind(id(), now, now, kb),
    db.prepare(`insert into kb_prompt_sets (id, kb_id, name) values (?, ?, 'Set')`).bind(setId, kb),
    db
      .prepare(
        `insert into kb_gen_jobs (id, kb_id, question_type, easy, medium, hard, prompt_set_id)
         values (?, ?, 'mcq', 1, 1, 1, ?)`,
      )
      .bind(jobId, kb, setId),
    db
      .prepare(
        `insert into kb_files (id, kb_id, chapter_id, file_name, content_type, size_bytes, file_key)
         values (?, ?, ?, 'a.pdf', 'application/pdf', 10, ?)`,
      )
      .bind(id(), kb, chapter, `kb/${kb}/a.pdf`),
    db
      .prepare(
        `insert into reference_questions (id, kb_id, chapter_id, question_text, import_format, stem_hash)
         values (?, ?, ?, 'Q', 'text', 'h')`,
      )
      .bind(id(), kb, chapter),
    db
      .prepare(`insert into syllabus_exclusions (id, school_id, chapter_id) values (?, ?, ?)`)
      .bind(id(), s.schoolA, chapter),
  ]);
}

// Rows per table that belong to a collection, directly or through its chapters.
async function counts(kb: string) {
  const ch = `(select id from chapters where kb_id = ?1)`;
  const queries: Record<string, string> = {
    knowledge_bases: `select count(*) n from knowledge_bases where id = ?1`,
    chapters: `select count(*) n from chapters where kb_id = ?1`,
    chapter_topics: `select count(*) n from chapter_topics where chapter_id in ${ch}`,
    question_bank_neet: `select count(*) n from question_bank_neet where chapter_id in ${ch}`,
    question_bank_grants: `select count(*) n from question_bank_grants where kb_id = ?1`,
    plan_question_banks: `select count(*) n from plan_question_banks where kb_id = ?1`,
    study_materials: `select count(*) n from study_materials where kb_id = ?1`,
    b2c_mock_databases: `select count(*) n from b2c_mock_databases where knowledge_base_id = ?1`,
    b2c_mock_tests: `select count(*) n from b2c_mock_tests where database_id in
      (select id from b2c_mock_databases where knowledge_base_id = ?1)`,
    pyq_questions_neet: `select count(*) n from pyq_questions_neet where kb_id = ?1`,
    kb_prompt_sets: `select count(*) n from kb_prompt_sets where kb_id = ?1`,
    kb_gen_jobs: `select count(*) n from kb_gen_jobs where kb_id = ?1`,
    kb_files: `select count(*) n from kb_files where kb_id = ?1`,
    reference_questions: `select count(*) n from reference_questions where kb_id = ?1`,
    syllabus_exclusions: `select count(*) n from syllabus_exclusions where chapter_id in ${ch}`,
  };
  const out: Record<string, number> = {};
  for (const [table, sql] of Object.entries(queries)) {
    out[table] = (await env.DB.prepare(sql).bind(kb).first<{ n: number }>())?.n ?? -1;
  }
  return out;
}

describe('migration 0093: remove Rays Database, restore the NEET notes', () => {
  let s: Seed;
  let neetBefore: Record<string, number>;

  beforeAll(async () => {
    s = await seedSchools();
    // Migrations 0095 and 0097 dropped the old PYQ and bank tables that 0093 still clears.
    await createLegacyPyqTable();
    await createLegacyBankTable();
    await seedCollection(s, RAYS, raysChapter, 'Rays Database', raysQuestion);
    await seedCollection(s, NEET, NEET_CHAPTER, 'NEET', id());
    neetBefore = await counts(NEET);
  });

  it('starts with rows in every table for both collections', async () => {
    for (const n of Object.values(await counts(RAYS))) expect(n).toBe(1);
    for (const n of Object.values(neetBefore)) expect(n).toBe(1);
  });

  it('deletes every Rays row and keeps every NEET row, run once or twice', async () => {
    for (let run = 0; run < 2; run++) {
      await runMigration();
      for (const [table, n] of Object.entries(await counts(RAYS))) expect(n, table).toBe(0);
      const neet = await counts(NEET);
      // NEET gains exactly the restored study material.
      expect(neet).toEqual({
        ...neetBefore,
        study_materials: (neetBefore.study_materials ?? 0) + 1,
      });
    }
    const orphan = await env.DB.prepare(`select count(*) n from question_bank_neet where id = ?`)
      .bind(raysQuestion)
      .first<{ n: number }>();
    expect(orphan?.n).toBe(0);
  });

  it('restores the NEET notes PDF where the app reads study material files', async () => {
    const row = await env.DB.prepare(`select * from study_materials where id = ?`)
      .bind(MATERIAL)
      .first();
    expect(row).toMatchObject({
      kb_id: NEET,
      chapter_id: NEET_CHAPTER,
      kind: 'pdf',
      title: 'NEET handwritten study notes',
      file_key: `study-materials/${NEET}/${MATERIAL}`,
      file_name: 'some-basic-concepts-of-chemistry.pdf',
      content_type: 'application/pdf',
      size_bytes: 1356330,
      created_by: null,
      created_at: 1779588528,
    });
  });
});
