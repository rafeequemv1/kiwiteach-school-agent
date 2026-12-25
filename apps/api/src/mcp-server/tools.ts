import type { TenantDb } from '@kiwiteach/db';
import type { Role } from '@kiwiteach/shared';
import type { Context } from 'hono';
import { TOOLS } from '../ai/tools';
import type { ReadTool } from '../ai/tools/types';
import { requirePaid } from '../billing/paid';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { allowed, inSchool } from '../lib/tenant';
import { errorFields, log } from '../log';
import { limit } from '../middleware/rate-limit';
import { createPaper, getTestQuestions } from './paper-tools';
import type { McpTool } from './types';

/**
 * The tools KiwiTeach's MCP server offers: the School Agent's read tools, and
 * two of its own (paper-tools.ts): reading a paper in full and making a draft
 * paper. Every other change (exams, classes, editing, deleting) needs a teacher
 * to press Approve on a card inside KiwiTeach, which an outside app cannot
 * show, so none is offered here (decision 0033). make_chart draws from data read in the same chat answer, and
 * draft_questions_from_file works on files attached to a KiwiTeach chat (and
 * spends AI and saves a draft), so they are left out too. Any other read tool
 * added to the registry is offered automatically. Each call checks the membership and the tool's own
 * permission again (inSchool), so a role change applies at once.
 */

const LEFT_OUT = new Set(['make_chart', 'mcp_call', 'draft_questions_from_file']);

export const MCP_TOOLS: readonly McpTool[] = [
  ...TOOLS.filter((t): t is ReadTool => t.kind === 'read' && !LEFT_OUT.has(t.name)).map((t) => ({
    ...t,
    readOnly: true,
  })),
  getTestQuestions,
  createPaper,
];

const byName = new Map(MCP_TOOLS.map((t) => [t.name as string, t]));

/** The tools `role` (with any custom role) may use in the school. */
export async function toolsFor(c: Context<AppEnv>, role: Role): Promise<McpTool[]> {
  const out: McpTool[] = [];
  for (const tool of MCP_TOOLS) if (await allowed(c, role, tool.permission)) out.push(tool);
  return out;
}

/** The caller's role in the school, or 404 when they are no longer a member. */
export function roleIn(c: Context<AppEnv>, schoolId: string): Promise<Role> {
  return inSchool(c, schoolId, 'school.read', async (_db, role) => role);
}

export interface McpToolResult {
  content: { type: 'text'; text: string }[];
  isError?: boolean;
}

const MAX_TEXT = 60_000;

const errorResult = (message: string): McpToolResult => ({
  content: [{ type: 'text', text: message }],
  isError: true,
});

/** One line per call in the school's audit log; never the rows it read. */
async function audit(
  db: TenantDb,
  c: Context<AppEnv>,
  schoolId: string,
  name: string,
  ok: boolean,
) {
  try {
    await db.query
      .insertInto('audit_log')
      .values({
        school_id: schoolId,
        actor_id: c.var.user.id,
        action: `mcp.tool.${name}`,
        target: null,
        meta: JSON.stringify({ ok }),
        request_id: c.var.requestId,
      })
      .execute();
  } catch (err) {
    log('error', 'mcp tool audit failed', { ...errorFields(err), requestId: c.var.requestId });
  }
}

/** Runs one tool for an MCP client. Unknown or forbidden tools come back as tool errors. */
export async function callMcpTool(
  c: Context<AppEnv>,
  schoolId: string,
  name: string,
  input: unknown,
): Promise<McpToolResult> {
  const tool = byName.get(name);
  if (!tool) return errorResult(`Unknown tool: ${name}.`);
  const parsed = tool.args.safeParse(input ?? {});
  if (!parsed.success) {
    const issues = parsed.error.issues.slice(0, 4).map((i) => `${i.path.join('.')}: ${i.message}`);
    return errorResult(`Invalid arguments. ${issues.join('; ')}`);
  }
  try {
    // The plan is read on every call: when it ends, so does this.
    await inSchool(c, schoolId, 'ai.use', (db) => requirePaid(db, schoolId));
    if (!tool.readOnly && !(await limit(c.env.AI_LIMITER, `mcp-write:${c.var.user.id}`))) {
      return errorResult('Too many papers in a minute. Please wait a little and try again.');
    }
    return await inSchool(c, schoolId, tool.permission, async (db) => {
      try {
        const out = await tool.run(
          { db, env: c.env, schoolId, userId: c.var.user.id, datasets: new Map() },
          parsed.data,
        );
        await audit(db, c, schoolId, tool.name, true);
        const text = JSON.stringify(out.data ?? null);
        return { content: [{ type: 'text' as const, text: text.slice(0, MAX_TEXT) }] };
      } catch (err) {
        await audit(db, c, schoolId, tool.name, false);
        throw err;
      }
    });
  } catch (err) {
    if (err instanceof ApiError) {
      // No longer a member of the school: the token stops working.
      if (err.code === 'school_not_found') throw err;
      return errorResult(err.message);
    }
    log('error', 'mcp tool failed', {
      ...errorFields(err),
      tool: name,
      requestId: c.var.requestId,
    });
    return errorResult('The tool failed. Please try again.');
  }
}
