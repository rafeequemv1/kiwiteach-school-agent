/**
 * The pieces a designed slide is drawn from, on the old app's 960×540 canvas
 * (presentation/model.ts in the old School Agent): shapes, text boxes and
 * pictures, with its teal theme. The panel, present mode, print and the
 * PowerPoint download all draw the same pieces, so they look alike.
 */

export const SLIDE_W = 960;
export const SLIDE_H = 540;

export const THEME = {
  title: '#0f172a',
  body: '#1e293b',
  accent: '#0f766e',
  soft: '#ccfbf1',
  deep: '#115e59',
  pale: '#f0fdfa',
  muted: '#64748b',
} as const;

export type ShapeKind = 'rect' | 'roundrect' | 'ellipse' | 'line' | 'arrow';
export type TextRole = 'title' | 'bullets' | 'body' | 'caption';

export type SlidePiece =
  | {
      kind: 'shape';
      shape: ShapeKind;
      x: number;
      y: number;
      w: number;
      h: number;
      fill: string;
      stroke: string;
      strokeWidth: number;
      opacity?: number;
    }
  | {
      kind: 'text';
      role: TextRole;
      x: number;
      y: number;
      w: number;
      h: number;
      /** Bullets: one per line. May hold marked maths ($…$, \ce{…}). */
      text: string;
      size: number;
      bold: boolean;
      align: 'left' | 'center' | 'right';
      color: string;
    }
  | { kind: 'image'; x: number; y: number; w: number; h: number; src: string; alt: string };

export function shape(
  kind: ShapeKind,
  x: number,
  y: number,
  w: number,
  h: number,
  style: { fill?: string; stroke?: string; strokeWidth?: number; opacity?: number } = {},
): SlidePiece {
  const lineLike = kind === 'line' || kind === 'arrow';
  return {
    kind: 'shape',
    shape: kind,
    x,
    y,
    w,
    h,
    fill: style.fill ?? (lineLike ? 'none' : THEME.soft),
    stroke: style.stroke ?? THEME.accent,
    strokeWidth: style.strokeWidth ?? (lineLike ? 3 : 1.5),
    ...(style.opacity !== undefined && { opacity: style.opacity }),
  };
}

export function text(
  role: TextRole,
  value: string,
  x: number,
  y: number,
  w: number,
  h: number,
  extra: {
    size?: number;
    bold?: boolean;
    align?: 'left' | 'center' | 'right';
    color?: string;
  } = {},
): SlidePiece {
  return {
    kind: 'text',
    role,
    x,
    y,
    w,
    h,
    text: value,
    size: extra.size ?? (role === 'title' ? 36 : 22),
    bold: extra.bold ?? false,
    align: extra.align ?? 'left',
    color: extra.color ?? (role === 'title' ? THEME.title : THEME.body),
  };
}

/** The accent bar down the left edge of every slide. */
export const leftRail = () =>
  shape('rect', 0, 0, 14, SLIDE_H, { fill: THEME.accent, stroke: THEME.accent, strokeWidth: 0 });

/** Title font size and banner height from its length (the old titleMetrics). */
export function titleMetrics(title: string, boxW = 848): { size: number; boxH: number } {
  const n = Math.max(1, title.length);
  const size = n > 90 ? 18 : n > 62 ? 20 : n > 40 ? 22 : n > 26 ? 26 : 28;
  const perLine = Math.max(14, Math.floor(boxW / (size * 0.52)));
  const lines = Math.min(4, Math.max(1, Math.ceil(n / perLine)));
  return { size, boxH: Math.min(132, Math.max(56, Math.round(lines * size * 1.38 + 18))) };
}

/** The rounded title banner across the top. */
export function titleBanner(
  title: string,
  fill: string = THEME.soft,
  stroke: string = THEME.accent,
  color: string = THEME.title,
): SlidePiece[] {
  const { size, boxH } = titleMetrics(title);
  return [
    shape('roundrect', 40, 22, 880, boxH, { fill, stroke, strokeWidth: 1 }),
    text('title', title, 56, 28, 848, boxH - 12, { size, bold: true, color }),
  ];
}

/** "Term : Meaning", "Left | Right", "A — B" or "A vs B" as two cells. */
export function splitCompare(line: string): [string, string] {
  const parts = line.split(/\s*\|\s*|\s+[—–]\s+|\s+vs\.?\s+|:\s+/i);
  if (parts.length >= 2) return [(parts[0] ?? '').trim(), parts.slice(1).join(' ').trim()];
  return [line.trim(), ''];
}

/** A numbered circle (flow steps, contents rows). */
export function numberBadge(
  n: number,
  x: number,
  y: number,
  d: number,
  size: number,
): SlidePiece[] {
  return [
    shape('ellipse', x, y, d, d, { fill: 'none', stroke: THEME.accent, strokeWidth: 2 }),
    text('body', String(n), x, y + (d - size * 1.3) / 2, d, size * 1.3, {
      size,
      bold: true,
      align: 'center',
      color: THEME.deep,
    }),
  ];
}
