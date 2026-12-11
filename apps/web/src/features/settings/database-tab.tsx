import { type ResponseOf, routes } from '@kiwiteach/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { useSchoolClasses } from '../class-tests/test-details-dialog';
import { failureText } from '../review/errors';
import { Card, SectionHead } from './box';

type Me = ResponseOf<typeof routes.me>;
const STAFF = new Set(['owner', 'admin', 'teacher']);
const SELECT =
  'h-9 min-w-0 rounded-lg border border-kiwi-border bg-kiwi-surface px-2 text-sm text-kiwi-text';

function useBankUsage(schoolId: string, classId: string) {
  return useQuery({
    queryKey: ['bank-usage', schoolId, classId],
    enabled: schoolId !== '',
    queryFn: ({ signal }) =>
      api(routes.bankUsage, {
        params: { schoolId },
        query: classId ? { classId } : {},
        signal,
      }),
  });
}

/**
 * Settings → Database (the old QuestionDatabasePanel): for each question set
 * the school may use, how many questions there are, how many its class tests
 * used (all classes or one), and how many are left, then the same by chapter.
 */
export function DatabaseTab({ me }: { me: Me }) {
  const schools = me.schools.filter((s) => STAFF.has(s.role));
  const [schoolId, setSchoolId] = useState(schools[0]?.id ?? '');
  const [classId, setClassId] = useState('');
  const [collectionId, setCollectionId] = useState('');
  const [subject, setSubject] = useState('');
  const classes = useSchoolClasses(schoolId);
  const usage = useBankUsage(schoolId, classId);

  if (schools.length === 0) {
    return (
      <div className="grid gap-4">
        <SectionHead title={t('wsSettings.nav.database')} subtitle={t('database.sub')} />
        <p className="text-[12px] text-kiwi-muted">{t('database.noSchool')}</p>
      </div>
    );
  }
  const collections = usage.data?.collections ?? [];
  const shownSet = collectionId || collections[0]?.id || '';
  const inSet = (usage.data?.chapters ?? []).filter((c) => c.collectionId === shownSet);
  const subjects = [...new Set(inSet.map((c) => c.subjectName ?? ''))].filter(Boolean).sort();
  const rows = inSet.filter((c) => !subject || c.subjectName === subject);

  return (
    <div className="grid gap-4">
      <SectionHead title={t('wsSettings.nav.database')} subtitle={t('database.sub')} />
      <div className="flex flex-wrap gap-2">
        {schools.length > 1 && (
          <select
            aria-label={t('folders.institute')}
            value={schoolId}
            onChange={(e) => {
              setSchoolId(e.target.value);
              setClassId('');
              setCollectionId('');
            }}
            className={SELECT}
          >
            {schools.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
        <select
          aria-label={t('database.class')}
          value={classId}
          onChange={(e) => setClassId(e.target.value)}
          className={SELECT}
        >
          <option value="">{t('wsTests.allClasses')}</option>
          {classes.data?.classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      {usage.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(usage.error)}
        </p>
      )}
      {usage.isPending && <p className="text-[12px] text-kiwi-muted">{t('common.loading')}</p>}
      {usage.isSuccess && collections.length === 0 && (
        <p className="text-[12px] text-kiwi-muted">{t('bank.noCollections')}</p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {collections.map((k) => (
          <button
            key={k.id}
            type="button"
            aria-pressed={k.id === shownSet}
            onClick={() => {
              setCollectionId(k.id);
              setSubject('');
            }}
            className={`grid gap-2 rounded-xl border p-4 text-left shadow-sm ${
              k.id === shownSet
                ? 'border-brand-500/50 bg-brand-500/[0.06]'
                : 'border-kiwi-border bg-kiwi-surface hover:bg-kiwi-hover'
            }`}
          >
            <span className="font-semibold text-sm">{k.name}</span>
            <span className="grid grid-cols-3 gap-2 text-center">
              {(['available', 'used', 'remaining'] as const).map((key) => (
                <span key={key} className="grid">
                  <span className="font-semibold text-lg tabular-nums">
                    {k[key].toLocaleString()}
                  </span>
                  <span className="text-[11px] text-kiwi-muted">{t(`database.${key}`)}</span>
                </span>
              ))}
            </span>
          </button>
        ))}
      </div>
      {inSet.length > 0 && (
        <Card title={t('database.byChapter')}>
          {subjects.length > 1 && (
            <select
              aria-label={t('bank.subject')}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className={`${SELECT} justify-self-start`}
            >
              <option value="">{t('database.allSubjects')}</option>
              {subjects.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          )}
          <div className="max-h-[50vh] overflow-auto rounded-lg border border-kiwi-border">
            <table className="w-full min-w-[480px] text-left text-[12px]">
              <thead className="sticky top-0 bg-kiwi-surface-muted text-kiwi-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">{t('database.chapter')}</th>
                  <th className="px-3 py-2 text-right font-medium">{t('database.available')}</th>
                  <th className="px-3 py-2 text-right font-medium">{t('database.used')}</th>
                  <th className="px-3 py-2 text-right font-medium">{t('database.remaining')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id} className="border-kiwi-border border-t">
                    <td className="px-3 py-1.5">
                      {c.name}
                      <span className="block text-[11px] text-kiwi-muted">
                        {[c.className, c.subjectName].filter(Boolean).join(' · ')}
                      </span>
                    </td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{c.available}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{c.used}</td>
                    <td
                      className={`px-3 py-1.5 text-right tabular-nums ${
                        c.remaining === 0 ? 'text-kiwi-danger' : ''
                      }`}
                    >
                      {c.remaining}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
