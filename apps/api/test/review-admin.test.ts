import { env } from 'cloudflare:workers';
import type {
  AdminQuestionResponse,
  AdminReviewersResponse,
  AdminReviewsResponse,
  PayoutResponse,
  PayoutsResponse,
  ResolveReviewResponse,
  ReviewChaptersResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, seed } from './support';

type Reviews = z.infer<typeof AdminReviewsResponse> & ErrorJson;
type Resolved = z.infer<typeof ResolveReviewResponse> & ErrorJson;
type Question = z.infer<typeof AdminQuestionResponse> & ErrorJson;
type Reviewers = z.infer<typeof AdminReviewersResponse> & ErrorJson;
type Payouts = z.infer<typeof PayoutsResponse> & ErrorJson;
type Payout = z.infer<typeof PayoutResponse> & ErrorJson;
type Chapters = z.infer<typeof ReviewChaptersResponse> & ErrorJson;

const id = () => crypto.randomUUID();
const chapter = id();
const questions = [id(), id(), id()];
const marks = [id(), id(), id()];
const reviewer = seed.users.aTeacher;
const operator = seed.users.outsider;

beforeAll(async () => {
  const kb = id();
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Set', '2026', 0)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, created_at) values (?, 's', 'c', ?, 'Optics', '2026')`,
    ).bind(chapter, kb),
    ...questions.map((q, i) =>
      env.DB.prepare(
        `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
           created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
         values (?, ?, ?, '["a","b","c","d"]', 0, 'Easy', '2026', 'test', '{}', 'none', 0.5, 'regular', 0, 1,
           '{}', 'auto', '[]')`,
      ).bind(q, chapter, `Question ${i + 1}`),
    ),
    env.DB.prepare(
      `insert into platform_roles (user_id, role) values (?, 'reviewer'), (?, 'operator')`,
    ).bind(reviewer, operator),
    // Two flagged reviews and one that looks good, a second apart.
    ...marks.map((m, i) =>
      env.DB.prepare(
        `insert into question_review_marks (id, question_id, reviewer_id, mark_latex_issue, mark_looks_good,
           quality_rating, difficulty, review_duration_ms, created_at)
         values (?, ?, ?, ?, ?, 3, 'Medium', 8000, ?)`,
      ).bind(m, questions[i], reviewer, i < 2 ? 1 : 0, i < 2 ? 0 : 1, 1_800_000_000 + i),
    ),
  ]);
});

describe('review admin', () => {
  it('is for operators only', async () => {
    expect((await callAs<Reviews>(reviewer, '/api/admin/reviews')).status).toBe(403);
    expect((await callAs<Reviewers>(seed.users.aOwner, '/api/admin/reviewers')).status).toBe(403);
    const pay = await callAs<Payout>(reviewer, `/api/admin/reviewers/${reviewer}/payouts`, {
      method: 'POST',
      body: { amountRupees: 500, confirm: true },
    });
    expect(pay.status).toBe(403);
  });

  it('lists open reviews newest first, with filters and pages', async () => {
    const all = await callAs<Reviews>(operator, '/api/admin/reviews?limit=2');
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(3);
    expect(all.body.reviews.map((r) => r.mark.id)).toEqual([marks[2], marks[1]]);
    expect(all.body.reviews[0]?.reviewer.id).toBe(reviewer);
    expect(all.body.reviews[0]?.chapterName).toBe('Optics');
    const next = await callAs<Reviews>(
      operator,
      `/api/admin/reviews?limit=2&cursor=${all.body.nextCursor}`,
    );
    expect(next.body.reviews.map((r) => r.mark.id)).toEqual([marks[0]]);
    const flagged = await callAs<Reviews>(operator, '/api/admin/reviews?flagged=true');
    expect(flagged.body.total).toBe(2);
  });

  it('approves and dismisses reviews, and can reopen them', async () => {
    const path = (m: string | undefined) => `/api/admin/reviews/${m}/status`;
    const ok = await callAs<Resolved>(operator, path(marks[0]), {
      method: 'POST',
      body: { status: 'approved' },
    });
    expect(ok.body.mark.status).toBe('approved');
    await callAs(operator, path(marks[1]), { method: 'POST', body: { status: 'dismissed' } });
    const open = await callAs<Reviews>(operator, '/api/admin/reviews');
    expect(open.body.total).toBe(1);
    const approved = await callAs<Reviews>(operator, '/api/admin/reviews?status=approved');
    expect(approved.body.reviews.map((r) => r.mark.id)).toEqual([marks[0]]);
    const reopened = await callAs<Resolved>(operator, path(marks[1]), {
      method: 'POST',
      body: { status: 'open' },
    });
    expect(reopened.body.mark.status).toBe('open');
    const missing = await callAs<Resolved>(operator, path(id()), {
      method: 'POST',
      body: { status: 'approved' },
    });
    expect(missing.status).toBe(404);
  });

  it('corrects any question, checking the answer is an option', async () => {
    const path = `/api/admin/questions/${questions[0]}`;
    const fixed = await callAs<Question>(operator, path, {
      method: 'PATCH',
      body: { questionText: 'Fixed', options: ['x', 'y'], correctIndex: 1, difficulty: 'Hard' },
    });
    expect(fixed.status).toBe(200);
    expect(fixed.body.question).toMatchObject({
      questionText: 'Fixed',
      options: ['x', 'y'],
      correctIndex: 1,
      difficulty: 'Hard',
    });
    const bad = await callAs<Question>(operator, path, {
      method: 'PATCH',
      body: { correctIndex: 3 },
    });
    expect(bad.status).toBe(400);
  });

  it('records payouts and works out what is still due', async () => {
    const path = `/api/admin/reviewers/${reviewer}/payouts`;
    const before = await callAs<Reviewers>(operator, '/api/admin/reviewers');
    const row = before.body.reviewers.find((r) => r.id === reviewer);
    // 3 reviews earn floor(3 * 500 / 300) = ₹5.
    expect(row).toMatchObject({ reviewCount: 3, flaggedCount: 2, earnedRupees: 5, dueRupees: 5 });
    expect(row?.avgRating).toBe(3);

    const unconfirmed = await callAs<Payout>(operator, path, {
      method: 'POST',
      body: { amountRupees: 2 },
    });
    expect(unconfirmed.status).toBe(400);
    const future = await callAs<Payout>(operator, path, {
      method: 'POST',
      body: { amountRupees: 2, confirm: true, paidOn: '2999-01-01' },
    });
    expect(future.status).toBe(400);
    const paid = await callAs<Payout>(operator, path, {
      method: 'POST',
      body: { amountRupees: 2, confirm: true, paidOn: '2026-12-01', note: 'UPI' },
    });
    expect(paid.status).toBe(201);
    expect(paid.body.payout.paidAt).toBe(Date.parse('2026-12-01T00:00:00+05:30') / 1000);

    const list = await callAs<Payouts>(operator, path);
    expect(list.body.payouts.map((p) => [p.amountRupees, p.note])).toEqual([[2, 'UPI']]);
    const after = await callAs<Reviewers>(operator, '/api/admin/reviewers');
    expect(after.body.reviewers.find((r) => r.id === reviewer)).toMatchObject({
      paidRupees: 2,
      dueRupees: 3,
    });
    const own = await callAs<Chapters>(reviewer, '/api/review/chapters');
    expect(own.body.myPaidRupees).toBe(2);
    const nobody = await callAs<Payout>(operator, `/api/admin/reviewers/${id()}/payouts`, {
      method: 'POST',
      body: { amountRupees: 2, confirm: true },
    });
    expect(nobody.status).toBe(404);
  });
});
