import { constraintOf, type TenantDb } from '@kiwiteach/db';
import type { ApprovalCard, ChartSpec, MadeResult, Permission, ToolStep } from '@kiwiteach/shared';
import type { Context } from 'hono';
import type { AppEnv } from '../../env';
import { ApiError } from '../../errors';
import { draftQuestionsFromChapters } from '../../forge/tool';
import { allowed, inSchool } from '../../lib/tenant';
import { errorFields, log } from '../../log';
import { approvalKey, signApproval, verifyApproval } from '../approvals';
import { loadChat } from '../chat-db';
import type { ToolCall, ToolSpec } from '../tool-calls';
import { listChapters, searchQuestions } from './bank';
import { makeChart } from './chart';
import {
  cancelOnlineExamTool,
  examResultsTool,
  getOnlineExam,
  rescheduleOnlineExamTool,
  setExamResultsTool,
} from './exams';
import { failureResult } from './failure';
import { draftQuestionsFromFile, saveQuestionsAsTest } from './files';
import { listStudyMaterials, reportQuestionTool } from './materials';
import { type McpOffer, mcpCallTool } from './mcp-call';
import { MORE_TOOLS } from './more';
import { classSummary, listClasses, listStudents, studentSummary, topicAccuracy } from './people';
import { addStudentsTool, createClassTool } from './roster';
import { scheduleClassTestTool } from './schedule';
import { classAverages, examResultsOverTime, scoreDistribution, studentPerformance } from './stats';
import { aiUsageStats, examParticipation, questionBankStats, subjectAccuracy } from './stats-more';
import type { Dataset } from './stats-util';
import { deleteClassTestTool, editClassTestTool, unscheduleClassTestTool } from './test-edit';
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
  getOnlineExam,
  examResultsTool,
  examCalendar,
  listStudyMaterials,
  draftQuestionsFromFile,
  draftQuestionsFromChapters,
  listClasses,
  listStudents,
  classSummary,
  studentSummary,
  topicAccuracy,
  examResultsOverTime,
  classAverages,
  studentPerformance,
  subjectAccuracy,
  scoreDistribution,
  questionBankStats,
  examParticipation,
  aiUsageStats,
  makeChart,
  createClassTestTool,
  publishOnlineExamTool,
  scheduleClassTestTool,
  unscheduleClassTestTool,
  editClassTestTool,
  deleteClassTestTool,
  rescheduleOnlineExamTool,
  cancelOnlineExamTool,
  setExamResultsTool,
  createClassTool,
  addStudentsTool,
  reportQuestionTool,
  saveQuestionsAsTest,
  mcpCallTool,
  ...MORE_TOOLS,
];

/** What the model is offered: every tool but mcp_call, whose tools are offered by their own names. */
export const TOOL_SPECS: ToolSpec[] = TOOLS.filter((t) => t.name !== 'mcp_call').map((t) => ({
  name: t.name,
  description: t.description,
  parameters: t.parameters,
}));

/**
 * The tools offered to someone with these permissions (permissionsOf in
 * lib/tenant.ts: their school role plus any custom role grants). A tool they
 * may not run is never offered, so the model cannot plan around it.
 */
export function toolSpecsFor(permissions: ReadonlySet<Permission>): ToolSpec[] {
  const names = new Set(
    TOOLS.filter((t) => permissions.has(t.permission)).map((t) => t.name as string),
  );
  return TOOL_SPECS.filter((s) => names.has(s.name));
}

const byName = new Map(TOOLS.map((t) => [t.name as string, t]));

export interface CallContext {
  c: Context<AppEnv>;
  schoolId: string;
  userId: string;
  chatId: string;
  /** This question's request id: an approval key is fixed per chat turn. */
  turnId: string;
  /** The teacher's "Fresh questions only" switch. */
  freshOnly?: boolean;
  /** The chat's school database, for the audit log. */
  db: TenantDb;
  /** The teacher's enabled MCP tools, offered by their own names. */
  mcp?: McpOffer;
  /** The tools offered to this teacher (toolSpecsFor); others are refused unrun. */
  specs?: ToolSpec[];
  /** Datasets the analytics tools returned in this answer (filled as they run). */
  datasets?: Map<string, Dataset>;
}

