import { env } from 'cloudflare:workers';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createLegacyPyqTable } from './helpers';

// Migration 0094 runs again over 132 fake pyq_questions_neet rows laid out like
// production's 2012 paper: Physics 1-30 plus identical later copies of Physics
// 1-14, Botany 31-34, Biology 35-86 and 91-92, Chemistry 91-120 (so 91 and 92
// are used by two different questions), and three rows with no answer. Options
// come as JSON strings, {key, html} objects or "[]" with choice_a..d; numbers
// sit in metadata; image paths are under /files/pyq-images/neet/2012/.

const NEET_KB = crypto.randomUUID();
const CHAPTER = crypto.randomUUID();
const db = env.DB;
const legacyIds: string[] = [];
const id = (i: number) => legacyIds[i - 1] as string;
const BASE = Date.parse('2024-05-01T10:00:00Z');

interface Fake {
  subject: string;
  number: number;
  options: string;
  choices: (string | null)[];
  index: number | null;
  letter: string | null;
  image: string | null;
  text: string;
  chapter: string | null;
  tags: string;
}

/** Row i (1-132) as [subject, printed number]. */
function place(i: number): [string, number] {
  if (i <= 30) return ['Physics', i];
  if (i <= 44) return ['Physics', i - 30]; // exact copies of Physics 1-14
  if (i <= 48) return ['Botany', i - 14];
  if (i <= 100) return ['Biology', i - 14];
  if (i <= 102) return ['Biology', i - 10]; // 91, 92
  return ['Chemistry', i - 12]; // 91-120
}

// Everything below depends on the subject and number only, so copies match.
function fake(i: number): Fake {
  const [subject, n] = place(i);
  const key = `${subject} ${n}`;
  const shape = n % 3;
  const opts = ['one', 'two', 'three', 'four'].map((o) => `${o} ${key}`);
  const noAnswer = key === 'Biology 40' || key === 'Biology 41' || key === 'Chemistry 100';
  const text: Record<string, string> = {
    'Physics 20': 'A block of 2 kg in m² of area at 10⁵ Pa',
    'Physics 21': 'Moles of $\\ce{H2O}$ in $18\\,\\text{kg}$',
    'Botany 32': 'H₂O boils at 100 °C',
  };
  return {
    subject,
    number: n,
    options:
      shape === 0
        ? JSON.stringify(opts)
        : shape === 1
          ? JSON.stringify(opts.map((html, k) => ({ key: 'ABCD'[k], html })))
          : '[]',
    choices: shape === 2 ? opts : [null, null, null, null],
    index: noAnswer || key === 'Physics 23' ? null : n % 4,
    letter: noAnswer
      ? null
      : key === 'Physics 23'
        ? 'C'
        : n % 2 === 0
          ? ('ABCD'[n % 4] ?? null)
          : null,
    image: n % 10 === 0 ? `/files/pyq-images/neet/2012/${subject}-${n}/fig${n}.jpg` : null,
    text: text[key] ?? `NEET 2012 ${key}`,
    chapter: key === 'Physics 22' ? 'Units and Measurement' : null,
    tags: n % 7 === 0 ? '["NCERT", "concept:3"]' : '[]',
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
    const rowId = crypto.randomUUID();
    const at = new Date(BASE + i * 1000).toISOString(); // copies arrive later
    legacyIds.push(rowId);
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
          rowId,
          at,
          at,
          f.text,
          f.options,
          f.index,
          f.subject,
          f.chapter,
          f.image,
          JSON.stringify({
            source_question_number: f.number % 4 === 0 ? String(f.number) : f.number,
          }),
          ...f.choices,
          f.letter,
          f.image ? 'figure' : 'text',
          i / 133,
          f.tags,
          NEET_KB,
          i === 20 ? 'supabase-user-gone' : null,
          i === 21 ? 90 : null,
          i <= 44 ? 'set-1' : null,
        ),
    );
  }
  await db.batch(inserts);
  await runMigration();
});

