import type { TenantDb } from '@kiwiteach/db';
import type { McpServer } from '@kiwiteach/shared';
import type { ListedTool, McpTarget } from './client';
import { openSecret } from './secret';

/** Reads of a teacher's MCP servers. Every query pins the teacher and the school. */

export interface StoredTool extends ListedTool {
  enabled: boolean;
}

export const SERVER_COLUMNS = [
  'id',
  'school_id',
  'user_id',
  'name',
  'url',
  'token_enc',
  'enabled',
  'tools',
  'last_error',
  'checked_at',
  'created_at',
] as const;

export interface ServerRow {
  id: string;
  school_id: string;
  user_id: string;
  name: string;
  url: string;
  token_enc: string | null;
  enabled: number;
  tools: string;
  last_error: string | null;
  checked_at: number | null;
  created_at: number;
}

export function toolsOf(row: { tools: string }): StoredTool[] {
  try {
    const list: unknown = JSON.parse(row.tools);
    return Array.isArray(list) ? (list as StoredTool[]) : [];
  } catch {
    return [];
  }
}

export const toServer = (r: ServerRow): McpServer => ({
  id: r.id,
  name: r.name,
  url: r.url,
  enabled: r.enabled === 1,
  hasToken: r.token_enc !== null,
  tools: toolsOf(r).map((t) => ({ name: t.name, description: t.description, enabled: t.enabled })),
  lastError: r.last_error,
  checkedAt: r.checked_at,
  createdAt: r.created_at,
});

/** Newly listed tools keep the on/off choice of a tool with the same name; new ones start off. */
export function mergeTools(listed: ListedTool[], before: StoredTool[]): StoredTool[] {
  const was = new Map(before.map((t) => [t.name, t.enabled]));
  return listed.map((t) => ({ ...t, enabled: was.get(t.name) ?? false }));
}

/** Tools as stored JSON, dropping input schemas that would not fit the column. */
export function storeTools(tools: StoredTool[]): string {
  const fitted = tools.map((t) =>
    JSON.stringify(t.inputSchema).length > 4000
      ? { ...t, inputSchema: { type: 'object', properties: {} } }
      : t,
  );
  let json = JSON.stringify(fitted);
  while (json.length > 60_000 && fitted.length > 0) {
    fitted.pop();
    json = JSON.stringify(fitted);
  }
  return json;
}

export function loadServer(db: TenantDb, userId: string, schoolId: string, serverId: string) {
  return db.query
    .selectFrom('mcp_servers')
    .select(SERVER_COLUMNS)
    .where('user_id', '=', userId)
    .where('school_id', '=', schoolId)
    .where('id', '=', serverId)
    .executeTakeFirst();
}

export function loadServers(db: TenantDb, userId: string, schoolId: string) {
  return db.query
    .selectFrom('mcp_servers')
    .select(SERVER_COLUMNS)
    .where('user_id', '=', userId)
    .where('school_id', '=', schoolId)
    .orderBy('created_at')
    .limit(20)
    .execute();
}

/** Where to send requests, with the token opened; a token that no longer opens is left out. */
export async function targetOf(secret: string, row: ServerRow): Promise<McpTarget> {
  const token = row.token_enc
    ? await openSecret(
        secret,
        { userId: row.user_id, schoolId: row.school_id, serverId: row.id },
        row.token_enc,
      )
    : null;
  return { url: row.url, token };
}
