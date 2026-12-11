import { MAX_IMPORT_ROWS, type SchoolClass } from '@kiwiteach/shared';
import { useMemo, useState } from 'react';
import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { SELECT } from '../question-bank/chapter-picker';
import { failureText } from '../review/errors';
import { parseRoster } from './parse-roster';
import { useImportStudents } from './use-students';

/** Paste rows from a spreadsheet, check them, and add them all at once. */
export function ImportStudents({
  schoolId,
  classes,
  classId,
  onClose,
}: {
  schoolId: string;
  classes: SchoolClass[];
  classId: string | null;
  onClose: () => void;
}) {
  const run = useImportStudents(schoolId);
  const [text, setText] = useState('');
  const [cls, setCls] = useState(classId ?? '');
  const rows = useMemo(() => parseRoster(text), [text]);
  const tooMany = rows.length > MAX_IMPORT_ROWS;

  function submit() {
    run.mutate({
      classId: cls || null,
      students: rows.map((r) => ({
        name: r.name,
        rollNumber: r.rollNumber,
        email: r.email,
        phone: r.phone,
      })),
    });
  }

  if (run.data) {
    const { added, skipped } = run.data;
    return (
      <section className="grid gap-3 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 sm:p-5">
        <p role="status" className="font-medium">
          {t('students.importDone', { added })}
        </p>
        {skipped.length > 0 && (
          <p className="text-kiwi-muted text-sm">
            {t('students.importSkipped', { names: skipped.map((s) => s.name).join(', ') })}
          </p>
        )}
        <div>
          <Button onClick={onClose}>{t('students.done')}</Button>
        </div>
      </section>
    );
  }

  return (
    <section className="grid gap-3 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 sm:p-5">
      <h2 className="font-semibold">{t('students.import')}</h2>
      <p className="text-kiwi-muted text-sm" id="import-hint">
        {t('students.importHint')}
      </p>
      <label className="sr-only" htmlFor="import-rows">
        {t('students.import')}
      </label>
      <textarea
        id="import-rows"
        aria-describedby="import-hint"
        rows={8}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={'Name\tRoll No\tEmail\nAsha Rao\t12\tasha@example.com'}
        className="rounded-lg border border-kiwi-border-strong bg-kiwi-surface p-3 font-mono text-sm"
      />
      <label className="flex max-w-sm items-center gap-2 font-medium text-sm">
        {t('students.importInto')}
        <select className={`${SELECT} w-full`} value={cls} onChange={(e) => setCls(e.target.value)}>
          <option value="">{t('students.noClass')}</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      {rows.length > 0 && (
        <div className="grid gap-2">
          <p className="text-sm" aria-live="polite">
            {tooMany ? t('students.importTooMany') : t('students.preview', { count: rows.length })}
          </p>
          <div className="max-h-56 overflow-auto rounded-lg border border-kiwi-border">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-kiwi-hover text-kiwi-muted text-xs">
                <tr>
                  <th className="px-3 py-1.5 font-medium">{t('students.col.name')}</th>
                  <th className="px-3 py-1.5 font-medium">{t('students.col.roll')}</th>
                  <th className="px-3 py-1.5 font-medium">{t('students.col.email')}</th>
                  <th className="px-3 py-1.5 font-medium">{t('students.col.phone')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 50).map((r, i) => (
                  <tr key={i} className="border-kiwi-border border-t">
                    <td className="px-3 py-1.5">{r.name}</td>
                    <td className="px-3 py-1.5">{r.rollNumber}</td>
                    <td className="px-3 py-1.5">{r.email}</td>
                    <td className="px-3 py-1.5">{r.phone}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {run.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(run.error)}
        </p>
      )}
      <div className="flex gap-2">
        <Button onClick={submit} disabled={rows.length === 0 || tooMany || run.isPending}>
          {t('students.importRun', { count: rows.length })}
        </Button>
        <QuietButton onClick={onClose}>{t('common.cancel')}</QuietButton>
      </div>
    </section>
  );
}
