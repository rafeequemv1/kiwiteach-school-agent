import { env } from 'cloudflare:workers';
import type {
  BackfillResponse,
  EmbeddingMapResponse,
  EmbeddingStatsResponse,
  NearDuplicatesResponse,
  QualityChapterResponse,
  QualityRunResponse,
  SimilarResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, seed } from './support';

type Stats = z.infer<typeof EmbeddingStatsResponse> & ErrorJson;
type Backfill = z.infer<typeof BackfillResponse> & ErrorJson;
type Similar = z.infer<typeof SimilarResponse> & ErrorJson;
type Dupes = z.infer<typeof NearDuplicatesResponse> & ErrorJson;
type MapRes = z.infer<typeof EmbeddingMapResponse> & ErrorJson;
type Quality = z.infer<typeof QualityChapterResponse> & ErrorJson;
type Run = z.infer<typeof QualityRunResponse> & ErrorJson;

const id = () => crypto.randomUUID();
const kb = id();
const optics = id();
const waves = id();
const texts = [
  'What is the focal length of a convex lens of power two dioptre?',
  'What is the focal length of a convex lens having power two dioptre?',
  'Define refractive index of glass.',
  'State the principle of superposition of waves.',
  'What is the speed of sound in air at room temperature?',
];
const qids = texts.map(() => id());
const operator = seed.users.outsider;
const reviewer = seed.users.aTeacher;

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Physics set', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, class_name, subject_name, created_at)
       values (?, 's', 'c', ?, 'Optics', 'Class 12', 'Physics', '2026'), (?, 's', 'c', ?, 'Waves', 'Class 11', 'Physics', '2026')`,
    ).bind(optics, kb, waves, kb),
    ...texts.map((text, i) =>
      env.DB.prepare(
        `insert into question_bank_neet (id, chapter_id, question_text, options, correct_index, difficulty,
           created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
         values (?, ?, ?, '["50 cm","25 cm","1 m","2 m"]', 0, 'Easy', ?, 'test', '{}', 'none', 0.5, 'regular', 0, 1,
           '{}', 'auto', '[]')`,
      ).bind(qids[i], i < 3 ? optics : waves, text, `2026-01-0${i + 1}`),
    ),
    env.DB.prepare(
      `insert into platform_roles (user_id, role) values (?, 'operator'), (?, 'reviewer')`,
    ).bind(operator, reviewer),
  ]);
});

const backfill = (userId = operator) =>
  callAs<Backfill>(userId, '/api/admin/embeddings/backfill', {
    method: 'POST',
    body: { source: 'bank', batch: 2 },
  });

describe('embeddings', () => {
  it('is for operators only', async () => {
    for (const userId of [reviewer, seed.users.aOwner, seed.users.bStudent]) {
      expect((await callAs(userId, '/api/admin/embeddings/stats')).status).toBe(403);
      expect((await backfill(userId)).status).toBe(403);
      expect(
        (await callAs(userId, `/api/admin/embeddings/near-duplicates?chapterId=${optics}`)).status,
      ).toBe(403);
      expect(
        (
          await callAs(userId, '/api/admin/quality/run', {
            method: 'POST',
            body: { chapterId: optics },
          })
        ).status,
      ).toBe(403);
    }
  });

  it('backfills in batches with progress, and books the spend', async () => {
    const before = await callAs<Stats>(operator, '/api/admin/embeddings/stats');
    expect(before.status).toBe(200);
    expect(before.body.sources.find((s) => s.source === 'bank')).toMatchObject({
      total: 5,
      embedded: 0,
    });
    const steps: number[] = [];
    for (let i = 0; i < 5; i++) {
      const res = await backfill();
      expect(res.status).toBe(200);
      steps.push(res.body.remaining);
      if (res.body.remaining === 0) break;
    }
    expect(steps).toEqual([3, 1, 0]);
    const after = await callAs<Stats>(operator, '/api/admin/embeddings/stats');
    expect(after.body.sources.find((s) => s.source === 'bank')?.embedded).toBe(5);
    const row = await env.DB.prepare(
      'select dims, length(vector) as bytes from question_embeddings limit 1',
    ).first<{ dims: number; bytes: number }>();
    expect(row?.bytes).toBe((row?.dims ?? 0) * 4);
    const spend = await env.DB.prepare('select spent_micros from ai_platform_spend').first<{
      spent_micros: number;
    }>();
    expect(spend?.spent_micros).toBeGreaterThan(0);
  });

  it('finds similar questions and near duplicates in a chapter', async () => {
    const similar = await callAs<Similar>(
      operator,
      `/api/admin/embeddings/similar?questionId=${qids[0]}&limit=3`,
    );
    expect(similar.status).toBe(200);
    expect(similar.body.matches[0]?.id).toBe(qids[1]);
    expect(similar.body.matches[0]?.score).toBeGreaterThan(0.8);
    expect(similar.body.matches.map((m) => m.id)).not.toContain(qids[0]);

    const dupes = await callAs<Dupes>(
      operator,
      `/api/admin/embeddings/near-duplicates?chapterId=${optics}&threshold=0.8`,
    );
    expect(dupes.status).toBe(200);
    expect(dupes.body.pairs).toHaveLength(1);
    expect([dupes.body.pairs[0]?.a.id, dupes.body.pairs[0]?.b.id].sort()).toEqual(
      [qids[0], qids[1]].sort(),
    );
    expect(dupes.body).toMatchObject({ scanned: 3, missing: 0 });
  });

  it('maps a subject in two dimensions', async () => {
    const map = await callAs<MapRes>(
      operator,
      `/api/admin/embeddings/map?kbId=${kb}&subjectName=Physics`,
    );
    expect(map.status).toBe(200);
    expect(map.body.points).toHaveLength(5);
    expect(new Set(map.body.points.map((p) => p.chapterName))).toEqual(
      new Set(['Optics', 'Waves']),
    );
    expect(map.body.explained).toBeGreaterThan(0);
    expect(map.body.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
  });

  it('embeds a question again when an operator edits it', async () => {
    const hash = () =>
      env.DB.prepare('select text_hash from question_embeddings where question_id = ?')
        .bind(qids[2])
        .first<{ text_hash: string }>();
    const was = await hash();
    const edit = await callAs(operator, `/api/admin/questions/${qids[2]}`, {
      method: 'PATCH',
      body: { questionText: 'Define the refractive index of a medium.' },
    });
    expect(edit.status).toBe(200);
    const now = await hash();
    expect(now?.text_hash).toBeTruthy();
    expect(now?.text_hash).not.toBe(was?.text_hash);
  });
});

describe('quality check', () => {
  const findings = (query = '') =>
    callAs<Quality>(operator, `/api/admin/quality/findings?chapterId=${optics}${query}`);
  const run = (body: Record<string, unknown> = {}) =>
    callAs<Run>(operator, '/api/admin/quality/run', {
      method: 'POST',
      body: { chapterId: optics, batch: 2, ...body },
    });

  it('reviews a chapter in batches until every question is checked', async () => {
    expect((await findings()).body).toMatchObject({ total: 3, checked: 0, findings: [] });
    const first = await run();
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ checked: 2, remaining: 1 });
    const second = await run();
    expect(second.body).toMatchObject({ checked: 1, remaining: 0 });
    expect((await run()).body).toMatchObject({ checked: 0, remaining: 0 });
    expect((await findings()).body).toMatchObject({ total: 3, checked: 3 });

    // "Check all again" counts everything checked before it started.
    const since = Math.floor(Date.now() / 1000) + 1;
    expect((await findings(`&since=${since}`)).body.checked).toBe(0);
  });

  it('checks a question again after it changes', async () => {
    await callAs(operator, `/api/admin/questions/${qids[0]}`, {
      method: 'PATCH',
      body: { questionText: 'What is the focal length of a lens of power +2 D?' },
    });
    expect((await findings()).body.checked).toBe(2);
    expect((await run()).body).toMatchObject({ checked: 1, remaining: 0 });
  });

  it('lists findings and resolves them', async () => {
    const fid = id();
    await env.DB.prepare(
      `insert into question_quality_findings (id, question_id, chapter_id, category, severity, note)
       values (?, ?, ?, 'answer', 'high', 'The marked answer is wrong.')`,
    )
      .bind(fid, qids[1], optics)
      .run();
    const open = await findings();
    expect(open.body.findings.map((f) => f.id)).toEqual([fid]);
    expect(open.body.findings[0]).toMatchObject({ category: 'answer', severity: 'high' });
    const resolve = (userId: string, findingId = fid) =>
      callAs(userId, `/api/admin/quality/findings/${findingId}`, {
        method: 'PATCH',
        body: { status: 'dismissed' },
      });
    expect((await resolve(reviewer)).status).toBe(403);
    expect((await resolve(operator, id())).status).toBe(404);
    expect((await resolve(operator)).status).toBe(200);
    expect((await findings()).body.findings).toEqual([]);
    expect((await findings('&status=dismissed')).body.findings).toHaveLength(1);
    const question = await callAs<{ question: { id: string } }>(
      operator,
      `/api/admin/quality/questions/${qids[1]}`,
    );
    expect(question.body.question.id).toBe(qids[1]);
    expect((await callAs(reviewer, `/api/admin/quality/questions/${qids[1]}`)).status).toBe(403);
  });
});