afterAll(async () => {
  await db.prepare('drop table if exists pyq_questions_neet').run();
});

interface Row {
  id: string;
  options: string;
  answer: string | null;
  images: string;
  subject: string;
  status: string;
  duplicate_of: string | null;
  retire_reason: string | null;
  meta: string;
  section: string | null;
  number: number | null;
}

async function rows() {
  const all = await db
    .prepare(
      `select id, options, answer, images, subject, status, duplicate_of, retire_reason, meta,
         (select section from paper_questions where question_id = q.id) section,
         (select question_number from paper_questions where question_id = q.id) number
       from questions q where legacy_table = 'pyq_questions_neet'`,
    )
    .all<Row>();
  const byId = new Map(all.results.map((r) => [r.id, r]));
  return { all: all.results, row: (i: number) => byId.get(id(i)) as Row };
}

const statusCount = (status: string) =>
  count(
    `select count(*) n from questions where legacy_table = 'pyq_questions_neet' and status = ?`,
    status,
  );

describe('migration 0094: pyq_questions_neet into the question store', () => {
  it('copies every row once; one published NEET 2012 paper links 118 of them', async () => {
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
      118,
    );
    expect(await count(`select count(*) n from question_exams where subject <> ''`)).toBe(132);
    // Ids are kept, so embeddings and links keep pointing at the same question.
    expect(await count(`select count(*) n from questions where id = legacy_id`)).toBe(132);
  });

  it('retires exact copies: kept, pointing at the first upload, outside the paper', async () => {
    const { row } = await rows();
    for (let i = 31; i <= 44; i++) {
      const copy = row(i);
      expect(copy).toMatchObject({
        status: 'retired',
        duplicate_of: id(i - 30),
        retire_reason: 'duplicate',
        number: null,
      });
      expect(JSON.parse(copy.meta).retire_note).toBe('exact duplicate in source');
      expect(row(i - 30)).toMatchObject({ number: i - 30, duplicate_of: null });
      expect(row(i - 30).status).not.toBe('retired');
    }
    expect(await statusCount('retired')).toBe(14);
    expect(await count(`select count(*) n from questions where retired_at is not null`)).toBe(14);
  });

  it('renumbers only different questions that share a number, as drafts', async () => {
    const { row } = await rows();
    // Biology 91 and 92 came first and keep their numbers.
    expect(row(101)).toMatchObject({ number: 91, status: 'verified', section: 'Biology' });
    expect(row(102)).toMatchObject({ number: 92, status: 'verified' });
    // Chemistry 91 and 92 go after the paper's last number (120).
    expect(row(103)).toMatchObject({ number: 121, status: 'draft', section: 'Chemistry' });
    expect(row(104)).toMatchObject({ number: 122, status: 'draft' });
    expect(row(105)).toMatchObject({ number: 93, status: 'verified' });
    expect(row(132)).toMatchObject({ number: 120, status: 'verified' });
  });

  it('keeps one canonical option list, a 0-based answer and R2 keys', async () => {
    const { all, row } = await rows();
    for (const i of [1, 2, 3]) {
      expect(JSON.parse(row(i).options)).toEqual(
        ['one', 'two', 'three', 'four'].map((o, k) => ({
          label: 'ABCD'[k],
          text: `${o} Physics ${i}`,
        })),
      );
    }
    expect(row(4).answer).toBe('{"index":0}');
    expect(row(23).answer).toBe('{"index":2}'); // index missing, letter C
    expect(row(54).answer).toBeNull(); // Biology 40: neither
    expect(JSON.parse(row(10).images)[0]).toBe('pyq-images/neet/2012/Physics-10/fig10.jpg');
    expect(row(9).images).toBe('[]');
    expect(row(46).subject).toBe('biology');
    expect(row(46).section).toBe('Botany');
    expect(row(5).subject).toBe('physics');
    expect(row(110).subject).toBe('chemistry');
    expect(row(12).number).toBe(12);
    expect(row(12).status).toBe('verified');
    expect(
      await count(
        `select count(*) n from questions where id = ? and chapter_id = ?`,
        id(22),
        CHAPTER,
      ),
    ).toBe(1);

    // Rows whose correct_index and correct_answer disagree (production: 0).
    const mismatches = await count(
      `select count(*) n from pyq_questions_neet where correct_index is not null
         and upper(trim(correct_answer)) in ('A', 'B', 'C', 'D')
         and instr('ABCD', upper(trim(correct_answer))) - 1 <> correct_index`,
    );
    const noAnswer = await count(
      `select count(*) n from questions where legacy_table = 'pyq_questions_neet' and answer is null`,
    );
    const drafts = await statusCount('draft');
    const verified = await statusCount('verified');
    // Stems with Unicode maths (m², 10⁵, °C) are kept as they are, and counted.
    const stems = await db
      .prepare(`select stem from questions where legacy_table = 'pyq_questions_neet'`)
      .all<{ stem: string }>();
    const unicodeMath = stems.results.filter((r) => /[₀-₉⁰¹²³⁴-⁹°×±]/.test(r.stem)).length;
    console.log(
      JSON.stringify({
        in: 132,
        out: all.length,
        mismatches,
        noAnswer,
        drafts,
        verified,
        unicodeMath,
      }),
    );
    expect(mismatches).toBe(0);
    expect(noAnswer).toBe(3);
    expect(drafts).toBe(5); // 3 without an answer + Chemistry 91 and 92
    expect(verified).toBe(113);
    expect(unicodeMath).toBe(2);
  });

  it('keeps every other old column: tags, meta, timing, the picture flag', async () => {
    const q = (i: number) =>
      db
        .prepare(`select meta, time_to_solve, visual_type, created_by from questions where id = ?`)
        .bind(id(i))
        .first<{
          meta: string;
          time_to_solve: number | null;
          visual_type: string;
          created_by: string | null;
        }>();
    const twenty = await q(20);
    expect(JSON.parse(twenty?.meta ?? '')).toEqual({
      source_exam: 'NEET',
      kb_id: NEET_KB,
      upload_set_id: 'set-1',
      uploaded_by: 'supabase-user-gone',
      question_format: 'figure',
      correct_answer: 'A',
      legacy_metadata: { source_question_number: '20' },
    });
    expect(twenty?.created_by).toBeNull(); // not a user here: kept in meta
    const one = await q(21);
    expect(one?.time_to_solve).toBe(90);
    expect((await q(10))?.visual_type).toBe('figure');
    let tagged = 0;
    for (let i = 1; i <= 132; i++) if (fake(i).tags !== '[]') tagged++;
    expect(await count(`select count(*) n from question_tags where tag = 'concept:3'`)).toBe(
      tagged,
    );
    expect(await count(`select count(*) n from question_tags`)).toBe(tagged * 2);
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
    expect(await find('"kg"')).toEqual([id(20), id(21)].sort());
    expect(await find('"h2o"')).toEqual([id(21), id(46)].sort());
    await db
      .prepare(`update questions set stem = 'Velocity in m/s' where id = ?`)
      .bind(id(20))
      .run();
    expect(await find('"velocity"')).toEqual([id(20)]);
    expect(await find('"kg"')).toEqual([id(21)]);
  });

  it('keeps the exam copies of subject and status in step', async () => {
    await db.prepare(`update questions set status = 'retired' where id = ?`).bind(id(20)).run();
    expect(
      await count(
        `select count(*) n from question_exams where question_id = ? and status = 'retired'`,
        id(20),
      ),
    ).toBe(1);
  });

  it('changes nothing when it runs again', async () => {
    const before = await count(`select count(*) n from questions`);
    await runMigration();
    expect(await count(`select count(*) n from questions`)).toBe(before);
    expect(await count(`select count(*) n from paper_questions`)).toBe(118);
    expect(await count(`select count(*) n from exam_papers`)).toBe(1);
    expect(await count(`select count(*) n from questions_fts`)).toBe(before);
  });
});
