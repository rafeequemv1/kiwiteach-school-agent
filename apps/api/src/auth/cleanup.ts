import { createAuthDb } from '@kiwiteach/db';
import { nowSeconds } from './crypto';

/**
 * Daily: forget ended sessions, and sign-in codes from before today that are
 * no longer usable. Today's rows stay so the daily send cap still counts them.
 */
export async function deleteExpiredSignIns(d1: D1Database): Promise<void> {
  const now = nowSeconds();
  const db = createAuthDb(d1);
  await db.batch([
    db.query.deleteFrom('sessions').where('expires_at', '<', now),
    db.query
      .deleteFrom('email_codes')
      .where('expires_at', '<', now)
      .where('send_day', '<', new Date().toISOString().slice(0, 10)),
  ]);
}
