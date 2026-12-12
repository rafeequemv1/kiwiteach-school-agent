import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { forwardRef, useMemo, useRef, useState } from 'react';
import { t } from '../../../i18n';
import { madePlain } from './clean-text';
import { layoutMindMap, type PlacedNode } from './mind-map-layout';
import { parseMindMap } from './parse';
import { DownloadButton, fileName, PrintButton, TOOL_BUTTON, usePrint } from './print';

/** Branch colours, readable as lines and on white nodes in light and dark mode. */
const BRANCH = ['#4f46e5', '#0f766e', '#b45309', '#be123c', '#7c3aed', '#1d4ed8', '#4d7c0f'];
const colourOf = (n: PlacedNode) => (n.branch < 0 ? '#111827' : BRANCH[n.branch % BRANCH.length]);
const PAD = 12;

/**
 * A mind map the assistant wrote, drawn as a left-to-right tree (as the old
 * app's mind map pane): branches open and close, and it downloads as an
 * image or prints. The SVG uses plain colours (no theme classes) so the
 * downloaded image looks the same.
 */
export function MindMap({ source }: { source: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const root = useMemo(() => parseMindMap(source), [source]);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const printer = usePrint();
  if (!root) return <p className="text-kiwi-muted text-sm">{t('made.unreadable')}</p>;
  const layout = layoutMindMap(root, collapsed);
  const name = fileName(madePlain(root.text), 'mind-map');
  const toggle = (id: string) => {
    const next = new Set(collapsed);
    if (!next.delete(id)) next.add(id);
    setCollapsed(next);
  };
  const branches = root.children.map((_, i) => `0.${i}`);

  const xml = () => (svg.current ? new XMLSerializer().serializeToString(svg.current) : '');
  const save = (href: string, ext: string) => {
    const a = document.createElement('a');
    a.href = href;
    a.download = `${name}.${ext}`;
    a.click();
  };
  const downloadSvg = () => {
    const url = URL.createObjectURL(new Blob([xml()], { type: 'image/svg+xml' }));
    save(url, 'svg');
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  // The policy allows data: pictures (not blob:), so the SVG is drawn from a data URL.
  const downloadPng = () => {
    const box = svg.current?.viewBox.baseVal;
    if (!box) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = box.width * 2;
      canvas.height = box.height * 2;
      const g = canvas.getContext('2d');
      if (!g) return;
      g.scale(2, 2);
      g.drawImage(img, 0, 0, box.width, box.height);
      save(canvas.toDataURL('image/png'), 'png');
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml())}`;
  };

  return (
    <figure className="grid min-w-0 gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCollapsed(new Set())}
          disabled={collapsed.size === 0}
          className={`${TOOL_BUTTON} disabled:opacity-50`}
        >
          <ChevronsUpDown aria-hidden="true" className="size-4" />
          {t('made.expandAll')}
        </button>
        <button
          type="button"
          onClick={() => setCollapsed(new Set(branches))}
          className={TOOL_BUTTON}
        >
          <ChevronsDownUp aria-hidden="true" className="size-4" />
          {t('made.collapseAll')}
        </button>
        <DownloadButton label={t('made.png')} onClick={downloadPng} />
        <DownloadButton label={t('made.svg')} onClick={downloadSvg} />
        <PrintButton
          label={t('made.printMap')}
          onClick={() =>
            printer.print(
              <MapSvg nodes={layout.nodes} width={layout.width} height={layout.height} fit />,
            )
          }
        />
      </div>
      <div className="overflow-x-auto rounded-xl border border-kiwi-border bg-white">
        <div className="relative w-fit">
          <MapSvg
            ref={svg}
            label={`${t('made.mindmap')}: ${madePlain(root.text)}`}
            nodes={layout.nodes}
            width={layout.width}
            height={layout.height}
            toggles
          />
          {/* Buttons over the open/close circles drawn in the SVG. */}
          {layout.nodes
            .filter((n) => n.depth > 0 && n.hasChildren)
            .map((n) => (
              <button
                key={n.id}
                type="button"
                aria-label={t('made.toggleNode', { name: madePlain(n.text) })}
                aria-expanded={!n.collapsed}
                onClick={() => toggle(n.id)}
                className="absolute size-5 rounded-full focus-visible:outline-2 focus-visible:outline-brand-500"
                style={{ left: n.x + n.width + 8 + PAD - 10, top: n.y + PAD - 10 }}
              />
            ))}
        </div>
      </div>
      <figcaption className="sr-only">{t('made.mindmap')}</figcaption>
      {printer.portal}
    </figure>
  );
}

const MapSvg = forwardRef<
  SVGSVGElement,
  {
    nodes: PlacedNode[];
    width: number;
    height: number;
    label?: string;
    fit?: boolean;
    toggles?: boolean;
  }
>(function MapSvg({ nodes, width, height, label, fit, toggles }, ref) {
  const w = width + PAD * 2 + 16;
  const h = height + PAD * 2;
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={label}
      width={fit ? '100%' : w}
      height={fit ? undefined : h}
      viewBox={`${-PAD} ${-PAD} ${w} ${h}`}
      fontFamily="system-ui, sans-serif"
      fontSize="13"
      className="block"
    >
      <rect x={-PAD} y={-PAD} width={w} height={h} fill="#ffffff" />
      {nodes.map((n) =>
        n.parent ? (
          <path
            key={`e${n.id}`}
            d={edge(n.parent, n)}
            fill="none"
            stroke={colourOf(n)}
            strokeOpacity="0.55"
            strokeWidth={n.depth === 1 ? 2.5 : 1.5}
          />
        ) : null,
      )}
      {nodes.map((n) => {
        const light = n.depth <= 1;
        return (
          <g key={`n${n.id}`}>
            <title>{madePlain(n.text)}</title>
            <rect
              x={n.x}
              y={n.y - n.height / 2}
              width={n.width}
              height={n.height}
              rx={n.depth === 0 ? 14 : 8}
              fill={n.depth === 0 ? '#111827' : n.depth === 1 ? colourOf(n) : '#ffffff'}
              stroke={colourOf(n)}
              strokeWidth="1.5"
            />
            <text
              x={n.x + n.width / 2}
              y={n.y - ((n.lines.length - 1) * 15) / 2}
              dominantBaseline="central"
              textAnchor="middle"
              fill={light ? '#ffffff' : '#111827'}
              fontWeight={light ? 600 : 400}
            >
              {n.lines.map((line, i) => (
                <tspan key={i} x={n.x + n.width / 2} dy={i === 0 ? 0 : 15}>
                  {madePlain(line)}
                </tspan>
              ))}
            </text>
            {toggles && n.depth > 0 && n.hasChildren && (
              <g>
                <circle
                  cx={n.x + n.width + 8}
                  cy={n.y}
                  r={7}
                  fill="#ffffff"
                  stroke={colourOf(n)}
                  strokeWidth="1.5"
                />
                <path
                  d={`M${n.x + n.width + 4.5},${n.y} h7${n.collapsed ? ` M${n.x + n.width + 8},${n.y - 3.5} v7` : ''}`}
                  stroke={colourOf(n)}
                  strokeWidth="1.5"
                />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
});

function edge(from: PlacedNode, to: PlacedNode) {
  const x1 = from.x + from.width + (from.depth > 0 && from.hasChildren ? 15 : 0);
  const x2 = to.x;
  const mid = (x1 + x2) / 2;
  return `M${x1},${from.y} C${mid},${from.y} ${mid},${to.y} ${x2},${to.y}`;
}
