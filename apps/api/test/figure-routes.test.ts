import { runDurableObjectAlarm } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import type { FigureIssue, FigureJob } from '@kiwiteach/shared';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { FIGURE_JOB } from '../src/figures/job';
import { callAs, type ErrorJson, seed, sessionFor } from './support';

/**
 * Admin > Question table > Figures: the check, the background copy job on
 * the JobRunner object, and the broken-figure log, for operators only. The
 * network is mocked: DNS over HTTPS and two image hosts.
 */

type JobJson = { job: FigureJob | null } & ErrorJson;
const id = () => crypto.randomUUID();
const operator = id();
const reviewer = id();
const kb = id();
const chapter = id();
const good = id();
const bad = id();
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 9]);

async function drain(max = 100) {
  const stub = env.JOB_RUNNER.getByName(FIGURE_JOB);
  for (let i = 0; i < max; i++) {
    const state = await stub.status();
    if (state && state.status !== 'running') return;
    if (!(await runDurableObjectAlarm(stub))) await new Promise((r) => setTimeout(r, 20));
  }
}

beforeAll(async () => {
  await sessionFor(operator);
  await sessionFor(reviewer);
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.startsWith('https://cloudflare-dns.com/')) {
      return Response.json({ Answer: [{ type: 1, data: '93.184.216.34' }] });
    }
    if (url === 'https://img.example-cdn.com/fig.png') {
      return new Response(PNG, { headers: { 'content-type': 'image/png' } });
    }
    return new Response('gone', { status: 404 });
  });
  const insert = (qid: string, url: string) =>
    env.DB.prepare(
      `insert into question_bank_neet (id, chapter_id, question_text, options, correct_index, created_at,
         source, option_image_urls, visual_type, sample_key, student_batch, figure_high_density,
         concept_index, stem_image_urls, figure_layout, tags, figure_url)
       values (?, ?, 'Q', '["a","b"]', 0, '2026', 'test', '{}', 'figure', 0.5, 'regular', 0, 1,
         '{}', 'auto', '[]', ?)`,
    ).bind(qid, chapter, url);
  await env.DB.batch([
    env.DB.prepare(
      "insert into platform_roles (user_id, role) values (?, 'operator'), (?, 'reviewer')",
    ).bind(operator, reviewer),
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Routes', '2026', 0)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, created_at)
       values (?, 's', 'c', ?, 'Optics', '2026')`,
    ).bind(chapter, kb),
    insert(good, 'https://img.example-cdn.com/fig.png'),
    insert(bad, 'https://img.example-cdn.com/lost.png'),
  ]);
});

afterAll(() => vi.restoreAllMocks());

describe('figure import routes', () => {
  it('are for operators only', async () => {
    for (const actor of [reviewer, seed.users.aOwner]) {
      expect((await callAs(actor, '/api/admin/figure-import/check')).status).toBe(403);
      expect((await callAs(actor, '/api/admin/figure-import/issues')).status).toBe(403);
      expect((await callAs(actor, '/api/admin/figure-import/job')).status).toBe(403);
      const start = await callAs(actor, '/api/admin/figure-import/job', {
        method: 'POST',
        body: {},
      });
      expect(start.status).toBe(403);
      const cancel = await callAs(actor, '/api/admin/figure-import/job/cancel', { method: 'POST' });
      expect(cancel.status).toBe(403);
    }
  });

  it('checks, copies in the background, and lists broken figures', async () => {
    const check = await callAs<{ external: number; probes: { ok: boolean }[] }>(
      operator,
      '/api/admin/figure-import/check',
    );
    expect(check.status).toBe(200);
    expect(check.body.external).toBe(2);
    expect(check.body.probes.map((p) => p.ok).sort()).toEqual([false, true]);

    expect((await callAs<JobJson>(operator, '/api/admin/figure-import/job')).body.job).toBeNull();
    const start = await callAs<JobJson>(operator, '/api/admin/figure-import/job', {
      method: 'POST',
      body: {},
    });
    expect(start.status).toBe(200);
    expect(start.body.job?.status).toBe('running');
    await drain();
    const job = await callAs<JobJson>(operator, '/api/admin/figure-import/job');
    expect(job.body.job).toMatchObject({ status: 'done', copied: 1, broken: 1 });

    const row = await env.DB.prepare('select figure_url from question_bank_neet where id = ?')
      .bind(good)
      .first<{ figure_url: string }>();
    expect(row?.figure_url).toMatch(/^\/files\/question-figures\/imported\//);

    const issues = await callAs<{ issues: FigureIssue[]; total: number }>(
      operator,
      '/api/admin/figure-import/issues?source=bank',
    );
    expect(issues.body.total).toBe(1);
    expect(issues.body.issues[0]).toMatchObject({
      rowId: bad,
      field: 'figure_url',
      reason: 'http_error',
      host: 'img.example-cdn.com',
    });
  });
});
