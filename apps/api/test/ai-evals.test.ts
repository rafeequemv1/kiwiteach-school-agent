import { AgentToolName } from '@kiwiteach/shared';
import { describe, expect, it } from 'vitest';
import { CASES, type EvalCase } from '../evals/cases';
import { fenceItems, hasArg, hasTable, scoreCase, summarise } from '../evals/score';
import type { StepResult } from '../src/ai/tool-calls';

/** The eval harness's scoring (the evals themselves need Workers AI; see evals/run.ts). */

const calls = (name: string, args: Record<string, unknown> = {}): StepResult => ({
  text: '',
  toolCalls: [{ id: 'c1', name, arguments: args }],
  usage: null,
});
const says = (text: string): StepResult => ({ text, toolCalls: [], usage: null });
const byId = (id: string) => CASES.find((c) => c.id === id) as EvalCase;

describe('eval cases', () => {
  it('has about 25 well-formed cases with real tool names and unique ids', () => {
    expect(CASES.length).toBeGreaterThanOrEqual(24);
    expect(new Set(CASES.map((c) => c.id)).size).toBe(CASES.length);
    for (const c of CASES) {
      for (const t of c.tool ?? []) expect(AgentToolName.safeParse(t).success, c.id).toBe(true);
    }
    expect(
      CASES.filter((c) => /\b(ka|kitne|kaun|samjhao|bana do)\b/.test(c.prompt)).length,
    ).toBeGreaterThanOrEqual(3);
  });

  it('routes every case the way it expects', () => {
    // The router is part of what is scored: a case whose first step is right
    // but which the router would not send to the tools still fails.
    for (const c of CASES) {
      const first = c.tool ? calls(c.tool[0] ?? '') : says('Answer (A) the answer is here');
      const reasons = scoreCase(c, { first }).reasons.filter((r) => r.startsWith('router'));
      expect(reasons, c.id).toEqual([]);
    }
  });
});

describe('scoreCase', () => {
  it('passes the expected tool with the expected arguments', () => {
    const c = byId('make-test');
    expect(scoreCase(c, { first: calls('list_chapters', { query: 'Ray Optics' }) })).toEqual({
      id: 'make-test',
      pass: true,
      reasons: [],
    });
    expect(scoreCase(c, { first: calls('list_chapters', { query: 'cells' }) }).reasons).toEqual([
      'argument query should be optics',
    ]);
    expect(scoreCase(c, { first: calls('list_classes') }).reasons[0]).toMatch(
      /^called list_classes/,
    );
    expect(scoreCase(c, { first: says('Sure!') }).reasons[0]).toMatch(/^no tool call/);
  });

  it('scores "plot class averages for the last 5 tests": a data tool, then the chart', () => {
    const data = byId('plot-class-averages');
    expect(scoreCase(data, { first: calls('class_averages', { lastTests: 5 }) }).pass).toBe(true);
    expect(scoreCase(data, { first: calls('make_chart', { dataset: 'd1' }) }).pass).toBe(false);
    const chart = byId('plot-class-averages-chart');
    expect(scoreCase(chart, { first: calls('make_chart', { dataset: 'd1' }) }).pass).toBe(true);
    expect(scoreCase(chart, { first: says('Here is a chart: ▇▇▇') }).pass).toBe(false);
  });

  it('fails a plain question that calls a tool', () => {
    const c = byId('explain');
    expect(scoreCase(c, { first: calls('list_chapters') }).pass).toBe(false);
    expect(scoreCase(c, { first: says('Light bends…') }).pass).toBe(true);
  });

  it('checks the answer after a fixture: table, words, and no further tool call', () => {
    const c = byId('classes');
    const first = calls('list_classes');
    const table = '| Class | Students |\n| --- | --- |\n| 9 B | 42 |';
    expect(scoreCase(c, { first, second: says(table) }).pass).toBe(true);
    expect(scoreCase(c, { first, second: says('9 B has 42 students.') }).reasons).toEqual([
      'no table',
    ]);
    expect(scoreCase(c, { first, second: calls('list_students') }).reasons[0]).toMatch(
      /instead of answering/,
    );
    const card = byId('make-test-card');
    const made = scoreCase(card, {
      first: calls('create_class_test', { chapters: [{ chapterId: 'x', count: 15 }] }),
      second: says('The test has been created.'),
    });
    expect(made.reasons).toContain('missing "approve"');
    expect(made.reasons.some((r) => r.startsWith('should not match'))).toBe(true);
  });

  it('matches arguments loosely and finds tables', () => {
    expect(hasArg({ chapters: [{ count: 15 }] }, 'count', 15)).toBe(true);
    expect(hasArg({ chapters: [{ count: '15' }] }, 'count', 15)).toBe(true);
    expect(hasArg({ count: 150 }, 'count', 15)).toBe(false);
    expect(hasArg({ query: 'Chemical BONDING' }, 'query', 'bonding')).toBe(true);
    expect(hasTable('| a | b |\n|---|---|\n| 1 | 2 |')).toBe(true);
    expect(hasTable('a | b')).toBe(false);
  });

  it('summarises a run', () => {
    const s = summarise([
      { id: 'a', pass: true, reasons: [] },
      { id: 'b', pass: false, reasons: ['x'] },
    ]);
    expect(s).toMatchObject({ passed: 1, total: 2, rate: 0.5 });
    expect(s.failures.map((f) => f.id)).toEqual(['b']);
  });

  it('counts the items of the drawn skill blocks', () => {
    const cards = '```flashcards\n# T\nQ: a\nA: b\n\nQ: c\nA: d\n```';
    expect(fenceItems(cards, 'flashcards')).toBe(2);
    expect(
      fenceItems(
        '```lessonplan\n## Activities\n- 5 min | Warm-up | x\n- 30 min | Main | y',
        'lessonplan',
      ),
    ).toBe(2);
    expect(fenceItems('```descriptive\n1. [2] Why?\nAnswer: x\n2. [5] How?', 'descriptive')).toBe(
      2,
    );
    expect(fenceItems('no block', 'flashcards')).toBeNull();
    const c = byId('flashcards');
    expect(scoreCase(c, { first: says('Here.') }).reasons).toEqual(['no flashcards block']);
    expect(scoreCase(c, { first: says(cards) }).reasons).toEqual(['flashcards block has 2 items']);
    // A drawn format is never offered tools, even for words like "test" or "bana do".
    expect(scoreCase(byId('descriptive-hinglish'), { first: says('x') }).reasons).not.toContain(
      'router: tools offered for a plain question',
    );
  });
});
