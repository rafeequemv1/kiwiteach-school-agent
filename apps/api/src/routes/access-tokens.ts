import { constraintOf } from '@kiwiteach/db';
import {
  AccessTokenParams,
  CreateAccessTokenBody,
  MAX_ACCESS_TOKENS,
  routes,
  SchoolParams,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { newAccessToken } from '../auth/access-token';
import { nowSeconds } from '../auth/crypto';
import { isPaid, requirePaid } from '../billing/paid';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';
import { toolsFor } from '../mcp-server/tools';
import { audit } from './settings';

/**
 * Settings, Connect Claude / Cursor: a teacher's personal access tokens for
 * KiwiTeach's MCP server, one school each. The token is shown once; only its
 * hash is stored. Anyone who may use the AI chat in the school may make one
 * while the school is on a paid plan (decision 0033).
 */

const COLUMNS = [
  'id',
  'name',
  'prefix',
  'created_at',
  'last_used_at',
  'expires_at',
  'revoked_at',
] as const;

type Row = {
  id: string;
  name: string;
  prefix: string;
  created_at: number;
  last_used_at: number | null;
  expires_at: number | null;
  revoked_at: number | null;
};

const toToken = (r: Row) => ({
  id: r.id,
  name: r.name,
  prefix: r.prefix,
  createdAt: r.created_at,
  lastUsedAt: r.last_used_at,
  expiresAt: r.expires_at,
  revokedAt: r.revoked_at,
});

const ok = { ok: true } as const;

export const accessTokenRoutes = new Hono<AppEnv>()
  .get(routes.accessTokens.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const userId = c.var.user.id;
    const body = await inSchool(c, schoolId, 'ai.use', async (db, role) => {
      const rows = await db.query
        .selectFrom('personal_access_tokens')
        .select(COLUMNS)
        .where('user_id', '=', userId)
        .where('school_id', '=', schoolId)
        .orderBy('created_at', 'desc')
        .limit(50)
        .execute();
      const tools = (await toolsFor(c, role)).map((t) => t.name);
      return { tokens: rows.map(toToken), tools, paid: await isPaid(db, schoolId) };
    });
    return c.json(routes.accessTokens.response.parse(body));
  })

  .post(
    routes.createAccessToken.path,
    validate('param', SchoolParams),
    validate('json', CreateAccessTokenBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { name, days } = c.req.valid('json');
      const userId = c.var.user.id;
      if (c.var.user.demoExpiresAt !== null) {
        throw new ApiError(403, 'demo_blocked', 'That is not part of the demo. Sign up to use it.');
      }
      const made = await newAccessToken();
      const now = nowSeconds();
      const row: Row = {
        id: crypto.randomUUID(),
        name,
        prefix: made.prefix,
        created_at: now,
        last_used_at: null,
        expires_at: days === null ? null : now + days * 86_400,
        revoked_at: null,
      };
      await inSchool(c, schoolId, 'ai.use', async (db) => {
        await requirePaid(db, schoolId);
        try {
          await db.query
            .insertInto('personal_access_tokens')
            .values({ ...row, user_id: userId, school_id: schoolId, token_hash: made.hash })
            .execute();
        } catch (err) {
          if (constraintOf(err)?.detail === 'access_token_limit') {
            throw new ApiError(
              409,
              'access_token_limit',
              `You can have ${MAX_ACCESS_TOKENS} access tokens in a school. Revoke one first.`,
            );
          }
          throw err;
        }
        await audit(c, db, schoolId, 'access_token.create', row.id, { days });
      });
      return c.json(
        routes.createAccessToken.response.parse({ token: toToken(row), secret: made.secret }),
      );
    },
  )

  .delete(routes.revokeAccessToken.path, validate('param', AccessTokenParams), async (c) => {
    const { schoolId, tokenId } = c.req.valid('param');
    const userId = c.var.user.id;
    await inSchool(c, schoolId, 'school.read', async (db) => {
      const result = await db.query
        .updateTable('personal_access_tokens')
        .set({ revoked_at: nowSeconds() })
        .where('user_id', '=', userId)
        .where('school_id', '=', schoolId)
        .where('id', '=', tokenId)
        .where('revoked_at', 'is', null)
        .executeTakeFirst();
      if (Number(result.numUpdatedRows) === 0) {
        throw new ApiError(404, 'access_token_not_found', 'That token is already revoked.');
      }
      await audit(c, db, schoolId, 'access_token.revoke', tokenId);
    });
    return c.json(routes.revokeAccessToken.response.parse(ok));
  });
