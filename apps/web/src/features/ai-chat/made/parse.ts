/**
 * Readers for the blocks the assistant writes when a teacher asks for slides
 * or a mind map (see FORMATS in apps/api/src/ai/prompt.ts). Both are lenient:
 * they keep what they can read and drop the rest.
 */

import { filesImage, imagesIn, onlyLinks, stripLinks } from './clean-text';
import { SLIDE_LAYOUTS, type SlideLayout } from './slide-layout';

export interface Slide {
  title: string;
  bullets: string[];
  notes: string;
  /** A picture from a chapter (a same-origin /files/ path), from an "Image:" line or ![alt](path). */
  image?: string;
  /** The picture's caption. */
  caption?: string;
  /** The layout the model asked for ("Layout: flow"); the deck still checks it fits. */
  layout?: SlideLayout;
}

/** Only pictures the app serves itself (R2 under /files/) go on slides. */
export const slideImage = filesImage;

const MAX_SLIDES = 30;
const MAX_BULLETS = 8;

/** "Image: /files/… (caption)", "Image: ![caption](/files/…)": the path and caption. */
function pictureLine(value: string): { image?: string; caption?: string } {
  const md = imagesIn(value)[0];
  if (md) return md.src ? { image: md.src, ...(md.alt && { caption: md.alt }) } : {};
  const image = filesImage(value);
  if (!image) return {};
  const caption = value
    .trim()
    .slice(value.trim().indexOf(image) + image.length)
    .replace(/^[\s—–:-]*\(?|\)?\s*$/g, '')
    .trim();
  return { image, ...(caption && { caption: stripLinks(caption) }) };
}

export function parseSlides(source: string): Slide[] {
  const slides: Slide[] = [];
  for (const chunk of source.replace(/\r/g, '').split(/^\s*---+\s*$/m)) {
    let title = '';
    const bullets: string[] = [];
    let notes = '';
    let picture: { image?: string; caption?: string } = {};
    let layout: SlideLayout | undefined;
    for (const raw of chunk.split('\n')) {
      let line = raw.trim();
      if (!line) continue;
      const imageLine = /^(?:[-*]\s*)?(?:image|figure|picture):\s*(.*)$/i.exec(line);
      if (imageLine) {
        if (!picture.image) picture = pictureLine(imageLine[1] ?? '');
        continue;
      }
      // A markdown picture anywhere: a /files/ one becomes the slide's picture; an
      // outside one is never shown (the security policy blocks it) and never kept as text.
      for (const found of imagesIn(line)) {
        if (found.src && !picture.image) {
          picture = { image: found.src, ...(found.alt && { caption: found.alt }) };
        }
      }
      if (onlyLinks(line)) continue;
      line = stripLinks(line);
      const heading = /^#{1,3}\s+(.*)$/.exec(line);
      const bullet = /^(?:[-*•]|\d{1,2}[.)])\s+(.*)$/.exec(line);
      const note = /^(?:speaker\s+)?notes?:\s*(.*)$/i.exec(line);
      const asked = /^layout:\s*([a-z]+)/i.exec(line)?.[1]?.toLowerCase();
      if (asked)
        layout = (SLIDE_LAYOUTS as readonly string[]).includes(asked)
          ? (asked as SlideLayout)
          : layout;
      else if (heading && !title) title = heading[1] ?? '';
      else if (note) notes = note[1] ?? '';
      else if (bullet && bullets.length < MAX_BULLETS) bullets.push(bullet[1] ?? '');
      else if (!title) title = line.replace(/^#+\s*/, '');
      else if (bullets.length < MAX_BULLETS) bullets.push(line);
    }
    if (title || bullets.length > 0) {
      slides.push({
        title,
        bullets,
        notes,
        ...(picture.image && { image: picture.image }),
        ...(picture.image && picture.caption && { caption: picture.caption }),
        ...(layout && { layout }),
      });
    }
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
    const text = stripLinks(m?.[2] ?? '')
      .replace(/\*\*|__/g, '')
      .trim()
      .slice(0, MAX_TEXT);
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

export { layoutMindMap, MAP_COLUMN, MAP_ROW, type PlacedNode } from './mind-map-layout';

/** A deck back in the "slides" block format, so a saved deck reads like one the assistant wrote. */
export function serializeSlides(slides: Slide[]): string {
  return slides
    .map((s) => {
      const one = (text: string) => text.replace(/\s*\n\s*/g, ' ').trim();
      const lines = [`# ${one(s.title) || 'Untitled'}`, ...s.bullets.map((b) => `- ${one(b)}`)];
      if (s.layout) lines.push(`Layout: ${s.layout}`);
      if (s.image) lines.push(`Image: ${s.image}${s.caption ? ` (${one(s.caption)})` : ''}`);
      if (s.notes.trim()) lines.push(`Notes: ${one(s.notes)}`);
      return lines.join('\n');
    })
    .join('\n---\n');
}
