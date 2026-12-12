import { createAuthDb } from '@kiwiteach/db';
import { APP_PATH, DEMO_EMAIL_DOMAIN, DEMO_SECONDS } from '@kiwiteach/shared';
import type { Context } from 'hono';
import { DEMO_CLASSES, DEMO_TEACHER_NAME } from '../demo/fixtures';
import { type DemoStudentAccount, seedDemoSchool } from '../demo/seed';
import type { AppEnv, Bindings } from '../env';
import { ApiError } from '../errors';
import { schoolPurgeTask, startSchoolPurge } from '../lib/school-files';
import { inOwnedSchools } from '../lib/tenant';
import { errorFields, log } from '../log';
import { ipKey } from '../middleware/rate-limit';
import { nowSeconds, sha256Hex } from './crypto';
import { startSession } from './session';

/**
 * Demo mode (decision 0018). "Try a demo" makes a throwaway teacher account
 * and a school of sample data, and signs this browser in to it for 24 hours.
 * Demo accounts are ordinary accounts in their own school, so the tenant
 * guard keeps them out of every real school; demo/limits.ts refuses what
 * would reach outside (invitations, codes, more schools).
 */

/** Demos one address may start in a day (a school lab shares one address). */
export const DEMO_DAILY_PER_ADDRESS = 10;
/** Demos alive at once, across everyone: a ceiling on what a flood can store. */
export const DEMO_LIVE_LIMIT = 500;

const today = () => new Date().toISOString().slice(0, 10);

async function countStart(c: Context<AppEnv>): Promise<void> {
  const db = createAuthDb(c.env.DB).query;
  const key = await sha256Hex(`demo-start:${ipKey(c)}`);
  const row = await db
    .insertInto('demo_starts')
    .values({ ip_key: key, day: today(), starts: 1 })
    .onConflict((oc) =>
      oc.columns(['ip_key', 'day']).doUpdateSet((eb) => ({ starts: eb('starts', '+', 1) })),
    )
    .returning('starts')
    .executeTakeFirstOrThrow();
  if (row.starts > DEMO_DAILY_PER_ADDRESS) {
    throw new ApiError(429, 'demo_limit', 'Too many demos from here today. Please sign up.');
  }
  const live = await db
    .selectFrom('users')
    .select((eb) => eb.fn.countAll<number>().as('n'))
    .where('demo_expires_at', '>', nowSeconds())
    .where('account_type', '=', 'teacher')
    .executeTakeFirstOrThrow();
  if (live.n >= DEMO_LIVE_LIMIT) {
    c.header('Retry-After', '3600');
    throw new ApiError(503, 'demo_busy', 'The demo is busy right now. Please try again later.');
  }
}

/** Starts a demo for this browser; returns where to go and when it ends. */
export async function startDemo(
  c: Context<AppEnv>,
): Promise<{ redirect: string; expiresAt: number }> {
  await countStart(c);
  const expiresAt = nowSeconds() + DEMO_SECONDS;
  const tag = crypto.randomUUID().slice(0, 8);
  const email = (who: string) => `${who}-${tag}@${DEMO_EMAIL_DOMAIN}`;
  const teacherId = crypto.randomUUID();
  const students: DemoStudentAccount[] = DEMO_CLASSES.flatMap((k) =>
    k.students.map((name) => ({ userId: crypto.randomUUID(), name, classKey: k.key })),
  );
  const users = [
    { id: teacherId, email: email('teacher'), name: DEMO_TEACHER_NAME, type: 'teacher' as const },
    ...students.map((s, i) => ({
      id: s.userId,
      email: email(`student${i + 1}`),
      name: s.name,
      type: 'student' as const,
    })),
  ];
  const auth = createAuthDb(c.env.DB).query;
  await auth
    .insertInto('users')
    .values(
      users.map((u) => ({
        id: u.id,
        email: u.email,
        display_name: u.name,
        account_type: u.type,
        demo_expires_at: expiresAt,
      })),
    )
    .execute();
  c.set('user', {
    id: teacherId,
    email: email('teacher'),
    displayName: DEMO_TEACHER_NAME,
    accountType: 'teacher',
    demoExpiresAt: expiresAt,
  });
  try {
    await seedDemoSchool(c, students);
  } catch (err) {
    await auth
      .deleteFrom('users')
      .where(
        'id',
        'in',
        users.map((u) => u.id),
      )
      .execute();
    throw err;
  }
  await startSession(c, teacherId, DEMO_SECONDS);
  log('info', 'demo started', { requestId: c.var.requestId });
  return { redirect: `${APP_PATH}/overview`, expiresAt };
}

/**
 * Daily: deletes demos that have ended. Each demo teacher's school goes first
 * (through the tenant guard, as that teacher), taking its classes, roster,
 * tests and attempts with it; then every ended demo account and its sessions.
 * Also forgets past days' demo counters.
 */
export async function deleteExpiredDemos(env: Bindings): Promise<number> {
  const now = nowSeconds();
  const auth = createAuthDb(env.DB).query;
  const ended = await auth
    .selectFrom('users')
    .select(['id', 'account_type'])
    .where('demo_expires_at', '<=', now)
    .limit(5000)
    .execute();
  for (const u of ended) {
    if (u.account_type !== 'teacher') continue;
    await inOwnedSchools(env, u.id, async (db, schoolId) => {
      const files = await schoolPurgeTask(db, schoolId, u.id);
      await db.query.deleteFrom('schools').where('id', '=', schoolId).execute();
      await startSchoolPurge(env, files);
    }).catch((err: unknown) => log('error', 'demo school cleanup failed', errorFields(err)));
  }
  for (let i = 0; i < ended.length; i += 90) {
    const ids = ended.slice(i, i + 90).map((u) => u.id);
    await auth
      .deleteFrom('users')
      .where('id', 'in', ids)
      .where('demo_expires_at', '<=', now)
      .execute()
      .catch((err: unknown) => log('error', 'demo account cleanup failed', errorFields(err)));
  }
  await auth.deleteFrom('demo_starts').where('day', '<', today()).execute();
  if (ended.length) log('info', 'demos deleted', { accounts: ended.length });
  return ended.length;
}
