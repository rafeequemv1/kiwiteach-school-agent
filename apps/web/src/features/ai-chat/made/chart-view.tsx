import type { ChartSpec } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../../i18n';

/**
 * A light SVG chart (bar, line or pie) with no chart library. Colours are the
 * validated categorical palette in fixed order (slot 1 blue, 2 orange, 3 aqua…),
 * stepped for dark mode; text stays in the text colours. Each mark shows its
 * value on hover or focus, and "Show data" gives the numbers as a table.
 */

const FILL = [
  'fill-[#257de0] dark:fill-[#338ced]',
  'fill-[#f47230] dark:fill-[#e76624]',
  'fill-[#00b894] dark:fill-[#00a888]',
  'fill-[#f2a600] dark:fill-[#d28e05]',
  'fill-[#ee7fac] dark:fill-[#e24d8b]',
  'fill-[#008a17] dark:fill-[#0aac23]',
  'fill-[#6a4ce2] dark:fill-[#9887ef]',
  'fill-[#ec4647] dark:fill-[#eb6263]',
];
const STROKE = [
  'stroke-[#257de0] dark:stroke-[#338ced]',
  'stroke-[#f47230] dark:stroke-[#e76624]',
  'stroke-[#00b894] dark:stroke-[#00a888]',
];
const BG = [
  'bg-[#257de0] dark:bg-[#338ced]',
  'bg-[#f47230] dark:bg-[#e76624]',
  'bg-[#00b894] dark:bg-[#00a888]',
  'bg-[#f2a600] dark:bg-[#d28e05]',
  'bg-[#ee7fac] dark:bg-[#e24d8b]',
  'bg-[#008a17] dark:bg-[#0aac23]',
  'bg-[#6a4ce2] dark:bg-[#9887ef]',
  'bg-[#ec4647] dark:bg-[#eb6263]',
];

const W = 560;
const H = 260;
const PAD = { left: 40, right: 12, top: 16, bottom: 56 };

const fmt = (v: number | null | undefined, unit: string | null) =>
  v === null || v === undefined ? '–' : `${Math.round(v * 10) / 10}${unit ?? ''}`;
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** A round top for the axis: 100 for percentages, else 1, 2 or 5 times a power of ten. */
function topOf(values: number[], unit: string | null): number {
  const max = Math.max(0, ...values);
  if (unit === '%' && max <= 100) return 100;
  if (max <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(max));
  return ([1, 2, 5, 10].find((m) => m * p >= max) ?? 10) * p;
}

/** A bar with 4px rounded ends away from the baseline. */
function barPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

