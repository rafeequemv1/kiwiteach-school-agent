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
    .select([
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
