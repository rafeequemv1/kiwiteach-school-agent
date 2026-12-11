import type { ReactNode } from 'react';
import { t } from '../../../i18n';
import { type ExplorerItem, PILL_WARN } from './types';

/** What every view needs besides the tests themselves. */
export type ViewProps = {
  items: ExplorerItem[];
  classNames: Map<string, string>;
  schoolNames: Map<string, string>;
  selected: Set<string>;
  onToggle: (id: string) => void;
  onOpen: (item: ExplorerItem) => void;
  /** Rows and cards can be dragged onto folders or board columns. */
  draggable?: boolean;
  /** The ⋮ menu on each test. */
  actions?: (item: ExplorerItem) => ReactNode;
};

/** "Class · Institute": the classes a test is set for, or the school alone. */
export function ClassCell({
  item,
  classNames,
  schoolNames,
  compact = false,
}: {
  item: ExplorerItem;
  classNames: Map<string, string>;
  schoolNames: Map<string, string>;
  compact?: boolean;
}) {
  const school = schoolNames.get(item.schoolId) ?? '';
  const size = compact ? 'text-[10px]' : 'text-[11px]';
  if (item.classIds === null) {
    return <span className={`min-w-0 truncate text-kiwi-muted ${size}`}>{school}</span>;
  }
  if (item.classIds.length === 0) {
    return (
      <span
        title={t('wsTests.unassignedHint')}
        className={`inline-flex items-center rounded-full px-2 py-0.5 font-semibold ${
          compact ? 'text-[9px]' : 'text-[10px]'
        } ${PILL_WARN}`}
      >
        {t('wsTests.unassigned')}
      </span>
    );
  }
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      {item.classIds.map((id) => (
        <span key={id} className={`min-w-0 truncate ${size}`}>
          <span className="font-medium text-kiwi-text">{classNames.get(id) ?? '—'}</span>
          <span className="text-kiwi-muted"> · {school}</span>
        </span>
      ))}
    </span>
  );
}

export function SelectBox({
  item,
  selected,
  onToggle,
}: {
  item: ExplorerItem;
  selected: Set<string>;
  onToggle: (id: string) => void;
}) {
  return (
    <input
      type="checkbox"
      checked={selected.has(item.id)}
      onChange={() => onToggle(item.id)}
      aria-label={t('wsTests.select', { name: item.name })}
      className="size-3.5 rounded border-kiwi-border-strong accent-zinc-900 dark:accent-white"
    />
  );
}
