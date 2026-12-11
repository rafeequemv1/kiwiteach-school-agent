import { CalendarDays, Columns3, LayoutGrid, LayoutList } from 'lucide-react';
import { t } from '../../../i18n';
import { PILL_ACTIVE, type ViewMode } from './types';

const VIEWS = [
  ['icons', LayoutGrid],
  ['list', LayoutList],
  ['kanban', Columns3],
  ['calendar', CalendarDays],
] as const;

/** Icons / Details / Board / Calendar, the old explorer's segmented switcher. */
export function ViewToggle({
  mode,
  onChange,
  boardDisabled,
}: {
  mode: ViewMode;
  onChange: (mode: ViewMode) => void;
  boardDisabled: boolean;
}) {
  return (
    <div className="inline-flex flex-wrap rounded-md border border-kiwi-border bg-kiwi-surface-muted p-0.5 shadow-sm">
      {VIEWS.map(([view, Icon]) => {
        const label = t(`wsTests.view.${view}`);
        const disabled = view === 'kanban' && boardDisabled;
        return (
          <span key={view} title={disabled ? t('wsTests.noBoard') : undefined} className="flex">
            <button
              type="button"
              disabled={disabled}
              aria-pressed={mode === view}
              onClick={() => onChange(view)}
              title={disabled ? undefined : label}
              className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 font-medium text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                mode === view ? `${PILL_ACTIVE} shadow-sm` : 'text-kiwi-muted hover:bg-kiwi-hover'
              }`}
            >
              <Icon aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          </span>
        );
      })}
    </div>
  );
}
