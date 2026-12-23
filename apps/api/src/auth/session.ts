import { createAuthDb } from '@kiwiteach/db';
import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { nowSeconds, randomToken, sha256Hex } from './crypto';

/**
 * Sessions: the browser keeps a random 256-bit token in a `__Host-` cookie
 * (HttpOnly, Secure, SameSite=Lax, whole site, no Domain). The database
 * keeps only the token's SHA-256, so a database leak cannot sign anyone in.
 * Sessions last 30 days and are extended at most once a day while in use.
 */
export const SESSION_COOKIE = 'kt_session';
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const REFRESH_AFTER_SECONDS = 24 * 60 * 60;
const MAX_TOKEN_LENGTH = 128;

type Ctx = Context<AppEnv>;

function writeCookie(c: Ctx, token: string, maxAge = SESSION_SECONDS) {
  setCookie(c, SESSION_COOKIE, token, {
    prefix: 'host',
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    path: '/',
    maxAge,
  });
}

/** Signs the user in on this browser (a demo for less than the usual 30 days). */
export async function startSession(
  c: Ctx,
  userId: string,
  seconds = SESSION_SECONDS,
): Promise<void> {
  const suspended = await createAuthDb(c.env.DB)
    .query.selectFrom('user_suspensions')
    .select('user_id')
    .where('user_id', '=', userId)
    .executeTakeFirst();
  if (suspended) throw suspendedError();
  const token = randomToken();
  const now = nowSeconds();
  await createAuthDb(c.env.DB)
    .query.insertInto('sessions')
    .values({
      token_hash: await sha256Hex(token),
      user_id: userId,
      created_at: now,
      refreshed_at: now,
      expires_at: now + seconds,
    })
    .execute();
  writeCookie(c, token, seconds);
}

const suspendedError = () =>
  new ApiError(403, 'account_suspended', 'This account is suspended. Contact KiwiTeach support.');

/** Ends every session of a user (an operator suspended the account); returns how many. */
export async function endUserSessions(c: Ctx, userId: string): Promise<number> {
  const result = await createAuthDb(c.env.DB)
    .query.deleteFrom('sessions')
    .where('user_id', '=', userId)
    .executeTakeFirst();
  return Number(result.numDeletedRows);
}

/** The ids among `userIds` that have a Google sign-in linked (Admin > Users). */
export async function googleLinked(c: Ctx, userIds: string[]): Promise<Set<string>> {
  if (!userIds.length) return new Set();
  const rows = await createAuthDb(c.env.DB)
    .query.selectFrom('user_identities')
    .select('user_id')
    .where('provider', '=', 'google')
    .where('user_id', 'in', userIds)
    .execute();
  return new Set(rows.map((r) => r.user_id));
}

/** When each of `userIds` last used the site, from their open sessions (kept to about a day). */
export async function lastSeen(c: Ctx, userIds: string[]): Promise<Map<string, number>> {
  if (!userIds.length) return new Map();
  const rows = await createAuthDb(c.env.DB)
    .query.selectFrom('sessions')
    .select(({ fn }) => ['user_id', fn.max('refreshed_at').as('at')])
    .where('user_id', 'in', userIds)
    .groupBy('user_id')
    .execute();
  return new Map(rows.map((r) => [r.user_id, Number(r.at)]));
}

/** How many people used the site since `since`; demo accounts are not counted. */
export async function activeSince(c: Ctx, since: number): Promise<number> {
  const row = await createAuthDb(c.env.DB)
    .query.selectFrom('sessions as s')
    .innerJoin('users as u', 'u.id', 's.user_id')
    .select(({ fn }) => fn.count<number>('s.user_id').distinct().as('n'))
    .where('s.refreshed_at', '>=', since)
    .where('u.demo_expires_at', 'is', null)
    .executeTakeFirst();
  return Number(row?.n ?? 0);
}

/** Signs this browser out. Safe to call when there is no session. */
export async function endSession(c: Ctx): Promise<void> {
  const token = getCookie(c, SESSION_COOKIE, 'host');
  if (token && token.length <= MAX_TOKEN_LENGTH) {
    await createAuthDb(c.env.DB)
      .query.deleteFrom('sessions')
      .where('token_hash', '=', await sha256Hex(token))
      .execute();
  }
  deleteCookie(c, SESSION_COOKIE, { prefix: 'host', path: '/', secure: true });
}

/** Signs the user out everywhere except this browser; returns how many sessions ended. */
export async function endOtherSessions(c: Ctx): Promise<number> {
  const token = getCookie(c, SESSION_COOKIE, 'host');
  if (!token || token.length > MAX_TOKEN_LENGTH) return 0;
  const result = await createAuthDb(c.env.DB)
    .query.deleteFrom('sessions')
    .where('user_id', '=', c.var.user.id)
    .where('token_hash', '!=', await sha256Hex(token))
    .executeTakeFirst();
  return Number(result.numDeletedRows);
}

/** Requires a valid session and sets `c.var.user`. Answers 401 otherwise. */
export const requireSession = createMiddleware<AppEnv>(async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE, 'host');
  if (!token || token.length > MAX_TOKEN_LENGTH) {
    throw new ApiError(401, 'unauthenticated', 'Please sign in.');
  }
  const tokenHash = await sha256Hex(token);
  const now = nowSeconds();
  const db = createAuthDb(c.env.DB).query;
  const row = await db
    .selectFrom('sessions as s')
    .innerJoin('users as u', 'u.id', 's.user_id')
    .leftJoin('user_suspensions as x', 'x.user_id', 's.user_id')
    .select([
      'x.user_id as suspended',
      'u.id',
      'u.email',
      'u.display_name',
      'u.account_type',
      'u.demo_expires_at',
      's.refreshed_at',
    ])
    .where('s.token_hash', '=', tokenHash)
    .where('s.expires_at', '>', now)
    .executeTakeFirst();
  // A demo ends at its time even if the daily job has not deleted it yet.
  if (!row || (row.demo_expires_at !== null && row.demo_expires_at <= now)) {
    deleteCookie(c, SESSION_COOKIE, { prefix: 'host', path: '/', secure: true });
    throw new ApiError(401, 'session_expired', 'Your session has ended. Please sign in again.');
  }
  if (row.suspended !== null) {
    // Suspended after this session began: it ends here too.
    deleteCookie(c, SESSION_COOKIE, { prefix: 'host', path: '/', secure: true });
    throw new ApiError(401, 'account_suspended', 'This account is suspended.');
  }
  c.set('user', {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    accountType: row.account_type,
    demoExpiresAt: row.demo_expires_at,
  });
  if (row.demo_expires_at === null && now - row.refreshed_at > REFRESH_AFTER_SECONDS) {
    // Sliding expiry, written at most once a day per session to keep D1 writes low.
    c.executionCtx.waitUntil(
      db
        .updateTable('sessions')
        .set({ refreshed_at: now, expires_at: now + SESSION_SECONDS })
        .where('token_hash', '=', tokenHash)
        .execute(),
    );
    writeCookie(c, token);
  }
  await next();
});
