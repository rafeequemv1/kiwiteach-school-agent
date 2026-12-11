import { budgetMonth, reserveAiSpend, settleAiSpend, type TenantDb } from '@kiwiteach/db';
import type { Context } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { errorFields, log } from '../log';

/** The month the platform ceiling was last reported reached, so it is logged once a month per isolate. */
let warnedMonth: string | null = null;

/**
 * Reserves `estimate` micro-dollars against the school's allowance and the
 * platform-wide monthly ceiling, or refuses with the limit that is reached.
 * Returns the month to settle against.
 */
export async function reserveSpend(
  c: Context<AppEnv>,
  db: TenantDb,
  estimate: number,
): Promise<string> {
  const reservation = await reserveAiSpend(db, estimate, c.var.config.aiPlatformMonthlyLimitMicros);
  if ('month' in reservation) return reservation.month;
  if (reservation.refused === 'platform') {
    const month = budgetMonth();
    if (warnedMonth !== month) {
      warnedMonth = month;
      log('warn', 'ai platform monthly limit reached', {
        month,
        limitMicros: c.var.config.aiPlatformMonthlyLimitMicros,
        requestId: c.var.requestId,
      });
    }
    c.header('Retry-After', '3600');
    throw new ApiError(
      503,
      'ai_platform_limit',
      'The assistant is busy for everyone right now. Please try again later.',
    );
  }
  throw new ApiError(
    429,
    'ai_budget_exhausted',
    "Your school's AI allowance for this month is used up. Ask your school admin to raise it.",
  );
}

/**
 * Books the real cost and releases the rest of the reservation. Never throws:
 * a failure is logged, and the reservation stays until the month ends.
 */
export async function settleSpend(
  db: TenantDb,
  month: string,
  estimate: number,
  cost: number,
  requestId: string,
): Promise<void> {
  try {
    await settleAiSpend(db, month, estimate, cost);
  } catch (err) {
    log('error', 'ai spend could not be settled', { ...errorFields(err), requestId });
  }
}
