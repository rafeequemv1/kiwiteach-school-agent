import { useState } from 'react';
import { t } from '../../../i18n';
import { WrittenBadge } from '../written-test';
import { ClassCell, type ViewProps } from './cells';
import {
  type BoardColumn,
  createdLabel,
  dragItemId,
  type ExplorerItem,
  isItemDrag,
  PILL,
  setDragItem,
} from './types';

/**
 * Board: one column per status (the old KanbanBoard.tsx). With `onDrop`, a
 * card dragged to another column takes that status; without it (statuses that
 * follow from the tests' own dates) cards stay put.
 */
export function BoardView({
  columns,
  onDrop,
  ...props
}: ViewProps & {
  columns: BoardColumn[];
  onDrop?: (item: ExplorerItem, status: string) => void;
}) {
  const { items, classNames, schoolNames, onOpen, actions } = props;
  const [over, setOver] = useState<string | null>(null);
  return (
    <div className="flex h-full min-h-0 w-full overflow-x-auto overflow-y-hidden rounded-lg border border-kiwi-border bg-kiwi-surface-muted shadow-sm">
      {columns.map((col) => {
        const cards = items.filter((i) => i.status === col.key);
        return (
          <section
            key={col.key}
            aria-label={col.label}
            onDragOver={(e) => {
              if (!onDrop || !isItemDrag(e)) return;
              e.preventDefault();
              setOver(col.key);
            }}
            onDragLeave={() => setOver(null)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(null);
              const item = items.find((i) => i.id === dragItemId(e));
              if (onDrop && item && item.status !== col.key) onDrop(item, col.key);
            }}
            className={`flex min-h-0 min-w-[168px] flex-1 flex-col border-kiwi-border border-r last:border-r-0 ${
              over === col.key ? 'bg-sky-50 dark:bg-sky-500/10' : 'bg-kiwi-bg'
            }`}
          >
            <div className="flex shrink-0 items-center justify-between border-kiwi-border border-b bg-kiwi-surface-muted px-3 py-2.5">
              <span className="font-semibold text-[11px] text-kiwi-muted uppercase tracking-wide">
                {col.label}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 font-semibold text-[10px] tabular-nums ${PILL}`}
              >
                {cards.length}
              </span>
            </div>
            <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2.5">
              {cards.map((item) => (
                <li
                  key={item.id}
                  draggable={!!onDrop}
                  onDragStart={(e) => setDragItem(e, item.id)}
                  className="rounded-lg border border-kiwi-border bg-kiwi-surface px-2 py-2 shadow-sm transition-[box-shadow,border-color] hover:border-kiwi-border-strong hover:shadow-md"
                >
                  <div className="flex items-start gap-1">
                    <button
                      type="button"
                      onClick={() => onOpen(item)}
                      className="block min-w-0 flex-1 truncate text-left font-medium text-[13px] text-kiwi-text hover:underline"
                    >
                      {item.name}
                    </button>
                    {item.written && <WrittenBadge />}
                    {actions?.(item)}
                  </div>
                  <p className="mt-0.5 text-[11px] text-kiwi-muted">
                    {t('wsTests.q', { count: item.questionCount })} · {item.statusLabel}
                  </p>
                  <div className="mt-1">
                    <ClassCell
                      item={item}
                      classNames={classNames}
                      schoolNames={schoolNames}
                      compact
                    />
                  </div>
                  <p className="mt-0.5 text-[10px] text-kiwi-faint">{createdLabel(item.date)}</p>
                </li>
              ))}
              {cards.length === 0 && (
                <li className="py-10 text-center text-[11px] text-kiwi-faint">
                  {t('wsTests.boardEmpty')}
                </li>
              )}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
