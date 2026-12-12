import { FileText } from 'lucide-react';
import { t } from '../../../i18n';
import { WrittenBadge } from '../written-test';
import { ClassCell, SelectBox, type ViewProps } from './cells';
import { createdLabel, ROW_GRID, setDragItem } from './types';

/** Details: the old explorer table (WorkspaceChrome.tsx explorerHeaderRowClass). */
export function DetailsView({
  dateHeader,
  allSelected,
  onToggleAll,
  ...props
}: ViewProps & { dateHeader: string; allSelected: boolean; onToggleAll: () => void }) {
  const { items, classNames, schoolNames, selected, onToggle, onOpen, draggable, actions } = props;
  return (
    <div className="overflow-x-auto rounded-md border border-kiwi-border bg-kiwi-surface shadow-sm">
      <div
        className={`${ROW_GRID} min-w-[640px] border-kiwi-border border-b bg-kiwi-surface-muted px-3 py-2 font-medium text-[11px] text-kiwi-muted`}
      >
        <div className="flex items-center justify-center">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={onToggleAll}
            aria-label={t('wsTests.selectAllVisible')}
            className="size-3.5 rounded border-kiwi-border-strong accent-zinc-900 dark:accent-white"
          />
        </div>
        <span>{t('wsTests.col.name')}</span>
        <span>{t('wsTests.col.class')}</span>
        <span>{dateHeader}</span>
        <span>{t('wsTests.col.status')}</span>
        <span className="text-right"> </span>
      </div>
      <ul>
        {items.map((item) => (
          <li
            key={item.id}
            draggable={draggable}
            onDragStart={(e) => setDragItem(e, item.id)}
            className={`${ROW_GRID} min-w-[640px] border-kiwi-border border-b px-3 py-2 text-sm last:border-b-0 hover:bg-kiwi-hover ${
              selected.has(item.id) ? 'bg-kiwi-surface-muted' : ''
            }`}
          >
            <div className="flex items-center justify-center">
              <SelectBox item={item} selected={selected} onToggle={onToggle} />
            </div>
            <div className="flex min-w-0 items-center gap-2">
              <FileText aria-hidden="true" className="size-4 shrink-0 text-amber-600" />
              <button
                type="button"
                onClick={() => onOpen(item)}
                className="min-w-0 truncate text-left font-medium text-kiwi-text hover:underline"
              >
                {item.name}
              </button>
              {item.written && <WrittenBadge />}
            </div>
            <div className="flex min-w-0 items-center">
              <ClassCell item={item} classNames={classNames} schoolNames={schoolNames} />
            </div>
            <div className="truncate text-kiwi-text-2 text-xs">{createdLabel(item.date)}</div>
            <div className="truncate text-kiwi-text-2 text-xs">{item.statusLabel}</div>
            <div className="flex items-center justify-end gap-1">
              <span className="text-kiwi-text-2 text-xs tabular-nums">{item.questionCount}</span>
              {actions?.(item)}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Icons: a grid of document glyphs, as the old explorer's icon view. */
export function IconsView(props: ViewProps) {
  const { items, classNames, schoolNames, selected, onToggle, onOpen, draggable, actions } = props;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
      {items.map((item) => (
        <li
          key={item.id}
          draggable={draggable}
          onDragStart={(e) => setDragItem(e, item.id)}
          className={`group relative flex flex-col items-center rounded-md p-2.5 text-center transition-colors hover:bg-kiwi-hover ${
            selected.has(item.id) ? 'bg-kiwi-surface-muted ring-1 ring-kiwi-border' : ''
          }`}
        >
          <div className="absolute top-1 left-1 z-10 flex rounded-md bg-kiwi-surface/90 p-0.5 shadow-sm backdrop-blur-sm">
            <SelectBox item={item} selected={selected} onToggle={onToggle} />
          </div>
          {actions && <div className="absolute top-1 right-1 z-10">{actions(item)}</div>}
          <button
            type="button"
            onClick={() => onOpen(item)}
            className="flex w-full flex-col items-center gap-1.5 outline-none"
          >
            <FileText
              aria-hidden="true"
              strokeWidth={1.15}
              className="h-14 w-11 shrink-0 text-kiwi-text-2"
            />
            <span className="line-clamp-2 max-w-[128px] font-medium text-[12px] text-kiwi-text leading-tight">
              {item.name}
            </span>
            <span className="text-[10px] text-kiwi-muted">
              {t('wsTests.qs', { count: item.questionCount })} · {item.statusLabel}
            </span>
            {item.written && <WrittenBadge />}
          </button>
          <div className="mt-0.5 flex max-w-[128px] justify-center">
            <ClassCell item={item} classNames={classNames} schoolNames={schoolNames} compact />
          </div>
          <span className="line-clamp-2 max-w-[128px] text-[9px] text-kiwi-faint leading-tight">
            {createdLabel(item.date)}
          </span>
        </li>
      ))}
    </ul>
  );
}
