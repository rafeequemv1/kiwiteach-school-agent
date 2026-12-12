import type { BankMapNode } from '@kiwiteach/shared';

/**
 * Lays the mind map out left to right, as the old app's canvas did: one
 * column per level, each leaf on its own row, a parent centred on its
 * children. Only open branches show their children.
 */

export const ROW_H = 40;
export const COL_W = 236;
export const PILL_H = 28;
const MAX_W = 200;

export interface Placed {
  node: BankMapNode;
  depth: number;
  x: number;
  /** Centre line of the pill. */
  y: number;
  w: number;
  parent: Placed | null;
  open: boolean;
}

/** Roughly how wide a pill must be for its label and count. */
export function pillWidth(label: string, count: number): number {
  const chars = Math.min(label.length, 26) + String(count).length + 2;
  return Math.min(MAX_W, 28 + chars * 7);
}

export function layoutMap(
  root: BankMapNode,
  open: ReadonlySet<string>,
  labelOf: (n: BankMapNode) => string,
): { items: Placed[]; width: number; height: number } {
  const items: Placed[] = [];
  let row = 0;
  let maxDepth = 0;
  function place(node: BankMapNode, depth: number, parent: Placed | null): Placed {
    const isOpen = open.has(node.id) && node.children.length > 0;
    const me: Placed = {
      node,
      depth,
      x: 12 + depth * COL_W,
      y: 0,
      w: pillWidth(labelOf(node), node.count),
      parent,
      open: isOpen,
    };
    items.push(me);
    maxDepth = Math.max(maxDepth, depth);
    if (!isOpen) {
      me.y = ROW_H / 2 + row * ROW_H;
      row++;
      return me;
    }
    const kids = node.children.map((c) => place(c, depth + 1, me));
    me.y = ((kids[0]?.y ?? 0) + (kids.at(-1)?.y ?? 0)) / 2;
    return me;
  }
  place(root, 0, null);
  return { items, width: 12 + (maxDepth + 1) * COL_W + 40, height: Math.max(row, 1) * ROW_H };
}

/** Ids of every node that has children: "open all". */
export function branchIds(root: BankMapNode): string[] {
  const out: string[] = [];
  const walk = (n: BankMapNode) => {
    if (n.children.length === 0) return;
    out.push(n.id);
    n.children.forEach(walk);
  };
  walk(root);
  return out;
}

/** The first view: the collection and its subjects open, so classes show. */
export function initialOpen(root: BankMapNode): Set<string> {
  return new Set([root.id, ...root.children.map((c) => c.id)]);
}
