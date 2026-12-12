import { madePlain } from './clean-text';
import {
  leftRail,
  SLIDE_H,
  SLIDE_W,
  type SlidePiece,
  shape,
  THEME,
  text,
  titleBanner,
  titleMetrics,
} from './slide-shapes';
import { contentsLayout, flowLayout, mindmapLayout, tableLayout } from './slide-visuals';

/**
 * A deck dressed the way the old School Agent dressed it (dressDeck in its
 * presentation/model.ts): a title slide, a Contents slide listing the
 * teaching slides, designed teaching slides (bullets, a process, a table, a
 * concept map, or text with a chapter figure) and a recap slide.
 */

export const SLIDE_LAYOUTS = [
  'intro',
  'contents',
  'body',
  'flow',
  'table',
  'mindmap',
  'recap',
] as const;
export type SlideLayout = (typeof SLIDE_LAYOUTS)[number];

/** What a slide needs to be dressed (parse.ts's Slide). */
export interface SlideOutline {
  title: string;
  bullets: string[];
  notes: string;
  image?: string | undefined;
  caption?: string | undefined;
  layout?: SlideLayout | undefined;
}

export interface DressedSlide {
  slide: SlideOutline;
  layout: SlideLayout;
  background: string;
  pieces: SlidePiece[];
}

