import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * Remote MCP servers a teacher connects to the AI chat (Settings, MCP
 * connect). The assistant may call a server's enabled tools, each call only
 * after the teacher approves its card.
 */

const Ok = z.object({ ok: z.literal(true) });

/** Most servers per teacher per school (also a database trigger). */
export const MAX_MCP_SERVERS = 10;
/** Most tools kept from one server. */
export const MAX_MCP_TOOLS = 50;

export const McpTool = z.object({
  name: z.string(),
  description: z.string(),
  enabled: z.boolean(),
});
export type McpTool = z.infer<typeof McpTool>;

export const McpServer = z.object({
  id: z.uuid(),
  name: z.string(),
  url: z.string(),
  enabled: z.boolean(),
  /** A bearer token is saved (it is never sent back). */
  hasToken: z.boolean(),
  tools: z.array(McpTool),
  /** Why the last listing failed, if it did. */
  lastError: z.string().nullable(),
  checkedAt: z.number().nullable(),
  createdAt: z.number(),
});
export type McpServer = z.infer<typeof McpServer>;

export const McpServerParams = z.object({ schoolId: z.uuid(), serverId: z.uuid() });

const Token = z.string().trim().min(1).max(2000);

export const AddMcpServerBody = z.strictObject({
  name: z.string().trim().min(1).max(60),
  url: z.string().trim().min(9).max(500),
  token: Token.optional(),
});

export const UpdateMcpServerBody = z
  .strictObject({
    name: z.string().trim().min(1).max(60).optional(),
    enabled: z.boolean().optional(),
    /** Tool name to on/off. */
    tools: z.record(z.string().max(64), z.boolean()).optional(),
    /** A new token, or null to remove it. */
    token: Token.nullable().optional(),
  })
  .refine((b) => Object.values(b).some((v) => v !== undefined), { message: 'nothing to change' });

const ServerResponse = z.object({ server: McpServer });

export const mcpRoutes = {
  mcpServers: {
    method: 'GET',
    path: '/api/schools/:schoolId/mcp/servers',
    response: z.object({ servers: z.array(McpServer) }),
  },
  addMcpServer: {
    method: 'POST',
    path: '/api/schools/:schoolId/mcp/servers',
    body: AddMcpServerBody,
    response: ServerResponse,
  },
  updateMcpServer: {
    method: 'PATCH',
    path: '/api/schools/:schoolId/mcp/servers/:serverId',
    body: UpdateMcpServerBody,
    response: ServerResponse,
  },
  refreshMcpServer: {
    method: 'POST',
    path: '/api/schools/:schoolId/mcp/servers/:serverId/refresh',
    response: ServerResponse,
  },
  deleteMcpServer: {
    method: 'DELETE',
    path: '/api/schools/:schoolId/mcp/servers/:serverId',
    response: Ok,
  },
} as const satisfies Record<string, RouteSpec>;
