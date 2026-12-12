import { MAX_IMPORT_ROWS, type SchoolClass } from '@kiwiteach/shared';
import { Download, Upload } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { t } from '../../i18n';
import { DARK_BUTTON, LIGHT_BUTTON } from '../../workspace';
import { failureText } from '../review/errors';
import { UpgradeLink } from '../settings/upgrade-link';
import { parseRoster } from './parse-roster';
import { useImportStudents } from './use-students';

const TEMPLATE = 'Name,Roll No,Email,Phone\nAsha Rao,12,asha@example.com,\n';
const LABEL = 'mb-2 block font-bold text-[10px] text-kiwi-muted uppercase tracking-wider';
const CELL = 'px-3 py-1.5';

function downloadTemplate() {
  const url = URL.createObjectURL(new Blob([TEMPLATE], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'students-template.csv';
  a.click();
  URL.revokeObjectURL(url);
}

/** The old "Bulk student import" dialog: a CSV file or pasted spreadsheet rows, checked, then added at once. */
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
  const file = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [readFailed, setReadFailed] = useState(false);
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

  async function upload(f: File | undefined) {
    if (!f) return;
    try {
      setText(await f.text());
      setReadFailed(false);
    } catch {
      setReadFailed(true);
    }
  }

  if (run.data) {
    const { added, skipped } = run.data;
    return (
      <section className="grid gap-3 p-6 pr-14">
        <p role="status" className="font-medium text-kiwi-text">
          {t('students.importDone', { added })}
        </p>
        {skipped.length > 0 && (
          <p className="text-kiwi-muted text-sm">
            {t('students.importSkipped', { names: skipped.map((s) => s.name).join(', ') })}
          </p>
        )}
        <div>
          <button type="button" className={DARK_BUTTON} onClick={onClose}>
            {t('students.done')}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="grid gap-4 p-4 sm:p-6">
      <div className="pr-10">
        <h2 className="font-semibold text-kiwi-text text-lg">{t('ws.students.importTitle')}</h2>
        <p className="mt-1 max-w-xl text-[11px] text-kiwi-muted">{t('ws.students.importBody')}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={downloadTemplate}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 font-bold text-white text-xs shadow-sm hover:bg-emerald-700"
        >
          <Download aria-hidden="true" className="size-4" />
          {t('ws.students.downloadTemplate')}
        </button>
        <button type="button" onClick={() => file.current?.click()} className={LIGHT_BUTTON}>
          <Upload aria-hidden="true" className="size-4" />
          {t('ws.students.uploadCsv')}
        </button>
        <input
          ref={file}
          type="file"
          accept=".csv,.tsv,.txt,text/csv,text/plain"
          className="hidden"
          onChange={(e) => upload(e.target.files?.[0])}
        />
      </div>
      <div className="rounded-xl border border-kiwi-border bg-kiwi-surface-muted p-3 text-[10px] text-kiwi-text-2">
        <p className="mb-1 font-bold text-kiwi-text">{t('ws.students.columns')}</p>
        <code className="block break-all font-mono text-[10px] text-emerald-700 dark:text-emerald-400">
          name, roll no, email, phone
        </code>
        <p className="mt-2 text-kiwi-muted" id="import-hint">
          {t('students.importHint')}
        </p>
      </div>
      {readFailed && <p className="text-kiwi-danger text-sm">{t('ws.students.uploadFailed')}</p>}
      <div>
        <label className={LABEL} htmlFor="import-rows">
          {t('students.import')}
        </label>
        <textarea
          id="import-rows"
          aria-describedby="import-hint"
          rows={8}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={'Name\tRoll No\tEmail\nAsha Rao\t12\tasha@example.com'}
          className="min-h-[120px] w-full resize-y rounded-xl border border-kiwi-border bg-kiwi-surface-muted px-4 py-3 font-mono text-[11px] text-kiwi-text leading-normal outline-none focus:border-emerald-500"
        />
      </div>
      <label className="flex max-w-sm items-center gap-2 font-medium text-kiwi-text-2 text-xs">
        {t('students.importInto')}
        <select
          className="w-full rounded-md border border-kiwi-border bg-kiwi-surface px-3 py-2 text-xs shadow-sm"
          value={cls}
          onChange={(e) => setCls(e.target.value)}
        >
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
          <p className="text-kiwi-text text-sm" aria-live="polite">
            {tooMany ? t('students.importTooMany') : t('students.preview', { count: rows.length })}
          </p>
          <div className="max-h-56 overflow-auto rounded-md border border-kiwi-border">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-kiwi-surface-muted text-[11px] text-kiwi-muted">
                <tr>
                  <th className={`${CELL} font-medium`}>{t('students.col.name')}</th>
                  <th className={`${CELL} font-medium`}>{t('students.col.roll')}</th>
                  <th className={`${CELL} font-medium`}>{t('students.col.email')}</th>
                  <th className={`${CELL} font-medium`}>{t('students.col.phone')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 50).map((r, i) => (
                  <tr key={i} className="border-kiwi-border border-t">
                    <td className={CELL}>{r.name}</td>
                    <td className={CELL}>{r.rollNumber}</td>
                    <td className={CELL}>{r.email}</td>
                    <td className={CELL}>{r.phone}</td>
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
      {run.error && <UpgradeLink error={run.error} />}
      <div className="flex justify-end gap-2 border-kiwi-border border-t pt-4">
        <button type="button" className={LIGHT_BUTTON} onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button
          type="button"
          className={DARK_BUTTON}
          onClick={submit}
          disabled={rows.length === 0 || tooMany || run.isPending}
        >
          {t('students.importRun', { count: rows.length })}
        </button>
      </div>
    </section>
  );
}