const RECAP = /\b(recap|summary|revise|revision|key takeaways?|wrap.?up|quick quiz)\b/i;
const CONTENTS = /^(contents|agenda|overview|lesson map|today'?s lesson|what we will cover)\b/i;
const MAP_WORDS =
  /\b(types?|kinds?|parts?|mind.?map|branches?|components?|features?|organs?|structure)\b/i;
const hasMaths = (s: string) => /\$|\\[a-z]/i.test(s);

export const isContents = (s: SlideOutline) => s.layout === 'contents' || CONTENTS.test(s.title);
const isRecap = (s: SlideOutline) => s.layout === 'recap' || RECAP.test(s.title);

function looksTable({ bullets }: SlideOutline) {
  if (bullets.length < 2 || bullets.length > 7) return false;
  return bullets.filter((l) => /[:|]\s|\s[—–]\s|\svs\.?\s/i.test(l) && l.length <= 96).length >= 2;
}
function looksMindmap(s: SlideOutline) {
  const b = s.bullets;
  if (b.length < 4 || b.length > 6 || looksTable(s)) return false;
  return b.every((l) => l.length <= 40 && !hasMaths(l)) && MAP_WORDS.test(s.title);
}
function looksFlow({ bullets, title }: SlideOutline) {
  if (bullets.length < 3 || bullets.length > 6) return false;
  const steps = /\b(steps?|process|cycle|stages?|sequence|how .* works?|procedure)\b/i.test(title);
  return steps && bullets.every((l) => l.length <= 52 && !hasMaths(l));
}

/** The layout a slide gets: its own Layout line where it fits, else from its place and shape. */
export function layoutFor(s: SlideOutline, i: number, n: number): SlideLayout {
  if (i === 0 && !isContents(s)) return 'intro';
  if (isContents(s)) return 'contents';
  if (isRecap(s) || (i === n - 1 && n > 2 && !s.layout)) return 'recap';
  if (s.image) return 'body';
  if (s.layout === 'flow' || s.layout === 'table' || s.layout === 'mindmap') {
    return s.bullets.length >= 2 ? s.layout : 'body';
  }
  if (s.layout === 'body') return 'body';
  if (looksTable(s)) return 'table';
  if (looksMindmap(s)) return 'mindmap';
  if (looksFlow(s)) return 'flow';
  return 'body';
}

function introLayout(s: SlideOutline, kicker: string): SlidePiece[] {
  const [subtitle = '', ...rest] = s.bullets;
  const extra = rest.join(' · ');
  const w = s.image ? 520 : 800;
  return [
    shape('rect', 0, 0, SLIDE_W, SLIDE_H, { fill: THEME.pale, stroke: 'none', strokeWidth: 0 }),
    leftRail(),
    shape('rect', 0, 500, SLIDE_W, 40, { fill: THEME.deep, stroke: THEME.deep, strokeWidth: 0 }),
    shape('ellipse', 720, -80, 320, 280, {
      fill: THEME.soft,
      stroke: 'none',
      strokeWidth: 0,
      opacity: 0.85,
    }),
    shape('ellipse', 820, 340, 220, 220, {
      fill: '#99f6e4',
      stroke: 'none',
      strokeWidth: 0,
      opacity: 0.45,
    }),
    text('body', kicker, 56, 72, 700, 36, { size: 16, color: THEME.deep, bold: true }),
    text('title', s.title, 56, 130, w, 150, { size: s.title.length > 42 ? 36 : 48, bold: true }),
    text('body', subtitle, 56, 300, w, 80, { size: 22 }),
    ...(extra ? [text('caption', extra, 56, 400, w, 60, { size: 16, color: THEME.muted })] : []),
    // A picture on the title slide sits in a frame on the right.
    ...(s.image
      ? [
          shape('roundrect', 600, 110, 320, 350, { fill: '#ffffff', strokeWidth: 1.5 }),
          { kind: 'image', x: 610, y: 120, w: 300, h: 330, src: s.image, alt: '' } as SlidePiece,
        ]
      : []),
  ];
}

function bodyLayout({ title, bullets }: SlideOutline, recap = false): SlidePiece[] {
  if (bullets.length === 0) {
    return [
      leftRail(),
      text('title', title, 48, 180, 860, 160, {
        size: title.length > 42 ? 36 : 44,
        bold: true,
        align: 'center',
      }),
    ];
  }
  const { boxH } = titleMetrics(title);
  const top = 22 + boxH + 16;
  const bottom = recap ? 56 : 24;
  return [
    leftRail(),
    ...(recap ? [shape('rect', 0, 500, SLIDE_W, 40, { fill: THEME.accent, strokeWidth: 0 })] : []),
    ...(recap ? titleBanner(title, THEME.deep, THEME.deep, THEME.pale) : titleBanner(title)),
    shape('roundrect', 40, top, 880, SLIDE_H - top - bottom, {
      fill: 'none',
      strokeWidth: recap ? 2 : 1.5,
    }),
    text('bullets', bullets.join('\n'), 56, top + 12, 848, SLIDE_H - top - bottom - 24, {
      size: bullets.length > 6 ? 20 : 24,
    }),
  ];
}

/** Text on the left in cards, the chapter figure framed on the right (the old figure layout). */
function figureLayout(s: SlideOutline, src: string): SlidePiece[] {
  const { boxH } = titleMetrics(s.title);
  const top = 22 + boxH + 16;
  const out: SlidePiece[] = [leftRail(), ...titleBanner(s.title)];
  const colW = 400;
  const bullets = s.bullets.slice(0, 5);
  if (bullets.length > 0) {
    const rowH = Math.max(44, Math.min(72, Math.floor((SLIDE_H - top - 28) / bullets.length) - 8));
    bullets.forEach((line, i) => {
      const y = top + i * (rowH + 8);
      out.push(
        shape('roundrect', 40, y, colW, rowH, { fill: 'none', strokeWidth: 1.6 }),
        text('body', line, 52, y + 6, colW - 24, rowH - 12, { size: line.length > 70 ? 14 : 16 }),
      );
    });
  }
  const fx = bullets.length > 0 ? 40 + colW + 20 : 48;
  const fw = SLIDE_W - fx - 24;
  const fh = SLIDE_H - top - 24;
  const caption = madePlain(s.caption ?? '').slice(0, 160);
  const capH = caption ? 40 : 0;
  out.push(shape('roundrect', fx, top, fw, fh, { fill: '#ffffff', strokeWidth: 1.5 }), {
    kind: 'image',
    x: fx + 10,
    y: top + 10,
    w: fw - 20,
    h: fh - 20 - capH,
    src,
    alt: caption,
  });
  if (caption) {
    out.push(
      text('caption', caption, fx + 12, top + fh - capH - 4, fw - 24, capH, {
        size: 12,
        color: THEME.muted,
      }),
    );
  }
  return out;
}

/** Adds a Contents slide after the title slide when the deck has none (as the old app did). */
export function withContents(slides: SlideOutline[]): SlideOutline[] {
  if (slides.length < 3 || slides.some(isContents)) return slides;
  const [first, ...rest] = slides;
  const items = rest.filter((s, i) => !(isRecap(s) || i === rest.length - 1)).map((s) => s.title);
  if (!first || items.length < 2) return slides;
  return [first, { title: 'Contents', bullets: items, notes: '', layout: 'contents' }, ...rest];
}

export function dressDeck(slides: SlideOutline[], kicker = ''): DressedSlide[] {
  const deck = withContents(slides);
  return deck.map((slide, i) => {
    const layout = layoutFor(slide, i, deck.length);
    const outline = { title: slide.title, bullets: slide.bullets };
    const pieces =
      layout === 'intro'
        ? introLayout(slide, kicker || 'Lesson presentation')
        : layout === 'contents'
          ? contentsLayout(outline)
          : layout === 'recap'
            ? bodyLayout(slide, true)
            : layout === 'table'
              ? tableLayout(outline)
              : layout === 'flow'
                ? flowLayout(outline)
                : layout === 'mindmap'
                  ? mindmapLayout(outline)
                  : slide.image
                    ? figureLayout(slide, slide.image)
                    : bodyLayout(slide);
    return { slide, layout, background: layout === 'intro' ? THEME.pale : '#ffffff', pieces };
  });
}
