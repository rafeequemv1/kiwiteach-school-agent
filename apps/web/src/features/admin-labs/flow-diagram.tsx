import { useId } from 'react';
import { type MessageKey, t } from '../../i18n';

/**
 * A small box-and-arrow diagram drawn as inline SVG (no diagram library):
 * nodes sit on a grid of columns and rows, edges are straight arrows with
 * an optional label. Colours follow the app's theme tokens.
 */

export interface FlowNode {
  id: string;
  label: MessageKey;
  col: number;
  row: number;
  /** Cloudflare products get the accent outline. */
  kind?: 'actor' | 'worker' | 'store' | 'ai';
}

export type FlowEdge = [from: string, to: string, label?: MessageKey];

const W = 168;
const H = 48;
const GAP_X = 72;
const GAP_Y = 40;
const PAD = 12;

const FILL: Record<NonNullable<FlowNode['kind']>, string> = {
  actor: 'var(--color-kiwi-surface-muted, #f4f4f5)',
  worker: '#fff7ed',
  store: '#eff6ff',
  ai: '#f0fdf4',
};
const STROKE: Record<NonNullable<FlowNode['kind']>, string> = {
  actor: '#a1a1aa',
  worker: '#f97316',
  store: '#3b82f6',
  ai: '#22c55e',
};

const centre = (n: FlowNode) => ({
  x: PAD + n.col * (W + GAP_X) + W / 2,
  y: PAD + n.row * (H + GAP_Y) + H / 2,
});

/** Where the line from a's centre towards b leaves a's box. */
function edgePoint(a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const sx = dx === 0 ? Number.POSITIVE_INFINITY : W / 2 / Math.abs(dx);
  const sy = dy === 0 ? Number.POSITIVE_INFINITY : H / 2 / Math.abs(dy);
  const s = Math.min(sx, sy);
  return { x: a.x + dx * s, y: a.y + dy * s };
}

/** Splits a label into at most two lines of about 22 characters. */
function lines(text: string): string[] {
  if (text.length <= 22) return [text];
  const cut = text.lastIndexOf(' ', 22);
  const at = cut > 0 ? cut : 22;
  return [text.slice(0, at), text.slice(at).trim()];
}

export function FlowDiagram({
  title,
  nodes,
  edges,
}: {
  title: MessageKey;
  nodes: FlowNode[];
  edges: FlowEdge[];
}) {
  const marker = useId().replace(/:/g, '');
  const cols = Math.max(...nodes.map((n) => n.col)) + 1;
  const rows = Math.max(...nodes.map((n) => n.row)) + 1;
  const width = PAD * 2 + cols * W + (cols - 1) * GAP_X;
  const height = PAD * 2 + rows * H + (rows - 1) * GAP_Y;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  return (
    <figure className="grid min-w-0 gap-2">
      <div className="overflow-x-auto rounded-xl border border-kiwi-border bg-white p-2">
        <svg
          role="img"
          aria-label={t(title)}
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          className="mx-auto block h-auto max-w-none text-[11px] sm:max-w-full"
        >
          <defs>
            <marker
              id={marker}
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M0,0 L10,5 L0,10 z" fill="#52525b" />
            </marker>
          </defs>
          {edges.map(([from, to, label]) => {
            const a = byId.get(from);
            const b = byId.get(to);
            if (!a || !b) return null;
            const p = edgePoint(centre(a), centre(b));
            const q = edgePoint(centre(b), centre(a));
            return (
              <g key={`${from}-${to}`}>
                <line
                  x1={p.x}
                  y1={p.y}
                  x2={q.x}
                  y2={q.y}
                  stroke="#52525b"
                  strokeWidth="1.2"
                  markerEnd={`url(#${marker})`}
                />
                {label && (
                  <text
                    x={(p.x + q.x) / 2}
                    y={(p.y + q.y) / 2 - 4}
                    textAnchor="middle"
                    fill="#3f3f46"
                    fontSize="10"
                    paintOrder="stroke"
                    stroke="#ffffff"
                    strokeWidth="3"
                  >
                    {t(label)}
                  </text>
                )}
              </g>
            );
          })}
          {nodes.map((n) => {
            const c = centre(n);
            const kind = n.kind ?? 'actor';
            const text = lines(t(n.label));
            return (
              <g key={n.id}>
                <rect
                  x={c.x - W / 2}
                  y={c.y - H / 2}
                  width={W}
                  height={H}
                  rx="10"
                  fill={FILL[kind]}
                  stroke={STROKE[kind]}
                  strokeWidth="1.4"
                />
                {text.map((line, i) => (
                  <text
                    key={line}
                    x={c.x}
                    y={c.y + (i - (text.length - 1) / 2) * 14 + 4}
                    textAnchor="middle"
                    fill="#18181b"
                    fontSize="11.5"
                    fontWeight={i === 0 ? 600 : 400}
                  >
                    {line}
                  </text>
                ))}
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption className="text-kiwi-muted text-xs">{t(title)}</figcaption>
    </figure>
  );
}