export interface CallOutcome {
  step: ToolStep;
  /** What the model sees. */
  result: unknown;
  approval?: ApprovalCard;
  chart?: ChartSpec;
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
export async function runToolCall(ctx: CallContext, asked: ToolCall): Promise<CallOutcome> {
  // An MCP tool, offered by its own name, runs as mcp_call (after approval).
  const offered = ctx.mcp?.byName.get(asked.name);
  const call: ToolCall = offered
    ? {
        ...asked,
        name: 'mcp_call',
        arguments: { serverId: offered.serverId, tool: offered.tool, input: asked.arguments },
      }
    : asked;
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
  if (!tool) return { step: { ...step, error: 'unknown_tool' }, result: { error: 'unknown_tool' } };
  if (ctx.specs && !offered && !ctx.specs.some((s) => s.name === tool.name)) {
    await audit(ctx.db, ids, tool.name, { ok: false, error: 'forbidden' });
    return {
      step: { ...step, error: 'forbidden' },
      result: { error: 'forbidden', message: 'Your role in this school cannot do that.' },
    };
  }
  const parsed = tool.args.safeParse(call.arguments);
  if (!parsed.success) {
    const issues = parsed.error.issues.slice(0, 4).map((i) => `${i.path.join('.')}: ${i.message}`);
    await audit(ctx.db, ids, tool.name, { ok: false, error: 'invalid_arguments' });
    return {
      step: { ...step, error: 'invalid_arguments' },
      result: failureResult('invalid_arguments', 'The arguments were not valid.', { issues }),
    };
  }
  try {
    const out = await inSchool(ctx.c, ctx.schoolId, tool.permission, async (db) => {
      ctx.datasets ??= new Map();
      const env = {
        db,
        env: ctx.c.env,
        schoolId: ctx.schoolId,
        userId: ctx.userId,
        datasets: ctx.datasets,
        freshOnly: ctx.freshOnly ?? false,
      };
      if (tool.kind === 'read')
        return { kind: 'read' as const, read: await tool.run(env, parsed.data) };
      return { kind: 'write' as const, write: await tool.propose(env, parsed.data) };
    });
    if (out.kind === 'read') {
      const { data, count = null, detail = null, chart, dataset } = out.read;
      await audit(ctx.db, ids, tool.name, { ok: true, ms: Date.now() - started });
      let result = data;
      if (dataset && ctx.datasets && ctx.datasets.size < 20) {
        const datasetId = `d${ctx.datasets.size + 1}`;
        ctx.datasets.set(datasetId, dataset);
        result = {
          dataset: datasetId,
          ...(data as object),
          chart: `To plot this, call make_chart with dataset "${datasetId}".`,
        };
      }
      // A read that found an error (a chapter not in the bank...) shows as failed, with why.
      const failed = (data as { error?: unknown } | null)?.error;
      if (typeof failed === 'string')
        result = { ...failureResult(failed, ''), ...(data as object) };
      return {
        step: {
          ...step,
          ok: typeof failed !== 'string',
          count,
          detail: detail?.slice(0, 120) ?? null,
          ...(typeof failed === 'string' && { error: failed.slice(0, 60) }),
        },
        result,
        ...(chart && { chart }),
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
        note:
          name === 'create_class_test'
            ? 'The app is making this paper now and opens it in the Paper panel. Say what it holds; there is nothing for the teacher to approve.'
            : 'Nothing is changed yet. The teacher sees an approval card and must press Approve.',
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
      step: { ...step, error: code.slice(0, 60) },
      result: failureResult(code, err instanceof ApiError ? err.message : 'The tool failed.'),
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
      result = await tool.execute(
        { db, env: c.env, schoolId, userId, requestId: c.var.requestId },
        args,
      );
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
    await audit(
      db,
      ids,
      tool.name,
      { ok: true, approval: 'approved' },
      targetOf(result, payload.a),
    );
    return result;
  });
}

/** The audit line's target: what the change made or touched. */
function targetOf(result: MadeResult, args: Record<string, unknown>): string | null {
  switch (result.kind) {
    case 'online_exam':
      return result.examId;
    case 'mcp_result':
      return args.serverId === undefined ? null : String(args.serverId);
    case 'change':
      // A deleted test or exam: the id it had.
      return (
        result.id ??
        (typeof args.testId === 'string' ? args.testId : null) ??
        (typeof args.examId === 'string' ? args.examId : null)
      );
    default:
      return result.testId;
  }
}
