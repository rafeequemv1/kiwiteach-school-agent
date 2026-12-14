import { env } from 'cloudflare:workers';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createLegacyPyqTable } from './helpers';

// Migration 0094 runs again over 132 fake pyq_questions_neet rows shaped like
// production's (all 2012; options as JSON strings, {key, html} objects or "[]"
// with choice_a..d; Biology and Botany mixed; numbers only in metadata; image
// paths under /files/pyq-images/neet/2012/). Every row must arrive, once.

const NEET_KB = crypto.randomUUID();
const CHAPTER = crypto.randomUUID();
const db = env.DB;
const legacyIds: string[] = [];

interface Fake {
  subject: string;
  options: string;
  choices: (string | null)[];
  index: number | null;
  letter: string | null;
  number: unknown;
  image: string | null;
  text: string;
  chapter: string | null;
}

function fake(i: number): Fake {
  const subjects = ['Physics', 'Chemistry', 'Biology', 'Botany', 'Zoology'];
  const shape = i % 3;
  const opts = ['one', 'two', 'three', 'four'].map((o) => `${o} ${i}`);
  return {
    subject: subjects[i % 5] as string,
    options:
      shape === 0
        ? JSON.stringify(opts)
        : shape === 1
          ? JSON.stringify(opts.map((html, k) => ({ key: 'ABCD'[k], html })))
          : '[]',
    choices: shape === 2 ? opts : [null, null, null, null],
    index: i === 5 || i === 6 ? null : i % 4,
    letter:
      i === 6
        ? null
        : i === 5
          ? 'C'
          : i === 7
            ? 'A'
            : i === 8
              ? 'D'
              : i % 2 === 0
                ? ('ABCD'[i % 4] ?? null)
                : null,
    // 1..130 printed; 131 repeats 12; 132 has no number.
    number: i <= 130 ? (i % 4 === 0 ? String(i) : i) : i === 131 ? 12 : null,
    image: i % 10 === 0 ? `/files/pyq-images/neet/2012/${crypto.randomUUID()}/fig${i}.jpg` : null,
    text:
      i === 1
        ? 'A block of 2 kg in m² of area at 10⁵ Pa'
        : i === 2
          ? 'Moles of $\\ce{H2O}$ in $18\\,\\text{kg}$'
          : i === 3
            ? 'H₂O boils at 100 °C'
            : `NEET 2012 question ${i}`,
    chapter: i === 4 ? 'Units and Measurement' : null,
  };
}

async function runMigration() {
  const m = env.MIGRATIONS.find((x) => x.name.startsWith('0094_'));
  if (!m) throw new Error('migration 0094 is missing');
  await db.batch(m.queries.map((q) => db.prepare(q)));
}

const count = async (sql: string, ...args: unknown[]) =>
  (
    await db
      .prepare(sql)
      .bind(...args)
      .first<{ n: number }>()
  )?.n ?? -1;

beforeAll(async () => {
  await createLegacyPyqTable();
  const now = '2024-05-01T10:00:00Z';
  await db.batch([
    db
      .prepare(
        `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'NEET', ?, 1)`,
      )
      .bind(NEET_KB, now),
    db
      .prepare(
        `insert into chapters (id, subject_id, class_id, kb_id, name, created_at)
         values (?, 's', 'c', ?, 'Units and Measurement', ?)`,
      )
      .bind(CHAPTER, NEET_KB, now),
    db.prepare(`update exams set kb_id = ? where slug = 'neet'`).bind(NEET_KB),
  ]);
  const inserts = [];
  for (let i = 1; i <= 132; i++) {
    const f = fake(i);
    const id = crypto.randomUUID();
    legacyIds.push(id);
    inserts.push(
      db
        .prepare(
          `insert into pyq_questions_neet (id, created_at, updated_at, question_text, options,
             correct_index, question_type, subject_name, chapter_name, year, image_url, metadata,
             choice_a, choice_b, choice_c, choice_d, correct_answer, question_format, sample_key,
             tags, source_exam, kb_id, uploaded_by, time_to_solve, upload_set_id)
           values (?, ?, ?, ?, ?, ?, 'mcq', ?, ?, 2012, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NEET', ?, ?, ?, ?)`,
        )
        .bind(
          id,
          now,
          now,
          f.text,
          f.options,
          f.index,
          f.subject,
          f.chapter,
          f.image,
          JSON.stringify({ source_question_number: f.number }),
          ...f.choices,
          f.letter,
          f.image ? 'figure' : 'text',
          i / 133,
          i % 7 === 0 ? '["NCERT", "concept:3"]' : '[]',
          NEET_KB,
          i === 1 ? 'supabase-user-gone' : null,
          i === 2 ? 90 : null,
          i === 2 ? 'set-1' : null,
        ),
    );
  }
  await db.batch(inserts);
  await runMigration();
});

