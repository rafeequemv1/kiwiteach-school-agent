import { env, exports } from 'cloudflare:workers';
import type { GenJob, Material, QuestionDraft } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { callAs, type ErrorJson, seed, sessionCookie, sessionFor, TEST_ORIGIN } from './support';

type JobJson = { job: GenJob } & ErrorJson;
type Drafts = { drafts: QuestionDraft[]; total: number };

const operator = seed.users.outsider;
const reviewer = seed.users.both;
const id = () => crypto.randomUUID();
const kb = id();
const optics = id();
const waves = id();
const empty = id();
const otherKb = id();
const otherChapter = id();

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      `insert into platform_roles (user_id, role) values (?, 'operator'), (?, 'reviewer') on conflict do nothing`,
    ).bind(operator, reviewer),
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Physics', '2026', 0), (?, 'Other', '2026', 0)`,
    ).bind(kb, otherKb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, class_name, subject_name, created_at, raw_text)
       values (?1, 's', 'c', ?4, 'Optics', 'Class 12', 'Physics', '2026', null),
              (?2, 's', 'c', ?4, 'Waves', 'Class 11', 'Physics', '2026', 'Waves carry energy.'),
              (?3, 's', 'c', ?4, 'Empty', 'Class 11', 'Physics', '2026', null),
              (?5, 's', 'c', ?6, 'Elsewhere', 'Class 11', 'Physics', '2026', 'x')`,
    ).bind(optics, waves, empty, kb, otherChapter, otherKb),
  ]);
  const res = await exports.default.fetch(
    new Request(
      `${TEST_ORIGIN}/api/admin/knowledge/files/upload?${new URLSearchParams({ kbId: kb, chapterId: optics, fileName: 'optics.md' })}`,
      {
        method: 'POST',
        headers: {
          cookie: sessionCookie(await sessionFor(operator)),
          origin: TEST_ORIGIN,
          'content-type': 'text/markdown',
        },
        body: '# Optics\nLenses and mirrors form images.',
      },
    ),
  );
  expect(res.status).toBe(200);
});

/** Polls the job (each look starts the next chunk) until it stops running. */
async function finish(jobId: string): Promise<GenJob> {
  for (let i = 0; i < 60; i++) {
    const res = await callAs<JobJson>(operator, `/api/admin/knowledge/jobs/${jobId}`);
    if (res.body.job.status !== 'running') return res.body.job;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('job did not finish');
}

const job = (body: Record<string, unknown>) =>
  callAs<JobJson>(operator, '/api/admin/knowledge/jobs', {
    method: 'POST',
    body: { kbId: kb, easy: 1, medium: 1, hard: 1, ...body },
  });

describe('AI question generation', () => {
  it('only operators start jobs and see drafts', async () => {
    for (const userId of [seed.users.aOwner, seed.users.aTeacher, reviewer]) {
      const res = await callAs(userId, '/api/admin/knowledge/jobs', {
        method: 'POST',
        body: { kbId: kb, chapterIds: [optics], easy: 1, medium: 0, hard: 0 },
      });
      expect(res.status).toBe(403);
      expect((await callAs(userId, `/api/admin/knowledge/drafts?kbId=${kb}`)).status).toBe(403);
      const notes = await callAs(userId, `/api/admin/knowledge/chapters/${optics}/notes`, {
        method: 'POST',
        body: {},
      });
      expect(notes.status).toBe(403);
    }
  });

  it('refuses chapters of another collection and empty requests', async () => {
    expect((await job({ chapterIds: [otherChapter] })).status).toBe(404);
    expect((await job({ chapterIds: [optics], easy: 0, medium: 0, hard: 0 })).status).toBe(400);
  });

  it('batch forge: writes drafts for several chapters, not into the bank', async () => {
    const made = await job({ chapterIds: [optics, waves, empty], topic: 'Basics' });
    expect(made.status).toBe(200);
    const done = await finish(made.body.job.id);
    expect(done.status).toBe('done');
    const byChapter = Object.fromEntries(done.items.map((i) => [i.chapterId, i]));
    expect(byChapter[optics]).toMatchObject({ status: 'done', produced: 3, planned: 3 });
    expect(byChapter[waves]).toMatchObject({ status: 'done', produced: 3 });
    expect(byChapter[empty]?.status).toBe('failed');
    const drafts = await callAs<Drafts>(
      operator,
      `/api/admin/knowledge/drafts?kbId=${kb}&jobId=${done.id}`,
    );
    expect(drafts.body.total).toBe(6);
    expect(drafts.body.drafts.map((d) => d.difficulty).sort()).toEqual([
      'Easy',
      'Easy',
      'Hard',
      'Hard',
      'Medium',
      'Medium',
    ]);
    const bank = await env.DB.prepare(
      `select count(*) as n from test_bank_questions where chapter_id in (?, ?)`,
    )
      .bind(optics, waves)
      .first<{ n: number }>();
    expect(bank?.n).toBe(0);
    const spend = await env.DB.prepare('select spent_micros from ai_platform_spend').first<{
      spent_micros: number;
    }>();
    expect(spend?.spent_micros).toBeGreaterThan(0);
  });

  it('edits, regenerates, discards and approves drafts into the review queue', async () => {
    const made = await job({
      chapterIds: [optics],
      easy: 0,
      medium: 2,
      hard: 0,
      type: 'assertion',
    });
    await finish(made.body.job.id);
    const list = await callAs<Drafts>(
      operator,
      `/api/admin/knowledge/drafts?kbId=${kb}&jobId=${made.body.job.id}`,
    );
    const [first, second] = list.body.drafts;
    if (!first || !second) throw new Error('no drafts');
    expect(first.type).toBe('assertion');
    const edited = await callAs<{ draft: QuestionDraft }>(
      operator,
      `/api/admin/knowledge/drafts/${first.id}`,
      { method: 'PATCH', body: { questionText: 'Edited stem about lenses?', correctIndex: 1 } },
    );
    expect(edited.body.draft).toMatchObject({
      questionText: 'Edited stem about lenses?',
      correctIndex: 1,
    });
    const regen = await callAs<{ draft: QuestionDraft }>(
      operator,
      `/api/admin/knowledge/drafts/${second.id}/regenerate`,
      { method: 'POST' },
    );
    expect(regen.status).toBe(200);
    expect(regen.body.draft.difficulty).toBe('Medium');
    const approve = await callAs<{ questionId: string }>(
      operator,
      `/api/admin/knowledge/drafts/${first.id}/approve`,
      { method: 'POST' },
    );
    expect(approve.status).toBe(200);
    const row = await env.DB.prepare(
      `select q.question_type, q.source, q.status, c.name as chapter_name,
         (select count(*) from question_review_marks m where m.question_id = q.id) as marks
       from questions q join chapters c on c.id = q.chapter_id where q.id = ?`,
    )
      .bind(approve.body.questionId)
      .first();
    expect(row).toMatchObject({
      question_type: 'assertion_reason',
      source: 'ai',
      status: 'verified',
      chapter_name: 'Optics',
      marks: 0,
    });
    const twice = await callAs(operator, `/api/admin/knowledge/drafts/${first.id}/approve`, {
      method: 'POST',
    });
    expect(twice.status).toBe(404);
    const bulk = await callAs<{ discarded: number }>(operator, '/api/admin/knowledge/drafts/bulk', {
      method: 'POST',
      body: { ids: [second.id], action: 'discard' },
    });
    expect(bulk.body.discarded).toBe(1);
  });

  it('can be cancelled', async () => {
    const made = await job({ chapterIds: [waves], easy: 10, medium: 10, hard: 10 });
    const cancelled = await callAs<JobJson>(
      operator,
      `/api/admin/knowledge/jobs/${made.body.job.id}/cancel`,
      { method: 'POST' },
    );
    expect(cancelled.body.job.status).toBe('cancelled');
    const jobs = await callAs<{ jobs: GenJob[] }>(operator, `/api/admin/knowledge/jobs?kbId=${kb}`);
    expect(jobs.body.jobs.length).toBeGreaterThanOrEqual(3);
  });
});

describe('AI study notes', () => {
  it('saves notes for a chapter as a study material', async () => {
    const res = await callAs<{ materialId: string }>(
      operator,
      `/api/admin/knowledge/chapters/${optics}/notes`,
      { method: 'POST', body: {} },
    );
    expect(res.status).toBe(200);
    const list = await callAs<{ materials: Material[] }>(
      operator,
      `/api/admin/materials?kbId=${kb}&chapterId=${optics}`,
    );
    const note = list.body.materials.find((m) => m.id === res.body.materialId);
    expect(note).toMatchObject({ kind: 'note', title: 'Optics: AI notes', chapterName: 'Optics' });
    expect(note?.body).toContain('Lens formula');
    const none = await callAs<ErrorJson>(operator, `/api/admin/knowledge/chapters/${empty}/notes`, {
      method: 'POST',
      body: {},
    });
    expect(none.body.error.code).toBe('kb_no_context');
  });
});
