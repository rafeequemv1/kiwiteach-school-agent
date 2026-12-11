import { t } from '../../../i18n';
import { ClassCell, type ViewProps } from './cells';
import { type BoardColumn, createdLabel, PILL } from './types';

/**
 * Board: one column per status (the old KanbanBoard.tsx). Statuses here follow
 * from the tests' own dates, so cards cannot be dragged between columns.
 */
export function BoardView({ columns, ...props }: ViewProps & { columns: BoardColumn[] }) {
  const { items, classNames, schoolNames, onOpen } = props;
  return (
    <div className="flex h-full min-h-0 w-full overflow-x-auto overflow-y-hidden rounded-lg border border-kiwi-border bg-kiwi-surface-muted shadow-sm">
      {columns.map((col) => {
        const cards = items.filter((i) => i.status === col.key);
        return (
          <section
            key={col.key}
            aria-label={col.label}
            className="flex min-h-0 min-w-[168px] flex-1 flex-col border-kiwi-border border-r bg-kiwi-bg last:border-r-0"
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
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2.5">
              {cards.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-kiwi-border bg-kiwi-surface px-2 py-2 shadow-sm transition-[box-shadow,border-color] hover:border-kiwi-border-strong hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => onOpen(item)}
                    className="block w-full truncate text-left font-medium text-[13px] text-kiwi-text hover:underline"
                  >
                    {item.name}
                  </button>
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
                </div>
              ))}
              {cards.length === 0 && (
                <p className="py-10 text-center text-[11px] text-kiwi-faint">
                  {t('wsTests.boardEmpty')}
                </p>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
