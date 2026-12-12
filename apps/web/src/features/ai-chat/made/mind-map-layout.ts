import type { MapNode } from './parse';

/**
 * A mind map as a left-to-right tidy tree (the old app's mindmapView.ts):
 * leaves one row apart, each parent centred on its children, long labels
 * wrapped onto up to three lines, and collapsed branches hidden.
 */

export interface PlacedNode {
  /** Its path from the root ("0.2.1"), to collapse it by. */
  id: string;
  text: string;
  lines: string[];
  depth: number;
  x: number;
  /** The middle of the node. */
  y: number;
  width: number;
  height: number;
  /** Which first-level branch it belongs to, for its colour (-1 for the root). */
  branch: number;
  parent: PlacedNode | null;
  /** It has children (shown or collapsed). */
  hasChildren: boolean;
  collapsed: boolean;
}

export const MAP_ROW = 40;
export const MAP_COLUMN = 200;
const LINE = 15;
const WRAP = 24;
const CHAR = 7;

/** Words onto lines of at most WRAP characters, three lines at most. */
export function wrapLabel(text: string, max = WRAP): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (next.length <= max) line = next;
    else {
      if (line) lines.push(line);
      line = word.length > max ? `${word.slice(0, max - 1)}…` : word;
    }
  }
  if (line) lines.push(line);
  if (lines.length > 3) return [...lines.slice(0, 2), `${lines[2]}…`];
  return lines.length > 0 ? lines : [''];
}

export function layoutMindMap(
  root: MapNode,
  collapsed: ReadonlySet<string> = new Set(),
): { nodes: PlacedNode[]; width: number; height: number } {
  const nodes: PlacedNode[] = [];
  let top = 0;
  let deepest = 0;
  const place = (
    n: MapNode,
    id: string,
    depth: number,
    branch: number,
    parent: PlacedNode | null,
  ): PlacedNode => {
    const lines = wrapLabel(n.text);
    const longest = Math.max(...lines.map((l) => l.length));
    const hidden = collapsed.has(id);
    const placed: PlacedNode = {
      id,
      text: n.text,
      lines,
      depth,
      x: depth * MAP_COLUMN + 8,
      y: 0,
      width: Math.min(MAP_COLUMN - 24, Math.max(60, longest * CHAR + 24)),
      height: 28 + (lines.length - 1) * LINE,
      branch,
      parent,
      hasChildren: n.children.length > 0,
      collapsed: hidden && n.children.length > 0,
    };
    nodes.push(placed);
    deepest = Math.max(deepest, depth);
    if (n.children.length === 0 || hidden) {
      const row = MAP_ROW + (lines.length - 1) * LINE;
      placed.y = top + row / 2;
      top += row;
    } else {
      const kids = n.children.map((c, i) =>
        place(c, `${id}.${i}`, depth + 1, depth === 0 ? i : branch, placed),
      );
      placed.y = ((kids[0]?.y ?? 0) + (kids.at(-1)?.y ?? 0)) / 2;
    }
    return placed;
  };
  place(root, '0', 0, -1, null);
  return { nodes, width: (deepest + 1) * MAP_COLUMN, height: top };
}
