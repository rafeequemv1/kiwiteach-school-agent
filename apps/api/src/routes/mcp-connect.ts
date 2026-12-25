import { MAX_ACCESS_TOKENS, McpConnectAnswer, routes } from '@kiwiteach/shared';
import { type Context, Hono } from 'hono';
import { deleteCookie, getSignedCookie } from 'hono/cookie';
import * as z from 'zod';
import { nowSeconds, timingSafeEqual } from '../auth/crypto';
import { isPaid, requirePaid } from '../billing/paid';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { allowed, asUser, inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';
import { CODE_SECONDS, makeCode, redirectHost } from '../mcp-server/oauth';
import { audit } from './settings';

/**
 * The teacher's side of connecting an app to the MCP server: what is asking,
 * which of their schools it can use (paid plans only), and their answer. The
 * request itself waits in a signed cookie set by routes/mcp-oauth.ts.
 */

export const CONNECT_COOKIE = 'kt_connect';
export const CONNECT_SECONDS = 15 * 60;

const Flow = z.object({
  nonce: z.string(),
  name: z.string(),
  /** SHA-256 of the client id, which the code is bound to. */
  client: z.string(),
  redirect: z.string(),
  state: z.string(),
  challenge: z.string(),
  exp: z.number(),
});
export type ConnectFlow = z.infer<typeof Flow>;

type Ctx = Context<AppEnv>;

async function pending(c: Ctx): Promise<ConnectFlow> {
  const raw = await getSignedCookie(c, c.var.config.authSecret, CONNECT_COOKIE, 'host');
  let json: unknown = null;
  try {
    json = typeof raw === 'string' ? JSON.parse(raw) : null;
  } catch {
    json = null;
  }
  const flow = Flow.safeParse(json);
  if (!flow.success || flow.data.exp < nowSeconds()) {
    throw new ApiError(
      410,
      'connect_expired',
      'This request has expired. Go back to the app and connect again.',
    );
  }
  return flow.data;
}

export const mcpConnectApiRoutes = new Hono<AppEnv>()
  .get(routes.mcpConnectRequest.path, async (c) => {
    const flow = await pending(c);
    const mine = await asUser(c, (db) =>
      db.query
        .selectFrom('memberships as m')
        .innerJoin('schools as s', 's.id', 'm.school_id')
        .select(['s.id', 's.name', 'm.role'])
        .where('m.user_id', '=', c.var.user.id)
        .where('m.status', '=', 'active')
        .orderBy('s.name')
        .limit(50)
        .execute(),
    );
    const schools = [];
    for (const s of mine) {
      if (!(await allowed(c, s.role, 'ai.use'))) continue;
      const paid = await inSchool(c, s.id, 'ai.use', (db) => isPaid(db, s.id));
      schools.push({ id: s.id, name: s.name, paid });
    }
    return c.json(
      routes.mcpConnectRequest.response.parse({
        appName: flow.name,
        sendsTo: redirectHost(flow.redirect) ?? '',
        nonce: flow.nonce,
        schools,
      }),
    );
  })

  .post(routes.answerMcpConnect.path, validate('json', McpConnectAnswer), async (c) => {
    const answer = c.req.valid('json');
    const flow = await pending(c);
    if (!timingSafeEqual(answer.nonce, flow.nonce)) {
      throw new ApiError(
        410,
        'connect_expired',
        'This request has expired. Go back to the app and connect again.',
      );
    }
    const back = new URL(flow.redirect);
    if (answer.allow) {
      if (c.var.user.demoExpiresAt !== null) {
        throw new ApiError(403, 'demo_blocked', 'That is not part of the demo. Sign up to use it.');
      }
      back.searchParams.set('code', await approve(c, flow, answer.schoolId));
    } else {
      back.searchParams.set('error', 'access_denied');
    }
    if (flow.state) back.searchParams.set('state', flow.state);
    back.searchParams.set('iss', c.var.config.appUrl);
    deleteCookie(c, CONNECT_COOKIE, { prefix: 'host', path: '/', secure: true });
    return c.json(routes.answerMcpConnect.response.parse({ redirect: back.toString() }));
  });

/** Checks the school, its plan and room for one more token, and returns the code. */
function approve(c: Ctx, flow: ConnectFlow, schoolId: string): Promise<string> {
  const user = c.var.user.id;
  return inSchool(c, schoolId, 'ai.use', async (db) => {
    await requirePaid(db, schoolId);
    const now = nowSeconds();
    // Expired tokens would count towards the limit (a database trigger).
    await db.query
      .updateTable('personal_access_tokens')
      .set({ revoked_at: now })
      .where('user_id', '=', user)
      .where('school_id', '=', schoolId)
      .where('expires_at', '<=', now)
      .where('revoked_at', 'is', null)
      .execute();
    const live = await db.query
      .selectFrom('personal_access_tokens')
      .select(({ fn }) => fn.countAll<number>().as('n'))
      .where('user_id', '=', user)
      .where('school_id', '=', schoolId)
      .where('revoked_at', 'is', null)
      .executeTakeFirst();
    if (Number(live?.n ?? 0) >= MAX_ACCESS_TOKENS) {
      throw new ApiError(
        409,
        'access_token_limit',
        `You can have ${MAX_ACCESS_TOKENS} access tokens in a school. Revoke one first.`,
      );
    }
    const id = crypto.randomUUID();
    await audit(c, db, schoolId, 'access_token.connect', id, { app: flow.name });
    return makeCode(c.var.config.authSecret, {
      id,
      user,
      school: schoolId,
      name: flow.name,
      client: flow.client,
      redirect: flow.redirect,
      challenge: flow.challenge,
      exp: now + CODE_SECONDS,
    });
  });
}
