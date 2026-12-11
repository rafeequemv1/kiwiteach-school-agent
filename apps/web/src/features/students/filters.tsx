import type { SchoolClass } from '@kiwiteach/shared';
import { Search } from 'lucide-react';
import { t } from '../../i18n';
import { NewClass } from './new-class';

const LABEL = 'mb-2 block font-black text-[10px] text-kiwi-faint uppercase tracking-widest';
const SELECT =
  'w-full rounded-md border border-kiwi-border bg-kiwi-surface px-4 py-2 font-medium text-kiwi-text-2 text-xs shadow-sm outline-none focus:border-kiwi-border-strong';

/** The directory's left column: search, campus (school) and class, plus making a class. */
export function Filters({
  schools,
  schoolId,
  onSchool,
  classes,
  classId,
  onClass,
  search,
  onSearch,
}: {
  schools: { id: string; name: string }[];
  schoolId: string;
  onSchool: (schoolId: string) => void;
  classes: SchoolClass[];
  classId: string | null;
  onClass: (classId: string | null) => void;
  search: string;
  onSearch: (value: string) => void;
}) {
  return (
    <aside className="w-full shrink-0 overflow-y-auto border-kiwi-border border-b bg-kiwi-surface px-4 py-3 md:w-80 md:border-r md:border-b-0">
      <div className="space-y-4">
        <div>
          <p className={LABEL}>{t('ws.students.filters')}</p>
          <label className="relative block">
            <span className="sr-only">{t('students.search')}</span>
            <Search
              aria-hidden="true"
              className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-3 size-4 text-kiwi-faint"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              placeholder={t('ws.students.search')}
              maxLength={100}
              className="w-full rounded-md border border-kiwi-border bg-kiwi-surface py-2 pr-4 pl-10 text-kiwi-text text-sm shadow-sm outline-none placeholder:text-kiwi-faint focus:border-kiwi-border-strong"
            />
          </label>
        </div>

        <div>
          <label htmlFor="students-campus" className={LABEL}>
            {t('ws.students.campus')}
          </label>
          <select
            id="students-campus"
            value={schoolId}
            onChange={(e) => onSchool(e.target.value)}
            className={SELECT}
          >
            {schools.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="students-class" className={LABEL}>
            {t('ws.students.class')}
          </label>
          <select
            id="students-class"
            value={classId ?? ''}
            onChange={(e) => onClass(e.target.value || null)}
            className={SELECT}
          >
            <option value="">{t('ws.students.allClasses')}</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.studentCount})
              </option>
            ))}
          </select>
          <NewClass schoolId={schoolId} onCreated={(id) => onClass(id)} />
        </div>
      </div>
    </aside>
  );
}
