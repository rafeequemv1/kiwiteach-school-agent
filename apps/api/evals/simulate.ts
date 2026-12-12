import { WRITE_TOOLS } from '@kiwiteach/shared';
import { istNow, usesTools } from '../src/ai/intent';
import { buildTurns } from '../src/ai/prompt';
import { fenceResult, type StepResult, type ToolCall, type WireTurn } from '../src/ai/tool-calls';
import { CASES, type EvalCase, formatOf } from './cases';
import type { CaseRun } from './score';

/**
 * Runs one eval case the way the app's agent loop does (agent-loop.ts): up
 * to MAX_STEPS model steps, read tools answered with canned results, write
 * tools with the "awaiting approval" result the app gives, the last step
 * offered no tools. The step function is the only thing that touches a model.
 */

export const MAX_STEPS = 6;

export type StepFn = (turns: WireTurn[], tools: boolean) => Promise<StepResult>;

const WRITES: ReadonlySet<string> = new Set(WRITE_TOOLS);

const AWAITING = {
  status: 'awaiting_approval',
  note: 'Nothing is changed yet. The teacher sees an approval card and must press Approve.',
};

/** A canned result per read tool, taken from the cases' own fixtures. */
const CANNED: ReadonlyMap<string, unknown> = (() => {
  const map = new Map<string, unknown>();
  for (const c of CASES) {
    if (c.before && !map.has(c.before.tool)) map.set(c.before.tool, c.before.result);
    const only = c.tool?.length === 1 ? c.tool[0] : undefined;
    if (only && c.fixture !== undefined && !map.has(only)) map.set(only, c.fixture);
  }
  return map;
})();

/** What the simulated app answers a call with. The case's fixture wins for its expected tool. */
export function fakeResult(c: EvalCase, call: ToolCall): unknown {
  if (c.fixture !== undefined && c.tool?.includes(call.name as never)) return c.fixture;
  if (WRITES.has(call.name)) return AWAITING;
  return CANNED.get(call.name) ?? { results: [], more: false, note: 'Nothing matched.' };
}

export interface Simulated extends CaseRun {
  /** Model steps taken. */
  steps: number;
  /** Tokens across the steps (the model's own counts, else estimates). */
  inputTokens: number;
  outputTokens: number;
  /** Wall time of each model step, in ms. */
  stepMs: number[];
}

const estimate = (s: string) => Math.ceil(s.length / 4);

export async function simulate(c: EvalCase, step: StepFn): Promise<Simulated> {
  const format = formatOf(c);
  const routed = usesTools(c.prompt, format);
  const work: WireTurn[] = buildTurns([], c.prompt, null, undefined, format, {
    agentNow: routed ? istNow() : null,
  });
  if (c.before) {
    const call = { id: 'call_0', name: c.before.tool, arguments: c.before.args };
    work.push(
      {
        role: 'assistant',
        content: JSON.stringify([{ name: call.name, arguments: call.arguments }]),
        toolCalls: [call],
      },
      { role: 'tool', toolCallId: call.id, content: fenceResult(call.name, c.before.result) },
    );
  }
  const out: Simulated = {
    first: { text: '', toolCalls: [], usage: null },
    steps: 0,
    inputTokens: 0,
    outputTokens: 0,
    stepMs: [],
  };
  // Without tools offered (a plain question), the app streams one answer: one step.
  const limit = routed ? MAX_STEPS : 1;
  for (let n = 1; n <= limit; n++) {
    const tools = routed && n < limit;
    const started = Date.now();
    const result = await step(work, tools);
    out.stepMs.push(Date.now() - started);
    out.steps = n;
    out.inputTokens += result.usage?.inputTokens ?? estimate(work.map((t) => t.content).join(''));
    out.outputTokens +=
      result.usage?.outputTokens ?? estimate(result.text + JSON.stringify(result.toolCalls));
    if (n === 1) out.first = result;
    else out.second = result;
    if (result.toolCalls.length === 0) break;
    // The first call must be one the case expects before the run goes on (score.ts fails it otherwise).
    if (
      n === 1 &&
      !(c.tool && result.toolCalls[0] && c.tool.includes(result.toolCalls[0].name as never))
    )
      break;
    if (n === 1 && c.fixture === undefined) break;
    work.push({
      role: 'assistant',
      content: JSON.stringify(
        result.toolCalls.map((t) => ({ name: t.name, arguments: t.arguments })),
      ),
      toolCalls: result.toolCalls,
    });
    for (const call of result.toolCalls) {
      work.push({
        role: 'tool',
        toolCallId: call.id,
        content: fenceResult(call.name, fakeResult(c, call)),
      });
    }
  }
  return out;
}
