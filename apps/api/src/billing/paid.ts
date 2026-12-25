import type { TenantDb } from '@kiwiteach/db';
import { ApiError } from '../errors';
import { planOfSchool } from './limits';

/** Whether the school is on a plan that costs money (any tier that is not free). */
export async function isPaid(db: TenantDb, schoolId: string): Promise<boolean> {
  return (await planOfSchool(db, schoolId)).pricing !== 'free';
}

/** Refuses (403 plan_paid_only) what only paying schools may use: the MCP server. */
export async function requirePaid(db: TenantDb, schoolId: string): Promise<void> {
  if (await isPaid(db, schoolId)) return;
  throw new ApiError(
    403,
    'plan_paid_only',
    'Connecting Claude, ChatGPT or another app needs a paid KiwiTeach plan. The school owner can upgrade in Settings > Plan & billing.',
  );
}
