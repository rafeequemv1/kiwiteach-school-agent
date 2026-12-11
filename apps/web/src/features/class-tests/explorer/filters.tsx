import type { ReactNode } from 'react';
import { t } from '../../../i18n';
import { PILL, PILL_ACTIVE } from './types';

type Named = { id: string; name: string };

const LABEL = 'mb-2 font-black text-[10px] text-kiwi-faint uppercase tracking-widest';
const NOTE = 'text-[12px] text-kiwi-muted';

/** The left column: institutes (the person's schools), then that school's classes. */
export function ExplorerFilters({
  schools,
  school,
  onSchool,
  classes,
  classesLoaded,
  classId,
  onClass,
  classesLinked,
  children,
}: {
  schools: Named[];
  school: string;
  onSchool: (id: string) => void;
  classes: Named[];
  classesLoaded: boolean;
  classId: string | null;
  onClass: (id: string | null) => void;
  /** False when these tests have no classes: the chips show but cannot filter. */
  classesLinked: boolean;
  /** More filters below the classes (the folder tree). */
  children?: ReactNode;
}) {
  const chip = (active: boolean) =>
    `max-w-[160px] truncate rounded-full px-3 py-1 font-medium text-[12px] transition-colors ${
      active ? PILL_ACTIVE : PILL
    } disabled:cursor-not-allowed disabled:opacity-60`;
  return (
    <aside className="w-full shrink-0 border-kiwi-border border-b bg-kiwi-surface px-4 py-3 md:w-72 md:border-r md:border-b-0">
      <div className="space-y-4">
        <div>
          <p className={LABEL}>{t('wsTests.institutes')}</p>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={school === 'all'}
              onClick={() => onSchool('all')}
              className={chip(school === 'all')}
            >
              {t('wsTests.all')}
            </button>
            {schools.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={school === s.id}
                onClick={() => onSchool(s.id)}
                className={chip(school === s.id)}
                title={s.name}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className={LABEL}>{t('wsTests.classes')}</p>
          {school === 'all' ? (
            <p className={NOTE}>{t('wsTests.pickInstitute')}</p>
          ) : !classesLoaded ? null : classes.length === 0 ? (
            <p className={NOTE}>{t('wsTests.noClasses')}</p>
          ) : (
            <div
              className="flex flex-wrap gap-1.5"
              title={classesLinked ? undefined : t('wsTests.classesUnlinked')}
            >
              <button
                type="button"
                disabled={!classesLinked}
                aria-pressed={classId === null}
                onClick={() => onClass(null)}
                className={chip(classId === null)}
              >
                {t('wsTests.allClasses')}
              </button>
              {classes.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={!classesLinked}
                  aria-pressed={classId === c.id}
                  onClick={() => onClass(c.id)}
                  className={chip(classId === c.id)}
                  title={c.name}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>
        {children}
      </div>
    </aside>
  );
}
