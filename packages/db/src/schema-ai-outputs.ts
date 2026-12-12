import type { Generated } from 'kysely';

/**
 * The AI chat's saved outputs and the teacher's remote MCP servers
 * (migrations 0067 and 0068). Times are Unix seconds.
 */

export interface AiSavedOutputsTable {
  id: string;
  school_id: string;
  user_id: string;
  chat_id: string | null;
  kind: 'slides' | 'mindmap' | 'chart';
  title: string;
  /** The block's source, or the chart as JSON; null when the body is in R2. */
  body: string | null;
  r2_key: string | null;
  bytes: Generated<number>;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface McpServersTable {
  id: string;
  school_id: string;
  user_id: string;
  name: string;
  url: string;
  /** The bearer token, AES-GCM encrypted (apps/api/src/mcp/secret.ts). */
  token_enc: string | null;
  enabled: Generated<number>;
  /** JSON array of { name, description, inputSchema, enabled }. */
  tools: Generated<string>;
  last_error: string | null;
  checked_at: number | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface AiOutputsDB {
  ai_saved_outputs: AiSavedOutputsTable;
  mcp_servers: McpServersTable;
}

export const AI_OUTPUTS_COLUMNS = {
  ai_saved_outputs: [
    'id',
    'school_id',
    'user_id',
    'chat_id',
    'kind',
    'title',
    'body',
    'r2_key',
    'bytes',
    'created_at',
    'updated_at',
  ],
  mcp_servers: [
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
    'updated_at',
  ],
} as const;
