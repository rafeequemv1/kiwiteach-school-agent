import type { TenantDb } from '@kiwiteach/db';
import type { Context } from 'hono';
import type { AppEnv } from '../env';

/** Notes a change an operator made outside any school (platform_audit_log). */
export function platformAudit(
  c: Context<AppEnv>,
  db: TenantDb,
  action: string,
  target: string | null,
  meta: object | null = null,
) {
  return db.query
    .insertInto('platform_audit_log')
    .values({
      actor_id: c.var.user.id,
      action,
      target,
      meta: meta ? JSON.stringify(meta) : null,
      request_id: c.var.requestId,
    })
    .execute();
}
