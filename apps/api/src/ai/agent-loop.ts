import { reserveAiSpend, type TenantDb } from '@kiwiteach/db';
import {
  type ApprovalCard,
  type ChartSpec,
  type ChatEvent,
  type ToolStep,
  WRITE_TOOLS,
} from '@kiwiteach/shared';
import { errorFields, log } from '../log';
import { settleSpend } from './budget';
import { type ChatModel, costMicros, estimateTokens, type Turn, type Usage } from './model';
import { isLate, runStreamedStep } from './step-stream';
import { fenceResult, type StepResult, type ToolSpec } from './tool-calls';
import { type CallContext, runToolCall, TOOL_SPECS } from './tools';
import { callKey, REPEAT_REFUSED } from './tools/failure';
import { stepHint } from './tools/hints';

const WRITE_NAMES = new Set<string>(WRITE_TOOLS);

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
  /** Text already sent as deltas (streamed steps). */
  streamed: string;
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
    streamed: '',
    refused: null,
  };
  const own = call.specs ?? TOOL_SPECS;
  const specs = call.mcp?.specs.length ? [...own, ...call.mcp.specs] : own;
  /** Calls that failed in this answer, and failed write calls per tool. */
  const failedCalls = new Set<string>();
  const writeFailures = new Map<string, number>();
  /** Set once the model repeats a failed call: the next step must answer. */
  let mustAnswer = false;
  /** Set once the model was asked to call the tool it only described. */
  let nudged = false;
  for (let n = 1; n <= MAX_STEPS; n++) {
    const tools = n < MAX_STEPS && !mustAnswer;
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
    const offered = tools ? specs : [];
    try {
      if (model.streamStep) {
        let writing = false;
        const streamed = await runStreamedStep(
          model.streamStep(work, offered, STEP_TOKENS),
          offered,
          {
            text: async (piece) => {
              if (!writing) {
                writing = true;
                await io.send({ type: 'status', stage: 'writing', tool: null });
              }
              out.streamed += piece;
              await io.send({ type: 'delta', text: piece });
            },
            reset: async () => {
              writing = false;
              out.streamed = '';
              await io.send({ type: 'reset' });
              await io.send({ type: 'status', stage: 'thinking', tool: null });
            },
            gone: io.gone,
            deadline: io.deadline,
          },
        );
        step = streamed.step;
        if (streamed.stopped) out.stopped = true;
      } else {
        step = await beforeDeadline(model.step(work, offered, STEP_TOKENS), io.deadline);
      }
    } catch (err) {
      await settleSpend(budget.db, month, estimate, 0, budget.requestId);
      if (err instanceof Timeout || isLate(err)) {
        out.stopped = true;
      } else {
        out.failed = true;
        // Part of the answer was already shown: keep it, marked as cut short.
        if (out.streamed) out.stopped = true;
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

    if (
      step.toolCalls.length === 0 &&
      tools &&
      !nudged &&
      !out.stopped &&
      out.steps.length === 0 &&
      promisesTool(step.text)
    ) {
      // It said it would use a tool but did not call one: ask once for the call itself.
      nudged = true;
      out.streamed = '';
      await io.send({ type: 'reset' });
      work.push({ role: 'assistant', content: step.text });
      work.push({ role: 'user', content: CALL_NOW });
      continue;
    }
    if (step.toolCalls.length === 0 || out.stopped) {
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
      const key = callKey(c.name, c.arguments);
      if (failedCalls.has(key)) {
        // The same call failed already: do not run it again; the model must answer.
        mustAnswer = true;
        work.push({ role: 'tool', toolCallId: c.id, content: fenceResult(c.name, REPEAT_REFUSED) });
        continue;
      }
      await io.send({
        type: 'step',
        running: true,
        step: { id, name, ok: true, count: null, detail: null },
        hint: stepHint(name, c.arguments),
      });
      await io.send({ type: 'status', stage: 'tool', tool: name });
      const result = await runToolCall(call, { ...c, id });
      const shown = { ...result.step, id };
      out.steps.push(shown);
      await io.send({ type: 'step_done', step: shown });
      if (result.approval && !out.approvals.some((a) => a.key === result.approval?.key)) {
        out.approvals.push(result.approval);
        await io.send({ type: 'approval', approval: result.approval });
      }
      if (result.chart && out.charts.length < MAX_CHARTS) {
        out.charts.push(result.chart);
        await io.send({ type: 'chart', chart: result.chart });
      }
      if (!shown.ok) {
        failedCalls.add(key);
        if (WRITE_NAMES.has(name)) {
          const times = (writeFailures.get(name) ?? 0) + 1;
          writeFailures.set(name, times);
          // A write that keeps failing with new guesses: stop and tell the teacher.
          if (times >= 3) mustAnswer = true;
        }
      }
      work.push({ role: 'tool', toolCallId: c.id, content: fenceResult(c.name, result.result) });
    }
    if (out.stopped || io.gone()) {
      out.stopped = true;
      break;
    }
  }
  // A model that cannot stream a step: its answer is sent in pieces at the end.
  if (out.text && !model.streamStep) {
    await io.send({ type: 'status', stage: 'writing', tool: null });
    for (let i = 0; i < out.text.length; i += DELTA_CHARS) {
      await io.send({ type: 'delta', text: out.text.slice(i, i + DELTA_CHARS) });
    }
  } else if (model.streamStep) {
    // What the teacher saw is what is kept.
    out.text = out.streamed;
  }
  return out;
}

const CALL_NOW =
  'You described using a tool but did not call it, so nothing happened. Call the tool now, in this reply, with sensible defaults; do not describe it or ask again.';

/** "I'll use the list_chapters tool…", "Let me create the test…", "Let's get started!" with no call. */
export function promisesTool(text: string): boolean {
  return (
    /\b(list_chapters|create_class_test|publish_online_exam|list_class_tests)\b/.test(text) ||
    /\b(I'?ll|I will|let me|I am going to|I'm going to)\s+(now\s+)?(use|call|run|create|make|build|generate|prepare|find|fetch|look up|search)\b/i.test(
      text,
    ) ||
    /\blet'?s get started\b/i.test(text)
  );
}
