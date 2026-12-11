import { routes, TEST_STATUSES, type TestStatus } from '@kiwiteach/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { FIELD, SmallDialog } from './explorer/folder-dialog';

export interface TestDetails {
  name: string;
  status: TestStatus;
  scheduledOn: string | null;
  classIds: string[];
}

/** Today as YYYY-MM-DD on this device's calendar. */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** As the old explorer: a scheduled test whose day has passed is done. */
export function shownStatus(test: { status: TestStatus; scheduledOn: string | null }): TestStatus {
  if (test.status === 'scheduled' && test.scheduledOn && test.scheduledOn < today()) return 'done';
  return test.status;
}

/** A YYYY-MM-DD day as Unix seconds at local midnight (for the calendar). */
export function daySeconds(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Math.floor(new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1).getTime() / 1000);
}

export function useSchoolClasses(schoolId: string) {
  return useQuery({
    queryKey: ['classes', schoolId],
    queryFn: ({ signal }) => api(routes.classes, { params: { schoolId }, signal }),
  });
}

/** "Schedule & classes": the old explorer's Edit details, Schedule and Assign classes. */
export function TestDetailsDialog({
  schoolId,
  test,
  onSave,
  onClose,
}: {
  schoolId: string;
  test: TestDetails;
  onSave: (patch: Partial<TestDetails>) => Promise<unknown>;
  onClose: () => void;
}) {
  const classes = useSchoolClasses(schoolId);
  const [status, setStatus] = useState<TestStatus>(test.status);
  const [day, setDay] = useState(test.scheduledOn ?? '');
  const [classIds, setClassIds] = useState(new Set(test.classIds));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    // Scheduling without a day schedules for today, as the old board did.
    const scheduledOn = day || (status === 'scheduled' ? today() : null);
    try {
      await onSave({ status, scheduledOn, classIds: [...classIds] });
      onClose();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SmallDialog
      title={t('testDetails.title', { name: test.name })}
      submit={t('testDetails.save')}
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={() => void save()}
    >
      <label className="grid gap-1 text-kiwi-muted text-xs">
        {t('testDetails.status')}
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as TestStatus)}
          className={FIELD}
        >
          {TEST_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`testStatus.${s}`)}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-kiwi-muted text-xs">
        {t('testDetails.date')}
        <input
          type="date"
          value={day}
          onChange={(e) => {
            setDay(e.target.value);
            if (e.target.value && status === 'ready') setStatus('scheduled');
          }}
          className={FIELD}
        />
      </label>
      <fieldset className="grid gap-1.5">
        <legend className="mb-1 text-kiwi-muted text-xs">{t('testDetails.classes')}</legend>
        {classes.data?.classes.length === 0 && (
          <p className="text-[12px] text-kiwi-muted">{t('wsTests.noClasses')}</p>
        )}
        <div className="flex max-h-40 flex-wrap gap-x-4 gap-y-1.5 overflow-y-auto">
          {classes.data?.classes.map((c) => (
            <label key={c.id} className="flex items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                checked={classIds.has(c.id)}
                onChange={(e) =>
                  setClassIds((prev) => {
                    const next = new Set(prev);
                    if (e.target.checked) next.add(c.id);
                    else next.delete(c.id);
                    return next;
                  })
                }
              />
              {c.name}
            </label>
          ))}
        </div>
      </fieldset>
    </SmallDialog>
  );
}
