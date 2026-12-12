import { constraintOf, type TenantDb } from '@kiwiteach/db';
import type { ApprovalCard, MadeResult, ToolStep } from '@kiwiteach/shared';
import type { Context } from 'hono';
import type { AppEnv } from '../../env';
import { ApiError } from '../../errors';
import { allowed, inSchool } from '../../lib/tenant';
import { errorFields, log } from '../../log';
import { approvalKey, signApproval, verifyApproval } from '../approvals';
import { loadChat } from '../chat-db';
import type { ToolCall, ToolSpec } from '../tool-calls';
import { listChapters, searchQuestions } from './bank';
import { classSummary, listClasses, listStudents, studentSummary, topicAccuracy } from './people';
import { scheduleClassTestTool } from './schedule';
import { examCalendar, getClassTest, listClassTests, listOnlineExams } from './tests';
import type { AgentTool, WriteTool } from './types';
import { createClassTestTool, publishOnlineExamTool } from './write';

/** Every tool the agent may call. Each call checks its own permission through inSchool. */
export const TOOLS: readonly AgentTool[] = [
  listChapters,
  searchQuestions,
  listClassTests,
  getClassTest,
  listOnlineExams,
  examCalendar,
  listClasses,
  listStudents,
  classSummary,
  studentSummary,
  topicAccuracy,
  createClassTestTool,
  publishOnlineExamTool,
  scheduleClassTestTool,
];

export const TOOL_SPECS: ToolSpec[] = TOOLS.map((t) => ({
  name: t.name,
  description: t.description,
  parameters: t.parameters,
}));

const byName = new Map(TOOLS.map((t) => [t.name as string, t]));

export interface CallContext {
  c: Context<AppEnv>;
  schoolId: string;
  userId: string;
  chatId: string;
  /** This question's request id: an approval key is fixed per chat turn. */
  turnId: string;
  /** The chat's school database, for the audit log. */
  db: TenantDb;
}

export interface CallOutcome {
  step: ToolStep;
  /** What the model sees. */
  result: unknown;
  approval?: ApprovalCard;
}

/** One line per tool call in the school's audit log; never the rows it read. */
async function audit(
  db: TenantDb,
  ids: { schoolId: string; userId: string; requestId: string },
  name: string,
  meta: Record<string, unknown>,
  target: string | null = null,
) {
  try {
    await db.query
      .insertInto('audit_log')
      .values({
        school_id: ids.schoolId,
        actor_id: ids.userId,
        action: `ai.tool.${name}`,
        target,
        meta: JSON.stringify(meta),
        request_id: ids.requestId,
      })
      .execute();
  } catch (err) {
    log('error', 'ai tool audit failed', { ...errorFields(err), requestId: ids.requestId });
  }
}

