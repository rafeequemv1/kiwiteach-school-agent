import { Download } from 'lucide-react';
import { useRef } from 'react';
import { t } from '../../../i18n';
import { layoutMindMap, NODE_HEIGHT, type PlacedNode, parseMindMap } from './parse';

/** Branch colours, readable as lines and on white nodes in light and dark mode. */
const BRANCH = ['#4f46e5', '#0f766e', '#b45309', '#be123c', '#7c3aed', '#1d4ed8', '#4d7c0f'];
const colourOf = (n: PlacedNode) => (n.branch < 0 ? '#111827' : BRANCH[n.branch % BRANCH.length]);
const MAX_CHARS = 26;

/**
 * A mind map the assistant wrote, drawn as a left-to-right tree. The SVG uses
 * plain colours (no theme classes) so the downloaded image looks the same.
 */
export function MindMap({ source }: { source: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const root = parseMindMap(source);
  if (!root) return <p className="text-kiwi-muted text-sm">{t('made.unreadable')}</p>;
  const { nodes, width, height } = layoutMindMap(root);
  const pad = 12;

  const download = () => {
    if (!svg.current) return;
    const xml = new XMLSerializer().serializeToString(svg.current);
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${root.text.replace(/[^\w -]+/g, '').trim() || 'mind-map'}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <figure className="grid min-w-0 gap-2">
      <div className="overflow-x-auto rounded-xl border border-kiwi-border bg-white">
        <svg
          ref={svg}
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label={`${t('made.mindmap')}: ${root.text}`}
          width={width + pad * 2}
          height={height + pad * 2}
          viewBox={`${-pad} ${-pad} ${width + pad * 2} ${height + pad * 2}`}
          fontFamily="system-ui, sans-serif"
          fontSize="13"
          className="block"
        >
          <rect
            x={-pad}
            y={-pad}
            width={width + pad * 2}
            height={height + pad * 2}
            fill="#ffffff"
          />
          {nodes.map((n, i) =>
            n.parent ? (
              <path
                key={`e${i}`}
                d={edge(n.parent, n)}
                fill="none"
                stroke={colourOf(n)}
                strokeOpacity="0.55"
                strokeWidth={n.depth === 1 ? 2.5 : 1.5}
              />
            ) : null,
          )}
          {nodes.map((n, i) => (
            <g key={`n${i}`}>
              <title>{n.text}</title>
              <rect
                x={n.x}
                y={n.y - NODE_HEIGHT / 2}
                width={n.width}
                height={NODE_HEIGHT}
                rx={n.depth === 0 ? 14 : 8}
                fill={n.depth === 0 ? '#111827' : n.depth === 1 ? colourOf(n) : '#ffffff'}
                stroke={colourOf(n)}
                strokeWidth="1.5"
              />
              <text
                x={n.x + n.width / 2}
                y={n.y}
                dominantBaseline="central"
                textAnchor="middle"
                fill={n.depth <= 1 ? '#ffffff' : '#111827'}
                fontWeight={n.depth <= 1 ? 600 : 400}
              >
                {n.text.length > MAX_CHARS ? `${n.text.slice(0, MAX_CHARS - 1)}…` : n.text}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <figcaption className="sr-only">{t('made.mindmap')}</figcaption>
      <button
        type="button"
        onClick={download}
        className="inline-flex items-center gap-1.5 justify-self-start rounded-lg border border-kiwi-border px-2.5 py-1.5 text-sm hover:bg-kiwi-hover"
      >
        <Download aria-hidden="true" className="size-4" />
        {t('made.svg')}
      </button>
    </figure>
  );
}

function edge(from: PlacedNode, to: PlacedNode) {
  const x1 = from.x + from.width;
  const x2 = to.x;
  const mid = (x1 + x2) / 2;
  return `M${x1},${from.y} C${mid},${from.y} ${mid},${to.y} ${x2},${to.y}`;
}
