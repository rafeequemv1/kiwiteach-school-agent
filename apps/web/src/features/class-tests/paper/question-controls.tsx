import { DIFFICULTIES, STYLE_KINDS } from '@kiwiteach/shared';
import { ArrowDown, ArrowUp, GripVertical, RefreshCw, Shapes, Signal, Tag } from 'lucide-react';
import { t } from '../../../i18n';
import { QuietButton } from '../../../ui';
import { KebabMenu, type MenuItem } from '../explorer/kebab-menu';
import type { ReplaceOptions } from '../use-class-tests';

/**
 * Under each question of the paper: its chapter, move up and down (or drag
 * the handle), Replace (same difficulty and style), the old replace menu's
 * other choices, and Remove.
 */
export function QuestionControls({
  number,
  chapterName,
  hasTopic,
  first,
  last,
  busy,
  onMove,
  onReplace,
  onRemove,
}: {
  number: number;
  chapterName: string | null;
  hasTopic: boolean;
  first: boolean;
  last: boolean;
  busy: boolean;
  onMove: (by: -1 | 1) => void;
  onReplace: (options: ReplaceOptions) => void;
  onRemove: () => void;
}) {
  const options: MenuItem[] = [
    ...DIFFICULTIES.map((d) => ({
      label: t('replace.difficulty', { difficulty: d }),
      icon: Signal,
      onClick: () => onReplace({ difficulty: d, kind: 'any' }),
    })),
    ...STYLE_KINDS.map((k) => ({
      label: t('replace.style', { style: t(`bank.kind.${k}`) }),
      icon: Shapes,
      onClick: () => onReplace({ kind: k, difficulty: 'any' }),
    })),
    ...(hasTopic
      ? [
          {
            label: t('replace.sameTopic'),
            icon: Tag,
            onClick: () => onReplace({ sameTopic: 'true' }),
          },
        ]
      : []),
    {
      label: t('replace.anything'),
      icon: RefreshCw,
      onClick: () => onReplace({ difficulty: 'any', kind: 'any' }),
    },
  ];
  return (
    <div className="flex flex-wrap items-center gap-1 border-kiwi-border border-t pt-3">
      <span
        aria-hidden="true"
        title={t('paper.drag')}
        className="cursor-grab text-kiwi-faint active:cursor-grabbing"
      >
        <GripVertical className="size-4" />
      </span>
      <QuietButton
        aria-label={t('paper.moveUp', { n: number })}
        disabled={busy || first}
        onClick={() => onMove(-1)}
      >
        <ArrowUp aria-hidden="true" className="size-4" />
      </QuietButton>
      <QuietButton
        aria-label={t('paper.moveDown', { n: number })}
        disabled={busy || last}
        onClick={() => onMove(1)}
      >
        <ArrowDown aria-hidden="true" className="size-4" />
      </QuietButton>
      <span className="ml-1 min-w-0 truncate text-kiwi-muted text-xs">{chapterName}</span>
      <span className="flex-1" />
      <QuietButton disabled={busy} onClick={() => onReplace({})} title={t('replace.sameHint')}>
        {t('tests.replace')}
      </QuietButton>
      <KebabMenu label={t('replace.more', { n: number })} items={options} />
      <QuietButton disabled={busy} onClick={onRemove}>
        {t('tests.remove')}
      </QuietButton>
    </div>
  );
}