/** Runs a read tool, or turns a write tool call into an approval card. */
export async function runToolCall(ctx: CallContext, call: ToolCall): Promise<CallOutcome> {
  const tool = byName.get(call.name);
  const started = Date.now();
  const step: ToolStep = {
    id: call.id,
    name: tool?.name ?? 'list_chapters',
    ok: false,
    count: null,
    detail: null,
  };
  const ids = { schoolId: ctx.schoolId, userId: ctx.userId, requestId: ctx.turnId };
  if (!tool) return { step, result: { error: 'unknown_tool' } };
  const parsed = tool.args.safeParse(call.arguments);
  if (!parsed.success) {
    const issues = parsed.error.issues.slice(0, 4).map((i) => `${i.path.join('.')}: ${i.message}`);
    await audit(ctx.db, ids, tool.name, { ok: false, error: 'invalid_arguments' });
    return { step, result: { error: 'invalid_arguments', issues } };
  }
  try {
    const out = await inSchool(ctx.c, ctx.schoolId, tool.permission, async (db) => {
      const env = { db, env: ctx.c.env, schoolId: ctx.schoolId, userId: ctx.userId };
      if (tool.kind === 'read')
        return { kind: 'read' as const, read: await tool.run(env, parsed.data) };
      return { kind: 'write' as const, write: await tool.propose(env, parsed.data) };
    });
    if (out.kind === 'read') {
      const { data, count = null, detail = null } = out.read;
      await audit(ctx.db, ids, tool.name, { ok: true, ms: Date.now() - started });
      return {
        step: { ...step, ok: true, count, detail: detail?.slice(0, 120) ?? null },
        result: data,
      };
    }
    const args = out.write.args as Record<string, unknown>;
    const name = tool.name as WriteTool['name'];
    const key = await approvalKey(ctx.chatId, ctx.turnId, name, args);
    const { token, expiresAt } = await signApproval(ctx.c.env.AUTH_SECRET, {
      userId: ctx.userId,
      schoolId: ctx.schoolId,
      chatId: ctx.chatId,
      tool: name,
      args,
      key,
    });
    await audit(ctx.db, ids, tool.name, { ok: true, approval: 'requested' });
    return {
      step: { ...step, ok: true, detail: out.write.card.name.slice(0, 120) },
      result: {
        status: 'awaiting_approval',
        note: 'Nothing is changed yet. The teacher sees an approval card and must press Approve.',
        summary: out.write.card,
      },
      approval: { ...out.write.card, token, key, tool: name, expiresAt },
    };
  } catch (err) {
    const code = err instanceof ApiError ? err.code : 'failed';
    if (!(err instanceof ApiError)) {
      log('error', 'ai tool failed', {
        ...errorFields(err),
        tool: tool.name,
        requestId: ctx.turnId,
      });
    }
    await audit(ctx.db, ids, tool.name, { ok: false, error: code });
    return {
      step,
      result: { error: code, message: err instanceof ApiError ? err.message : 'The tool failed.' },
    };
  }
}

/** Runs an approved card's change, once. */
export async function runApproval(
  c: Context<AppEnv>,
  schoolId: string,
  chatId: string,
  token: string,
): Promise<MadeResult> {
  const userId = c.var.user.id;
  const ids = { schoolId, userId, requestId: c.var.requestId };
  // Membership first: someone outside the school gets 404 whatever they send.
  return inSchool(c, schoolId, 'ai.use', async (db, role) => {
    const payload = await verifyApproval(c.env.AUTH_SECRET, token, { userId, schoolId, chatId });
    const tool = byName.get(payload.t);
    if (tool?.kind !== 'write') throw new ApiError(400, 'approval_invalid', 'Not valid.');
    if (!(await allowed(c, role, tool.permission))) {
      throw new ApiError(403, 'forbidden', 'Your role in this school cannot do that.');
    }
    const args = tool.args.parse(payload.a);
    if (!(await loadChat(db, userId, schoolId, chatId))) {
      throw new ApiError(404, 'chat_not_found', 'That chat no longer exists.');
    }
    try {
      await db.query
        .insertInto('ai_tool_approvals')
        .values({
          key: payload.k,
          chat_id: chatId,
          school_id: schoolId,
          user_id: userId,
          tool: tool.name,
        })
        .execute();
    } catch (err) {
      if (constraintOf(err)?.kind === 'unique') {
        throw new ApiError(409, 'approval_used', 'This was already approved.');
      }
      throw err;
    }
    const forget = () =>
      db.query
        .deleteFrom('ai_tool_approvals')
        .where('user_id', '=', userId)
        .where('key', '=', payload.k)
        .execute();
    let result: MadeResult;
    try {
      result = await tool.execute({ db, env: c.env, schoolId, userId }, args);
    } catch (err) {
      // Nothing was made: the card may be approved again once fixed.
      await forget();
      await audit(db, ids, tool.name, { ok: false, approval: 'approved' });
      throw err;
    }
    await db.query
      .updateTable('ai_tool_approvals')
      .set({ result: JSON.stringify(result) })
      .where('user_id', '=', userId)
      .where('key', '=', payload.k)
      .execute();
    const target = result.kind === 'online_exam' ? result.examId : result.testId;
    await audit(db, ids, tool.name, { ok: true, approval: 'approved' }, target);
    return result;
  });
}
