import type { Exclusion } from '@kiwiteach/shared';
import { ArrowLeft } from 'lucide-react';
import { useMemo, useState } from 'react';
import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { PAGE, PageHeader, Panel } from '../../workspace';
import { SELECT } from '../question-bank/chapter-picker';
import { useBankChapters } from '../question-bank/use-bank';
import { failureText } from '../review/errors';
import { useClasses } from '../students/use-students';
import { ChapterRow } from './chapter-row';
import { useExclusions } from './use-syllabus';

/**
 * Syllabus: chapters and topics of the school's question banks, with toggles
 * to leave them out of class tests and practice, for the whole school or one
 * class (the old Topic exclusions screen).
 */
export function Syllabus({ schoolId, onBack }: { schoolId: string; onBack: () => void }) {
  const chapters = useBankChapters(schoolId);
  const classes = useClasses(schoolId);
  const exclusions = useExclusions(schoolId);
  const [scope, setScope] = useState<string>('');
  const [filter, setFilter] = useState('');
  const classId = scope || null;
  const list: Exclusion[] = exclusions.data?.exclusions ?? [];

  const groups = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const out = new Map<string, NonNullable<typeof chapters.data>['chapters']>();
    for (const c of chapters.data?.chapters ?? []) {
      if (q && !c.name.toLowerCase().includes(q)) continue;
      const key = [c.className, c.subjectName].filter(Boolean).join(' · ') || '—';
      out.set(key, [...(out.get(key) ?? []), c]);
    }
    return [...out];
  }, [chapters.data, filter]);

  const loading = chapters.isPending || exclusions.isPending;
  const error = chapters.error ?? exclusions.error;
  return (
    <div className={PAGE}>
      <PageHeader
        title={t('syllabus.title')}
        subtitle={t('syllabus.subtitle')}
        actions={
          <QuietButton onClick={onBack} className="inline-flex items-center gap-1">
            <ArrowLeft aria-hidden="true" className="size-4" />
            {t('syllabus.back')}
          </QuietButton>
        }
        toolbar={
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-kiwi-muted text-xs">
              {t('syllabus.scope')}
              <select className={SELECT} value={scope} onChange={(e) => setScope(e.target.value)}>
                <option value="">{t('syllabus.wholeSchool')}</option>
                {(classes.data?.classes ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={t('syllabus.search')}
              aria-label={t('syllabus.search')}
              className="h-8 w-56 max-w-full rounded-md border border-kiwi-border bg-kiwi-surface px-2 text-sm"
            />
            <span className="text-kiwi-muted text-xs">
              {t('syllabus.count', {
                n: list.filter((e) => e.classId === null || e.classId === classId).length,
              })}
            </span>
          </div>
        }
      />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-4 overflow-y-auto p-4">
        <p className="text-kiwi-muted text-sm">{t('syllabus.hint')}</p>
        {loading ? (
          <p className="py-16 text-center text-kiwi-muted text-sm">{t('common.loading')}</p>
        ) : error ? (
          <div className="grid justify-items-center gap-3 py-16 text-center text-sm">
            {failureText(error)}
            <Button onClick={() => void chapters.refetch()}>{t('common.retry')}</Button>
          </div>
        ) : groups.length === 0 ? (
          <p className="py-16 text-center text-kiwi-muted text-sm">{t('syllabus.none')}</p>
        ) : (
          groups.map(([title, rows]) => (
            <Panel key={title} title={title}>
              <ul className="divide-y divide-kiwi-border">
                {rows.map((c) => (
                  <ChapterRow
                    key={c.id}
                    schoolId={schoolId}
                    chapter={c}
                    classId={classId}
                    exclusions={list}
                  />
                ))}
              </ul>
            </Panel>
          ))
        )}
      </div>
    </div>
  );
}
