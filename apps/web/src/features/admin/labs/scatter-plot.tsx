import type { ResponseOf, routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../../i18n';

type Point = ResponseOf<typeof routes.embeddingMap>['points'][number];

/** Categorical hues in fixed order (validated palette); a 9th chapter and on fold into "Other". */
const SERIES = [
  '#257de0',
  '#f47230',
  '#00b894',
  '#f2a600',
  '#ee7fac',
  '#008a17',
  '#6a4ce2',
  '#ec4647',
];
const OTHER = '#9c9c9c';
/** Difficulty is ordered: one hue, light to dark. */
const DIFFICULTY: Record<string, string> = { Easy: '#84b9f3', Medium: '#257de0', Hard: '#0f4a96' };

const W = 640;
const H = 420;
const PAD = 16;

export type ColourBy = 'chapter' | 'difficulty';

/**
 * Each question as a dot on the subject's first two principal components:
 * questions that read alike sit together. Colour by chapter or difficulty,
 * a legend above, the question on hover or focus.
 */
export function ScatterPlot({ points, colourBy }: { points: Point[]; colourBy: ColourBy }) {
  const [hover, setHover] = useState<Point | null>(null);
  const chapters = [...new Set(points.map((p) => p.chapterName ?? ''))];
  // Biggest chapters keep their own colour.
  const bySize = [...chapters].sort(
    (a, b) =>
      points.filter((p) => (p.chapterName ?? '') === b).length -
      points.filter((p) => (p.chapterName ?? '') === a).length,
  );
  const chapterColour = new Map(bySize.map((c, i) => [c, SERIES[i] ?? OTHER]));
  const colour = (p: Point) =>
    colourBy === 'chapter'
      ? (chapterColour.get(p.chapterName ?? '') ?? OTHER)
      : (DIFFICULTY[p.difficulty ?? ''] ?? OTHER);
  const legend =
    colourBy === 'chapter'
      ? [
          ...bySize
            .slice(0, SERIES.length)
            .map((c) => ({ label: c || '—', colour: chapterColour.get(c) ?? OTHER })),
          ...(bySize.length > SERIES.length ? [{ label: t('labs.map.other'), colour: OTHER }] : []),
        ]
      : [
          ...Object.entries(DIFFICULTY).map(([label, c]) => ({ label, colour: c })),
          { label: t('labs.map.noDifficulty'), colour: OTHER },
        ];

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const sx = (x: number) => PAD + ((x - x0) / (x1 - x0 || 1)) * (W - 2 * PAD);
  const sy = (y: number) => H - PAD - ((y - y0) / (y1 - y0 || 1)) * (H - 2 * PAD);

  return (
    <div className="grid gap-2">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-kiwi-muted text-xs">
        {legend.map((l) => (
          <li key={l.label} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: l.colour }} />
            {l.label}
          </li>
        ))}
      </ul>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={t('labs.map.aria', { count: points.length })}
          className="h-auto w-full rounded-md border border-kiwi-border bg-kiwi-surface"
        >
          {points.map((p) => (
            <circle
              key={p.id}
              cx={sx(p.x)}
              cy={sy(p.y)}
              r={hover?.id === p.id ? 6 : 4}
              fill={colour(p)}
              stroke="var(--kiwi-surface)"
              strokeWidth={1.5}
            />
          ))}
        </svg>
        {/* A hit layer over the plot: the nearest dot within reach is shown. */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const mx = ((e.clientX - box.left) / box.width) * W;
            const my = ((e.clientY - box.top) / box.height) * H;
            let best: Point | null = null;
            let bestD = 14 * 14;
            for (const p of points) {
              const d = (sx(p.x) - mx) ** 2 + (sy(p.y) - my) ** 2;
              if (d < bestD) {
                best = p;
                bestD = d;
              }
            }
            setHover(best);
          }}
        />
        {hover && (
          <div className="pointer-events-none absolute top-2 left-2 max-w-sm rounded-md border border-kiwi-border bg-kiwi-surface p-2 text-xs shadow-md">
            <p className="font-medium">
              {hover.chapterName ?? '—'} · {hover.difficulty ?? t('labs.map.noDifficulty')}
            </p>
            <p className="line-clamp-3 text-kiwi-muted">{hover.questionText}</p>
          </div>
        )}
      </div>
    </div>
  );
}
