import { constraintOf, type TenantDb } from '@kiwiteach/db';
import {
  AddMcpServerBody,
  McpServerParams,
  routes,
  SchoolParams,
  UpdateMcpServerBody,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';
import { listTools, liveDeps } from '../mcp/client';
import { sealSecret } from '../mcp/secret';
import {
  loadServer,
  loadServers,
  mergeTools,
  type ServerRow,
  storeTools,
  targetOf,
  toolsOf,
  toServer,
} from '../mcp/store';
import { checkMcpUrl } from '../mcp/url-guard';

/**
 * Settings, MCP connect: a teacher's remote MCP servers for the AI chat. Each
 * belongs to one teacher in one school. Every route checks the membership
 * (inSchool) before anything reaches the network, so nobody can use the
 * Worker to fetch an address without belonging to the school.
 */

const notFound = () => new ApiError(404, 'mcp_server_not_found', 'That server is not connected.');
const nowSeconds = () => Math.floor(Date.now() / 1000);

async function reload(db: TenantDb, userId: string, schoolId: string, serverId: string) {
  const row = await loadServer(db, userId, schoolId, serverId);
  if (!row) throw notFound();
  return row;
}

const one = (row: ServerRow) => routes.addMcpServer.response.parse({ server: toServer(row) });

export const mcpRoutes = new Hono<AppEnv>()
  .get(routes.mcpServers.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const rows = await inSchool(c, schoolId, 'ai.use', (db) =>
      loadServers(db, c.var.user.id, schoolId),
    );
    return c.json(routes.mcpServers.response.parse({ servers: rows.map(toServer) }));
  })
  .post(
    routes.addMcpServer.path,
    validate('param', SchoolParams),
    validate('json', AddMcpServerBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { name, url, token } = c.req.valid('json');
      const userId = c.var.user.id;
      const row = await inSchool(c, schoolId, 'ai.use', async (db) => {
        const clean = checkMcpUrl(url).href;
        const id = crypto.randomUUID();
        const tools = await listTools({ url: clean, token: token ?? null }, liveDeps());
        const sealed = token
          ? await sealSecret(c.env.AUTH_SECRET, { userId, schoolId, serverId: id }, token)
          : null;
        try {
          await db.query
            .insertInto('mcp_servers')
            .values({
              id,
              school_id: schoolId,
              user_id: userId,
              name,
              url: clean,
              token_enc: sealed,
              tools: storeTools(mergeTools(tools, [])),
              checked_at: nowSeconds(),
            })
            .execute();
        } catch (err) {
          if (constraintOf(err)?.detail === 'mcp_server_limit') {
            throw new ApiError(409, 'mcp_server_limit', 'You can connect up to 10 servers.');
          }
          throw err;
        }
        return reload(db, userId, schoolId, id);
      });
      return c.json(one(row), 201);
    },
  )
  .patch(
    routes.updateMcpServer.path,
    validate('param', McpServerParams),
    validate('json', UpdateMcpServerBody),
    async (c) => {
      const { schoolId, serverId } = c.req.valid('param');
      const body = c.req.valid('json');
      const userId = c.var.user.id;
      const row = await inSchool(c, schoolId, 'ai.use', async (db) => {
        const before = await reload(db, userId, schoolId, serverId);
        const tools = body.tools
          ? toolsOf(before).map((t) => ({ ...t, enabled: body.tools?.[t.name] ?? t.enabled }))
          : null;
        const token =
          body.token === undefined
            ? undefined
            : body.token === null
              ? null
              : await sealSecret(c.env.AUTH_SECRET, { userId, schoolId, serverId }, body.token);
        await db.query
          .updateTable('mcp_servers')
          .set({
            ...(body.name !== undefined && { name: body.name }),
            ...(body.enabled !== undefined && { enabled: body.enabled ? 1 : 0 }),
            ...(tools && { tools: storeTools(tools) }),
            ...(token !== undefined && { token_enc: token }),
            updated_at: nowSeconds(),
          })
          .where('user_id', '=', userId)
          .where('school_id', '=', schoolId)
          .where('id', '=', serverId)
          .execute();
        return reload(db, userId, schoolId, serverId);
      });
      return c.json(one(row));
    },
  )
  .post(routes.refreshMcpServer.path, validate('param', McpServerParams), async (c) => {
    const { schoolId, serverId } = c.req.valid('param');
    const userId = c.var.user.id;
    const row = await inSchool(c, schoolId, 'ai.use', async (db) => {
      const before = await reload(db, userId, schoolId, serverId);
      const pin = db.query
        .updateTable('mcp_servers')
        .where('user_id', '=', userId)
        .where('school_id', '=', schoolId)
        .where('id', '=', serverId);
      try {
        const listed = await listTools(await targetOf(c.env.AUTH_SECRET, before), liveDeps());
        await pin
          .set({
            tools: storeTools(mergeTools(listed, toolsOf(before))),
            last_error: null,
            checked_at: nowSeconds(),
          })
          .execute();
      } catch (err) {
        const message = err instanceof ApiError ? err.message : 'Could not list the tools.';
        await pin.set({ last_error: message.slice(0, 300), checked_at: nowSeconds() }).execute();
        throw err;
      }
      return reload(db, userId, schoolId, serverId);
    });
    return c.json(one(row));
  })
  .delete(routes.deleteMcpServer.path, validate('param', McpServerParams), async (c) => {
    const { schoolId, serverId } = c.req.valid('param');
    const deleted = await inSchool(c, schoolId, 'ai.use', (db) =>
      db.query
        .deleteFrom('mcp_servers')
        .where('user_id', '=', c.var.user.id)
        .where('school_id', '=', schoolId)
        .where('id', '=', serverId)
        .executeTakeFirst(),
    );
    if (deleted.numDeletedRows === 0n) throw notFound();
    return c.json({ ok: true as const });
  });
