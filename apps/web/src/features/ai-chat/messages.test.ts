import { describe, expect, it } from 'vitest';
import { type LocalMsg, type Msg, nextPlace, visibleMessages } from './messages';

const saved = (id: number, role: Msg['role'], content: string): Msg => ({
  key: `s${id}`,
  role,
  content,
  stopped: false,
});
const local = (at: number, role: Msg['role'], content: string): LocalMsg => ({
  key: `l${at}`,
  role,
  content,
  stopped: false,
  at,
});

describe('chat messages', () => {
  it('shows a new chat from its local messages alone', () => {
    const l = [local(0, 'user', 'Q'), local(1, 'assistant', 'A')];
    expect(visibleMessages([], l).map((m) => m.content)).toEqual(['Q', 'A']);
  });

  it('drops a local pair once the refetched history has it', () => {
    const before = [saved(1, 'user', 'Q0'), saved(2, 'assistant', 'A0')];
    const l = [local(2, 'user', 'Q1'), local(3, 'assistant', 'A1')];
    expect(visibleMessages(before, l).map((m) => m.key)).toEqual(['s1', 's2', 'l2', 'l3']);
    const after = [...before, saved(3, 'user', 'Q1'), saved(4, 'assistant', 'A1')];
    expect(visibleMessages(after, l).map((m) => m.key)).toEqual(['s1', 's2', 's3', 's4']);
  });

  it('keeps the answer while only the question is saved', () => {
    const history = [saved(1, 'user', 'Q1')];
    const l = [local(0, 'user', 'Q1'), local(1, 'assistant', 'A1')];
    expect(visibleMessages(history, l).map((m) => m.key)).toEqual(['s1', 'l1']);
  });

  it('places the next message after history and pending ones', () => {
    const history = [saved(1, 'user', 'Q0'), saved(2, 'assistant', 'A0')];
    expect(nextPlace(history, [])).toBe(2);
    expect(nextPlace(history, [local(2, 'user', 'Q1'), local(3, 'assistant', 'A1')])).toBe(4);
    expect(nextPlace(history, [local(0, 'user', 'old')])).toBe(2);
  });
});
