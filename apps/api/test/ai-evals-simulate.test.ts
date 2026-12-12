import { describe, expect, it } from 'vitest';
import { CASES } from '../evals/cases';
import { scoreCase } from '../evals/score';
import { fakeResult, MAX_STEPS, type StepFn, simulate } from '../evals/simulate';
import type { StepResult, WireTurn } from '../src/ai/tool-calls';

/** The eval runner's multi-step simulation, with a scripted model instead of Workers AI. */

const byId = (id: string) => {
  const c = CASES.find((x) => x.id === id);
  if (!c) throw new Error(id);
  return c;
};
const call = (name: string, args: Record<string, unknown> = {}): StepResult => ({
  text: '',
  toolCalls: [{ id: `c_${name}`, name, arguments: args }],
  usage: { inputTokens: 100, outputTokens: 10 },
});
const says = (text: string): StepResult => ({ text, toolCalls: [], usage: null });

function scripted(replies: StepResult[]) {
  const seen: { turns: WireTurn[]; tools: boolean }[] = [];
  const step: StepFn = async (turns, tools) => {
    seen.push({ turns: [...turns], tools });
    return replies[seen.length - 1] ?? says('done');
  };
  return { step, seen };
}

describe('eval simulation', () => {
  it('feeds the fixture, lets the model read more, and scores the final answer', async () => {
    const c = byId('bank-chapters');
    const { step, seen } = scripted([
      call('list_chapters', { query: 'physics' }),
      call('list_classes'),
      says('We have Ray Optics and Wave Optics.'),
    ]);
    const run = await simulate(c, step);
    expect(run.steps).toBe(3);
    expect(run.inputTokens).toBeGreaterThan(200);
    const last = seen[2]?.turns ?? [];
    // Structured calls ride along, so Responses-style models get function_call items.
    expect(
      last.some((t) => t.role === 'assistant' && t.toolCalls?.[0]?.name === 'list_classes'),
    ).toBe(true);
    expect(last.at(-1)?.content).toContain('tool_result name="list_classes"');
    expect(scoreCase(c, run).pass).toBe(true);
  });

  it('stops after a wrong first call and offers no tools on the last step', async () => {
    const c = byId('bank-chapters');
    const wrong = scripted([call('list_classes')]);
    const run = await simulate(c, wrong.step);
    expect(run.steps).toBe(1);
    expect(scoreCase(c, run).pass).toBe(false);

    const looping = scripted(Array.from({ length: MAX_STEPS }, () => call('list_chapters')));
    await simulate(c, looping.step);
    expect(looping.seen.map((s) => s.tools)).toEqual([true, true, true, true, true, false]);
  });

  it('answers write tools with an approval result, as the app does', () => {
    const c = byId('bank-chapters');
    expect(fakeResult(c, { id: 'x', name: 'create_class', arguments: {} })).toMatchObject({
      status: 'awaiting_approval',
    });
    expect(fakeResult(c, { id: 'x', name: 'list_chapters', arguments: {} })).toBe(c.fixture);
  });
});
