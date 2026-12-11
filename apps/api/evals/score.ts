import { wantsTools } from '../src/ai/intent';
import type { StepResult } from '../src/ai/tool-calls';
import type { EvalCase } from './cases';

/** Scoring for the agent evals: pure, so it is unit-tested (test/ai-evals.test.ts). */

export interface CaseRun {
  /** The model's first step (with tools when the router offers them). */
  first: StepResult;
  /** The step after the fixture, if the case has one and the first call allowed it. */
  second?: StepResult;
}

export interface CaseScore {
  id: string;
  pass: boolean;
  reasons: string[];
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** True when the arguments hold `key` with this value anywhere (strings: contained, any case). */
export function hasArg(args: Record<string, unknown>, key: string, value: string | number) {
  const json = JSON.stringify(args);
  const pattern =
    typeof value === 'number'
      ? new RegExp(`"${escape(key)}":"?${value}"?[,}\\]]`)
      : new RegExp(`"${escape(key)}":"[^"]*${escape(value)}[^"]*"`, 'i');
  return pattern.test(json);
}

export const hasTable = (text: string) => /^\s*\|.*\|\s*$/m.test(text) && /\|\s*:?-{3,}/.test(text);

export function scoreCase(c: EvalCase, run: CaseRun): CaseScore {
  const reasons: string[] = [];
  const routed = wantsTools(c.prompt);
  if (c.tool !== null && !routed) reasons.push('router: tools not offered');
  if (c.tool === null && routed) reasons.push('router: tools offered for a plain question');

  const call = run.first.toolCalls[0];
  if (c.tool === null) {
    if (call) reasons.push(`called ${call.name}, expected no tool`);
  } else if (!call) {
    reasons.push(`no tool call, expected ${c.tool.join(' or ')}`);
  } else if (!c.tool.includes(call.name as never)) {
    reasons.push(`called ${call.name}, expected ${c.tool.join(' or ')}`);
  } else {
    for (const [key, value] of Object.entries(c.args ?? {})) {
      if (!hasArg(call.arguments, key, value)) reasons.push(`argument ${key} should be ${value}`);
    }
  }

  if (c.answer) {
    let text: string | null = null;
    if (c.fixture !== undefined) {
      if (run.second?.toolCalls.length) {
        reasons.push(`called ${run.second.toolCalls[0]?.name} instead of answering`);
      } else if (run.second) {
        text = run.second.text;
      }
    } else if (c.tool === null) {
      text = run.first.text;
    }
    if (text !== null) {
      if (!text.trim()) reasons.push('empty answer');
      if (c.answer.table && !hasTable(text)) reasons.push('no table');
      for (const s of c.answer.includes ?? []) {
        if (!text.toLowerCase().includes(s.toLowerCase())) reasons.push(`missing "${s}"`);
      }
      for (const r of c.answer.excludes ?? []) {
        if (r.test(text)) reasons.push(`should not match ${r}`);
      }
    }
  }
  return { id: c.id, pass: reasons.length === 0, reasons };
}

/** Pass rate and the failures, for the report. */
export function summarise(scores: CaseScore[]) {
  const passed = scores.filter((s) => s.pass).length;
  return {
    passed,
    total: scores.length,
    rate: scores.length ? passed / scores.length : 0,
    failures: scores.filter((s) => !s.pass),
  };
}
