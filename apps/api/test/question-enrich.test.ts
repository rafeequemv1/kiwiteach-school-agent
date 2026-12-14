import { runDurableObjectAlarm } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import type { BgJob } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { type EnrichQuestion, estimateSeconds, readFills } from '../src/lib/enrich-prompt';
import { callAs, type ErrorJson, seed, sessionFor } from './support';

/** Bulk AI enrichment: a dry run, the background run (blank fields only) and its log. */

type JobJson = { job: BgJob | null } & ErrorJson;
const id = () => crypto.randomUUID();
const operator = id();
const kb = id();
const chapter = id();
const filled = id();

async function drain(name: string, max = 200) {
  const stub = env.JOB_RUNNER.getByName(name);
  for (let i = 0; i < max; i++) {
    const state = await stub.status();
    if (state && state.status !== 'running') return;
    if (!(await runDurableObjectAlarm(stub))) await new Promise((r) => setTimeout(r, 20));
  }
}

beforeAll(async () => {
  await sessionFor(operator);
  const row = (qid: string, time: number | null) =>
    env.DB.prepare(
      `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
         time_to_solve, created_at, source, option_image_urls, visual_type, sample_key, student_batch,
         figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
       values (?, ?, 'How fast does light travel in glass?', '["a","b"]', 0, 'Hard', ?, '2026', 'test', '{}',
         'none', 0.5, 'regular', 0, 1, '{}', 'auto', '[]')`,
    ).bind(qid, chapter, time);
  await env.DB.batch([
    env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'operator')").bind(
      operator,
    ),
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Enrich set', '2026', 0)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, subject_name, name, created_at)
       values (?, 's', 'c', ?, 'Physics', 'Optics', '2026')`,
    ).bind(chapter, kb),
    ...Array.from({ length: 5 }, () => row(id(), null)),
    row(filled, 33),
  ]);
});

describe('bulk enrichment', () => {
  it('previews counts without saving anything', async () => {
    const res = await callAs<
      {
        total: number;
        blanks: Record<string, number>;
        todo: number;
        samples: unknown[];
      } & ErrorJson
    >(operator, '/api/admin/question-enrich/preview', {
      method: 'POST',
      body: { scope: { collectionId: kb }, fields: ['time', 'topic'], sample: 2 },
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 6, blanks: { time: 5, topic: 6 }, todo: 6 });
    expect(res.body.samples).toHaveLength(2);
    const stored = await env.DB.prepare(
      'select count(*) as n from test_bank_questions where chapter_id = ? and time_to_solve is not null',
    )
      .bind(chapter)
      .first<{ n: number }>();
    expect(stored?.n).toBe(1);
  });

  it('refuses an unknown scope and non-operators', async () => {
    const res = await callAs(operator, '/api/admin/bg-jobs', {
      method: 'POST',
      body: { kind: 'enrich', scope: { chapterId: id() }, fields: ['time'] },
    });
    expect(res.status).toBe(404);
    const teacher = await callAs(seed.users.aTeacher, '/api/admin/bg-jobs', {
      method: 'POST',
      body: { kind: 'enrich', scope: { chapterId: chapter }, fields: ['time'] },
    });
    expect(teacher.status).toBe(403);
  });

  it('a run fills only blank fields, by alarms alone, and logs what it wrote', async () => {
    const start = await callAs<JobJson>(operator, '/api/admin/bg-jobs', {
      method: 'POST',
      body: { kind: 'enrich', scope: { chapterId: chapter }, fields: ['time'] },
    });
    expect(start.status).toBe(200);
    expect(start.body.job).toMatchObject({ kind: 'enrich', status: 'running' });
    await drain(`enrich.ch-${chapter}`);
    const status = await callAs<JobJson>(operator, `/api/admin/bg-jobs/enrich.ch-${chapter}`);
    expect(status.body.job).toMatchObject({ status: 'done', done: 5, found: 5, remaining: 0 });
    const kept = await env.DB.prepare('select time_to_solve from test_bank_questions where id = ?')
      .bind(filled)
      .first<{ time_to_solve: number }>();
    expect(kept?.time_to_solve).toBe(33);
    const log = await callAs<{ entries: { field: string; value: string | null }[] }>(
      operator,
      `/api/admin/question-enrich/log?jobId=enrich.ch-${chapter}`,
    );
    expect(log.body.entries).toHaveLength(5);
    expect(log.body.entries.every((e) => e.field === 'time' && Number(e.value) > 0)).toBe(true);
  });

  it('a model run that fills nothing still finishes, visiting each question once', async () => {
    await callAs<JobJson>(operator, '/api/admin/bg-jobs', {
      method: 'POST',
      body: { kind: 'enrich', scope: { collectionId: kb }, fields: ['explanation'] },
    });
    await drain(`enrich.kb-${kb}`);
    const status = await callAs<JobJson>(operator, `/api/admin/bg-jobs/enrich.kb-${kb}`);
    expect(status.body.job).toMatchObject({ status: 'done', done: 6, remaining: 0 });
  });
});

describe('reading the model reply', () => {
  const q = (options: string[]): EnrichQuestion => ({
    id: 'q1',
    question_text: 'Why is the sky blue?',
    options: JSON.stringify(options),
    correct_index: null,
    question_type: 'mcq',
    difficulty: null,
    chapter_id: 'c1',
    chapter_label: 'Optics',
    subject_label: 'Physics',
    figure_url: null,
  });
  const topics = new Map([['c1', ['Scattering of light']]]);

  it('keeps valid values and the chapter topic spelling', () => {
    const reply = `Here: [{"n":1,"difficulty":"medium","topic":"scattering OF light","answer":"(B)","rating":4,"explanation":" Rayleigh. "},{"n":2,"answer":"Z","rating":9}]`;
    const fills = readFills(
      reply,
      [q(['a', 'b']), q(['a', 'b'])],
      ['difficulty', 'topic', 'answer', 'rating', 'explanation'],
      topics,
    );
    expect(fills[0]).toEqual({
      difficulty: 'Medium',
      topic: 'Scattering of light',
      answer: 1,
      rating: 4,
      explanation: 'Rayleigh.',
    });
    expect(fills[1]).toEqual({});
  });

  it('ignores fields not asked for and unreadable replies', () => {
    expect(readFills('[{"n":1,"difficulty":"Easy"}]', [q(['a'])], ['topic'], topics)).toEqual([{}]);
    expect(readFills('no json here', [q(['a'])], ['topic'], topics)).toEqual([{}]);
  });

  it('estimates time from length, style and difficulty', () => {
    expect(estimateSeconds(q(['a']), 'Hard')).toBe(70);
    expect(estimateSeconds({ ...q(['a']), question_type: 'match' }, 'Easy')).toBe(65);
  });
});
