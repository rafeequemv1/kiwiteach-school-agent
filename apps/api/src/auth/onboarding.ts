import { createAuthDb } from '@kiwiteach/db';
import { APP_PATH, safeReturnPath, WELCOME_PATH } from '@kiwiteach/shared';
import type { Context } from 'hono';
import type { AppEnv } from '../env';

/**
 * Where to send someone who just signed in: the page they came from, by way
 * of the welcome questions if they have not answered them. The app asks by
 * itself, so only paths outside it need the detour.
 */
export async function afterSignIn(
  c: Context<AppEnv>,
  userId: string,
  returnTo: string | null | undefined,
): Promise<string> {
  const target = safeReturnPath(returnTo);
  if (target === APP_PATH || target.startsWith(`${APP_PATH}/`)) return target;
  const asked = await createAuthDb(c.env.DB)
    .query.selectFrom('user_onboarding')
    .select('user_id')
    .where('user_id', '=', userId)
    .where('skipped', '=', 0)
    .executeTakeFirst();
  return asked ? target : `${WELCOME_PATH}?return=${encodeURIComponent(target)}`;
}
