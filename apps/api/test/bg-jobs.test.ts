import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import type { BgJob, GenJob } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { callAs, type ErrorJson, seed, sessionFor } from './support';

/**
 * Background jobs (src/jobs/runner.ts): they advance by Durable Object
 * alarms, so they finish without anyone polling. Alarms are run by hand
 * here until none is left.
 */

type JobJson = { job: BgJob | null } & ErrorJson;
const id = () => crypto.randomUUID();
const operator = id();
const reviewer = id();
const chapter = id();
const kb = id();
const genChapter = id();

/**
 * Runs the object's alarms until the run stops. The test runtime may also
 * fire an alarm on its own; then there is none to run for a moment.
 */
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
  await sessionFor(reviewer);
  await env.DB.batch([
    env.DB.prepare(
      "insert into platform_roles (user_id, role) values (?, 'operator'), (?, 'reviewer')",
    ).bind(operator, reviewer),
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Jobs set', '2026', 0)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, kb_name, subject_name, name, created_at, raw_text)
       values (?1, 's', 'c', ?3, 'Jobs set', 'Physics', 'Motion', '2026', null),
              (?2, 's', 'c', ?3, 'Jobs set', 'Physics', 'Heat', '2026', 'Heat flows from hot to cold.')`,
    ).bind(chapter, genChapter, kb),
    ...Array.from({ length: 9 }, (_, i) =>
      env.DB.prepare(
        `insert into question_bank_neet (id, chapter_id, question_text, options, correct_index, difficulty,
           created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
         values (?, ?, ?, '["a","b","c","d"]', 0, 'Easy', '2026-01-01', 'test', '{}', 'none', 0.5,
           'regular', 0, 1, '{}', 'auto', '[]')`,
      ).bind(id(), chapter, `Background job question ${i}`),
    ),
  ]);
});

describe('background jobs', () => {
  it('are for operators only', async () => {
    for (const actor of [reviewer, seed.users.aTeacher]) {
      const start = await callAs<JobJson>(actor, '/api/admin/bg-jobs', {
        method: 'POST',
        body: { kind: 'embed', source: 'bank' },
      });
      expect(start.status).toBe(403);
      expect((await callAs(actor, '/api/admin/bg-jobs/embed.bank')).status).toBe(403);
      const cancel = await callAs(actor, '/api/admin/bg-jobs/embed.bank/cancel', {
        method: 'POST',
      });
      expect(cancel.status).toBe(403);
    }
  });

  it('refuses a chapter that does not exist and bad job ids', async () => {
    const res = await callAs<JobJson>(operator, '/api/admin/bg-jobs', {
      method: 'POST',
      body: { kind: 'quality', chapterId: id() },
    });
    expect(res.status).toBe(404);
    expect((await callAs(operator, '/api/admin/bg-jobs/gen:x')).status).toBe(400);
  });

  it('the quality check finishes by alarms alone, without polling', async () => {
    const start = await callAs<JobJson>(operator, '/api/admin/bg-jobs', {
      method: 'POST',
      body: { kind: 'quality', chapterId: chapter },
    });
    expect(start.status).toBe(200);
    expect(start.body.job).toMatchObject({ status: 'running', kind: 'quality' });
    // Starting it again returns the same run.
    const again = await callAs<JobJson>(operator, '/api/admin/bg-jobs', {
      method: 'POST',
      body: { kind: 'quality', chapterId: chapter },
    });
    expect(again.body.job?.startedAt).toBe(start.body.job?.startedAt);
    await drain(`quality.${chapter}`);
    const checks = await env.DB.prepare(
      'select count(*) as n from question_quality_checks where chapter_id = ?',
    )
      .bind(chapter)
      .first<{ n: number }>();
    expect(checks?.n).toBe(9);
    const status = await callAs<JobJson>(operator, `/api/admin/bg-jobs/quality.${chapter}`);
    expect(status.body.job).toMatchObject({ status: 'done', done: 9, remaining: 0 });
  });

  it('the embeddings backfill finishes by alarms alone', async () => {
    const start = await callAs<JobJson>(operator, '/api/admin/bg-jobs', {
      method: 'POST',
      body: { kind: 'embed', source: 'bank' },
    });
    expect(start.status).toBe(200);
    await drain('embed.bank');
    const status = await callAs<JobJson>(operator, '/api/admin/bg-jobs/embed.bank');
    expect(status.body.job).toMatchObject({ status: 'done', remaining: 0 });
    const embedded = await env.DB.prepare(
      "select count(*) as n from question_embeddings where source = 'bank' and chapter_id = ?",
    )
      .bind(chapter)
      .first<{ n: number }>();
    expect(embedded?.n).toBe(9);
  });

  it('stops when cancelled', async () => {
    const stub = env.JOB_RUNNER.getByName('embed.pyq');
    // A run with no alarm set yet, so nothing can finish it before the cancel.
    await runInDurableObject(stub, async (_obj, state) => {
      const t = Math.floor(Date.now() / 1000);
      await state.storage.put('state', {
        id: 'embed.pyq',
        task: { kind: 'embed', source: 'pyq', userId: operator },
        status: 'running',
        done: 0,
        found: 0,
        remaining: 5,
        error: null,
        failures: 0,
        startedAt: t,
        updatedAt: t,
      });
    });
    const cancel = await callAs<JobJson>(operator, '/api/admin/bg-jobs/embed.pyq/cancel', {
      method: 'POST',
    });
    expect(cancel.body.job?.status).toBe('cancelled');
    await runDurableObjectAlarm(stub);
    expect((await stub.status())?.status).toBe('cancelled');
  });

  it('stops a job whose operator lost the role', async () => {
    const former = id();
    await sessionFor(former);
    const stub = env.JOB_RUNNER.getByName('embed.reference');
    await stub.start('embed.reference', { kind: 'embed', source: 'reference', userId: former });
    await drain('embed.reference');
    expect((await stub.status())?.status).toBe('failed');
  });

  it('a knowledge generation job finishes without the page polling', async () => {
    const made = await callAs<{ job: GenJob }>(operator, '/api/admin/knowledge/jobs', {
      method: 'POST',
      body: { kbId: kb, chapterIds: [genChapter], easy: 2, medium: 2, hard: 3 },
    });
    expect(made.status).toBe(200);
    const jobId = made.body.job.id;
    await drain(`gen:${jobId}`);
    const row = await env.DB.prepare('select status from kb_gen_jobs where id = ?')
      .bind(jobId)
      .first<{ status: string }>();
    expect(row?.status).toBe('done');
    const drafts = await env.DB.prepare(
      'select count(*) as n from kb_question_drafts where job_id = ?',
    )
      .bind(jobId)
      .first<{ n: number }>();
    expect(drafts?.n).toBeGreaterThan(0);
  });
});
