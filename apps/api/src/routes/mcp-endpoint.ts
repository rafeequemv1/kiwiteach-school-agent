import { MCP_ENDPOINT_PATH } from '@kiwiteach/shared';
import { Hono } from 'hono';
import { tokenCaller } from '../auth/access-token';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { handleRpc, rpcError } from '../mcp-server/handler';
import { limit, rateLimitByIp, tooMany } from '../middleware/rate-limit';

/**
 * KiwiTeach as an MCP server: POST /api/mcp with `Authorization: Bearer
 * kt_pat_…` (from signing in, routes/mcp-oauth.ts, or pasted from Settings). The token, not a cookie,
 * signs the caller in, so this path skips the session and same-origin checks
 * (app.ts). Limited per address before the token is checked and per person
 * after, sharing the person's usual request budget.
 */

export const mcpEndpointRoutes = new Hono<AppEnv>()
  .post(MCP_ENDPOINT_PATH, rateLimitByIp('AUTH_LIMITER'), async (c) => {
    let caller: Awaited<ReturnType<typeof tokenCaller>>;
    try {
      caller = await tokenCaller(c);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        // Tells the app where to sign the teacher in (routes/mcp-oauth.ts).
        const metadata = `${c.var.config.appUrl}/.well-known/oauth-protected-resource${MCP_ENDPOINT_PATH}`;
        c.header('WWW-Authenticate', `Bearer realm="kiwiteach", resource_metadata="${metadata}"`);
      }
      throw err;
    }
    c.set('user', caller.user);
    if (!(await limit(c.env.RATE_LIMITER, `user:${caller.user.id}`))) tooMany(c);
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json(rpcError(null, -32700, 'Parse error'), 400);
    }
    try {
      const reply = await handleRpc(c, caller.schoolId, body);
      return reply === null ? c.body(null, 202) : c.json(reply);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'school_not_found') {
        // The person left the school: the token no longer opens anything.
        throw new ApiError(403, 'token_school_gone', 'You are no longer a member of this school.');
      }
      throw err;
    }
  })
  // Stateless server: no event stream to open and no session to end.
  .on(['GET', 'DELETE'], MCP_ENDPOINT_PATH, (c) => {
    c.header('Allow', 'POST');
    return c.json(rpcError(null, -32000, 'Method not allowed. POST JSON-RPC messages.'), 405);
  });