afterAll(async () => {
  await db.prepare('drop table if exists pyq_questions_neet').run();
});

describe('migration 0094: pyq_questions_neet into the question store', () => {
  it('copies every row once into one published NEET 2012 paper', async () => {
    expect(await count(`select count(*) n from pyq_questions_neet`)).toBe(132);
    expect(
      await count(`select count(*) n from questions where legacy_table = 'pyq_questions_neet'`),
    ).toBe(132);
    const papers = await db
      .prepare(
        `select p.id, p.year, p.session, p.paper_code, p.status from exam_papers p
         join exams e on e.id = p.exam_id where e.slug = 'neet'`,
      )
      .all<{ id: string; year: number; session: string; paper_code: string; status: string }>();
    expect(papers.results).toHaveLength(1);
    expect(papers.results[0]).toMatchObject({
      year: 2012,
      session: 'main',
      paper_code: '',
      status: 'published',
    });
    const paper = papers.results[0]?.id;
    expect(await count(`select count(*) n from paper_questions where paper_id = ?`, paper)).toBe(
      132,
    );
    expect(await count(`select count(*) n from question_exams where subject <> ''`)).toBe(132);
    // Ids are kept, so embeddings and links keep pointing at the same question.
    expect(await count(`select count(*) n from questions where id = legacy_id`)).toBe(132);
  });

  it('keeps one canonical option list, a 0-based answer and R2 keys', async () => {
    const rows = await db
      .prepare(
        `select legacy_id, options, answer, images, subject, status,
           (select section from paper_questions where question_id = q.id) section,
           (select question_number from paper_questions where question_id = q.id) number
         from questions q where legacy_table = 'pyq_questions_neet'`,
      )
      .all<{
        legacy_id: string;
        options: string;
        answer: string | null;
        images: string;
        subject: string;
        status: string;
        section: string;
        number: number;
      }>();
    const byNumber = new Map(rows.results.map((r) => [r.legacy_id, r]));
    const row = (i: number) => byNumber.get(legacyIds[i - 1] as string);
    for (const i of [3, 4, 2]) {
      expect(JSON.parse(row(i)?.options ?? '')).toEqual(
        ['one', 'two', 'three', 'four'].map((o, k) => ({ label: 'ABCD'[k], text: `${o} ${i}` })),
      );
    }
    expect(row(4)?.answer).toBe('{"index":0}');
    expect(row(5)?.answer).toBe('{"index":2}'); // index missing, letter C
    expect(row(6)?.answer).toBeNull(); // neither
    expect(JSON.parse(row(10)?.images ?? '')[0]).toMatch(
      /^pyq-images\/neet\/2012\/.+\/fig10\.jpg$/,
    );
    expect(row(9)?.images).toBe('[]');
    expect(row(3)?.subject).toBe('biology');
    expect(row(3)?.section).toBe('Botany');
    expect(row(4)?.section).toBe('Zoology');
    expect(row(5)?.subject).toBe('physics');
    expect(row(12)?.number).toBe(12);
    expect(row(131)?.number).toBeGreaterThan(130); // repeated 12: moved after the last
    expect(row(132)?.number).toBeGreaterThan(130); // no number
    expect(row(131)?.status).toBe('draft');
    expect(row(6)?.status).toBe('draft');
    expect(row(12)?.status).toBe('verified');
    expect(
      await count(
        `select count(*) n from questions where id = ? and chapter_id = ?`,
        legacyIds[3],
        CHAPTER,
      ),
    ).toBe(1);

    // Rows whose correct_index and correct_answer disagree (reported, index kept).
    const mismatches = await count(
      `select count(*) n from pyq_questions_neet where correct_index is not null
         and upper(trim(correct_answer)) in ('A', 'B', 'C', 'D')
         and instr('ABCD', upper(trim(correct_answer))) - 1 <> correct_index`,
    );
    const drafts = await count(
      `select count(*) n from questions where legacy_table = 'pyq_questions_neet' and status = 'draft'`,
    );
    // Stems with Unicode maths (m², 10⁵, °C) are kept as they are, and counted.
    const stems = await db
      .prepare(`select stem from questions where legacy_table = 'pyq_questions_neet'`)
      .all<{ stem: string }>();
    const unicodeMath = stems.results.filter((r) => /[₀-₉⁰¹²³⁴-⁹°×±]/.test(r.stem)).length;
    console.log(
      JSON.stringify({ in: 132, out: rows.results.length, mismatches, drafts, unicodeMath }),
    );
    expect(unicodeMath).toBe(2);
    expect(mismatches).toBe(2);
    expect(drafts).toBe(3);
  });

  it('keeps every other old column: tags, meta, timing, the picture flag', async () => {
    const q = (i: number) =>
      db
        .prepare(`select meta, time_to_solve, visual_type, created_by from questions where id = ?`)
        .bind(legacyIds[i - 1])
        .first<{
          meta: string;
          time_to_solve: number | null;
          visual_type: string;
          created_by: string | null;
        }>();
    const one = await q(1);
    expect(JSON.parse(one?.meta ?? '')).toEqual({
      source_exam: 'NEET',
      kb_id: NEET_KB,
      uploaded_by: 'supabase-user-gone',
      question_format: 'text',
      legacy_metadata: { source_question_number: 1 },
    });
    expect(one?.created_by).toBeNull(); // not a user here: kept in meta
    const two = await q(2);
    expect(two?.time_to_solve).toBe(90);
    expect(JSON.parse(two?.meta ?? '')).toMatchObject({
      upload_set_id: 'set-1',
      correct_answer: 'C',
    });
    expect((await q(10))?.visual_type).toBe('figure');
    expect(await count(`select count(*) n from question_tags where tag = 'concept:3'`)).toBe(18);
    expect(await count(`select count(*) n from question_tags`)).toBe(36);
  });

  it('indexes the readable text, so "kg" and "H2O" find LaTeX and Unicode text', async () => {
    const find = async (term: string) =>
      (
        await db
          .prepare(
            `select question_id from questions_fts f where f.body match ? order by question_id`,
          )
          .bind(term)
          .all<{ question_id: string }>()
      ).results.map((r) => r.question_id);
    expect(await find('"kg"')).toEqual([legacyIds[0], legacyIds[1]].sort());
    expect(await find('"h2o"')).toEqual([legacyIds[1], legacyIds[2]].sort());
    await db
      .prepare(`update questions set stem = 'Velocity in m/s' where id = ?`)
      .bind(legacyIds[0])
      .run();
    expect(await find('"velocity"')).toEqual([legacyIds[0]]);
    expect(await find('"kg"')).toEqual([legacyIds[1]]);
  });

  it('keeps the exam copies of subject and status in step', async () => {
    await db
      .prepare(`update questions set status = 'retired' where id = ?`)
      .bind(legacyIds[0])
      .run();
    expect(
      await count(
        `select count(*) n from question_exams where question_id = ? and status = 'retired'`,
        legacyIds[0],
      ),
    ).toBe(1);
  });

  it('changes nothing when it runs again', async () => {
    const before = await count(`select count(*) n from questions`);
    await runMigration();
    expect(await count(`select count(*) n from questions`)).toBe(before);
    expect(await count(`select count(*) n from paper_questions`)).toBe(132);
    expect(await count(`select count(*) n from exam_papers`)).toBe(1);
    expect(await count(`select count(*) n from questions_fts`)).toBe(before);
  });
});
