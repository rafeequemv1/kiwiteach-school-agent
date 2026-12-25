import type { ApprovalCard } from '@kiwiteach/shared';
import { describe, expect, it } from 'vitest';
import type { Msg } from '../messages';
import { changedTest, lastMadeTest } from './made-in-chat';
import type { CardState } from './use-approvals';

const answer = (key: string): Msg => ({
  key,
  role: 'assistant',
  content: '',
  stopped: false,
  meta: { steps: [], approvals: [{ key } as ApprovalCard], charts: [], files: [] },
});
const made = (testId: string): CardState => ({
  status: 'approved',
  result: { kind: 'class_test', testId, name: 'NEET paper', questionCount: 180 },
});

describe('the paper a reopened chat shows', () => {
  it('is the last test the chat made', () => {
    const messages = [answer('a'), answer('b'), answer('c')];
    const cards = { a: made('t1'), b: made('t2'), c: { status: 'cancelled' } as const };
    expect(lastMadeTest(messages, cards)).toBe('t2');
  });

  it('is the test the chat changed last, not one it deleted', () => {
    const change = (tool: 'edit_class_test' | 'delete_class_test', id: string | null) =>
      ({ kind: 'change', tool, name: 'NEET paper', count: 1, day: null, at: null, id }) as const;
    expect(changedTest(change('edit_class_test', 't1'))).toBe('t1');
    expect(changedTest(change('delete_class_test', null))).toBeNull();
    const cards = {
      a: made('t1'),
      b: made('t2'),
      c: { status: 'approved', result: change('edit_class_test', 't1') } as const,
    };
    expect(lastMadeTest([answer('a'), answer('b'), answer('c')], cards)).toBe('t1');
  });

  it('is nothing when no paper was made', () => {
    expect(lastMadeTest([answer('a')], { a: { status: 'approved', result: null } })).toBeNull();
    expect(lastMadeTest([], {})).toBeNull();
  });
});
