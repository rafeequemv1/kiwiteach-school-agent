import { useId } from 'react';
import { RichText } from './rich-text';
import type { DressedSlide } from './slide-layout';
import { SLIDE_H, SLIDE_W, type SlidePiece, THEME } from './slide-shapes';

/**
 * One designed slide: the shapes in an SVG on the 960×540 canvas, the text
 * and pictures as boxes on top (so maths renders with KaTeX). Sizes are in
 * container units, so the slide looks the same in the panel, a thumbnail,
 * present mode and print.
 */

const pct = (v: number, of: number) => `${(v / of) * 100}%`;
/** Canvas pixels as a share of the slide's width (print sets --slide-w: see made.css). */
const cqw = (px: number) => `calc(var(--slide-w, 100cqw) * ${(px / SLIDE_W).toFixed(4)})`;

export function SlideCanvas({
  dressed,
  className = '',
}: {
  dressed: DressedSlide;
  className?: string;
}) {
  const marker = useId().replace(/:/g, '');
  return (
    <div
      className={`relative aspect-video w-full overflow-hidden [container-type:inline-size] ${className}`}
      style={{ background: dressed.background }}
    >
      <svg
        viewBox={`0 0 ${SLIDE_W} ${SLIDE_H}`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full"
        aria-hidden="true"
      >
        <defs>
          <marker
            id={`a${marker}`}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="4"
            markerHeight="4"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10 z" fill={THEME.accent} />
          </marker>
        </defs>
        {dressed.pieces.map((p, i) =>
          p.kind === 'shape' ? <Shape key={i} piece={p} marker={`a${marker}`} /> : null,
        )}
      </svg>
      {dressed.pieces.map((p, i) => {
        if (p.kind === 'image') {
          return (
            <img
              key={i}
              src={p.src}
              alt={p.alt}
              className="absolute object-contain"
              style={{
                left: pct(p.x, SLIDE_W),
                top: pct(p.y, SLIDE_H),
                width: pct(p.w, SLIDE_W),
                height: pct(p.h, SLIDE_H),
              }}
            />
          );
        }
        if (p.kind !== 'text' || !p.text.trim()) return null;
        return <TextBox key={i} piece={p} />;
      })}
    </div>
  );
}

function Shape({
  piece: p,
  marker,
}: {
  piece: Extract<SlidePiece, { kind: 'shape' }>;
  marker: string;
}) {
  const common = {
    fill: p.fill,
    stroke: p.stroke === 'none' || p.strokeWidth === 0 ? 'none' : p.stroke,
    strokeWidth: p.strokeWidth,
    ...(p.opacity !== undefined && { opacity: p.opacity }),
  };
  switch (p.shape) {
    case 'rect':
      return <rect x={p.x} y={p.y} width={p.w} height={p.h} {...common} />;
    case 'roundrect':
      return <rect x={p.x} y={p.y} width={p.w} height={p.h} rx={14} {...common} />;
    case 'ellipse':
      return (
        <ellipse cx={p.x + p.w / 2} cy={p.y + p.h / 2} rx={p.w / 2} ry={p.h / 2} {...common} />
      );
    case 'line':
      return <line x1={p.x} y1={p.y} x2={p.x + p.w} y2={p.y + p.h} {...common} fill="none" />;
    case 'arrow': {
      const across = p.w >= p.h;
      return (
        <line
          x1={across ? p.x : p.x + p.w / 2}
          y1={across ? p.y + p.h / 2 : p.y}
          x2={across ? p.x + p.w : p.x + p.w / 2}
          y2={across ? p.y + p.h / 2 : p.y + p.h}
          {...common}
          fill="none"
          markerEnd={`url(#${marker})`}
        />
      );
    }
  }
}

function TextBox({ piece: p }: { piece: Extract<SlidePiece, { kind: 'text' }> }) {
  const box = {
    left: pct(p.x, SLIDE_W),
    top: pct(p.y, SLIDE_H),
    width: pct(p.w, SLIDE_W),
    height: pct(p.h, SLIDE_H),
    fontSize: cqw(p.size),
    color: p.color,
    textAlign: p.align,
  } as const;
  if (p.role === 'bullets') {
    return (
      <ul
        className="absolute grid content-start gap-[0.45em] overflow-hidden leading-snug"
        style={box}
      >
        {p.text.split('\n').map((line, i) => (
          <li key={i} className="flex gap-[0.55em]">
            <span
              aria-hidden="true"
              className="mt-[0.5em] size-[0.36em] shrink-0 rounded-full"
              style={{ background: THEME.accent }}
            />
            <RichText text={line} className="min-w-0" />
          </li>
        ))}
      </ul>
    );
  }
  const Tag = p.role === 'title' ? 'h3' : 'p';
  return (
    <Tag
      className={`absolute flex flex-col overflow-hidden leading-tight ${
        p.role === 'caption' ? 'justify-start' : 'justify-center'
      } ${p.bold ? 'font-bold' : ''}`}
      style={box}
    >
      <RichText text={p.text} className="block min-w-0" />
    </Tag>
  );
}
