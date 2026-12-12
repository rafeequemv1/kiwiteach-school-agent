import { BookOpen, FileInput, LayoutGrid, List, Plus } from 'lucide-react';
import { t } from '../../i18n';
import { DARK_BUTTON, LIGHT_BUTTON } from '../../workspace';

export type View = 'grid' | 'list';

const toggle = (active: boolean) =>
  `rounded-sm p-1.5 ${active ? 'bg-kiwi-surface text-kiwi-text shadow-sm' : 'text-kiwi-muted hover:text-kiwi-text'}`;

/** The directory header's grid/list toggle, bulk import and add student. */
export function HeaderActions({
  view,
  onView,
  disabled,
  onImport,
  onAdd,
  onSyllabus,
}: {
  view: View;
  onView: (view: View) => void;
  disabled: boolean;
  onImport: () => void;
  onAdd: () => void;
  onSyllabus: () => void;
}) {
  return (
    <>
      <div className="inline-flex rounded-md border border-kiwi-border bg-kiwi-surface-muted p-0.5 shadow-sm">
        <button
          type="button"
          onClick={() => onView('grid')}
          className={toggle(view === 'grid')}
          title={t('ws.students.grid')}
          aria-label={t('ws.students.grid')}
          aria-pressed={view === 'grid'}
        >
          <LayoutGrid aria-hidden="true" className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => onView('list')}
          className={toggle(view === 'list')}
          title={t('ws.students.details')}
          aria-label={t('ws.students.details')}
          aria-pressed={view === 'list'}
        >
          <List aria-hidden="true" className="size-4" />
        </button>
      </div>
      <button type="button" onClick={onSyllabus} className={LIGHT_BUTTON}>
        <BookOpen aria-hidden="true" className="size-3.5 text-sky-600" />
        {t('syllabus.title')}
      </button>
      <button type="button" onClick={onImport} disabled={disabled} className={LIGHT_BUTTON}>
        <FileInput aria-hidden="true" className="size-3.5 text-emerald-600" />
        {t('ws.students.bulkImport')}
      </button>
      <button type="button" onClick={onAdd} disabled={disabled} className={DARK_BUTTON}>
        <Plus aria-hidden="true" className="size-3.5" />
        {t('students.add')}
      </button>
    </>
  );
}
