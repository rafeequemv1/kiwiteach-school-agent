/**
 * Readers for the blocks the assistant writes when a teacher asks for slides
 * or a mind map (see FORMATS in apps/api/src/ai/prompt.ts). Both are lenient:
 * they keep what they can read and drop the rest.
 */

export interface Slide {
  title: string;
  bullets: string[];
  notes: string;
  /** A picture from a chapter (a same-origin /files/ path), from an "Image:" line. */
  image?: string;
}

/** Only pictures the app serves itself (R2 under /files/) go on slides. */
export const slideImage = (raw: string): string | undefined => {
  const path = raw.trim().split(/\s+/)[0] ?? '';
  return /^\/files\/[a-z0-9_-]+\/[^\s"'<>]+$/i.test(path) && !path.includes('..')
    ? path
    : undefined;
};

const MAX_SLIDES = 30;
const MAX_BULLETS = 8;

export function parseSlides(source: string): Slide[] {
  const slides: Slide[] = [];
  for (const chunk of source.replace(/\r/g, '').split(/^\s*---+\s*$/m)) {
    let title = '';
    const bullets: string[] = [];
    let notes = '';
    let image: string | undefined;
    for (const raw of chunk.split('\n')) {
      const line = raw.trim();
      if (!line) continue;
      const heading = /^#{1,3}\s+(.*)$/.exec(line);
      const bullet = /^[-*•]\s+(.*)$/.exec(line);
      const note = /^notes?:\s*(.*)$/i.exec(line);
      const picture = /^(?:[-*]\s*)?image:\s*(.*)$/i.exec(line);
      if (heading && !title) title = heading[1] ?? '';
      else if (note) notes = note[1] ?? '';
      else if (picture) image = slideImage(picture[1] ?? '') ?? image;
      else if (bullet && bullets.length < MAX_BULLETS) bullets.push(bullet[1] ?? '');
      else if (!title) title = line;
      else if (bullets.length < MAX_BULLETS) bullets.push(line);
    }
    if (title || bullets.length > 0)
      slides.push({ title, bullets, notes, ...(image && { image }) });
    if (slides.length === MAX_SLIDES) break;
  }
  return slides;
}

export interface MapNode {
  text: string;
  children: MapNode[];
}

const MAX_NODES = 80;
const MAX_DEPTH = 4;
const MAX_TEXT = 60;

/** A nested "- " list as a tree with one root (extra top items join the first). */
export function parseMindMap(source: string): MapNode | null {
  const roots: MapNode[] = [];
  const stack: { depth: number; node: MapNode }[] = [];
  let count = 0;
  for (const raw of source.replace(/\r/g, '').replace(/\t/g, '  ').split('\n')) {
    const m = /^(\s*)[-*•]\s+(.*)$/.exec(raw);
    const text = m?.[2]?.trim().slice(0, MAX_TEXT);
    if (!m || !text) continue;
    const depth = Math.floor((m[1] ?? '').length / 2);
    while (stack.length > 0 && (stack.at(-1)?.depth ?? 0) >= depth) stack.pop();
    if (stack.length >= MAX_DEPTH) continue;
    const node: MapNode = { text, children: [] };
    const parent = stack.at(-1)?.node;
    if (parent) parent.children.push(node);
    else roots.push(node);
    stack.push({ depth, node });
    if (++count === MAX_NODES) break;
  }
  const [root, ...rest] = roots;
  if (!root) return null;
  root.children.push(...rest);
  return root;
}

export interface PlacedNode {
  text: string;
  depth: number;
  x: number;
  y: number;
  width: number;
  /** Which first-level branch it belongs to, for its colour (-1 for the root). */
  branch: number;
  parent: PlacedNode | null;
}

export const MAP_ROW = 40;
export const MAP_COLUMN = 200;
const NODE_HEIGHT = 28;

export { NODE_HEIGHT };

/** A left-to-right tree: leaves one row apart, each parent centred on its children. */
export function layoutMindMap(root: MapNode): {
  nodes: PlacedNode[];
  width: number;
  height: number;
} {
  const nodes: PlacedNode[] = [];
  let row = 0;
  let deepest = 0;
  const place = (n: MapNode, depth: number, branch: number, parent: PlacedNode | null) => {
    const placed: PlacedNode = {
      text: n.text,
      depth,
      x: depth * MAP_COLUMN + 8,
      y: 0,
      width: Math.min(MAP_COLUMN - 24, Math.max(60, n.text.length * 7 + 24)),
      branch,
      parent,
    };
    nodes.push(placed);
    deepest = Math.max(deepest, depth);
    if (n.children.length === 0) {
      placed.y = row * MAP_ROW + MAP_ROW / 2;
      row++;
    } else {
      const kids = n.children.map((c, i) => place(c, depth + 1, depth === 0 ? i : branch, placed));
      placed.y = ((kids[0]?.y ?? 0) + (kids.at(-1)?.y ?? 0)) / 2;
    }
    return placed;
  };
  place(root, 0, -1, null);
  return { nodes, width: (deepest + 1) * MAP_COLUMN, height: row * MAP_ROW };
}

/** A deck back in the "slides" block format, so a saved deck reads like one the assistant wrote. */
export function serializeSlides(slides: Slide[]): string {
  return slides
    .map((s) => {
      const one = (text: string) => text.replace(/\s*\n\s*/g, ' ').trim();
      const lines = [`# ${one(s.title) || 'Untitled'}`, ...s.bullets.map((b) => `- ${one(b)}`)];
      if (s.image) lines.push(`Image: ${s.image}`);
      if (s.notes.trim()) lines.push(`Notes: ${one(s.notes)}`);
      return lines.join('\n');
    })
    .join('\n---\n');
}
