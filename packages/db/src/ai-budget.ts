import type { ExpressionBuilder } from 'kysely';
import type { TenantDb } from './index';
import type { DB } from './schema';

/** The month spend is booked against, as YYYY-MM in UTC. */
export function budgetMonth(now = new Date()): string {
  return now.toISOString().slice(0, 7);
}

function schoolOf(db: TenantDb): string {
  const id = db.scope.schoolId;
  if (!id) throw new Error('AI spend needs a school scope.');
  return id;
}

const whole = (n: number, min: number) => Number.isSafeInteger(n) && n >= min;

/** The month the money was reserved in, or which limit refused it. */
export type Reservation = { month: string } | { refused: 'school' | 'platform' };

/**
 * Reserves an estimated cost before a model call, against both the school's
 * monthly limit and the platform-wide one (`platformLimitMicros`), or against
 * neither. Atomic: D1 runs the batch as one transaction, one at a time. The
 * platform row accepts first (only if the school also has room) and records
 * this reservation's id in `hold`; the school row then books only if that
 * hold is there, so the two can never disagree.
 */
export async function reserveAiSpend(
  db: TenantDb,
  estimateMicros: number,
  platformLimitMicros: number,
): Promise<Reservation> {
  if (!whole(estimateMicros, 1)) {
    throw new RangeError('estimate must be a positive whole number of micro-dollars');
  }
  if (!whole(platformLimitMicros, 0)) throw new RangeError('platform limit must be whole and >= 0');
  const schoolId = schoolOf(db);
  const month = budgetMonth();
  const hold = crypto.randomUUID();
  const q = db.query;
  const schoolHasRoom = (eb: ExpressionBuilder<DB, 'ai_platform_spend'>) =>
    eb.exists(
      eb
        .selectFrom('ai_spend')
        .select('ai_spend.month')
        .where('ai_spend.school_id', '=', schoolId)
        .where('ai_spend.month', '=', month)
        .where((s) =>
          s(
            s(
              s('ai_spend.spent_micros', '+', s.ref('ai_spend.reserved_micros')),
              '+',
              estimateMicros,
            ),
            '<=',
            s
              .selectFrom('ai_budgets')
              .select('ai_budgets.monthly_limit_micros')
              .where('ai_budgets.school_id', '=', schoolId),
          ),
        ),
    );
  const [, , platform] = await db.batch([
    q
      .insertInto('ai_spend')
      .values({ school_id: schoolId, month })
      .onConflict((oc) => oc.doNothing()),
    q
      .insertInto('ai_platform_spend')
      .values({ month })
      .onConflict((oc) => oc.doNothing()),
    q
      .updateTable('ai_platform_spend')
      .set((eb) => ({ reserved_micros: eb('reserved_micros', '+', estimateMicros), hold }))
      .where('month', '=', month)
      .where((eb) =>
        eb(
          eb(eb('spent_micros', '+', eb.ref('reserved_micros')), '+', estimateMicros),
          '<=',
          platformLimitMicros,
        ),
      )
      .where(schoolHasRoom)
      .returning('month'),
    q
      .updateTable('ai_spend')
      .set((eb) => ({ reserved_micros: eb('reserved_micros', '+', estimateMicros) }))
      .where('school_id', '=', schoolId)
      .where('month', '=', month)
      .where((eb) =>
        eb.exists(
          eb
            .selectFrom('ai_platform_spend')
            .select('ai_platform_spend.month')
            .where('ai_platform_spend.month', '=', month)
            .where('ai_platform_spend.hold', '=', hold),
        ),
      )
      .returning('month'),
  ]);
  if (platform && platform.length > 0) return { month };
  // Refused: say which limit, for the message. A read after the fact is fine for that.
  const total = await q
    .selectFrom('ai_platform_spend')
    .select(['spent_micros', 'reserved_micros'])
    .where('month', '=', month)
    .executeTakeFirst();
  const platformFull =
    !total || total.spent_micros + total.reserved_micros + estimateMicros > platformLimitMicros;
  return { refused: platformFull ? 'platform' : 'school' };
}

/**
 * Replaces a reservation with the real cost once the model call has finished,
 * for the school and the platform total alike.
 */
export async function settleAiSpend(
  db: TenantDb,
  month: string,
  estimateMicros: number,
  actualMicros: number,
): Promise<void> {
  for (const n of [estimateMicros, actualMicros]) {
    if (!whole(n, 0)) throw new RangeError('amounts must be whole and >= 0');
  }
  const schoolId = schoolOf(db);
  const q = db.query;
  const [school] = await db.batch([
    q
      .updateTable('ai_spend')
      .set((eb) => ({
        reserved_micros: eb.fn<number>('max', [
          eb('reserved_micros', '-', estimateMicros),
          eb.lit(0),
        ]),
        spent_micros: eb('spent_micros', '+', actualMicros),
      }))
      .where('school_id', '=', schoolId)
      .where('month', '=', month)
      .returning('month'),
    q
      .updateTable('ai_platform_spend')
      .set((eb) => ({
        reserved_micros: eb.fn<number>('max', [
          eb('reserved_micros', '-', estimateMicros),
          eb.lit(0),
        ]),
        spent_micros: eb('spent_micros', '+', actualMicros),
      }))
      .where('month', '=', month)
      .returning('month'),
  ]);
  if (!school || school.length === 0) throw new Error('No reservation for that month.');
}
