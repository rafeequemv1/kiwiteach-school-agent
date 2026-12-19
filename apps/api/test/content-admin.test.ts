import { env } from 'cloudflare:workers';
import type {
  ChapterConceptsResponse,
  PyqFacetsResponse,
  PyqListResponse,
  PyqResponse,
  SuggestResponse,
  SyllabusResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { readMeta } from '../src/routes/content-suggest';
import { callAs, callWith, type ErrorJson, seed, sessionFor } from './support';
import { insertPyq } from './support-pyq';

type Facets = z.infer<typeof PyqFacetsResponse> & ErrorJson;
type List = z.infer<typeof PyqListResponse> & ErrorJson;
type One = z.infer<typeof PyqResponse> & ErrorJson;
type Syllabus = z.infer<typeof SyllabusResponse> & ErrorJson;
type Concepts = z.infer<typeof ChapterConceptsResponse> & ErrorJson;
type Suggest = z.infer<typeof SuggestResponse> & ErrorJson;

const id = () => crypto.randomUUID();
const operator = seed.users.outsider;
const kb = id();
const chapter = id();
const question = id();

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(`insert into platform_roles (user_id, role) values (?, 'operator')`).bind(
      operator,
    ),
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Syllabus set', '2026', 0)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, class_name, subject_name, chapter_number, created_at)
       values (?, 'subj', 'cls', ?, 'Optics', 'Class 12', 'Physics', 1, '2026')`,
    ).bind(chapter, kb),
    env.DB.prepare(
      `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, topic_tag,
         created_at, source, option_image_urls, visual_type, sample_key, student_batch,
         figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
       values (?, ?, 'What is a lens?', '["a","b","c","d"]', 0, 'Lenses', '2026', 'test', '{}', 'none',
         0.5, 'regular', 0, 1, '{}', 'auto', '[]')`,
    ).bind(question, chapter),
  ]);
  await insertPyq({ year: 2012, number: 1, stem: 'Old PYQ about a lens' });
});

const pyq = {
  year: 2019,
  subjectName: 'Chemistry',
  questionText: 'Which gas is $\\ce{O2}$?',
  options: ['Oxygen', 'Ozone', 'Nitrogen', 'Hydrogen'],
  correctIndex: 0,
};

describe('PYQ manager', () => {
  it('adds, lists by year and subject, and corrects past-year questions', async () => {
    const created = await callAs<One>(operator, '/api/admin/pyq', { method: 'POST', body: pyq });
    expect(created.status).toBe(200);
    expect(created.body.question).toMatchObject({
      year: 2019,
      options: pyq.options,
      examSlug: 'neet',
      questionNumber: 1,
      status: 'verified',
    });
    const row = await env.DB.prepare(
      `select q.subject, q.options, q.answer, q.source, length(q.content_hash) hash, pq.section,
         p.year, p.status from questions q
       join paper_questions pq on pq.question_id = q.id join exam_papers p on p.id = pq.paper_id
       where q.id = ?`,
    )
      .bind(created.body.question.id)
      .first();
    expect(row).toMatchObject({
      subject: 'chemistry',
      answer: '{"index":0}',
      source: 'pyq',
      hash: 64,
      section: 'Chemistry',
      year: 2019,
      status: 'published',
    });
    expect(JSON.parse(String(row?.options))[0]).toEqual({ label: 'A', text: 'Oxygen' });
    const found = await callAs<List>(operator, '/api/admin/pyq?search=O2');
    expect(found.body.questions.map((q) => q.id)).toEqual([created.body.question.id]);
    const broken = await callAs<ErrorJson>(operator, '/api/admin/pyq', {
      method: 'POST',
      body: { ...pyq, questionText: 'Find $\\frac{1}{$' },
    });
    expect(broken.body.error.code).toBe('math_render_error');

    const facets = await callAs<Facets>(operator, '/api/admin/pyq/facets');
    expect(facets.body.years).toEqual([
      { year: 2019, count: 1 },
      { year: 2012, count: 1 },
    ]);
    const chem = await callAs<List>(operator, '/api/admin/pyq?subject=Chemistry');
    expect(chem.body.questions.map((q) => q.id)).toEqual([created.body.question.id]);
    const paged = await callAs<List>(operator, '/api/admin/pyq?limit=1');
    expect(paged.body.total).toBe(2);
    const next = await callAs<List>(
      operator,
      `/api/admin/pyq?limit=1&cursor=${paged.body.nextCursor}`,
    );
    expect(next.body.questions[0]?.year).toBe(2012);

    const edited = await callAs<One>(operator, `/api/admin/pyq/${created.body.question.id}`, {
      method: 'PATCH',
      body: { ...pyq, correctIndex: 1, explanation: 'Because.' },
    });
    expect(edited.body.question).toMatchObject({ correctIndex: 1, explanation: 'Because.' });
    const moved = await callAs<One>(operator, `/api/admin/pyq/${created.body.question.id}`, {
      method: 'PATCH',
      body: { ...pyq, year: 2020, sourceExam: 'JEE Main' },
    });
    expect(moved.body.question).toMatchObject({
      year: 2020,
      examSlug: 'jee-main',
      questionNumber: 1,
    });
    const noExam = await callAs<ErrorJson>(operator, '/api/admin/pyq', {
      method: 'POST',
      body: { ...pyq, sourceExam: 'Nowhere' },
    });
    expect(noExam.status).toBe(404);
    const missing = await callAs(operator, `/api/admin/pyq/${id()}`, {
      method: 'PATCH',
      body: pyq,
    });
    expect(missing.status).toBe(404);
    const teacher = await callAs(seed.users.aTeacher, '/api/admin/pyq', {
      method: 'POST',
      body: pyq,
    });
    expect(teacher.status).toBe(403);
  });
});

describe('syllabus admin', () => {
  const path = `/api/admin/content/syllabus?kbId=${kb}`;

  it('adds, renames and reorders chapters and topics', async () => {
    const added = await callAs<{ id: string }>(operator, '/api/admin/content/chapters', {
      method: 'POST',
      body: { kbId: kb, className: 'Class 12', subjectName: 'Physics', name: 'Waves' },
    });
    expect(added.status).toBe(200);
    const ids = await env.DB.prepare(
      'select class_id, subject_id, chapter_number from chapters where id = ?',
    )
      .bind(added.body.id)
      .first();
    expect(ids).toEqual({ class_id: 'cls', subject_id: 'subj', chapter_number: 2 });

    const topic = await callAs<{ id: string }>(
      operator,
      `/api/admin/content/chapters/${chapter}/topics`,
      { method: 'POST', body: { name: 'Lenses' } },
    );
    const second = await callAs<{ id: string }>(
      operator,
      `/api/admin/content/chapters/${chapter}/topics`,
      { method: 'POST', body: { name: 'Mirrors' } },
    );
    const taken = await callAs<ErrorJson>(
      operator,
      `/api/admin/content/chapters/${chapter}/topics`,
      {
        method: 'POST',
        body: { name: 'Mirrors' },
      },
    );
    expect(taken.body.error.code).toBe('topic_exists');
    await callAs(operator, `/api/admin/content/chapters/${chapter}/topics/reorder`, {
      method: 'POST',
      body: { ids: [second.body.id, topic.body.id] },
    });
    await callAs(operator, `/api/admin/content/topics/${topic.body.id}`, {
      method: 'PATCH',
      body: { name: 'Thin lenses' },
    });
    await callAs(operator, `/api/admin/content/chapters/${chapter}`, {
      method: 'PATCH',
      body: { name: 'Ray optics' },
    });
    await callAs(operator, '/api/admin/content/chapters/reorder', {
      method: 'POST',
      body: { ids: [added.body.id, chapter] },
    });

    const syllabus = await callAs<Syllabus>(operator, path);
    expect(syllabus.body.chapters.map((c) => [c.name, c.chapterNumber])).toEqual([
      ['Waves', 1],
      ['Ray optics', 2],
    ]);
    const optics = syllabus.body.chapters[1];
    expect(optics?.topics.map((t) => t.name)).toEqual(['Mirrors', 'Thin lenses']);
    expect(optics?.questionCount).toBe(1);
    const q = await env.DB.prepare(
      // A question reads its chapter's name through chapter_id (decision 0028).
      'select q.topic, c.name as chapter from questions q join chapters c on c.id = q.chapter_id where q.id = ?',
    )
      .bind(question)
      .first();
    expect(q).toEqual({ topic: 'Thin lenses', chapter: 'Ray optics' });

    await callAs(operator, `/api/admin/content/topics/${topic.body.id}`, { method: 'DELETE' });
    const after = await callAs<Syllabus>(operator, path);
    expect(after.body.chapters[1]?.questionTopics).toEqual(['Thin lenses']);
  });
});

describe('concept map', () => {
  it("lists a chapter's concepts with question counts, operators only", async () => {
    const ch = id();
    await env.DB.batch([
      env.DB.prepare(
        `insert into chapters (id, subject_id, class_id, kb_id, name, class_name, subject_name, chapter_number, created_at)
         values (?, 'subj', 'cls', ?, 'Waves', 'Class 11', 'Physics', 9, '2026')`,
      ).bind(ch, kb),
      env.DB.prepare(
        `insert into chapter_concepts (id, chapter_id, code, section, concept, kind, weight, position, skipped, note)
         values (?, ?, 'K01', '14.2 Transverse waves', 'Wave speed v = f lambda', 'relation', 3, 0, 0, null),
                (?, ?, 'K02', '14.3 Sound', 'Speed of sound in air', 'fact', 1, 1, 0, null),
                (?, ?, 'K03', null, 'Historical note', null, 1, 2, 1, 'not in syllabus')`,
      ).bind(id(), ch, id(), ch, id(), ch),
    ]);
    const list = await callAs<Concepts>(operator, `/api/admin/content/chapters/${ch}/concepts`);
    expect(list.status).toBe(200);
    expect(list.body.concepts.map((k) => [k.code, k.weight, k.skipped, k.questions.total])).toEqual(
      [
        ['K01', 3, false, 0],
        ['K02', 1, false, 0],
        ['K03', 1, true, 0],
      ],
    );
    const syllabus = await callAs<Syllabus>(operator, `/api/admin/content/syllabus?kbId=${kb}`);
    expect(syllabus.body.chapters.find((c) => c.id === ch)?.conceptCount).toBe(2);
    const teacher = await callAs<Concepts>(
      seed.users.aOwner,
      `/api/admin/content/chapters/${ch}/concepts`,
    );
    expect(teacher.status).toBe(403);
  });
});

describe('AI suggestions', () => {
  const suggest = `/api/admin/content/questions/${question}/suggest`;

  it('suggests an explanation without saving it, booked against the platform ceiling', async () => {
    const res = await callAs<Suggest>(operator, suggest, {
      method: 'POST',
      body: { kind: 'explanation' },
    });
    expect(res.status).toBe(200);
    expect(res.body.explanation).toContain('You asked');
    const q = await env.DB.prepare('select explanation from test_bank_questions where id = ?')
      .bind(question)
      .first();
    expect(q).toEqual({ explanation: null });
    const spend = await env.DB.prepare(
      'select spent_micros, reserved_micros from ai_platform_spend',
    ).first<{ spent_micros: number; reserved_micros: number }>();
    expect(spend?.spent_micros).toBeGreaterThan(0);
    expect(spend?.reserved_micros).toBe(0);
  });

  it('refuses once the platform ceiling is reached', async () => {
    const res = await callWith({ AI_PLATFORM_MONTHLY_LIMIT_MICROS: '0' }, suggest, {
      method: 'POST',
      body: { kind: 'meta' },
      session: await sessionFor(operator),
    });
    expect(res.status).toBe(503);
    expect(((await res.json()) as ErrorJson).error.code).toBe('ai_platform_limit');
  });

  it('reads a difficulty and a known topic from the reply', () => {
    expect(
      readMeta('Sure: {"difficulty": "hard", "topic": "thin lenses"}', ['Thin lenses']),
    ).toEqual({ difficulty: 'Hard', topic: 'Thin lenses' });
    expect(readMeta('no idea', [])).toEqual({ difficulty: null, topic: null });
  });
});
