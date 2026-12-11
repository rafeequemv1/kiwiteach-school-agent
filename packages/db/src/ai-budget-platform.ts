import { budgetMonth } from './ai-budget';
import type { TenantDb } from './index';

/**
 * AI spend by KiwiTeach operators' own tools (content tools' suggestions),
 * which belong to no school: booked against the platform-wide monthly
 * ceiling only. Needs an operator scope (the guard's platformWrite).
 */

const whole = (n: number, min: number) => Number.isSafeInteger(n) && n >= min;

export async function reservePlatformAiSpend(
  db: TenantDb,
  estimateMicros: number,
  platformLimitMicros: number,
): Promise<{ month: string } | { refused: 'platform' }> {
  if (!whole(estimateMicros, 1)) {
    throw new RangeError('estimate must be a positive whole number of micro-dollars');
  }
  if (!whole(platformLimitMicros, 0)) throw new RangeError('platform limit must be whole and >= 0');
  const month = budgetMonth();
  const q = db.query;
  const [, booked] = await db.batch([
    q
      .insertInto('ai_platform_spend')
      .values({ month })
      .onConflict((oc) => oc.doNothing()),
    q
      .updateTable('ai_platform_spend')
      .set((eb) => ({ reserved_micros: eb('reserved_micros', '+', estimateMicros) }))
      .where('month', '=', month)
      .where((eb) =>
        eb(
          eb(eb('spent_micros', '+', eb.ref('reserved_micros')), '+', estimateMicros),
          '<=',
          platformLimitMicros,
        ),
      )
      .returning('month'),
  ]);
  return booked && booked.length > 0 ? { month } : { refused: 'platform' };
}

/** Replaces a platform-only reservation with the real cost. */
export async function settlePlatformAiSpend(
  db: TenantDb,
  month: string,
  estimateMicros: number,
  actualMicros: number,
): Promise<void> {
  for (const n of [estimateMicros, actualMicros]) {
    if (!whole(n, 0)) throw new RangeError('amounts must be whole and >= 0');
  }
  await db.query
    .updateTable('ai_platform_spend')
    .set((eb) => ({
      reserved_micros: eb.fn<number>('max', [
        eb('reserved_micros', '-', estimateMicros),
        eb.lit(0),
      ]),
      spent_micros: eb('spent_micros', '+', actualMicros),
    }))
    .where('month', '=', month)
    .execute();
}
