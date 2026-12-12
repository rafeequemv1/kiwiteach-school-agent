import type { TenantDb } from '@kiwiteach/db';
import type { MadeResult } from '@kiwiteach/shared';
import * as z from 'zod';
import { ApiError } from '../../errors';
import { callTool, liveDeps } from '../../mcp/client';
import { loadServer, loadServers, targetOf, toolsOf } from '../../mcp/store';
import type { ToolSpec } from '../tool-calls';
import { writeTool } from './types';

/**
 * Tools on the teacher's own MCP servers. The model sees each enabled tool by
 * its own name (mcp_<server>_<tool>); a call becomes an mcp_call approval
 * card, and the remote tool runs only when the teacher presses Approve, like
 * every other tool that may change something. We cannot know what a remote
 * tool does, so every call needs approval.
 */

/** Most MCP tools offered to the model in one answer. */
const MAX_OFFERED = 20;
const MAX_INPUT_CHARS = 8000;
/** The result kept with the approval (the table allows 2000 characters of JSON). */
const MAX_RESULT_JSON = 1900;

export interface OfferedMcpTool {
  serverId: string;
  server: string;
  tool: string;
}

export interface McpOffer {
  specs: ToolSpec[];
  byName: Map<string, OfferedMcpTool>;
  /** Server and tool names, so a question that names one goes to the agent. */
  words: string[];
}

const slug = (text: string, max: number) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, max) || 'x';

function parametersOf(schema: Record<string, unknown>): ToolSpec['parameters'] {
  const ok =
    schema.type === 'object' &&
    schema.properties !== null &&
    typeof schema.properties === 'object' &&
    JSON.stringify(schema).length <= 4000;
  if (!ok) return { type: 'object', properties: {} };
  return {
    type: 'object',
    properties: schema.properties as Record<string, unknown>,
    ...(Array.isArray(schema.required) && {
      required: (schema.required as unknown[]).filter((r): r is string => typeof r === 'string'),
    }),
  };
}

/** The enabled tools of the teacher's enabled servers in this school, as the model sees them. */
export async function loadMcpOffer(
  db: TenantDb,
  userId: string,
  schoolId: string,
): Promise<McpOffer> {
  const offer: McpOffer = { specs: [], byName: new Map(), words: [] };
  for (const row of await loadServers(db, userId, schoolId)) {
    if (row.enabled !== 1) continue;
    const prefix = `mcp_${slug(row.name, 16)}_`;
    for (const t of toolsOf(row)) {
      if (!t.enabled || offer.specs.length >= MAX_OFFERED) continue;
      let name = `${prefix}${slug(t.name, 64 - prefix.length)}`.slice(0, 64);
      for (let n = 2; offer.byName.has(name); n++) name = `${name.slice(0, 60)}_${n}`;
      offer.byName.set(name, { serverId: row.id, server: row.name, tool: t.name });
      offer.specs.push({
        name,
        description: `[MCP server "${row.name}", tool ${t.name}] ${t.description}`.slice(0, 600),
        parameters: parametersOf(t.inputSchema),
      });
      offer.words.push(t.name.toLowerCase());
    }
    offer.words.push(row.name.toLowerCase());
  }
  return offer;
}

const McpArgs = z.object({
  serverId: z.uuid(),
  tool: z.string().regex(/^[A-Za-z0-9_.-]{1,64}$/),
  input: z.record(z.string(), z.unknown()).default({}),
});

async function enabledTool(
  db: TenantDb,
  ids: { userId: string; schoolId: string },
  args: z.infer<typeof McpArgs>,
) {
  const row = await loadServer(db, ids.userId, ids.schoolId, args.serverId);
  if (!row) throw new ApiError(404, 'mcp_server_not_found', 'That server is not connected.');
  const tool = toolsOf(row).find((t) => t.name === args.tool);
  if (row.enabled !== 1 || !tool?.enabled) {
    throw new ApiError(403, 'mcp_tool_disabled', 'That tool is switched off in Settings.');
  }
  return row;
}

export const mcpCallTool = writeTool({
  name: 'mcp_call',
  kind: 'write',
  permission: 'ai.use',
  description: 'Calls a tool on one of the teacher’s MCP servers (offered by its own name).',
  parameters: { type: 'object', properties: {} },
  args: McpArgs,
  async propose({ db, userId, schoolId }, args) {
    const input = JSON.stringify(args.input);
    if (input.length > MAX_INPUT_CHARS) {
      throw new ApiError(400, 'invalid_input', 'The arguments are too long.');
    }
    const row = await enabledTool(db, { userId, schoolId }, args);
    return {
      args,
      card: {
        name: `${args.tool} · ${row.name}`.slice(0, 200),
        chapters: [],
        mix: null,
        classes: [],
        opensAt: null,
        closesAt: null,
        durationMinutes: null,
        mcp: { server: row.name.slice(0, 60), tool: args.tool, input: input.slice(0, 1000) },
      },
    };
  },
  async execute({ db, env, userId, schoolId }, args): Promise<MadeResult> {
    const row = await enabledTool(db, { userId, schoolId }, args);
    const out = await callTool(
      await targetOf(env.AUTH_SECRET, row),
      liveDeps(),
      args.tool,
      args.input,
    );
    const result: MadeResult = {
      kind: 'mcp_result',
      server: row.name,
      tool: args.tool,
      text: out.text.slice(0, 1200),
      isError: out.isError,
    };
    while (JSON.stringify(result).length > MAX_RESULT_JSON && result.text.length > 0) {
      result.text = result.text.slice(0, Math.floor(result.text.length * 0.8));
    }
    return result;
  },
});
