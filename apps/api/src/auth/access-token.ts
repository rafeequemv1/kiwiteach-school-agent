import { createAuthDb } from '@kiwiteach/db';
import { ACCESS_TOKEN_PREFIX } from '@kiwiteach/shared';
import type { Context } from 'hono';
import type { AppEnv, AuthUser } from '../env';
import { ApiError } from '../errors';
import { asTokenLookup, asUserId } from '../lib/tenant';
import { nowSeconds, randomToken, sha256Hex } from './crypto';

/**
 * Personal access tokens for KiwiTeach's MCP server: `kt_pat_` and 32 random
 * bytes. Only the SHA-256 is stored, as for sessions. A token works for its
 * owner in its one school until revoked or expired; the school membership and
 * permissions are checked again on every tool call (inSchool).
 */

const MAX_LENGTH = 128;
/** last_used_at is written at most once a minute per token, to keep D1 writes low. */
const TOUCH_AFTER_SECONDS = 60;

export async function newAccessToken(): Promise<{ secret: string; hash: string; prefix: string }> {
  const secret = `${ACCESS_TOKEN_PREFIX}${randomToken(32)}`;
  return { secret, hash: await sha256Hex(secret), prefix: secret.slice(0, 12) };
}

export interface TokenCaller {
  tokenId: string;
  schoolId: string;
  user: AuthUser;
}

const refused = () =>
  new ApiError(401, 'token_invalid', 'This access token is not valid. Make a new one in Settings.');

/** The caller behind an `Authorization: Bearer kt_pat_…` header, or 401. */
export async function tokenCaller(c: Context<AppEnv>): Promise<TokenCaller> {
  const header = c.req.header('authorization') ?? '';
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  const secret = match?.[1];
  if (!secret || secret.length > MAX_LENGTH || !secret.startsWith(ACCESS_TOKEN_PREFIX)) {
    throw new ApiError(401, 'token_missing', 'Send your KiwiTeach access token as a Bearer token.');
  }
  const hash = await sha256Hex(secret);
  const row = await asTokenLookup(c.env, (db) =>
    db.query
      .selectFrom('personal_access_tokens')
      .select(['id', 'user_id', 'school_id', 'expires_at', 'revoked_at', 'last_used_at'])
      .where('token_hash', '=', hash)
      .executeTakeFirst(),
  );
  const now = nowSeconds();
  if (!row || row.revoked_at !== null || (row.expires_at !== null && row.expires_at <= now)) {
    throw refused();
  }
  const user = await createAuthDb(c.env.DB)
    .query.selectFrom('users as u')
    .leftJoin('user_suspensions as x', 'x.user_id', 'u.id')
    .select([
      'u.id',
      'u.email',
      'u.display_name',
      'u.account_type',
      'u.demo_expires_at',
      'x.user_id as suspended',
    ])
    .where('u.id', '=', row.user_id)
    .executeTakeFirst();
  if (!user || user.suspended !== null || user.demo_expires_at !== null) throw refused();
  if (row.last_used_at === null || now - row.last_used_at > TOUCH_AFTER_SECONDS) {
    c.executionCtx.waitUntil(
      asUserId(c.env, row.user_id, (db) =>
        db.query
          .updateTable('personal_access_tokens')
          .set({ last_used_at: now })
          .where('user_id', '=', row.user_id)
          .where('id', '=', row.id)
          .execute(),
      ),
    );
  }
  return {
    tokenId: row.id,
    schoolId: row.school_id,
    user: {
      id: user.id,
      email: user.email,
      displayName: user.display_name,
      accountType: user.account_type,
      demoExpiresAt: user.demo_expires_at,
    },
  };
}
