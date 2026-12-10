import type { TenantDb } from './index';

/** The month spend is booked against, as YYYY-MM in UTC. */
export function budgetMonth(now = new Date()): string {
  return now.toISOString().slice(0, 7);
}

function schoolOf(db: TenantDb): string {
  const id = db.scope.schoolId;
  if (!id) throw new Error('AI spend needs a school scope.');
  return id;
}

/**
 * Reserves an estimated cost before a model call. Returns the month the money
 * was reserved in, or null when the school's monthly limit would be exceeded.
 * Atomic: D1 runs the batch as one transaction and writes one at a time.
 */
export async function reserveAiSpend(db: TenantDb, estimateMicros: number): Promise<string | null> {
  if (!Number.isSafeInteger(estimateMicros) || estimateMicros <= 0) {
    throw new RangeError('estimate must be a positive whole number of micro-dollars');
  }
  const schoolId = schoolOf(db);
  const month = budgetMonth();
  const q = db.query;
  const [, reserved] = await db.batch([
    q
      .insertInto('ai_spend')
      .values({ school_id: schoolId, month })
      .onConflict((oc) => oc.doNothing()),
    q
      .updateTable('ai_spend')
      .set((eb) => ({ reserved_micros: eb('reserved_micros', '+', estimateMicros) }))
      .where('school_id', '=', schoolId)
      .where('month', '=', month)
      .where((eb) =>
        eb(
          eb(eb('spent_micros', '+', eb.ref('reserved_micros')), '+', estimateMicros),
          '<=',
          eb
            .selectFrom('ai_budgets')
            .select('monthly_limit_micros')
            .where('school_id', '=', schoolId),
        ),
      )
      .returning('month'),
  ]);
  return reserved && reserved.length > 0 ? month : null;
}

/** Replaces a reservation with the real cost once the model call has finished. */
export async function settleAiSpend(
  db: TenantDb,
  month: string,
  estimateMicros: number,
  actualMicros: number,
): Promise<void> {
  for (const n of [estimateMicros, actualMicros]) {
    if (!Number.isSafeInteger(n) || n < 0) throw new RangeError('amounts must be whole and >= 0');
  }
  const schoolId = schoolOf(db);
  const result = await db.query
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
    .executeTakeFirst();
  if (result.numUpdatedRows === 0n) throw new Error('No reservation for that month.');
}