function Axes({ top, unit }: { top: number; unit: string | null }) {
  const plotH = H - PAD.top - PAD.bottom;
  return (
    <g>
      {[0, 0.25, 0.5, 0.75, 1].map((f) => {
        const y = PAD.top + plotH * (1 - f);
        return (
          <g key={f}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y}
              y2={y}
              className={f === 0 ? 'stroke-kiwi-border-strong' : 'stroke-kiwi-border'}
              strokeWidth={1}
            />
            <text
              x={PAD.left - 6}
              y={y + 4}
              textAnchor="end"
              className="fill-kiwi-muted text-[11px]"
            >
              {fmt(top * f, unit)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function XLabels({ labels, step }: { labels: string[]; step: number }) {
  const tilt = labels.length > 6;
  return (
    <g>
      {labels.map((l, i) => {
        const x = PAD.left + step * (i + 0.5);
        const y = H - PAD.bottom + 16;
        return (
          <text
            key={i}
            x={x}
            y={y}
            textAnchor={tilt ? 'end' : 'middle'}
            transform={tilt ? `rotate(-35 ${x} ${y})` : undefined}
            className="fill-kiwi-muted text-[11px]"
          >
            {cut(l, tilt ? 16 : 14)}
          </text>
        );
      })}
    </g>
  );
}

function Plot({ chart }: { chart: ChartSpec }) {
  const [hover, setHover] = useState<string | null>(null);
  const values = chart.series.flatMap((s) => s.data.filter((v): v is number => v !== null));
  const top = topOf(values, chart.unit);
  const n = chart.labels.length;
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const step = plotW / Math.max(1, n);
  const yOf = (v: number) => PAD.top + plotH * (1 - Math.min(v, top) / top);
  const marks = chart.series.flatMap((s, si) =>
    s.data.map((v, i) => ({ si, i, v, key: `${si}-${i}`, label: chart.labels[i] ?? '' })),
  );
  const shown = marks.find((m) => m.key === hover);
  const groupW = step * 0.7;
  const barW = Math.min(36, (groupW - 2 * (chart.series.length - 1)) / chart.series.length);
  const xOf = (si: number, i: number) =>
    chart.type === 'bar'
      ? PAD.left +
        step * (i + 0.5) -
        (chart.series.length * barW + 2 * (chart.series.length - 1)) / 2 +
        si * (barW + 2)
      : PAD.left + step * (i + 0.5);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={chart.title}>
      <Axes top={top} unit={chart.unit} />
      {chart.type === 'line' &&
        chart.series.map((s, si) => {
          let d = '';
          s.data.forEach((v, i) => {
            if (v === null) return;
            d += `${d && s.data[i - 1] !== null && i > 0 ? 'L' : 'M'}${xOf(si, i)},${yOf(v)}`;
          });
          return (
            <path key={si} d={d} fill="none" strokeWidth={2} className={STROKE[si] ?? STROKE[0]} />
          );
        })}
      {marks.map((m) =>
        m.v === null ? null : chart.type === 'bar' ? (
          <path
            key={m.key}
            d={barPath(xOf(m.si, m.i), yOf(m.v), barW, Math.max(0, yOf(0) - yOf(m.v)))}
            className={`${FILL[m.si] ?? FILL[0]} ${hover && hover !== m.key ? 'opacity-60' : ''}`}
          />
        ) : (
          <circle
            key={m.key}
            cx={xOf(m.si, m.i)}
            cy={yOf(m.v)}
            r={hover === m.key ? 6 : 4}
            strokeWidth={2}
            className={`${FILL[m.si] ?? FILL[0]} stroke-kiwi-surface`}
          />
        ),
      )}
      {/* Hit areas bigger than the marks, one per label and series. */}
      {marks.map((m) => (
        // biome-ignore lint/a11y/noStaticElementInteractions: the table view gives the same numbers
        <rect
          key={`hit-${m.key}`}
          x={chart.type === 'bar' ? xOf(m.si, m.i) - 2 : xOf(m.si, m.i) - step / 2}
          y={PAD.top}
          width={chart.type === 'bar' ? barW + 4 : step}
          height={plotH}
          fill="transparent"
          onMouseEnter={() => setHover(m.key)}
          onMouseLeave={() => setHover(null)}
        >
          <title>{`${m.label}: ${fmt(m.v, chart.unit)}`}</title>
        </rect>
      ))}
      {shown && shown.v !== null && (
        <text
          x={xOf(shown.si, shown.i) + (chart.type === 'bar' ? barW / 2 : 0)}
          y={yOf(shown.v) - 8}
          textAnchor="middle"
          className="pointer-events-none fill-kiwi-text font-semibold text-[12px]"
        >
          {fmt(shown.v, chart.unit)}
        </text>
      )}
      <XLabels labels={chart.labels} step={step} />
    </svg>
  );
}

const MAX_SLICES = 8;

function Pie({ chart }: { chart: ChartSpec }) {
  const raw = chart.labels.map((label, i) => ({ label, v: chart.series[0]?.data[i] ?? 0 }));
  const kept = raw.slice(0, MAX_SLICES - 1);
  const rest = raw.slice(MAX_SLICES - 1);
  const slices =
    rest.length > 1
      ? [...kept, { label: t('chart.other'), v: rest.reduce((n, s) => n + (s.v ?? 0), 0) }]
      : raw;
  const total = slices.reduce((n, s) => n + Math.max(0, s.v ?? 0), 0) || 1;
  let angle = -Math.PI / 2;
  const R = 90;
  const r = 52;
  const pt = (a: number, rad: number) => `${100 + rad * Math.cos(a)},${100 + rad * Math.sin(a)}`;
  return (
    <div className="flex flex-wrap items-center gap-4">
      <svg viewBox="0 0 200 200" className="size-44 shrink-0" role="img" aria-label={chart.title}>
        {slices.map((s, i) => {
          const share = Math.max(0, s.v ?? 0) / total;
          const a0 = angle;
          const a1 = angle + share * Math.PI * 2;
          angle = a1;
          if (share <= 0) return null;
          const big = a1 - a0 > Math.PI ? 1 : 0;
          const d =
            share >= 0.9999
              ? `M${pt(-Math.PI / 2, R)}A${R},${R} 0 1 1 ${pt(Math.PI * 1.5 - 0.0001, R)}L${pt(Math.PI * 1.5 - 0.0001, r)}A${r},${r} 0 1 0 ${pt(-Math.PI / 2, r)}Z`
              : `M${pt(a0, R)}A${R},${R} 0 ${big} 1 ${pt(a1, R)}L${pt(a1, r)}A${r},${r} 0 ${big} 0 ${pt(a0, r)}Z`;
          return (
            <path key={i} d={d} strokeWidth={2} className={`${FILL[i]} stroke-kiwi-surface`}>
              <title>{`${s.label}: ${fmt(s.v, chart.unit)}`}</title>
            </path>
          );
        })}
      </svg>
      <ul className="grid gap-1 text-[12px]">
        {slices.map((s, i) => (
          <li key={i} className="flex items-center gap-2 text-kiwi-text">
            <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-sm ${BG[i]}`} />
            <span className="min-w-0 truncate">{s.label}</span>
            <span className="text-kiwi-muted">
              {fmt(s.v, chart.unit)} ({Math.round((Math.max(0, s.v ?? 0) / total) * 100)}%)
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ChartView({ chart, large }: { chart: ChartSpec; large: boolean }) {
  return (
    <figure
      className={`grid min-w-0 gap-2 rounded-xl border border-kiwi-border bg-kiwi-surface p-3 ${large ? '' : 'max-w-xl'}`}
    >
      <figcaption className="font-semibold text-[13px] text-kiwi-text">{chart.title}</figcaption>
      {chart.type === 'pie' ? <Pie chart={chart} /> : <Plot chart={chart} />}
      {chart.type !== 'pie' && chart.series.length > 1 && (
        <ul className="flex flex-wrap gap-3 text-[12px] text-kiwi-text">
          {chart.series.map((s, i) => (
            <li key={i} className="flex items-center gap-1.5">
              <span aria-hidden="true" className={`size-2.5 rounded-sm ${BG[i]}`} />
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <details className="text-[12px]">
        <summary className="cursor-pointer text-kiwi-muted hover:text-kiwi-text">
          {t('chart.showData')}
        </summary>
        <table className="mt-1.5 w-full text-left">
          <thead>
            <tr className="text-kiwi-muted">
              <th className="py-1 pr-3 font-medium">{t('chart.label')}</th>
              {chart.series.map((s, i) => (
                <th key={i} className="py-1 pr-3 font-medium">
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {chart.labels.map((l, i) => (
              <tr key={i} className="border-kiwi-border border-t text-kiwi-text">
                <td className="py-1 pr-3">{l}</td>
                {chart.series.map((s, si) => (
                  <td key={si} className="py-1 pr-3">
                    {fmt(s.data[i], chart.unit)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
