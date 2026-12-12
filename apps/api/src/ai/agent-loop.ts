import { reserveAiSpend, type TenantDb } from '@kiwiteach/db';
import type { ApprovalCard, ChartSpec, ChatEvent, ToolStep } from '@kiwiteach/shared';
import { errorFields, log } from '../log';
import { settleSpend } from './budget';
import { type ChatModel, costMicros, estimateTokens, type Turn, type Usage } from './model';
import { fenceResult, type StepResult, type ToolSpec } from './tool-calls';
import { type CallContext, runToolCall, TOOL_SPECS } from './tools';

/**
 * The agent loop (decision 0015): the model either answers or calls tools; read
 * tools run at once, write tools become approval cards; results go back to
 * the model fenced as data. At most MAX_STEPS model calls, each reserved and
 * settled against the school's and the platform's AI budget; the last one is
 * offered no tools, so the loop always ends with an answer.
 */

export const MAX_STEPS = 6;
/** Longest model output per step, in tokens; also what each step reserves. */
export const STEP_TOKENS = 2000;
const MAX_STEPS_SHOWN = 24;
const MAX_CHARTS = 3;
const DELTA_CHARS = 24;

const TOOLS_CHARS = JSON.stringify(TOOL_SPECS).length;

/** Worst-case cost of one step: the turns (and tools: all, these, or none) in, STEP_TOKENS out. */
export function stepEstimate(modelId: string, turns: Turn[], tools: boolean | ToolSpec[]): number {
  const toolChars = Array.isArray(tools) ? JSON.stringify(tools).length : tools ? TOOLS_CHARS : 0;
  const chars = turns.reduce((n, t) => n + t.content.length, 0) + toolChars;
  return costMicros(modelId, {
    inputTokens: Math.ceil(chars / 4),
    outputTokens: STEP_TOKENS,
  });
}

export interface LoopIo {
  send(e: ChatEvent): Promise<void>;
  /** The teacher pressed Stop or left. */
  gone(): boolean;
  deadline: number;
}

export interface LoopBudget {
  db: TenantDb;
  /** The month the first step was reserved against, and its estimate. */
  month: string;
  firstEstimate: number;
  platformLimitMicros: number;
  requestId: string;
}

export interface LoopResult {
  text: string;
  steps: ToolStep[];
  approvals: ApprovalCard[];
  charts: ChartSpec[];
  usage: Usage;
  cost: number;
  stopped: boolean;
  failed: boolean;
  /** Why the loop could not go on: a budget limit reached between steps. */
  refused: { code: string; message: string } | null;
}

class Timeout extends Error {}

function beforeDeadline<T>(work: Promise<T>, deadline: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Timeout()), Math.max(0, deadline - Date.now()));
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

export async function runAgentLoop(
  turns: Turn[],
  model: ChatModel,
  budget: LoopBudget,
  call: CallContext,
  io: LoopIo,
): Promise<LoopResult> {
  const work = [...turns];
  const out: LoopResult = {
    text: '',
    steps: [],
    approvals: [],
    charts: [],
    usage: { inputTokens: 0, outputTokens: 0 },
    cost: 0,
    stopped: false,
    failed: false,
    refused: null,
  };
  const specs = call.mcp?.specs.length ? [...TOOL_SPECS, ...call.mcp.specs] : TOOL_SPECS;
  for (let n = 1; n <= MAX_STEPS; n++) {
    const tools = n < MAX_STEPS;
    let estimate = budget.firstEstimate;
    let month = budget.month;
    if (n > 1) {
      estimate = stepEstimate(model.id, work, tools ? specs : false);
      const r = await reserveAiSpend(budget.db, estimate, budget.platformLimitMicros);
      if (!('month' in r)) {
        out.refused =
          r.refused === 'platform'
            ? { code: 'ai_platform_limit', message: 'The assistant is busy for everyone now.' }
            : { code: 'ai_budget_exhausted', message: "Your school's AI allowance is used up." };
        break;
      }
      month = r.month;
    }
    await io.send({ type: 'status', stage: 'thinking', tool: null });
    let step: StepResult;
    try {
      step = await beforeDeadline(model.step(work, tools ? specs : [], STEP_TOKENS), io.deadline);
    } catch (err) {
      await settleSpend(budget.db, month, estimate, 0, budget.requestId);
      if (err instanceof Timeout) {
        out.stopped = true;
      } else {
        out.failed = true;
        log('error', 'ai agent step failed', {
          ...errorFields(err),
          model: model.id,
          requestId: budget.requestId,
        });
      }
      break;
    }
    const used = step.usage ?? {
      inputTokens: estimateTokens(work.map((t) => t.content).join('')),
      outputTokens: estimateTokens(step.text + JSON.stringify(step.toolCalls)),
    };
    const cost = costMicros(model.id, used);
    await settleSpend(budget.db, month, estimate, cost, budget.requestId);
    out.usage.inputTokens += used.inputTokens;
    out.usage.outputTokens += used.outputTokens;
    out.cost += cost;

    if (step.toolCalls.length === 0) {
      out.text = step.text;
      break;
    }
    work.push({
      role: 'assistant',
      content: JSON.stringify(
        step.toolCalls.map((c) => ({ name: c.name, arguments: c.arguments })),
      ),
      toolCalls: step.toolCalls,
    });
    for (const c of step.toolCalls) {
      if (io.gone() || Date.now() > io.deadline || out.steps.length >= MAX_STEPS_SHOWN) {
        out.stopped = true;
        break;
      }
      const id = `s${out.steps.length + 1}`;
      // parseStep keeps only calls to tools that exist; an MCP tool shows as mcp_call.
      const name = (call.mcp?.byName.has(c.name) ? 'mcp_call' : c.name) as ToolStep['name'];
      await io.send({ type: 'status', stage: 'tool', tool: name });
      await io.send({
        type: 'step',
        running: true,
        step: { id, name, ok: true, count: null, detail: null },
      });
      const result = await runToolCall(call, { ...c, id });
      const shown = { ...result.step, id };
      out.steps.push(shown);
      await io.send({ type: 'step', running: false, step: shown });
      if (result.approval && !out.approvals.some((a) => a.key === result.approval?.key)) {
        out.approvals.push(result.approval);
        await io.send({ type: 'approval', approval: result.approval });
      }
      if (result.chart && out.charts.length < MAX_CHARTS) {
        out.charts.push(result.chart);
        await io.send({ type: 'chart', chart: result.chart });
      }
      work.push({ role: 'tool', toolCallId: c.id, content: fenceResult(c.name, result.result) });
    }
    if (out.stopped || io.gone()) {
      out.stopped = true;
      break;
    }
  }
  if (out.text) {
    await io.send({ type: 'status', stage: 'writing', tool: null });
    for (let i = 0; i < out.text.length; i += DELTA_CHARS) {
      await io.send({ type: 'delta', text: out.text.slice(i, i + DELTA_CHARS) });
    }
  }
  return out;
}
