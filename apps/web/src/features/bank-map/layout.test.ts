import type { BankMapNode } from '@kiwiteach/shared';
import { describe, expect, it } from 'vitest';
import { branchIds, initialOpen, layoutMap, pillWidth, ROW_H } from './layout';

const mix = { easy: 0, medium: 0, hard: 0, other: 0 };
const leaf = (id: string): BankMapNode => ({
  id,
  kind: 'chapter',
  label: id,
  count: 1,
  mix,
  children: [],
});
const tree: BankMapNode = {
  id: 'root',
  kind: 'collection',
  label: 'Set',
  count: 3,
  mix,
  children: [
    {
      id: 's1',
      kind: 'subject',
      label: 'Physics',
      count: 2,
      mix,
      children: [leaf('a'), leaf('b')],
    },
    { id: 's2', kind: 'subject', label: 'Biology', count: 1, mix, children: [leaf('c')] },
  ],
};

describe('bank map layout', () => {
  it('shows only open branches, one row per leaf, parents centred', () => {
    const closed = layoutMap(tree, new Set(['root']), (n) => n.label);
    expect(closed.items.map((i) => i.node.id)).toEqual(['root', 's1', 's2']);
    expect(closed.height).toBe(2 * ROW_H);
    const all = layoutMap(tree, new Set(branchIds(tree)), (n) => n.label);
    expect(all.items.map((i) => i.node.id)).toEqual(['root', 's1', 'a', 'b', 's2', 'c']);
    const at = (id: string) => all.items.find((i) => i.node.id === id);
    expect(at('s1')?.y).toBe(((at('a')?.y ?? 0) + (at('b')?.y ?? 0)) / 2);
    expect(at('c')?.depth).toBe(2);
    expect(at('a')?.parent?.node.id).toBe('s1');
  });

  it('opens the collection and subjects first, and caps pill width', () => {
    expect([...initialOpen(tree)]).toEqual(['root', 's1', 's2']);
    expect(branchIds(tree)).toEqual(['root', 's1', 's2']);
    expect(pillWidth('x'.repeat(200), 99999)).toBe(200);
  });
});
