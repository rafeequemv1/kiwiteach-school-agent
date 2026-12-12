import type { ToolStep } from '@kiwiteach/shared';
import { describe, expect, it } from 'vitest';
import { stepLabel, stepStatus, withStep } from './tool-trace';

const step = (over: Partial<ToolStep> = {}): ToolStep => ({
  id: 's1',
  name: 'create_class_test',
  ok: true,
  count: null,
  detail: null,
  ...over,
});

describe('live tool steps', () => {
  it('adds a running step with its hint, then marks it done', () => {
    let shown = withStep([], {
      type: 'step',
      step: step(),
      running: true,
      hint: { count: 10, detail: 'Unit 1' },
    });
    expect(stepLabel(shown[0] ?? { step: step(), running: true })).toBe('Picking 10 questions');
    expect(stepStatus({ type: 'status', stage: 'tool', tool: 'create_class_test' }, shown)).toBe(
      'Picking 10 questions…',
    );
    shown = withStep(shown, { type: 'step_done', step: step({ detail: 'Unit 1' }) });
    expect(shown).toHaveLength(1);
    expect(shown[0]?.running).toBe(false);
    expect(stepLabel(shown[0] ?? { step: step(), running: false })).toBe(
      'Preparing the class test',
    );
  });

  it('understands an older server ending a step with a step event', () => {
    const shown = withStep(withStep([], { type: 'step', step: step(), running: true }), {
      type: 'step',
      step: step({ ok: false }),
      running: false,
    });
    expect(shown).toEqual([{ step: step({ ok: false }), running: false, hint: undefined }]);
  });
});
