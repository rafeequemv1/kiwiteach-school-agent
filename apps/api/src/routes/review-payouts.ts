import { RecordPayoutBody, ReviewerParams, reviewEarnings, routes } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Reviewers and their pay, for operators: work done, earned (₹500 per 300
 * reviews, pro rata), recorded as paid, and still due.
 */

const OPERATOR = ['operator'] as const;

/** Midnight in India on `day` (YYYY-MM-DD), in seconds since 1970. */
const indiaMidnight = (day: string) => Math.floor(Date.parse(`${day}T00:00:00+05:30`) / 1000);

export const reviewPayoutRoutes = new Hono<AppEnv>()
  .get(routes.adminReviewers.path, async (c) => {
    const reviewers = await asPlatform(c, OPERATOR, async (db) => {
      const [people, work, paid] = await Promise.all([
        db.query
          .selectFrom('users as u')
          .select(['u.id', 'u.email', 'u.display_name'])
          .where((eb) =>
            eb.or([
              eb(
                'u.id',
                'in',
                eb.selectFrom('platform_roles').select('user_id').where('role', '=', 'reviewer'),
              ),
              eb('u.id', 'in', eb.selectFrom('question_review_marks').select('reviewer_id')),
            ]),
          )
          .execute(),
        db.query
          .selectFrom('question_review_marks as m')
          .select((eb) => [
            'm.reviewer_id',
            eb.fn.countAll<number>().as('reviews'),
            eb.fn
              .sum<number>(eb.case().when('m.admin_status', '=', 'open').then(1).else(0).end())
              .as('open'),
            eb.fn
              .sum<number>(eb.case().when('m.mark_looks_good', '=', 0).then(1).else(0).end())
              .as('flagged'),
            eb.fn.avg<number | null>('m.quality_rating').as('rating'),
            eb.fn.avg<number | null>('m.review_duration_ms').as('duration'),
            eb.fn.max<number | null>('m.created_at').as('last_review'),
          ])
          .groupBy('m.reviewer_id')
          .execute(),
        db.query
          .selectFrom('reviewer_payouts as p')
          .select((eb) => [
            'p.reviewer_id',
            eb.fn.sum<number>('p.amount_rupees').as('paid'),
            eb.fn.max<number>('p.paid_at').as('last_paid'),
          ])
          .groupBy('p.reviewer_id')
          .execute(),
      ]);
      const workBy = new Map(work.map((w) => [w.reviewer_id, w]));
      const paidBy = new Map(paid.map((p) => [p.reviewer_id, p]));
      return people
        .map((u) => {
          const w = workBy.get(u.id);
          const p = paidBy.get(u.id);
          const reviewCount = Number(w?.reviews ?? 0);
          const earnedRupees = reviewEarnings(reviewCount);
          const paidRupees = Number(p?.paid ?? 0);
          return {
            id: u.id,
            name: u.display_name,
            email: u.email,
            reviewCount,
            openCount: Number(w?.open ?? 0),
            flaggedCount: Number(w?.flagged ?? 0),
            avgRating: w?.rating == null ? null : Number(w.rating),
            avgDurationMs: w?.duration == null ? null : Math.round(Number(w.duration)),
            lastReviewAt: w?.last_review ?? null,
            earnedRupees,
            paidRupees,
            dueRupees: Math.max(0, earnedRupees - paidRupees),
            lastPaidAt: p?.last_paid ?? null,
          };
        })
        .sort((a, b) => b.reviewCount - a.reviewCount);
    });
    return c.json(routes.adminReviewers.response.parse({ reviewers }));
  })

  .get(routes.reviewerPayouts.path, validate('param', ReviewerParams), async (c) => {
    const { userId } = c.req.valid('param');
    const rows = await asPlatform(c, OPERATOR, (db) =>
      db.query
        .selectFrom('reviewer_payouts as p')
        .leftJoin('users as u', 'u.id', 'p.paid_by')
        .select(['p.id', 'p.amount_rupees', 'p.note', 'p.paid_at', 'u.display_name', 'u.email'])
        .where('p.reviewer_id', '=', userId)
        .orderBy('p.paid_at', 'desc')
        .orderBy('p.created_at', 'desc')
        .execute(),
    );
    const payouts = rows.map((r) => ({
      id: r.id,
      amountRupees: r.amount_rupees,
      note: r.note,
      paidAt: r.paid_at,
      paidBy: r.display_name ?? r.email,
    }));
    return c.json(routes.reviewerPayouts.response.parse({ payouts }));
  })

  .post(
    routes.recordPayout.path,
    validate('param', ReviewerParams),
    validate('json', RecordPayoutBody),
    async (c) => {
      const { userId } = c.req.valid('param');
      const body = c.req.valid('json');
      const operator = c.var.user;
      const now = Math.floor(Date.now() / 1000);
      const paidAt = body.paidOn ? indiaMidnight(body.paidOn) : now;
      if (paidAt > now) {
        throw new ApiError(400, 'invalid_input', 'A payment cannot be dated in the future.', {
          details: { paidOn: ['Pick today or an earlier day.'] },
        });
      }
      const payout = {
        id: crypto.randomUUID(),
        reviewer_id: userId,
        amount_rupees: body.amountRupees,
        note: body.note || null,
        paid_at: paidAt,
        paid_by: operator.id,
      };
      await asPlatform(c, OPERATOR, async (db) => {
        const reviewer = await db.query
          .selectFrom('users as u')
          .select('u.id')
          .where('u.id', '=', userId)
          .executeTakeFirst();
        if (!reviewer) throw new ApiError(404, 'reviewer_not_found', 'Reviewer not found.');
        await db.query.insertInto('reviewer_payouts').values(payout).execute();
      });
      return c.json(
        routes.recordPayout.response.parse({
          payout: {
            id: payout.id,
            amountRupees: payout.amount_rupees,
            note: payout.note,
            paidAt: payout.paid_at,
            paidBy: operator.displayName ?? operator.email,
          },
        }),
        201,
      );
    },
  );
