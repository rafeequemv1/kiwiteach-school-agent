import type { BankMapKind, BankMapNode } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { layoutMap, PILL_H, type Placed } from './layout';

/** Pill colours by level, as in the old map. */
const KIND_STYLE: Record<BankMapKind, string> = {
  collection: 'fill-indigo-50 stroke-indigo-300',
  subject: 'fill-emerald-50 stroke-emerald-300',
  class: 'fill-sky-50 stroke-sky-300',
  chapter: 'fill-amber-50 stroke-amber-300',
  topic: 'fill-zinc-50 stroke-zinc-300',
};
const MIX = [
  ['easy', 'fill-emerald-500'],
  ['medium', 'fill-amber-500'],
  ['hard', 'fill-rose-500'],
  ['other', 'fill-zinc-300'],
] as const;

export function nodeLabel(n: BankMapNode): string {
  if (n.label) return n.label;
  return n.kind === 'topic' ? t('bankMap.noTopic') : t('bankMap.other');
}

const short = (s: string) => (s.length > 26 ? `${s.slice(0, 25)}…` : s);

function hint(n: BankMapNode): string {
  return [
    `${t(`bankMap.kind.${n.kind}`)}: ${nodeLabel(n)}`,
    t('bankMap.count', { count: n.count.toLocaleString() }),
    t('bankMap.mix', n.mix),
  ].join('\n');
}

/**
 * The mind map as SVG (no library): pills joined by curves, a count on each
 * and a thin bar with the difficulty mix. Clicking a branch opens or closes
 * it; a chapter's arrow (and a topic) opens the chapter's questions.
 */
export function BankMapCanvas({
  root,
  open,
  onToggle,
  onOpenChapter,
}: {
  root: BankMapNode;
  open: ReadonlySet<string>;
  onToggle: (id: string) => void;
  onOpenChapter: (chapterId: string) => void;
}) {
  const { items, width, height } = layoutMap(root, open, nodeLabel);
  return (
    <div
      role="tree"
      aria-label={t('bankMap.title')}
      className="overflow-auto rounded-xl border border-kiwi-border bg-kiwi-surface"
    >
      <svg
        width={width}
        height={height + 16}
        viewBox={`0 -8 ${width} ${height + 16}`}
        className="text-kiwi-text"
      >
        <title>{t('bankMap.title')}</title>
        {items.map((p) =>
          p.parent ? (
            <path
              key={`e-${p.node.id}`}
              d={edge(p.parent, p)}
              className="fill-none stroke-zinc-300"
              strokeWidth={1.5}
            />
          ) : null,
        )}
        {items.map((p) => (
          <Pill key={p.node.id} p={p} onToggle={onToggle} onOpenChapter={onOpenChapter} />
        ))}
      </svg>
    </div>
  );
}

function edge(from: Placed, to: Placed): string {
  const x1 = from.x + from.w;
  const x2 = to.x;
  const mid = (x1 + x2) / 2;
  return `M${x1},${from.y} C${mid},${from.y} ${mid},${to.y} ${x2},${to.y}`;
}

function Pill({
  p,
  onToggle,
  onOpenChapter,
}: {
  p: Placed;
  onToggle: (id: string) => void;
  onOpenChapter: (chapterId: string) => void;
}) {
  const { node } = p;
  const branch = node.children.length > 0;
  const chapterId = node.chapterId;
  const act = () => {
    if (branch) onToggle(node.id);
    else if (chapterId) onOpenChapter(chapterId);
  };
  const top = p.y - PILL_H / 2;
  let at = p.x + 10;
  const barW = p.w - 20;
  return (
    <g>
      <g
        role="treeitem"
        aria-expanded={branch ? p.open : undefined}
        aria-label={`${nodeLabel(node)}, ${t('bankMap.count', { count: node.count })}`}
        tabIndex={0}
        className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-zinc-900"
        onClick={act}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            act();
          }
        }}
      >
        <title>{hint(node)}</title>
        <rect
          x={p.x}
          y={top}
          width={p.w}
          height={PILL_H}
          rx={PILL_H / 2}
          className={KIND_STYLE[node.kind]}
          strokeWidth={1.25}
        />
        <text x={p.x + 12} y={p.y + 3} className="fill-current text-[12px] font-medium">
          {branch ? (p.open ? '− ' : '+ ') : ''}
          {short(nodeLabel(node))}
        </text>
        <text
          x={p.x + p.w - 10}
          y={p.y + 3}
          textAnchor="end"
          className="fill-zinc-500 text-[11px] tabular-nums"
        >
          {node.count.toLocaleString()}
        </text>
        {node.count > 0 &&
          MIX.map(([key, cls]) => {
            const w = (barW * node.mix[key]) / node.count;
            const x = at;
            at += w;
            return w > 0 ? (
              <rect key={key} x={x} y={top + PILL_H - 5} width={w} height={2.5} className={cls} />
            ) : null;
          })}
      </g>
      {node.kind === 'chapter' && chapterId && (
        // biome-ignore lint/a11y/useSemanticElements: an SVG shape cannot be an HTML button.
        <g
          role="button"
          tabIndex={0}
          aria-label={`${t('bankMap.openChapter')}: ${nodeLabel(node)}`}
          className="cursor-pointer"
          onClick={() => onOpenChapter(chapterId)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpenChapter(chapterId);
            }
          }}
        >
          <title>{t('bankMap.openChapter')}</title>
          <circle
            cx={p.x + p.w + 14}
            cy={p.y}
            r={10}
            className="fill-white stroke-amber-400 hover:fill-amber-100"
          />
          <path
            d={`M${p.x + p.w + 10},${p.y + 4} L${p.x + p.w + 18},${p.y - 4} M${p.x + p.w + 13},${p.y - 4} L${p.x + p.w + 18},${p.y - 4} L${p.x + p.w + 18},${p.y + 1}`}
            className="fill-none stroke-amber-700"
            strokeWidth={1.5}
          />
        </g>
      )}
    </g>
  );
}
