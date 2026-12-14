import { env } from 'cloudflare:workers';
import type {
  MyReviewsResponse,
  ReviewChaptersResponse,
  ReviewMarkResponse,
  ReviewQueueResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, seed } from './support';

type Chapters = z.infer<typeof ReviewChaptersResponse> & ErrorJson;
type Queue = z.infer<typeof ReviewQueueResponse> & ErrorJson;
type Mark = z.infer<typeof ReviewMarkResponse> & ErrorJson;
type Mine = z.infer<typeof MyReviewsResponse> & ErrorJson;

const id = () => crypto.randomUUID();
const chapter = id();
const questions = [id(), id(), id()];
const reviewer = seed.users.aTeacher;
const otherReviewer = seed.users.bTeacher;

beforeAll(async () => {
  const kb = id();
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Review set', '2026', 0)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, created_at) values (?, 's', 'c', ?, 'Optics', '2026')`,
    ).bind(chapter, kb),
    ...questions.map((q, i) =>
      env.DB.prepare(
        `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
           created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
         values (?, ?, ?, '["a","b","c","d"]', 0, 'Easy', ?, 'test', '{}', 'none', 0.5, 'regular', 0, 1,
           '{}', 'auto', '[]')`,
      ).bind(q, chapter, `Question ${i + 1}`, `2026-01-01T00:00:0${i}Z`),
    ),
    env.DB.prepare(
      `insert into platform_roles (user_id, role) values (?, 'reviewer'), (?, 'reviewer')`,
    ).bind(reviewer, otherReviewer),
  ]);
});

const review = (questionId: string, extra: Record<string, unknown> = {}) => ({
  questionId,
  flags: {
    outOfSyllabus: false,
    wrongAnswerKey: false,
    choicesIssue: false,
    latexIssue: true,
    figureIssue: false,
    wrong: false,
  },
  notes: 'Confusing',
  qualityRating: 3,
  difficulty: 'Medium',
  startedAt: Date.now() - 9000,
  durationMs: 8000,
  ...extra,
});
const submit = (userId: string, body: unknown) =>
  callAs<Mark>(userId, '/api/review/marks', { method: 'POST', body });
const queue = (userId: string, query = '') =>
  callAs<Queue>(userId, `/api/review/queue?chapterId=${chapter}${query}`);

describe('question review', () => {
  it('is for reviewers only, and /api/me says who is one', async () => {
    expect((await callAs<Chapters>(seed.users.aOwner, '/api/review/chapters')).status).toBe(403);
    expect((await queue(seed.users.aStudent)).status).toBe(403);
    const me = await callAs<{ platformRoles: string[] }>(reviewer, '/api/me');
    expect(me.body.platformRoles).toEqual(['reviewer']);
  });

  it('queues unreviewed questions oldest first, and takes each question once', async () => {
    const first = await queue(reviewer, '&limit=2');
    expect(first.body.remaining).toBe(3);
    expect(first.body.questions.map((q) => q.id)).toEqual(questions.slice(0, 2));
    const skipped = await queue(reviewer, `&limit=2&cursor=${first.body.nextCursor}`);
    expect(skipped.body.questions.map((q) => q.id)).toEqual([questions[2]]);

    const created = await submit(reviewer, review(questions[0] as string));
    expect(created.status).toBe(201);
    expect(created.body.mark).toMatchObject({
      flags: { latexIssue: true },
      looksGood: false,
      qualityRating: 3,
      difficulty: 'Medium',
      status: 'open',
    });
    expect((await queue(otherReviewer)).body.remaining).toBe(2);
    const again = await submit(otherReviewer, review(questions[0] as string));
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('already_reviewed');

    const chapters = await callAs<Chapters>(reviewer, '/api/review/chapters');
    expect(chapters.body.chapters.find((c) => c.id === chapter)).toMatchObject({
      questionCount: 3,
      reviewedCount: 1,
      myCount: 1,
    });
    expect(chapters.body.myReviewCount).toBe(1);
  });

  it('needs a rating, a difficulty and at least 5 seconds', async () => {
    const q = questions[1] as string;
    expect((await submit(reviewer, review(q, { durationMs: 1200 }))).status).toBe(400);
    expect((await submit(reviewer, review(q, { qualityRating: undefined }))).status).toBe(400);
    expect((await submit(reviewer, review(q, { difficulty: 'Brutal' }))).status).toBe(400);
    expect((await submit(reviewer, review('missing-question'))).status).toBe(404);
  });

  it('lists my reviews and lets me correct them and their question', async () => {
    const mine = await callAs<Mine>(reviewer, `/api/review/marks/mine?chapterId=${chapter}`);
    expect(mine.body.reviews).toHaveLength(1);
    const [entry] = mine.body.reviews;
    expect(entry?.question.difficulty).toBe('Medium');
    expect(entry?.chapterName).toBe('Optics');

    const path = `/api/review/marks/${entry?.mark.id}`;
    const edited = await callAs<Mark>(reviewer, path, {
      method: 'PATCH',
      body: {
        flags: { ...review('').flags, latexIssue: false },
        question: { questionText: 'Question 1, fixed', correctIndex: 2 },
      },
    });
    expect(edited.status).toBe(200);
    expect(edited.body.mark.looksGood).toBe(true);
    const after = await callAs<Mine>(reviewer, '/api/review/marks/mine');
    expect(after.body.reviews[0]?.question).toMatchObject({
      questionText: 'Question 1, fixed',
      correctIndex: 2,
    });

    const bad = await callAs<Mark>(reviewer, path, {
      method: 'PATCH',
      body: { question: { correctIndex: 5 } },
    });
    expect(bad.status).toBe(400);
    const notMine = await callAs<Mark>(otherReviewer, path, {
      method: 'PATCH',
      body: { notes: 'mine now' },
    });
    expect(notMine.status).toBe(404);
  });
});
